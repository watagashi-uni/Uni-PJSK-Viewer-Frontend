<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Captions, Clapperboard, LocateFixed, Loader2, LogIn, Maximize, Minimize, Pause, PictureInPicture2, Play, RotateCw, SlidersHorizontal, Sparkles, UsersRound } from 'lucide-vue-next'
import {
  megabytes, MV3D_CAMERAS, MV3D_PLAYER_URL, MV3D_RESOLUTIONS, rememberMv3d, useMv3dSettings,
  type Mv3dCamera, type Mv3dHeight, type Mv3dMessage, type Mv3dQuality,
} from '@/composables/useMv3d'
import { STICK_REACH_PX, useMv3dSteering, type Mv3dSteer } from '@/composables/useMv3dSteering'
import { useMv3dTerms } from '@/composables/useMv3dTerms'
import { SUBTITLE_EXTRAS, SUBTITLE_SIZES, useMvSettings } from '@/composables/useMvSettings'
import { useRoleName } from '@/composables/useRoleName'
import { useWornOutfits } from '@/composables/useWornOutfits'
import { useVocalLyrics } from '@/composables/useVocalLyrics'
import { readMvTiming } from '@/utils/mv3dTiming'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { useWebAccountStore } from '@/stores/webAccount'
import { trackEvent } from '@/utils/analytics'
import { castOf, MV3D_CAST, outfitsFor, roleKey, sameRole, soloSinger, stagedLook, type Mv3dOutfit, type Mv3dRecast, type Mv3dSolo } from '@/utils/mv3dCast'
import type { SubtitleExtra } from '@/utils/musicVideos'
import type { PlayerTrackInfo } from '@/utils/playerTracks'
import type { OutfitRole } from '@/utils/savedOutfits'
import { characterIconUrl } from '@/utils/units'
import LiveScrubber from '@/components/player/LiveScrubber.vue'
import Mv3dCastPanel from '@/components/player/Mv3dCastPanel.vue'
import MvSubtitles from '@/components/player/MvSubtitles.vue'
import ZhText from '@/components/ZhText.vue'

/**
 * The 3D MV of a song. The picture is drawn by a page in a frame, which is told
 * where the site player's audio is and draws the matching moment.
 */
const props = defineProps<{
  track: PlayerTrackInfo
  /** The site player is on this rendition: the picture follows it. Otherwise it waits to be started. */
  active: boolean
}>()
const emit = defineEmits<{
  /** Start this rendition in the site player. */
  activate: []
  close: []
}>()

const player = usePlayerStore()
const library = useLibraryStore()
const account = useWebAccountStore()
const terms = useMv3dTerms()
const { chosen } = useWornOutfits()
const settings = useMv3dSettings()
const temporaryLow = ref(false)
const renderHeight = computed(() => temporaryLow.value ? 720 : settings.height)
const startup = shallowRef<ReturnType<typeof readMvTiming>>(null)
const lastStage = ref('资源准备')
const HIDE_CHROME_MS = 2800
/** While playing the player hears from the page this often; in between it runs on by itself. */
const SYNC_MS = 200
const NARROW_PX = 560
const nameOf = useRoleName()

const root = ref<HTMLElement>()
const iframe = ref<HTMLIFrameElement>()
const cover = computed(() => player.coverUrl(props.track))
const playing = computed(() => props.active && player.isPlaying)

function togglePlay() {
  if (props.active) player.toggle()
  else emit('activate')
}

// ----- talking to the player -----

type HostMessage =
  | { type: 'load'; id: number; quality: Mv3dQuality; recast: Mv3dRecast[]; outfits: Mv3dOutfit[]; solo: Mv3dSolo | null }
  | { type: 'sync'; time: number; playing: boolean; sentAt: number }
  | { type: 'view'; camera: Mv3dCamera; inset: boolean; target: OutfitRole | null; another: boolean }
  | ({ type: 'steer' } & Mv3dSteer)
  | { type: 'render'; height: Mv3dHeight; stats: boolean; uncapped: boolean }
  | { type: 'tick'; at: number }

const origin = new URL(MV3D_PLAYER_URL, location.href).origin

// Keep the braces: Safari turns a returned call into a tail call, and the player then sees
// itself as the sender.
function send(message: HostMessage) {
  iframe.value?.contentWindow?.postMessage({ to: '3dmv', ...message }, origin)
}

let lastTime = -1
function sync() {
  const time = props.active ? player.sampleTime() : props.track.trimStart
  // Safari can go on reporting a buffering state after a seek although the sound is running.
  const running = playing.value && player.isLoaded && (!player.isBuffering || (lastTime >= 0 && time > lastTime))
  lastTime = time
  send({ type: 'sync', time, playing: running, sentAt: performance.timeOrigin + performance.now() })
}
const syncTimer = setInterval(() => { if (playing.value) sync() }, SYNC_MS)
watch([playing, () => player.isBuffering, () => player.isLoaded, () => props.active], sync, { flush: 'post' })
// Paused: a seek still moves the picture.
watch(() => player.currentTime, () => { if (!playing.value) sync() })

const phase = ref<'loading' | 'ready' | 'login' | 'error'>('loading')
const progress = ref('正在准备…')
// A slow frame can still recover. Offer a way out without cancelling a large
// download, changing playback or treating elapsed time as a failed load.
type WaitStage = 'connection' | 'resources' | 'drawing'
const delayed = ref<WaitStage | null>(null)
let waitTimer: ReturnType<typeof setTimeout> | undefined
let drawn = false
function clearWait() {
  clearTimeout(waitTimer)
  waitTimer = undefined
  delayed.value = null
}
function watchProgress(stage: WaitStage, seconds: number) {
  clearWait()
  waitTimer = setTimeout(() => {
    waitTimer = undefined
    delayed.value = stage
  }, seconds * 1000)
}
/** 0–1 of the download, or null once it is past that. */
const fraction = ref<number | null>(0)
const quality = ref<Mv3dQuality>('light')
const switching = ref(false)
/** What the original quality still has to download; 0 when there is nothing more to get. */
const extraBytes = ref(0)

// What is not out yet stays out of the picture, whatever the spoiler setting says.
const solo = shallowRef<Mv3dSolo | null>(null)
const staging = computed(() => ({
  solo: solo.value,
  recast: castOf(library.get(MV3D_CAST), props.track.musicId),
  outfits: outfitsFor(chosen.value, (outfit) => outfit.publishedAt <= Date.now() || account.spoiler3d),
}))
let sent = staging.value

function load(next: Mv3dQuality) {
  drawn = false
  watchProgress('resources', 45)
  lastStage.value = '资源准备'
  startup.value = null
  progress.value = '正在准备…'
  fraction.value = 0
  send({
    type: 'load',
    id: props.track.musicId,
    quality: next,
    ...staging.value,
  })
  sent = staging.value
}

/** How opening it, or trying again, turned out; what is loaded after that is a change of settings. */
let loadCounted = false
function countLoad(status: 'done' | 'failed') {
  if (!loadCounted) trackEvent('mv-3d-load', { status, quality: quality.value })
  loadCounted = true
}

function onMessage(event: MessageEvent<Mv3dMessage>) {
  const message = event.data
  if (event.source !== iframe.value?.contentWindow || event.origin !== origin || message?.from !== '3dmv') return
  if (typeof message !== 'object') return
  if ('id' in message && message.id != null && message.id !== props.track.musicId) return
  if (message.type === 'ready') {
    sendRender()
    sendView()
    sync()
    load(quality.value)
  } else if (message.type === 'login') {
    clearWait()
    phase.value = 'login'
    void account.refresh(true)
  } else if (message.type === 'progress') {
    if (phase.value !== 'loading' && !switching.value) return
    watchProgress('resources', 45)
    lastStage.value = message.stage === 'download' ? '下载资源' : message.stage === 'assemble' ? '场景装配' : '着色器预编译'
    if (message.stage === 'download') {
      fraction.value = message.total ? message.done / message.total : 0
      progress.value = `正在下载 ${megabytes(message.done)} / ${megabytes(message.total)}`
    } else {
      fraction.value = null
      progress.value = message.stage === 'shaders' ? '正在准备着色器…' : '正在载入场景…'
    }
  } else if (message.type === 'loaded') {
    clearWait()
    countLoad('done')
    startup.value = settings.fps ? readMvTiming(message.startup) : null
    drawn = !!startup.value && startup.value.firstFrame !== null
    if (startup.value && !drawn) watchProgress('drawing', 15)
    phase.value = 'ready'
    switching.value = false
    quality.value = message.quality
    extraBytes.value = message.extraBytes
    cast.value = message.cast ?? []
    leads.value = message.leads ?? []
    hasAnother.value = message.another ?? false
    if (camera.value === 'follow' && !canFollow.value) camera.value = 'original'
    unfilled.value = message.unfilled ?? []
    undressed.value = message.undressed ?? []
    sync()
  } else if (message.type === 'stats') {
    if (phase.value !== 'ready' || switching.value || !settings.fps) return
    fps.value = Math.round(message.fps)
    const timing = readMvTiming(message.startup)
    if (timing) startup.value = timing
    if (message.fps > 0 && (!timing || timing.firstFrame !== null)) {
      drawn = true
      clearWait()
    }
  } else if (message.type === 'error' && message.id === null && phase.value === 'ready') {
    // Old players can only report a process-wide error. Give transient errors a
    // chance to recover. A late stats message cancels the non-blocking prompt.
    if (!drawn && !waitTimer && !delayed.value) watchProgress('drawing', 8)
  } else if (message.type === 'error' && (message.id !== null || phase.value === 'loading')) {
    clearWait()
    countLoad('failed')
    panel.value = null
    startup.value = settings.fps ? readMvTiming(message.startup) : null
    if (startup.value) lastStage.value = startup.value.phase
    phase.value = 'error'
    switching.value = false
  }
}

// Loading counts: it is what keeps the device busiest.
watch([() => props.track, phase], () => { player.stage = phase.value === 'loading' || phase.value === 'ready' ? props.track : null }, { immediate: true })
onBeforeUnmount(() => { player.stage = null })

// ----- who performs, and in what -----

const cast = ref<OutfitRole[]>([])
/** Who can be followed or left alone on stage. */
const leads = shallowRef<OutfitRole[]>([])
const hasAnother = ref(false)
const singer = computed(() => soloSinger(leads.value, props.track.singers))
// Another rendition, sung by someone else.
watch(singer, (value) => { if (solo.value?.closeUp && !(value && sameRole(value, solo.value))) solo.value = null })
const unfilled = ref<OutfitRole[]>([])
const undressed = ref<OutfitRole[]>([])
/** One at a time, in the same place. */
const panel = ref<'cast' | 'settings' | null>(null)
const castOpen = computed(() => panel.value === 'cast')
function togglePanel(name: 'cast' | 'settings') {
  panel.value = panel.value === name ? null : name
}
/** Performers and clothes are chosen elsewhere, maybe in another tab: the picture follows, one change at a time. */
watch([staging, switching, phase], () => {
  if (phase.value !== 'ready' || switching.value) return
  const look = ({ recast, outfits }: typeof sent) => stagedLook(cast.value, recast, outfits)
  const alone = staging.value.solo !== sent.solo
  if (!alone && look(staging.value) === look(sent)) return
  switching.value = true
  if (alone) trackEvent('mv-3d-solo', { kind: !solo.value ? 'all' : solo.value.closeUp ? 'solo' : 'single' })
  else trackEvent('mv-3d-cast')
  load(quality.value)
})

const frameKey = ref(0)
function retry(lower = temporaryLow.value) {
  drawn = false
  watchProgress('connection', 15)
  temporaryLow.value = lower
  switching.value = false
  startup.value = null
  lastStage.value = '资源准备'
  fraction.value = 0
  fps.value = null
  progress.value = '正在准备…'
  loadCounted = false
  phase.value = 'loading'
  quality.value = 'light'
  frameKey.value++
}

function login() {
  rememberMv3d(props.track.musicId)
  account.login(true)
}

/** Signed in from another tab meanwhile: no need to press anything here. */
function onVisible() {
  if (phase.value === 'login' && document.visibilityState === 'visible') retry()
}

function toggleQuality() {
  if (switching.value) return
  switching.value = true
  const next = quality.value === 'full' ? 'light' : 'full'
  load(next)
  trackEvent('mv-3d-quality', { quality: next })
}
const canSwitch = computed(() => phase.value === 'ready' && (quality.value === 'full' || extraBytes.value > 0))
const qualityTitle = computed(() => (quality.value === 'full' ? '换回标准画质' : `贴图和模型更清晰，需再下载 ${megabytes(extraBytes.value)}`))

// ----- camera -----

const camera = ref<Mv3dCamera>('original')
const inset = ref(false)
/** Who is followed; the first one until somebody is chosen. */
const followed = shallowRef<OutfitRole | null>(null)
const target = computed(() => leads.value.find((role) => followed.value && sameRole(role, followed.value)) ?? leads.value[0] ?? null)
/** Alone on stage they are what the original camera shows anyway. */
const canFollow = computed(() => leads.value.length > 0 && !solo.value)
const cameras = computed(() => MV3D_CAMERAS.filter(({ value }) => value !== 'follow' || leads.value.length > 0))
const performerOf = (role: OutfitRole) => staging.value.recast.find(({ from }) => sameRole(from, role))?.to ?? role
watch(solo, (value) => { if (value && camera.value === 'follow') camera.value = 'original' })

function sendView() {
  send({ type: 'view', camera: camera.value, inset: inset.value, target: target.value, another: settings.another })
}
watch([camera, inset, target, () => settings.another], sendView)
function setCamera(value: Mv3dCamera) {
  if (camera.value === value) return
  camera.value = value
  trackEvent('mv-3d-camera', { camera: value })
}
function toggleAnother() {
  settings.another = !settings.another
  if (settings.another) trackEvent('mv-3d-another')
}
const steered = computed(() => (phase.value === 'ready' && (camera.value === 'free' || camera.value === 'front') ? camera.value : null))
const aimHint = computed(() => {
  if (camera.value === 'front') return touch ? '在画面上上下拖动，前进、后退' : '在画面上上下拖动，或按 W、S，前进、后退'
  return touch ? '左半边拖动是移动，右半边拖动转镜头；双指平移、捏合前后' : '拖动转镜头，右键拖动平移，滚轮前后；WASD 移动，Q、E 升降，Shift 加速'
})
const steering = useMv3dSteering({
  mode: () => steered.value,
  turned: () => turned.value,
  picture: () => frame.value,
  send: (steer) => send({ type: 'steer', ...steer }),
})
const stickStyle = computed(() => {
  const stick = steering.stick.value
  return stick && { left: `${stick.at[0]}px`, top: `${stick.at[1]}px`, '--reach': `${STICK_REACH_PX}px`, '--x': stick.knob[0], '--y': stick.knob[1] }
})

// ----- how it is drawn -----

const fps = ref<number | null>(null)
function sendRender() {
  send({ type: 'render', height: renderHeight.value, stats: settings.fps, uncapped: settings.uncapped })
}
watch([renderHeight, () => settings.fps, () => settings.uncapped], () => {
  fps.value = null
  if (!settings.fps) {
    // A first-frame confirmation will no longer be sent. Keep any separate
    // handshake or download watchdog alive.
    if (phase.value === 'ready' && !switching.value && startup.value?.firstFrame === null) clearWait()
    startup.value = null
  }
  sendRender()
})

/** Safari halves the frame rate of a frame nobody has touched, and touches stay with the page: so the page, which runs at full rate, tells it when to draw. */
const halved = 'GestureEvent' in window
let tickFrame = 0
function tick(time: number) {
  send({ type: 'tick', at: performance.timeOrigin + time })
  tickFrame = requestAnimationFrame(tick)
}
watch([phase, playing], () => {
  cancelAnimationFrame(tickFrame)
  if (halved && phase.value === 'ready' && playing.value) tickFrame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => cancelAnimationFrame(tickFrame))
function setHeight(height: Mv3dHeight) {
  temporaryLow.value = false
  if (settings.height === height) return
  settings.height = height
  trackEvent('mv-3d-resolution', { height })
}
const resolutionLabel = computed(() => MV3D_RESOLUTIONS.find((item) => item.value === renderHeight.value)?.label)

// ----- lyrics -----

/** Reading aids and size are those of the 2D MV's subtitles. */
const { settings: subtitles } = useMvSettings()
const {
  timedLyrics, hasTranslation, hasRomaji, hasRuby, showPerformers, note, state: lyricsState,
} = useVocalLyrics(() => (settings.lyrics ? props.track : null))
const extra = computed<SubtitleExtra>(() => {
  if (subtitles.extra === 'translation' && !hasTranslation.value) return 'none'
  if (subtitles.extra === 'romaji' && !hasRomaji.value) return 'none'
  return subtitles.extra
})
const lyricsScale = computed(() => SUBTITLE_SIZES.find((size) => size.value === subtitles.size)?.scale ?? 1)
const lyricsNote = computed(() => {
  if (!settings.lyrics || timedLyrics.value) return ''
  return lyricsState.value === 'loading' ? '加载中' : lyricsState.value === 'failed' ? '加载失败' : '暂无'
})
/** While playing they go by the clock below: no need to draw everything here again with each tick. */
const subtitleTime = computed(() => (props.active && !playing.value ? player.currentTime : props.track.trimStart))
const lyricsTime = () => (props.active ? player.sampleTime() : props.track.trimStart)
function toggleLyrics() {
  settings.lyrics = !settings.lyrics
  if (settings.lyrics) trackEvent('mv-3d-lyrics')
}

// ----- full screen -----

const canFullscreen = !!document.fullscreenEnabled
const isFullscreen = ref(false)
/** Where the browser has no full screen for a page element (iPhone): the player fills the window by CSS alone, since moving a frame in the page would reload it. */
const expanded = ref(false)
const full = computed(() => isFullscreen.value || expanded.value)
let overflowBefore = ''

const touch = matchMedia('(pointer: coarse)').matches
const phone = touch && Math.min(screen.width, screen.height) < 600
/** The screen is asked to go landscape; whether it does shows only a moment later. */
const locking = ref(false)
const LOCK_SETTLE_MS = 600
const upright = matchMedia('(orientation: portrait)')
const portrait = ref(upright.matches)
function onOrientation() {
  portrait.value = upright.matches
}
/** On a phone held upright that cannot be told to go landscape (iPhone), the player itself lies on its side. */
const turned = computed(() => full.value && phone && portrait.value && !locking.value)

async function lockLandscape() {
  const orientation = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined
  if (!orientation?.lock) return
  await orientation.lock('landscape')
  await new Promise((resolve) => { setTimeout(resolve, LOCK_SETTLE_MS) })
}

function onFullscreenChange() {
  isFullscreen.value = !!document.fullscreenElement && document.fullscreenElement === root.value
}

async function toggleFullscreen() {
  if (!canFullscreen) {
    expanded.value = !expanded.value
    return
  }
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    locking.value = touch
    await root.value?.requestFullscreen({ navigationUI: 'hide' })
    if (touch) await lockLandscape()
  } catch {
    // Refused (no user gesture, or not allowed here): stay as is.
  } finally {
    locking.value = false
  }
}

watch(expanded, (value) => {
  if (value) {
    overflowBefore = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
  } else {
    document.documentElement.style.overflow = overflowBefore
  }
})

// ----- controls -----

const chromeShown = ref(true)
const narrow = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | undefined
let clickTimer: ReturnType<typeof setTimeout> | undefined
let lastPointer = 'mouse'

function wake() {
  chromeShown.value = true
  clearTimeout(hideTimer)
  if (full.value && playing.value && !panel.value) hideTimer = setTimeout(() => { chromeShown.value = false }, HIDE_CHROME_MS)
}
watch([playing, full, panel], wake)

/** A finger keeps the controls while it is on them; whether a tap brings them back is up to the tap. */
function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'mouse' || chromeShown.value) wake()
}

/** How far the controls reach into the picture in full screen: the lyrics keep clear of them. */
const body = ref<HTMLElement>()
const frame = ref<HTMLElement>()
const bar = ref<HTMLElement>()
const lift = ref(0)
/** The panels stand on the controls, which may take more than one line. */
const barHeight = ref(0)
/** The top of the controls is only a shade. */
const BAR_SHADE_PX = 24
function measureLift() {
  barHeight.value = bar.value?.offsetHeight ?? 0
  if (!full.value || !chromeShown.value || !frame.value || !bar.value) {
    lift.value = 0
    return
  }
  const picture = frame.value.getBoundingClientRect()
  const controls = bar.value.getBoundingClientRect()
  // On its side, the bottom of the picture is at the left of the screen.
  const reach = turned.value ? controls.right - picture.left : picture.bottom - controls.top
  lift.value = Math.max(0, reach - BAR_SHADE_PX)
}
watch([full, chromeShown, turned], () => { void nextTick(measureLift) })

/** Keys let go of elsewhere are not heard here. */
function onFocusout(event: FocusEvent) {
  if (!root.value?.contains(event.relatedTarget as Node | null)) steering.releaseKeys()
}

function onStagePointerdown(event: PointerEvent) {
  lastPointer = event.pointerType
  steering.onPointerdown(event)
}

/** Click plays or pauses, double click toggles full screen; in full screen a tap shows or hides the controls. */
function onStageClick() {
  if (steering.dragged()) return
  if (full.value && lastPointer !== 'mouse') {
    if (chromeShown.value) {
      clearTimeout(hideTimer)
      chromeShown.value = false
    } else {
      wake()
    }
    return
  }
  if (lastPointer !== 'mouse') {
    togglePlay()
    return
  }
  clearTimeout(clickTimer)
  clickTimer = setTimeout(togglePlay, 220)
}

function onStageDoubleClick() {
  if (lastPointer !== 'mouse' || steering.dragged()) return
  clearTimeout(clickTimer)
  void toggleFullscreen()
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null
  const plain = !event.ctrlKey && !event.metaKey && !event.altKey
  wake()
  if (!target?.closest('input, select') && steering.onKey(event, true)) event.preventDefault()
  else if (event.key === 'Escape' && expanded.value) {
    expanded.value = false
    event.stopPropagation()
  } else if ((event.key === ' ' || event.key === 'k') && plain && !target?.closest('button, input')) {
    event.preventDefault()
    event.stopPropagation()
    togglePlay()
  } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !target?.closest('input, [role="slider"]') && props.active) {
    event.preventDefault()
    player.skip(event.key === 'ArrowLeft' ? -5 : 5)
  } else if (event.key === 'f' && plain) {
    void toggleFullscreen()
  }
}

let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  watchProgress('connection', 15)
  window.addEventListener('message', onMessage)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  document.addEventListener('visibilitychange', onVisible)
  upright.addEventListener('change', onOrientation)
  resizeObserver = new ResizeObserver(() => {
    narrow.value = (body.value?.clientWidth || NARROW_PX) < NARROW_PX
    measureLift()
  })
  for (const box of [body.value, frame.value, bar.value]) if (box) resizeObserver.observe(box)
})
onBeforeUnmount(() => {
  clearWait()
  clearInterval(syncTimer)
  clearTimeout(hideTimer)
  clearTimeout(clickTimer)
  resizeObserver?.disconnect()
  window.removeEventListener('message', onMessage)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  upright.removeEventListener('change', onOrientation)
  document.removeEventListener('visibilitychange', onVisible)
  if (document.fullscreenElement && document.fullscreenElement === root.value) void document.exitFullscreen().catch(() => {})
  if (expanded.value) document.documentElement.style.overflow = overflowBefore
})
</script>

<template>
  <div
    ref="root"
    class="mv3"
    :class="{ 'mv3--full': full, 'mv3--expanded': expanded, 'mv3--turned': turned, 'mv3--idle': full && !chromeShown, 'mv3--narrow': narrow }"
    tabindex="0"
    role="region"
    aria-label="3D MV"
    @keydown="onKeydown"
    @keyup="steering.onKey($event, false)"
    @focusout="onFocusout"
    @pointermove="onPointerMove"
  >
    <!-- What turns on a phone: the browser does not let the element in full screen be turned itself. -->
    <div ref="body" class="mv3-body" :style="{ '--bar-height': `${barHeight}px` }">
      <div
        class="mv3-stage"
        :class="{ 'mv3-stage--free': steered }"
        @pointerdown="onStagePointerdown"
        @pointermove="steering.onPointermove"
        @pointerup="steering.onPointerup"
        @pointercancel="steering.onPointerup"
        @wheel="steering.onWheel"
        @contextmenu="steered && $event.preventDefault()"
        @click="onStageClick"
        @dblclick="onStageDoubleClick"
      >
        <div ref="frame" class="mv3-frame">
          <iframe
            ref="iframe"
            :key="frameKey"
            class="mv3-picture"
            :class="{ shown: phase === 'ready' }"
            :src="MV3D_PLAYER_URL"
            title="3D MV"
            tabindex="-1"
          ></iframe>

          <div v-if="phase !== 'ready'" class="mv3-poster">
            <img class="mv3-glow" :src="cover" alt="" aria-hidden="true" />
            <template v-if="phase === 'loading'">
              <p class="mv3-note" role="status"><Loader2 v-if="fraction === null" class="h-4 w-4 animate-spin" /> {{ progress }}</p>
              <div class="mv3-meter" aria-hidden="true"><i :style="{ width: `${(fraction ?? 1) * 100}%` }"></i></div>
            </template>
            <template v-else-if="phase === 'login'">
              <p class="mv3-note">登录已过期，重新登录后可以继续看</p>
              <button class="mv3-chip" @click.stop="login"><LogIn class="h-3.5 w-3.5" /> 重新登录</button>
            </template>
            <template v-else>
              <p class="mv3-note">3D MV 载入失败 · 最后阶段为{{ lastStage }}</p>
            </template>
            <p v-if="phase === 'loading' && delayed" role="status" class="mv3-note">
              {{ delayed === 'connection' ? '播放器尚未响应' : '暂未收到新进度' }}，可继续等候或重试
            </p>
            <div v-if="phase === 'error' || (phase === 'loading' && delayed)" class="mv3-retries">
              <button class="mv3-chip" @click.stop="retry()"><RotateCw class="h-3.5 w-3.5" /> 重试</button>
              <button v-if="renderHeight > 720" class="mv3-chip" @click.stop="retry(true)">本次用 720p 重试</button>
            </div>
          </div>
          <div v-else-if="delayed" class="mv3-retries mv3-delayed" role="status" @pointerdown.stop @click.stop>
            <span>{{ delayed === 'drawing' ? '还没看到画面？' : '暂未收到新进度' }}</span>
            <button class="mv3-chip" @click.stop="retry()">重试</button>
            <button class="mv3-chip" @click.stop="clearWait">继续等候</button>
          </div>

          <div v-if="phase === 'ready' && timedLyrics" class="mv3-lyrics">
            <MvSubtitles
              :lyrics="timedLyrics"
              mode="lyrics"
              fill
              :extra="extra"
              :ruby="subtitles.ruby"
              :singer-colors="subtitles.singerColors"
              :show-performers="showPerformers"
              :trim-start="track.trimStart"
              :current-time="subtitleTime"
              :playing="playing"
              :clock="lyricsTime"
              :style="{ '--mvs-scale': lyricsScale, '--mvs-lift': `${lift}px` }"
            />
          </div>

          <p v-if="switching" class="mv3-badge" role="status">{{ progress }}</p>
          <p v-if="settings.fps && phase === 'ready'" class="mv3-badge mv3-fps">{{ resolutionLabel }} · {{ fps ?? '--' }} FPS</p>

          <Transition name="mv3-stick">
            <div v-if="stickStyle" class="mv3-stick" :class="{ 'mv3-stick--rail': camera === 'front' }" :style="stickStyle" aria-hidden="true"><i></i></div>
          </Transition>

          <Transition name="mv3-fade">
            <button v-if="phase === 'ready' && !playing && (!full || chromeShown)" class="mv3-bigplay" aria-label="播放" @click.stop="togglePlay">
              <Play class="ml-1 h-8 w-8" fill="currentColor" />
            </button>
          </Transition>
        </div>
      </div>

      <header v-if="full" class="mv3-top mv3-chrome">
        <p class="mv3-title"><ZhText :text="track.title" table="musics" path="title" layout="inline" /></p>
      </header>

      <Mv3dCastPanel
        v-if="castOpen && cast.length"
        v-model:solo="solo"
        class="mv3-panel"
        :leads="leads"
        :singer="singer"
        :music-id="track.musicId"
        :cast="cast"
        :unfilled="unfilled"
        :undressed="undressed"
        :busy="switching"
      />
      <section v-if="panel === 'settings'" class="mv3-panel mv3-settings" aria-label="画面设置">
        <div class="mv3-setting">
          <span class="mv3-label">分辨率</span>
          <div class="mv3-tabs" role="group" aria-label="分辨率">
            <button v-for="item in MV3D_RESOLUTIONS" :key="item.value" class="mv3-tab" :class="{ on: renderHeight === item.value }" :aria-pressed="renderHeight === item.value" @click="setHeight(item.value)">{{ item.label }}</button>
          </div>
          <p v-if="temporaryLow" class="mv3-hint">本次临时使用 720p。<button type="button" class="mv3-link" @click="temporaryLow = false">恢复到 {{ settings.height }}p</button></p>
          <p v-else class="mv3-hint">越高越清晰，也越吃显卡；画面卡顿时调低。不用重新下载。</p>
        </div>
        <div class="mv3-setting">
          <span class="mv3-label">帧率上限</span>
          <div class="mv3-tabs" role="group" aria-label="帧率上限">
            <button v-for="uncapped in [false, true]" :key="String(uncapped)" class="mv3-tab" :class="{ on: settings.uncapped === uncapped }" :aria-pressed="settings.uncapped === uncapped" @click="settings.uncapped = uncapped">{{ uncapped ? '跟随屏幕' : '60' }}</button>
          </div>
          <p class="mv3-hint">高刷新率的屏幕可以超过 60 帧，也更费电、更容易发热。</p>
        </div>
        <label class="mv3-setting mv3-switch">
          <span class="mv3-label">显示帧率</span>
          <input v-model="settings.fps" type="checkbox" class="toggle toggle-sm" />
        </label>
        <div v-if="settings.fps && startup" class="mv3-load-stats" aria-label="启动耗时">
          <b>{{ phase === 'error' ? '失败前累计' : startup.firstFrame === null ? '场景就绪' : '首次绘制' }} {{ startup.elapsed }} ms</b>
          <span>准备 {{ startup.prepare }} · 装配 {{ startup.scene }} · 着色器 {{ startup.shaders }} · 等首帧 {{ startup.firstFrame ?? '…' }}</span>
          <span>其中下载 {{ startup.download }} · 解码 {{ startup.decode }} ms，可能重叠</span>
        </div>
        <template v-if="settings.lyrics">
          <div class="mv3-setting">
            <span class="mv3-label">歌词下方</span>
            <div class="mv3-tabs" role="group" aria-label="歌词下方">
              <button
                v-for="item in SUBTITLE_EXTRAS"
                :key="item.value"
                class="mv3-tab"
                :class="{ on: extra === item.value }"
                :aria-pressed="extra === item.value"
                :disabled="(item.value === 'translation' && !hasTranslation) || (item.value === 'romaji' && !hasRomaji)"
                @click="subtitles.extra = item.value"
              >
                {{ item.label }}
              </button>
            </div>
          </div>
          <div class="mv3-setting">
            <span class="mv3-label">歌词字号</span>
            <div class="mv3-tabs" role="group" aria-label="歌词字号">
              <button v-for="item in SUBTITLE_SIZES" :key="item.value" class="mv3-tab" :class="{ on: subtitles.size === item.value }" :aria-pressed="subtitles.size === item.value" @click="subtitles.size = item.value">{{ item.label }}</button>
            </div>
          </div>
          <label v-if="showPerformers" class="mv3-setting mv3-switch">
            <span class="mv3-label">角色颜色</span>
            <input v-model="subtitles.singerColors" type="checkbox" class="toggle toggle-sm" />
          </label>
          <label v-if="hasRuby" class="mv3-setting mv3-switch">
            <span class="mv3-label">歌词注音</span>
            <input v-model="subtitles.ruby" type="checkbox" class="toggle toggle-sm" />
          </label>
        </template>
      </section>
      <div ref="bar" class="mv3-bar mv3-chrome">
        <LiveScrubber class="mv3-scrubber" :active="active" :turned="turned" />
        <div class="mv3-row">
          <div class="mv3-group">
            <button class="mv3-icon" :aria-label="playing ? '暂停' : '播放'" :title="playing ? '暂停 (空格)' : '播放 (空格)'" @click="togglePlay">
              <Loader2 v-if="playing && player.isBuffering" class="h-5 w-5 animate-spin" />
              <Pause v-else-if="playing" class="h-5 w-5" fill="currentColor" />
              <Play v-else class="ml-0.5 h-5 w-5" fill="currentColor" />
            </button>
            <div class="mv3-tabs" role="group" aria-label="机位">
              <button
                v-for="item in cameras"
                :key="item.value"
                class="mv3-tab"
                :class="{ on: camera === item.value }"
                :aria-pressed="camera === item.value"
                :disabled="item.value === 'follow' && !canFollow"
                @click="setCamera(item.value)"
              >
                {{ item.label }}
              </button>
            </div>
          </div>
          <button v-if="phone && !full" class="mv3-option mv3-landscape" title="横屏铺满屏幕，不用关掉手机的方向锁定" @click="toggleFullscreen">
            <Maximize class="h-4 w-4" /> 横屏全屏
          </button>
          <button v-else class="mv3-icon" :aria-label="full ? '退出全屏' : '全屏'" :title="full ? '退出全屏 (F)' : '全屏 (F)'" @click="toggleFullscreen">
            <Minimize v-if="full" class="h-5 w-5" />
            <Maximize v-else class="h-5 w-5" />
          </button>
        </div>
        <div v-if="camera === 'follow' && canFollow" class="mv3-aim" role="group" aria-label="跟随谁">
          <button
            v-for="role in leads"
            :key="roleKey(role)"
            class="mv3-face"
            :class="{ on: target && sameRole(role, target) }"
            :aria-pressed="!!target && sameRole(role, target)"
            :aria-label="nameOf(performerOf(role))"
            :title="nameOf(performerOf(role))"
            @click="followed = role"
          >
            <img :src="characterIconUrl(performerOf(role).characterId)" alt="" />
          </button>
        </div>
        <div v-else-if="camera === 'free' || camera === 'front'" class="mv3-aim">
          <button class="mv3-option" :title="camera === 'free' ? '回到原镜头现在的位置' : '回到原来的远近'" @click="send({ type: 'steer', reset: true })"><LocateFixed class="h-4 w-4" /> 复位</button>
          <p class="mv3-hint">{{ aimHint }}</p>
        </div>
        <!-- Every option says what it does; what is rarely wanted sits apart, away from the rest. -->
        <div class="mv3-options">
          <!-- In the top view there is nothing left to inset. -->
          <button
            class="mv3-option"
            :class="{ on: inset && camera !== 'top' }"
            :disabled="camera === 'top'"
            :aria-pressed="inset"
            title="在画面左上角同时显示俯视图，原镜头和正面都能用"
            @click="inset = !inset"
          >
            <PictureInPicture2 class="h-4 w-4" /> 俯视小窗
          </button>
          <button class="mv3-option" :class="{ on: settings.lyrics }" :aria-pressed="settings.lyrics" :title="settings.lyrics ? note || '关闭歌词' : '在画面下方显示歌词'" @click="toggleLyrics">
            <Captions class="h-4 w-4" /> 歌词<small v-if="lyricsNote" role="status">{{ lyricsNote }}</small>
          </button>
          <button
            v-if="hasAnother"
            class="mv3-option"
            :class="{ on: settings.another && camera === 'original' }"
            :disabled="camera !== 'original'"
            :aria-pressed="settings.another"
            title="在原镜头里插播这首歌的另一段演出"
            @click="toggleAnother"
          >
            <Clapperboard class="h-4 w-4" /> Another Cut
          </button>
          <button v-if="cast.length" class="mv3-option" :class="{ on: castOpen || !!solo }" :aria-expanded="castOpen" :title="leads.length > 1 || singer ? '换出场角色和衣装，或只留一个人在台上' : '换出场角色和他们的衣装'" @click="togglePanel('cast')">
            <UsersRound class="h-4 w-4" /> 角色衣装
          </button>
          <button class="mv3-option" :class="{ on: panel === 'settings' }" :aria-expanded="panel === 'settings'" title="分辨率、帧率显示和歌词样式" @click="togglePanel('settings')">
            <SlidersHorizontal class="h-4 w-4" /> 画面设置
          </button>
          <button v-if="canSwitch" class="mv3-option" :class="{ on: quality === 'full' }" :disabled="switching" :aria-pressed="quality === 'full'" :title="qualityTitle" @click="toggleQuality">
            <Loader2 v-if="switching" class="h-4 w-4 animate-spin" />
            <Sparkles v-else class="h-4 w-4" />
            原画质<small v-if="quality === 'light'">下载 {{ megabytes(extraBytes) }}</small>
          </button>
          <span class="mv3-aside">
            <button class="mv3-link" @click="terms.view()">用户协议</button>
            <button v-if="!full" class="mv3-link" title="收起 3D MV" @click="emit('close')">收起</button>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mv3 {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border-radius: 1rem;
  background: #000;
  box-shadow: 0 12px 40px -18px rgb(0 0 0 / 0.55);
  color: #fff;
  outline: none;
}

.mv3-body {
  --inset-top: env(safe-area-inset-top, 0px);
  --inset-right: env(safe-area-inset-right, 0px);
  --inset-bottom: env(safe-area-inset-bottom, 0px);
  --inset-left: env(safe-area-inset-left, 0px);
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.mv3:focus-visible {
  box-shadow: 0 0 0 2px var(--color-primary, #39c5ff), 0 12px 40px -18px rgb(0 0 0 / 0.55);
}

.mv3-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #000;
}

/* A finger on the picture moves the camera instead of scrolling the page. */
.mv3-stage--free {
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.mv3-stage--free:active {
  cursor: grabbing;
}

/* Comes up under the finger and goes with it. */
.mv3-stick {
  position: absolute;
  display: grid;
  width: calc(var(--reach) * 2 + 2rem);
  height: calc(var(--reach) * 2 + 2rem);
  border: 1px solid rgb(255 255 255 / 0.4);
  border-radius: 999px;
  background: rgb(0 0 0 / 0.28);
  place-items: center;
  pointer-events: none;
  transform: translate(-50%, -50%);
}

.mv3-stick--rail {
  width: 3.25rem;
}

.mv3-stick i {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.75);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.35);
  transform: translate(calc(var(--x) * var(--reach)), calc(var(--y) * var(--reach)));
}

.mv3-stick-leave-active {
  transition: opacity 0.2s ease;
}

.mv3-stick-leave-to {
  opacity: 0;
}

/* Clicks stay with the page, so its shortcuts keep working. */
.mv3-picture {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

.mv3-picture.shown {
  opacity: 1;
}

.mv3-poster {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  overflow: hidden;
  padding: 1rem;
  text-align: center;
}

.mv3-retries {
  position: relative;
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  justify-content: center;
}
.mv3-delayed {
  position: absolute;
  z-index: 1;
  inset: 8% 3% auto;
  margin-inline: auto;
  width: fit-content;
  align-items: center;
  padding: 0.4rem 0.65rem;
  border-radius: 0.8rem;
  background: rgb(0 0 0 / 0.78);
  color: white;
  font-size: 0.8rem;
}

.mv3-load-stats {
  display: grid;
  gap: 0.25rem;
  padding: 0.625rem;
  border-radius: 0.625rem;
  background: #82928f1a;
  font-size: 0.75rem;
  line-height: 1.55;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.mv3-glow {
  position: absolute;
  inset: -20%;
  width: 140%;
  max-width: none;
  height: 140%;
  object-fit: cover;
  opacity: 0.35;
  filter: blur(40px) saturate(1.3);
}

.mv3-note {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.mv3-meter {
  position: relative;
  width: min(16rem, 70%);
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.2);
}

.mv3-meter i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #fff;
  transition: width 0.2s ease;
}

.mv3-badge {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.6);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}

.mv3-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.18);
  font-size: 0.75rem;
  cursor: pointer;
}

.mv3-bigplay {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  width: 4rem;
  height: 4rem;
  place-items: center;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.5);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.2);
  backdrop-filter: blur(8px);
  cursor: pointer;
  transform: translate(-50%, -50%);
}

.mv3-bar {
  --scrubber-color: #fff;
  position: relative;
  padding: 0.25rem 0.625rem 0.375rem;
  background: rgb(255 255 255 / 0.06);
}

.mv3-scrubber {
  padding-inline: 0.25rem;
}

.mv3-row,
.mv3-group {
  display: flex;
  min-width: 0;
  align-items: center;
}

.mv3-row {
  justify-content: space-between;
  gap: 0.375rem;
}

.mv3-group {
  gap: 0.125rem;
}

.mv3-icon {
  display: grid;
  width: 2.25rem;
  height: 2.25rem;
  flex-shrink: 0;
  place-items: center;
  border-radius: 999px;
  cursor: pointer;
  transition: background-color 0.15s, opacity 0.15s;
}

.mv3-icon:hover:not(:disabled) {
  background: rgb(255 255 255 / 0.14);
}

.mv3-icon:disabled {
  opacity: 0.3;
  cursor: default;
}

.mv3-icon.on {
  background: rgb(255 255 255 / 0.2);
}

.mv3--narrow .mv3-icon {
  width: 2rem;
}

.mv3-tabs {
  display: flex;
  min-width: 0;
  gap: 0.125rem;
  margin-left: 0.25rem;
  padding: 0.1875rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.1);
}

.mv3-tab {
  padding: 0.35rem 0.7rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  opacity: 0.7;
  cursor: pointer;
}

.mv3--narrow .mv3-tabs {
  overflow-x: auto;
  scrollbar-width: none;
}

.mv3--narrow .mv3-tab {
  flex-shrink: 0;
  padding-inline: 0.4rem;
}

.mv3-tab:hover,
.mv3-tab.on {
  opacity: 1;
}

.mv3-tab.on {
  background: rgb(255 255 255 / 0.22);
}

.mv3-aim {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  overflow-x: auto;
  padding: 0.25rem 0.25rem 0;
}

.mv3-aim .mv3-option {
  flex-shrink: 0;
}

.mv3-face {
  width: 2.25rem;
  height: 2.25rem;
  flex-shrink: 0;
  padding: 0.125rem;
  border: 2px solid transparent;
  border-radius: 999px;
  opacity: 0.6;
  cursor: pointer;
}

.mv3-face img {
  width: 100%;
  height: 100%;
  border-radius: 999px;
}

.mv3-face:hover,
.mv3-face.on {
  opacity: 1;
}

.mv3-face.on {
  border-color: #fff;
}

.mv3-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.25rem 0.125rem;
}

.mv3-option {
  display: inline-flex;
  height: 2rem;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.7rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.1);
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.mv3-option small {
  font-size: 0.6875rem;
  font-weight: 400;
  opacity: 0.7;
}

.mv3-option:hover:not(:disabled) {
  background: rgb(255 255 255 / 0.2);
}

.mv3-option.on,
.mv3-option.on:hover {
  background: #fff;
  color: #16181d;
}

.mv3-option:disabled {
  opacity: 0.35;
  cursor: default;
}

.mv3--narrow .mv3-option {
  padding-inline: 0.55rem;
}

.mv3--narrow .mv3-options svg:not(.animate-spin) {
  display: none;
}

.mv3-aside {
  display: flex;
  margin-left: auto;
  gap: 0.25rem;
}

/* Shown again outside full screen; here it would take a line of its own. */
.mv3--full.mv3--narrow .mv3-aside {
  display: none;
}

.mv3-link {
  height: 2rem;
  padding: 0 0.6rem;
  font-size: 0.75rem;
  white-space: nowrap;
  opacity: 0.65;
  cursor: pointer;
}

.mv3-link:hover {
  opacity: 1;
}

.mv3-panel {
  order: 1;
}

.mv3-settings {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  overflow-y: auto;
  padding: 0.875rem;
  background: #16181d;
}

.mv3-setting {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 0.75rem;
}

.mv3-label {
  min-width: 4rem;
  font-size: 0.75rem;
  font-weight: 600;
}

.mv3-setting .mv3-tabs {
  margin-left: 0;
}

.mv3-tab:disabled {
  opacity: 0.3;
  cursor: default;
}

.mv3-switch {
  cursor: pointer;
}

/* The panel is dark in either theme. */
.mv3-switch .toggle {
  --input-color: rgb(255 255 255 / 0.5);
  background-color: transparent;
}

.mv3-switch .toggle:checked {
  --input-color: #16181d;
  background-color: #fff;
}

.mv3-hint {
  width: 100%;
  font-size: 0.6875rem;
  opacity: 0.6;
}

/* Its sizes follow the picture. */
.mv3-lyrics {
  position: absolute;
  inset: 0;
  container-type: size;
  pointer-events: none;
}

.mv3-fps {
  right: 0.75rem;
  left: auto;
}

/* Below the title. */
.mv3--full .mv3-fps {
  top: calc(3rem + var(--inset-top));
}

.mv3--full .mv3-panel {
  position: absolute;
  z-index: 3;
  right: calc(1rem + var(--inset-right));
  bottom: var(--bar-height);
  width: min(30rem, calc(100% - 2rem));
  max-height: calc(100% - var(--bar-height) - 0.75rem);
  border-radius: 0.75rem;
  box-shadow: 0 12px 40px rgb(0 0 0 / 0.5);
}

/* ----- full screen ----- */

.mv3--full {
  border-radius: 0;
  box-shadow: none;
}

.mv3--expanded {
  position: fixed;
  z-index: 80;
  inset: 0;
}

.mv3--full .mv3-body {
  position: absolute;
  inset: 0;
}

/* A quarter turn clockwise about its top left corner, which goes to the top right of the screen. */
.mv3--turned {
  container-type: size;
}

.mv3--turned .mv3-body {
  --inset-top: env(safe-area-inset-right, 0px);
  --inset-right: env(safe-area-inset-bottom, 0px);
  --inset-bottom: env(safe-area-inset-left, 0px);
  --inset-left: env(safe-area-inset-top, 0px);
  inset: 0 auto auto 100%;
  width: 100cqh;
  height: 100cqw;
  transform: rotate(90deg);
  transform-origin: 0 0;
}

/* The terms open upright: leave them for outside full screen. */
.mv3--turned .mv3-aside {
  display: none;
}

.mv3--full .mv3-stage {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  container-type: size;
}

.mv3--full .mv3-frame {
  width: min(100cqw, 100cqh * 16 / 9);
}

.mv3--idle {
  cursor: none;
}

.mv3--full .mv3-chrome {
  position: absolute;
  z-index: 2;
  right: 0;
  left: 0;
  transition: opacity 0.3s ease;
}

.mv3--idle .mv3-chrome {
  opacity: 0;
  pointer-events: none;
}

.mv3-top {
  top: 0;
  padding: calc(0.75rem + var(--inset-top)) calc(1rem + var(--inset-right)) 1.5rem calc(1rem + var(--inset-left));
  background: linear-gradient(rgb(0 0 0 / 0.7), transparent);
}

.mv3-title {
  overflow: hidden;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mv3--full .mv3-bar {
  bottom: 0;
  padding: 2rem calc(1rem + var(--inset-right)) calc(0.5rem + var(--inset-bottom)) calc(1rem + var(--inset-left));
  background: linear-gradient(transparent, rgb(0 0 0 / 0.78));
}

.mv3-fade-enter-active,
.mv3-fade-leave-active {
  transition: opacity 0.2s ease;
}

.mv3-fade-enter-from,
.mv3-fade-leave-to {
  opacity: 0;
}
</style>
