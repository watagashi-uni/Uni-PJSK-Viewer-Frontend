/** The tab only needs a song id and a short time window, never account information. */
const RETURN_KEY = 'mv3dReturn'
export const RETURN_WINDOW_MS = 30 * 60_000
interface Intent { musicId: number; until: number }

export function rememberMv3d(musicId: number) {
  if (!Number.isSafeInteger(musicId) || musicId <= 0) return
  try {
    sessionStorage.setItem(RETURN_KEY, JSON.stringify({ musicId, until: Date.now() + RETURN_WINDOW_MS }))
  } catch { /* A blocked store still allows the normal button. */ }
}

export function pendingMv3d(musicId: number): Intent | null {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Intent | number | null
    // Give a pre-upgrade tab a deadline too.
    if (typeof saved === 'number' && Number.isSafeInteger(saved) && saved > 0) {
      rememberMv3d(saved)
      if (sessionStorage.getItem(RETURN_KEY) === raw) return null
      return pendingMv3d(musicId)
    }
    const now = Date.now()
    if (saved && typeof saved === 'object' && Number.isSafeInteger(saved.musicId) && saved.musicId > 0
      && Number.isSafeInteger(saved.until) && saved.until > now && saved.until <= now + RETURN_WINDOW_MS) {
      return saved.musicId === musicId ? saved : null
    }
  } catch { /* A malformed or unavailable store is treated as no intent. */ }
  try { sessionStorage.removeItem(RETURN_KEY) } catch { /* Storage disabled. */ }
  return null
}

/** An older page, timer or dialog must not discard a more recent request. */
export function forgetMv3d(intent: Intent) {
  try {
    if (pendingMv3d(intent.musicId)?.until === intent.until) sessionStorage.removeItem(RETURN_KEY)
  } catch { /* Storage disabled. */ }
}
