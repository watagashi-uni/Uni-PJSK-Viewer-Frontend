import { effectScope, reactive, shallowRef, watch } from 'vue'
import type { OutfitRole } from '@/utils/savedOutfits'

/** The 3D MV player is a page of its own, shown in a frame; it draws the picture, the sound stays here. */
export const MV3D_PLAYER_URL = import.meta.env.VITE_MV3D_PLAYER_URL || 'https://3dmv.unipjsk.com/'
const INDEX_URL = new URL('songs/index.json', MV3D_PLAYER_URL).href

const CACHE_KEY = 'mv3dSongs'
const RETRY_MS = [1500, 6000]

/** Bytes to download for each song that has a 3D MV. */
type SongSizes = Record<string, number>

/** The list of the last visit, so the button is there at once; a fresh one replaces it as soon as it is in. */
function cached(): SongSizes | null {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
    return rows && typeof rows === 'object' ? rows as SongSizes : null
  } catch {
    return null
  }
}

const sizes = shallowRef<SongSizes | null>(cached())
const indexState = shallowRef<'loading' | 'ready' | 'failed'>('loading')
let request: Promise<void> | null = null

async function loadSizes() {
  indexState.value = 'loading'
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)
    try {
      const response = await fetch(INDEX_URL, { signal: controller.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const rows = await response.json() as SongSizes
      if (!rows || typeof rows !== 'object' || Array.isArray(rows) || Object.values(rows).some(n => !Number.isFinite(n) || n < 0)) throw new Error('Invalid song list')
      sizes.value = rows
      indexState.value = 'ready'
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(rows)) } catch { /* Full or blocked: asked for again next time. */ }
      return
    } catch {
      const wait = RETRY_MS[attempt]
      if (wait === undefined) {
        indexState.value = 'failed'
        request = null
        return
      }
      await new Promise((resolve) => setTimeout(resolve, wait))
    } finally {
      clearTimeout(timer)
    }
  }
}

/** Which songs have a 3D MV. When the list cannot be loaded no song offers one; asked again on next use. */
export function useMv3d() {
  request ??= loadSizes()
  return {
    indexState,
    reload: () => {
      if (indexState.value !== 'loading') request = loadSizes()
      return request
    },
    has: (musicId: number) => (sizes.value?.[musicId] ?? 0) > 0,
    sizeOf: (musicId: number) => sizes.value?.[musicId] ?? 0,
  }
}

export { rememberMv3d } from '@/utils/mv3dReturn'

export type Mv3dCamera = 'original' | 'follow' | 'free' | 'front' | 'top'
export type Mv3dQuality = 'light' | 'full'
export const MV3D_CAMERAS: { value: Mv3dCamera; label: string }[] = [
  { value: 'original', label: '原镜头' },
  { value: 'follow', label: '跟随' },
  { value: 'free', label: '自由' },
  { value: 'front', label: '正面' },
  { value: 'top', label: '俯视' },
]

/** Lines of the picture; the width follows, 16:9. */
export type Mv3dHeight = 720 | 1080 | 1440 | 2160
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
/** 4K is left out on phones and tablets: the browser may run out of memory and close the page. */
export const MV3D_RESOLUTIONS: { value: Mv3dHeight; label: string }[] = [
  { value: 720, label: '720p' },
  { value: 1080, label: '1080p' },
  { value: 1440, label: '1440p' },
  ...(touch ? [] : [{ value: 2160 as const, label: '4K' }]),
]

/** `uncapped`: as many frames as the screen shows, instead of 60 at most. `another`: play the song's Another Cut, if it has one. */
export interface Mv3dSettings { height: Mv3dHeight; uncapped: boolean; fps: boolean; lyrics: boolean; another: boolean }
const SETTINGS_KEY = 'mv3dSettings'

function readSettings(): Mv3dSettings {
  const value: Mv3dSettings = { height: touch ? 720 : 1080, uncapped: true, fps: false, lyrics: false, another: false }
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Partial<Mv3dSettings> | null
    if (MV3D_RESOLUTIONS.some((item) => item.value === saved?.height)) value.height = saved!.height!
    if (typeof saved?.uncapped === 'boolean') value.uncapped = saved.uncapped
    if (typeof saved?.fps === 'boolean') value.fps = saved.fps
    if (typeof saved?.lyrics === 'boolean') value.lyrics = saved.lyrics
    if (typeof saved?.another === 'boolean') value.another = saved.another
  } catch { /* Unreadable: the defaults. */ }
  return value
}

let settings: Mv3dSettings | null = null
/** Remembered on this device only: what it can draw differs from one to the next. */
export function useMv3dSettings(): Mv3dSettings {
  if (!settings) {
    const state = settings = reactive(readSettings())
    // Outlives the player that first asked.
    effectScope(true).run(() => watch(state, (value) => {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(value)) } catch { /* Not remembered. */ }
    }))
  }
  return settings
}

/** What the player tells the page. */
export type Mv3dMessage =
  | { from: '3dmv'; type: 'ready' }
  /** They have to log in first. */
  | { from: '3dmv'; type: 'login' }
  | { from: '3dmv'; type: 'progress'; id: number; stage: 'download' | 'assemble' | 'shaders'; done: number; total: number }
  | {
    from: '3dmv'; type: 'loaded'; startup?: unknown; id: number; duration: number; quality: Mv3dQuality; extraBytes: number
    /** The song's own performers; the places nobody else could take; the performers who could not be given their outfit. */
    cast?: OutfitRole[]; unfilled?: OutfitRole[]; undressed?: OutfitRole[]
    /** Who can be followed or left alone on stage: none where the performers take turns. */
    leads?: OutfitRole[]
    /** The song has an Another Cut. */
    another?: boolean
  }
  /** Once a second, when asked for. */
  | { from: '3dmv'; type: 'stats'; id?: number; startup?: unknown; fps: number }
  | { from: '3dmv'; type: 'error'; startup?: unknown; id: number | null; message: string }

export function megabytes(bytes: number): string {
  const value = bytes / 1e6
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} MB`
}
