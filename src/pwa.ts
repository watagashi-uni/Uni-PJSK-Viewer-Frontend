import { registerSW } from 'virtual:pwa-register'
import { START_LOCATION, type Router } from 'vue-router'

// Updates happen where nobody notices them, and nothing on screen announces one. The host
// drops the files of a build as soon as the next one is out, so a page left open looks now
// and then whether the site serves another build. If it does, the page moves over
//  - with the next link to another page, which is loaded in full, or
//  - while it is in the background, if nobody has done anything on it that would be lost.
// Music that is playing is never cut off for an update.
// Page loads always come from the network (vite.config.ts), so they bring in the new build
// whether or not its service worker has arrived yet.

/** From the worker (public/push-sw.js), once a new one is active. */
const UPDATED_MESSAGE = 'PWA_RELOAD'
/** Workers up to 2.27.0 (a rollback) navigate every window that does not answer. */
const UPDATED_ACK_MESSAGE = 'PWA_RELOAD_ACK'
/** How long a page stays open before it looks for a new build (again). */
const CHECK_INTERVAL_MS = 15 * 60_000
/** Short trips to another tab or app do not count as being in the background. */
const BACKGROUND_DELAY_MS = 30_000
/** While a deployment spreads, servers may disagree: a page that was just loaded for an update waits this long. */
const UPDATE_PAUSE_MS = 60_000
// Should the full load never happen (e.g. blocked), the in-app navigation goes ahead.
const FULL_LOAD_TIMEOUT_MS = 10_000
const ENTRY_PATTERN = /<script type="module"[^>]* src="(\/assets\/[^"]+\.js)"/
/** sessionStorage: this tab is being loaded for an update ('reload': the same page again). */
const LOADED_FOR_UPDATE_KEY = 'pwa_loaded_for_update'

function takeUpdateMark(): string | null {
  try {
    const mark = sessionStorage.getItem(LOADED_FOR_UPDATE_KEY)
    sessionStorage.removeItem(LOADED_FOR_UPDATE_KEY)
    return mark
  } catch {
    return null
  }
}

const updateMark = takeUpdateMark()
/** This page was loaded to bring in a new build, not because the visitor (re)loaded it. */
export const loadedForUpdate = updateMark !== null
/** ... and shows what was already open before. */
export const reloadedForUpdate = updateMark === 'reload'

const ownEntry = document.querySelector('script[type="module"][src]')?.getAttribute('src')
let registration: ServiceWorkerRegistration | undefined
/** The site serves a newer build than the one this page runs. */
let updatePending = false
let checkedAt = Date.now()
let backgroundTimer: number | undefined
/** Something was clicked or typed since this page was opened. */
let touched = false
/** Where a navigation that has not finished yet is headed. */
let headedFor: string | null = null
let guard = { busy: () => false, holdsState: () => false }

/**
 * What an update has to respect. `busy`: do not leave this page at all, not even with the
 * next link. `holdsState`: a reload in the background would lose something.
 */
export function setUpdateGuard(busy: () => boolean, holdsState: () => boolean) {
  guard = { busy, holdsState }
}

/** Missing files are answered with the HTML page, so the type tells whether it is there. */
async function isScriptThere(url: string): Promise<boolean> {
  const response = await fetch(url, { cache: 'no-cache' })
  return response.ok && /(?:java|ecma)script/i.test(response.headers.get('content-type') ?? '')
}

/** Ask the site which build it serves. Offline, or an answer that is not our page, changes nothing. */
async function lookForNewBuild(): Promise<void> {
  if (!import.meta.env.PROD || !ownEntry) return
  checkedAt = Date.now()
  try {
    const response = await fetch('/', { cache: 'no-cache' })
    const served = response.ok ? ENTRY_PATTERN.exec(await response.text())?.[1] : undefined
    if (!served) return
    // Not everywhere yet: moving over now could end on a page that does not start.
    if (served !== ownEntry && !await isScriptThere(served)) return
    updatePending = served !== ownEntry
  } catch {
    return
  }
  if (!updatePending) return
  scheduleBackgroundReload()
  // The offline copy of the page is the worker's. It also tells the other tabs.
  registration?.update().catch(() => { /* The browser asks again by itself. */ })
}

function justUpdated(): boolean {
  return loadedForUpdate && performance.now() < UPDATE_PAUSE_MS
}

function currentHref(): string {
  return window.location.pathname + window.location.search + window.location.hash
}

/** Load the page in full, or the one a navigation is headed for. */
function loadNewBuild(headed: string | null) {
  try {
    sessionStorage.setItem(LOADED_FOR_UPDATE_KEY, headed === null ? 'reload' : 'navigate')
  } catch { /* Only counts and resumes: the update itself does not need it. */ }
  // Back/forward has already moved the address bar to the target.
  if (headed === null || headed === currentHref()) window.location.reload()
  else window.location.assign(headed)
}

function mayReloadInBackground(): boolean {
  return updatePending && document.hidden && navigator.onLine && !touched
    && !justUpdated() && !guard.busy() && !guard.holdsState()
}

function scheduleBackgroundReload() {
  window.clearTimeout(backgroundTimer)
  if (!document.hidden || !updatePending) return
  backgroundTimer = window.setTimeout(async () => {
    if (!mayReloadInBackground()) return
    // A computer waking up runs this before its network is back: only go when the site answers.
    const answers = await fetch('/', { cache: 'no-store' }).then(response => response.ok, () => false)
    if (answers && mayReloadInBackground()) loadNewBuild(null)
  }, BACKGROUND_DELAY_MS)
}

const updateServiceWorker = registerSW({
  immediate: true,
  onNeedRefresh() {
    // Only reached if a worker still ends up waiting; activate it straight away.
    void updateServiceWorker(true)
  },
  onOfflineReady() {
    console.log('PWA: App ready for offline use')
  },
  onRegisteredSW(_swUrl, currentRegistration) {
    registration = currentRegistration
  },
  onRegisterError(error) {
    console.error('PWA: Service worker registration failed', error)
  },
})

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    if ((event.data as { type?: string } | null)?.type !== UPDATED_MESSAGE) return
    event.source?.postMessage({ type: UPDATED_ACK_MESSAGE })
    if (!updatePending) void lookForNewBuild()
  })
}

function checkNowAndThen() {
  if (!document.hidden && !updatePending && Date.now() - checkedAt >= CHECK_INTERVAL_MS) void lookForNewBuild()
}
window.setInterval(checkNowAndThen, 60_000)
document.addEventListener('visibilitychange', () => {
  scheduleBackgroundReload()
  checkNowAndThen()
})
// The page may have started from the offline copy, which can be an older build.
window.addEventListener('online', () => { void lookForNewBuild() })

// Scrolling does not count: the position is restored after a reload.
for (const type of ['click', 'keydown', 'input', 'drop']) {
  window.addEventListener(type, (event) => {
    // Shortcuts such as switching tabs do nothing to the page; pasting also raises an input event.
    if (event instanceof KeyboardEvent && (event.ctrlKey || event.metaKey || event.altKey)) return
    touched = true
  }, { capture: true, passive: true })
}

/**
 * Once a newer build is out, the next navigation to another page loads it in full instead
 * of switching views in place. Changing only the query or the hash (filters, tabs) stays
 * in place.
 */
export function installUpdateOnNavigation(router: Router) {
  router.beforeEach((to, from) => {
    const href = router.resolve(to).href
    headedFor = href
    if (!updatePending || from === START_LOCATION || to.path === from.path) return
    if (guard.busy() || justUpdated() || !navigator.onLine) return
    loadNewBuild(href)
    // Hold the navigation while the browser leaves the page; rejecting it
    // would make the router step back through history after a back/forward.
    return new Promise<boolean>((resolve) => {
      window.setTimeout(() => resolve(true), FULL_LOAD_TIMEOUT_MS)
    })
  })
  // Not called when a view failed to load: `headedFor` stays for checkForNewBuild().
  router.afterEach((to, from) => {
    headedFor = null
    if (to.path !== from.path) touched = false
  })
}

/**
 * For a file of this build that would not load: when the site has moved on to a newer one,
 * load that at once (going where the visitor was headed). True when the page is about to leave.
 */
export async function checkForNewBuild(): Promise<boolean> {
  if (!updatePending) await lookForNewBuild()
  if (!updatePending || justUpdated()) return false
  loadNewBuild(headedFor)
  return true
}
