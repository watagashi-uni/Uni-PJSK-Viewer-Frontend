import { computed, ref } from 'vue'
import { rememberMv3d } from '@/composables/useMv3d'
import { useLibraryStore } from '@/stores/library'
import { useWebAccountStore } from '@/stores/webAccount'

/** Raise when the terms change: everyone is asked again. */
const TERMS_VERSION = 1
const KEY = 'mv3d-terms'

const isOpen = ref(false)
const mode = ref<'agree' | 'view'>('view')
let onAgree: (() => void) | null = null
/** What was pressed without a login, or without a QQ. */
const gate = ref<{ musicId: number; then: () => void } | null>(null)
const gateOpen = computed(() => gate.value !== null)

/** The login and the terms that come before a 3D MV. */
export function useMv3dTerms() {
  const library = useLibraryStore()
  const account = useWebAccountStore()
  const agreed = computed(() => {
    const consent = library.items[KEY]?.data as { version?: unknown; account?: unknown } | null | undefined
    return account.signedIn && consent?.version === TERMS_VERSION && consent.account === account.accountId
  })

  /** Runs `then` once they may watch. `quiet`: without the question to log in, for what nobody pressed. */
  async function open(musicId: number, then: () => void, quiet = false) {
    if (!account.signedIn || !account.qq) await account.refresh(true)
    if (account.signedIn && account.qq) require(then)
    else if (!quiet) gate.value = { musicId, then }
  }

  function retryGate() {
    const pressed = gate.value
    closeGate()
    if (pressed) void open(pressed.musicId, pressed.then)
  }

  function goThroughGate() {
    if (gate.value) rememberMv3d(gate.value.musicId)
    account.login(true)
  }

  function closeGate() {
    gate.value = null
  }

  /** Runs `then` right away when they are agreed to, otherwise after that. */
  function require(then: () => void) {
    if (agreed.value) {
      then()
      return
    }
    onAgree = then
    mode.value = 'agree'
    isOpen.value = true
  }

  function view() {
    onAgree = null
    mode.value = 'view'
    isOpen.value = true
  }

  function agree() {
    library.put(KEY, { version: TERMS_VERSION, account: account.accountId })
    const then = onAgree
    close()
    then?.()
  }

  function close() {
    onAgree = null
    isOpen.value = false
  }

  return { isOpen, mode, agreed, open, view, agree, close, gateOpen, retryGate, goThroughGate, closeGate }
}
