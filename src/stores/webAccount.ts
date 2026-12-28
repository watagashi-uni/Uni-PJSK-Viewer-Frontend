import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useLibraryStore } from '@/stores/library'
import { cleanItems, unsent, writesOf, type SentTimes } from '@/utils/library'
import { AccountBanned, accountLoginUrl, accountRequest, accountSupported, enter, leave, type AccountReply, type Person } from '@/utils/accountApi'

const PATH = '/api/web/viewer/library'
const STORAGE_KEY = 'webAccount'
/** When this browser was last found signed out, so page after page does not ask again. */
const OUT_KEY = 'webAccountOut'
/** Set while the person is on the login page. */
const PENDING_KEY = 'webAccountPending'
const OUT_FRESH_MS = 10 * 60_000
const IN_FRESH_MS = 10 * 60_000
/** Coming back to the tab may mean a login in another one. */
const RETURN_FRESH_MS = 20_000
const EDIT_DELAY_MS = 1500
const NOTHING_SINCE = Number.MAX_SAFE_INTEGER

/** What this browser knows about the account it is tied to. */
interface Link {
  /** 0: from before this was kept. */
  id: number
  username: string
  qq: boolean
  /** Keeps the library in step with the account. */
  sync: boolean
  revision: number
  sent: SentTimes
  syncedAt: number
}

function describe(error: unknown): string {
  // A failed fetch has only a technical message.
  return error instanceof TypeError || (error as Error).name === 'AbortError' ? '暂时连不上账号服务' : (error as Error).message
}

/**
 * The person's UniPJSK account, and keeping their library (library.ts) in step with it. Game accounts are another matter: accountSync.ts.
 */
export const useWebAccountStore = defineStore('webAccount', () => {
  const library = useLibraryStore()
  const supported = accountSupported()

  const link = ref<Link | null>(null)
  /** `unknown` until asked; `unreachable` says nothing about the login. */
  const status = ref<'unknown' | 'in' | 'out' | 'unreachable'>('unknown')
  const username = ref('')
  const accountId = ref(0)
  /** They have linked a QQ. */
  const qq = ref(false)
  const spoiler3d = ref(false)
  const banned = ref(false)
  const busy = ref(false)
  const message = ref('')
  const signedIn = computed(() => status.value === 'in')
  /**
   * Signed in with a QQ linked, which some of the site asks for. While the service has not answered or
   * cannot be reached, somebody known here stays what they were; null: cannot be told.
   */
  const verified = computed<boolean | null>(() => {
    // Nobody can log in on a developer's own machine.
    if (!supported) return import.meta.env.DEV
    if (banned.value || status.value === 'out') return false
    if (signedIn.value) return qq.value
    return link.value?.id && link.value.qq ? true : null
  })
  /** Another account than the one this browser was in step with: nothing is sent until they say so. */
  const switchedFrom = computed(() => (signedIn.value && link.value && !isTheirs(link.value) ? link.value.username : null))
  const syncing = computed(() => signedIn.value && !switchedFrom.value && link.value?.sync === true)
  const syncedAt = computed(() => link.value?.syncedAt ?? 0)

  /** The same person, by whatever name: usernames can be changed. */
  const isTheirs = (known: Link) => (known.id && accountId.value ? known.id === accountId.value : known.username === username.value)

  let csrf = ''
  let checkedAt = 0
  /** Something on the page depends on the login. */
  let wanted = false

  function readLink() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<Link> | null
      link.value = saved && typeof saved.username === 'string'
        ? { id: Number(saved.id) || 0, username: saved.username, qq: saved.qq === true, sync: saved.sync === true, revision: Number(saved.revision) || 0, sent: saved.sent ?? {}, syncedAt: Number(saved.syncedAt) || 0 }
        : null
    } catch {
      link.value = null
    }
  }

  function writeLink(next: Link | null) {
    link.value = next
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      else localStorage.removeItem(STORAGE_KEY)
    } catch { /* Not remembered: everything is compared again next time. */ }
  }

  function newLink(sync: boolean): Link {
    return { id: accountId.value, username: username.value, qq: qq.value, sync, revision: 0, sent: {}, syncedAt: 0 }
  }

  /** Takes over who is signed in. False when nobody is. */
  function accept(reply: AccountReply): boolean {
    checkedAt = Date.now()
    if (reply.status === 401) {
      signedOut()
      return false
    }
    if (reply.status !== 200) {
      throw new Error(reply.body.error === 'library_full' ? '云端保存的内容已达上限，新的内容只保存在这个浏览器'
        : typeof reply.body.message === 'string' && reply.body.message ? reply.body.message : `账号服务暂时不可用（${reply.status}）`)
    }
    status.value = 'in'
    banned.value = false
    username.value = String(reply.body.username || '')
    spoiler3d.value = reply.body.spoiler_3d === true
    csrf = String(reply.body.csrf_token || '')
    try { sessionStorage.removeItem(OUT_KEY) } catch { /* Asked again, nothing more. */ }
    return true
  }

  function signedOut() {
    status.value = 'out'
    banned.value = false
    username.value = ''
    accountId.value = 0
    qq.value = false
    spoiler3d.value = false
    csrf = ''
    try { sessionStorage.setItem(OUT_KEY, String(Date.now())) } catch { /* Same as above. */ }
  }

  function meet(person: Person | null) {
    accountId.value = person?.id ?? 0
    qq.value = person?.qq === true
  }

  async function exchange(ask: boolean) {
    readLink()
    const known = ask || !link.value?.id || !link.value.qq ? null : link.value
    if (known) {
      meet(known)
    } else {
      const person = await enter()
      if (!person) return signedOut()
      meet(person)
    }
    const since = link.value ? (link.value.sync ? link.value.revision : NOTHING_SINCE) : 0
    let reply = await accountRequest(`${PATH}?since=${since}`)
    if (reply.person) meet(reply.person)
    if (!accept(reply)) return
    // Somebody else signed in meanwhile, or the same person under a new name.
    if (known && !reply.person && known.username !== username.value) {
      const person = await enter()
      if (!person) return signedOut()
      meet(person)
    }
    if (!link.value) writeLink(newLink(true))
    else if (isTheirs(link.value)) writeLink({ ...link.value, id: accountId.value, username: username.value, qq: qq.value })
    const start = link.value!
    if (!isTheirs(start) || !start.sync) return
    if (!Number(reply.body.revision) && start.revision) {
      writeLink(newLink(false))
      message.value = '云端保存的内容已在其他设备上清除，同步已关闭；这个浏览器里的内容不受影响'
      return
    }
    const take = () => {
      const incoming = cleanItems(reply.body.items)
      library.merge(incoming)
      const current = link.value
      // Turned off while this was on its way.
      if (!current?.sync || !isTheirs(current)) return false
      const sent = { ...current.sent }
      for (const [key, item] of Object.entries(incoming)) sent[key] = item.at
      writeLink({ ...current, revision: Number(reply.body.revision) || current.revision, sent, syncedAt: Date.now() })
      return true
    }
    if (!take()) return
    library.reload()
    for (const items of writesOf(library.items, unsent(library.items, link.value!.sent))) {
      reply = await accountRequest(PATH, { method: 'POST', csrf, body: { since: link.value!.revision, items } })
      if (!accept(reply)) return
      const times = Object.fromEntries(items.map((item) => [item.key, item.at]))
      if (!link.value?.sync) return
      writeLink({ ...link.value, sent: { ...link.value.sent, ...times } })
      if (!take()) return
    }
  }

  let running: Promise<void> | null = null
  let again = false
  let asking = false

  /**
   * Asks who is signed in and brings both sides together. One run at a time; a call during a run
   * starts another after it. `ask`: also about somebody known here.
   */
  function refresh(ask = false): Promise<void> {
    if (!supported) return Promise.resolve()
    wanted = true
    asking ||= ask
    if (running) {
      again = true
      return running
    }
    busy.value = true
    running = (async () => {
      do {
        again = false
        message.value = ''
        const question = asking
        asking = false
        try {
          await exchange(question)
        } catch (error) {
          banned.value = error instanceof AccountBanned
          if (status.value !== 'in') status.value = 'unreachable'
          message.value = describe(error)
        }
      } while (again)
    })().finally(() => {
      running = null
      busy.value = false
    })
    return running
  }

  /** For pages that offer something only to people who are signed in. Asks when it is not known yet. */
  function ensure() {
    wanted = true
    if (!supported || status.value === 'in' || running) return
    let outAt = 0
    try { outAt = Number(sessionStorage.getItem(OUT_KEY)) || 0 } catch { /* Ask. */ }
    if (Date.now() - outAt < OUT_FRESH_MS) status.value = 'out'
    else if (Date.now() - checkedAt > RETURN_FRESH_MS) void refresh()
  }

  /** Off to the login page and back. With `needQQ` they also link a QQ there if they have none. */
  function login(needQQ = false) {
    try {
      sessionStorage.setItem(PENDING_KEY, '1')
      // Pages open before the check on return: they must not take the old answer.
      sessionStorage.removeItem(OUT_KEY)
    } catch { /* The page asks on its own. */ }
    location.assign(accountLoginUrl(location.href, needQQ))
  }

  /** What is saved in this browser stays. */
  async function logout() {
    busy.value = true
    message.value = ''
    try {
      if (!csrf) await refresh()
      await leave(csrf)
      signedOut()
    } catch (error) {
      message.value = describe(error)
    } finally {
      busy.value = false
    }
  }

  /** Turning it on after another account was here puts this browser's library together with this account's. */
  function setSync(on: boolean) {
    if (!signedIn.value) return
    writeLink(link.value && isTheirs(link.value) ? { ...link.value, sync: on } : newLink(on))
    if (on) void refresh()
  }

  async function clearCloud() {
    busy.value = true
    message.value = ''
    try {
      const reply = await accountRequest(PATH, { method: 'DELETE', csrf })
      if (reply.status === 401) return signedOut()
      if (reply.status !== 200) throw new Error('清除失败，请稍后再试')
      writeLink(newLink(false))
      message.value = '云端保存的内容已清除，同步已关闭；这个浏览器里的内容不受影响'
    } catch (error) {
      message.value = describe(error)
    } finally {
      busy.value = false
    }
  }

  /** After the library and everything bound to it have been read. */
  function initialize() {
    if (!supported) return
    readLink()
    let timer: ReturnType<typeof setTimeout> | undefined
    library.onEdit(() => {
      if (!syncing.value) return
      clearTimeout(timer)
      timer = setTimeout(() => void refresh(), EDIT_DELAY_MS)
    })
    window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) readLink() })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return
      const age = Date.now() - checkedAt
      if (status.value === 'in' ? age > IN_FRESH_MS : wanted && age > RETURN_FRESH_MS) void refresh()
    })
    let returned = false
    try {
      returned = sessionStorage.getItem(PENDING_KEY) !== null
      sessionStorage.removeItem(PENDING_KEY)
    } catch { /* Same as not coming back from there. */ }
    // Others are not asked about: most visitors have no account here.
    if ((returned || link.value) && !running) void refresh(returned)
  }

  return {
    supported, status, signedIn, verified, username, accountId, qq, spoiler3d, busy, message, link, switchedFrom, syncing, syncedAt,
    initialize, ensure, refresh, login, logout, setSync, clearCloud,
  }
})
