import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useAccountStore } from '@/stores/account'
import { useOAuthStore } from '@/stores/oauth'
import { baseOf, cleanData, mergeData, sameData, type SyncBase, type SyncedData } from '@/utils/accountMerge'
import { accountLoginUrl, accountRequest, accountSupported, enter, type AccountReply } from '@/utils/accountApi'

const PATH = '/api/web/viewer/accounts'
const STORAGE_KEY = 'accountSync'
/** Set while the person is on the login page to turn this on. */
const PENDING_KEY = 'accountSyncPending'
const CHANGE_DELAY_MS = 1500
const IDLE_REFRESH_MS = 10 * 60_000
/** A token refresh waits this long for the saved copy, then goes ahead without it. */
const REFRESH_WAIT_MS = 4000

interface Saved {
    /** 0: from before this was kept. */
    id: number
    username: string
    /** Which copy `base` is about; a copy saved after a removal has another number. */
    copy: number
    base: SyncBase | null
    syncedAt: number
}

class SignedOut extends Error {}

/**
 * Keeps the game accounts of this browser, with their Haruki authorizations, in the person's
 * web account, so another browser has them too. Off until turned on.
 */
export const useAccountSyncStore = defineStore('accountSync', () => {
    const accounts = useAccountStore()
    const oauth = useOAuthStore()

    const saved = ref<Saved | null>(null)
    const state = ref<'idle' | 'working' | 'signed-out' | 'error'>('idle')
    const message = ref('')
    const enabled = computed(() => saved.value !== null)
    const supported = accountSupported()

    // Other tabs write it too, so it is read again before every run.
    function readSaved() {
        try {
            saved.value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Saved | null
        } catch {
            saved.value = null
        }
    }

    function writeSaved(next: Saved | null) {
        saved.value = next
        if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        else localStorage.removeItem(STORAGE_KEY)
    }

    const localData = () => cleanData(accounts.accounts, oauth.tokens)

    function check(reply: AccountReply, ...accepted: number[]) {
        if (reply.status === 401) throw new SignedOut()
        if (![200, ...accepted].includes(reply.status)) {
            throw new Error(typeof reply.body.message === 'string' && reply.body.message ? reply.body.message : `账号服务出错（${reply.status}）`)
        }
        return reply.body
    }

    function savedData(body: Record<string, unknown>): SyncedData {
        const data = body.data as Partial<SyncedData> | undefined
        return cleanData(data?.accounts ?? [], data?.tokens ?? {})
    }

    async function apply(next: SyncedData) {
        const keep = new Set(next.accounts.map((account) => account.userId))
        for (const { userId } of localData().accounts) {
            if (!keep.has(userId)) await accounts.removeAccount(userId)
        }
        for (const account of next.accounts) accounts.addAccount({ ...account })
        for (const { userId } of next.accounts) oauth.setTokenForUser(userId, next.tokens[userId] ?? null)
        if (!accounts.currentUserId && next.accounts[0]) await accounts.selectAccount(next.accounts[0].userId)
    }

    async function exchange() {
        // Always read before asking: another tab may save in between, and a base newer than the
        // cloud's answer would make what that tab just added look removed.
        let link = saved.value
        let body = check(await accountRequest(PATH))
        const username = String(body.username || '')
        const csrf = String(body.csrf_token || '')
        for (let attempt = 0; attempt < 4; attempt++) {
            if (!link || !saved.value) return
            if (link.username !== username && (!link.id || (await enter())?.id !== link.id)) {
                // Someone else is logged in now: their account must not get these game accounts unasked.
                writeSaved(null)
                message.value = `已换成账号「${username}」，同步已关闭，需要时可以重新开启`
                return
            }
            const revision = Number(body.revision) || 0
            const copy = Number(body.created_at) || 0
            if (!revision && link.copy) {
                writeSaved(null)
                message.value = '云端保存的账号已在其他设备上删除，同步已关闭；本机的账号不受影响'
                return
            }
            const cloud = savedData(body)
            const next = mergeData(localData(), cloud, copy === link.copy ? link.base : null)
            if (next.accounts.length > 50) throw new Error('最多保存 50 个账号')
            await apply(next)
            if (!saved.value) return
            let current = copy
            if (!revision || !sameData(next, cloud)) {
                const before: Saved | null = saved.value
                const reply = await accountRequest(PATH, { method: 'POST', csrf, body: { revision, data: next } })
                body = check(reply, 409)
                // Another device saved in between: merge with its copy and try again.
                if (reply.status === 409) {
                    link = before
                    continue
                }
                current = Number(body.created_at) || 0
            }
            // Turned off while this was on its way.
            if (!saved.value) return
            writeSaved({ id: link.id, username, copy: current, base: baseOf(next), syncedAt: Date.now() })
            // Changed here meanwhile: once more.
            if (!sameData(localData(), next)) again = true
            return
        }
        throw new Error('其他设备正在同步，请稍后再试')
    }

    let running: Promise<void> | null = null
    let again = false

    /** One run at a time; a call during a run starts another after it. */
    function sync(): Promise<void> {
        if (running) {
            again = true
            return running
        }
        running = (async () => {
            do {
                again = false
                readSaved()
                if (!saved.value) return
                state.value = 'working'
                message.value = ''
                try {
                    await exchange()
                    state.value = 'idle'
                } catch (error) {
                    if (error instanceof SignedOut) {
                        state.value = 'signed-out'
                    } else {
                        state.value = 'error'
                        // A failed fetch has only a technical message.
                        message.value = error instanceof TypeError || (error as Error).name === 'AbortError' ? '无法连接账号服务' : (error as Error).message
                    }
                }
            } while (again)
        })().finally(() => { running = null })
        return running
    }

    /** Turns it on, or sends the person to the login page first. */
    async function enable(mayRedirect = true) {
        message.value = ''
        state.value = 'working'
        try {
            const person = await enter()
            if (!person) throw new SignedOut()
            if (!saved.value) writeSaved({ id: person.id, username: person.username, copy: 0, base: null, syncedAt: 0 })
            await sync()
        } catch (error) {
            state.value = 'idle'
            if (!(error instanceof SignedOut)) {
                message.value = error instanceof TypeError || (error as Error).name === 'AbortError' ? '无法连接账号服务' : (error as Error).message
            } else if (mayRedirect) {
                sessionStorage.setItem(PENDING_KEY, '1')
                location.assign(accountLoginUrl())
            } else {
                message.value = '还没有登录'
                if (saved.value) state.value = 'signed-out'
            }
        }
    }

    /** Stops here; the saved copy and the other devices stay as they are. */
    function disable() {
        writeSaved(null)
        state.value = 'idle'
        message.value = ''
    }

    async function removeSaved() {
        state.value = 'working'
        try {
            const body = check(await accountRequest(PATH))
            check(await accountRequest(PATH, { method: 'DELETE', csrf: String(body.csrf_token || '') }))
            disable()
            message.value = '云端保存的账号已删除，本机的账号不受影响'
        } catch (error) {
            state.value = error instanceof SignedOut ? 'signed-out' : 'error'
            if (!(error instanceof SignedOut)) message.value = '删除失败，请稍后再试'
        }
    }

    let timer: ReturnType<typeof setTimeout> | undefined
    function changed() {
        if (!saved.value || running) return
        clearTimeout(timer)
        timer = setTimeout(() => void sync(), CHANGE_DELAY_MS)
    }

    /** After the two stores have read this browser's own data. */
    function initialize() {
        if (!supported) return
        readSaved()
        const agreed = (data: SyncedData) => JSON.stringify([data.accounts, baseOf(data).tokens])
        watch(() => agreed(localData()), changed)
        // Another device may have refreshed the pair already, which can end the one held here.
        oauth.beforeRefresh(async () => {
            if (!saved.value) return
            await Promise.race([sync(), new Promise((resolve) => setTimeout(resolve, REFRESH_WAIT_MS))])
        })
        // At once: until it is saved, the other devices hold a pair that has ended.
        oauth.afterRefresh(() => { if (saved.value) void sync() })
        window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) readSaved() })
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && saved.value && Date.now() - saved.value.syncedAt > IDLE_REFRESH_MS) void sync()
        })
        if (sessionStorage.getItem(PENDING_KEY)) {
            sessionStorage.removeItem(PENDING_KEY)
            void enable(false)
        } else if (saved.value) {
            void sync()
        }
    }

    return { supported, enabled, saved, state, message, initialize, enable, disable, removeSaved, sync }
})
