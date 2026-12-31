<script lang="ts">
import { ref, type Ref } from 'vue'

/** 谱面走到第几秒。单独放一个对象里传，每次变化只重画用到它的地方 */
export interface ChartClock { readonly time: Ref<number>; set: (time: number) => void }
export function createChartClock(): ChartClock {
  const time = ref(0)
  return { time, set: (value) => { time.value = value } }
}

/** 从哪里读谱面、配哪首歌。自制谱没有歌，静音走 */
export interface ChartSource { key: string; load: () => Promise<unknown>; musicId: number | null }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { Pause, Play, Repeat } from 'lucide-vue-next'
import { usePlayerStore } from '@/stores/player'
import { timeText } from '@/utils/chartRating'
import { playbackAudioUrl } from '@/utils/derivedAssets'
import type { ChartStrip } from '@/vendor/sekai-sus2img'

/** 跟着音乐往下走的谱面图。底下的横线是现在的位置，色块是选中的那一段 */
const props = defineProps<{
  source: ChartSource
  clock: ChartClock
  /** 选中的一段，循环播放时在它前后各多放一点 */
  section: { from: number; to: number } | null
}>()

/** 一秒的高度、判定线离底边的距离 */
const PIXELS = 240
const LINE = 48
const LEAD = 1
const SPEEDS = [0.5, 0.75, 1]

const player = usePlayerStore()

const strips = shallowRef<(ChartStrip & { index: number })[]>([])
const status = ref<'loading' | 'ready' | 'error'>('loading')
const length = computed(() => strips.value[strips.value.length - 1]?.end ?? 0)
/** 正在画面附近的几段；图片用到时才生成 */
const near = shallowRef<{ index: number; url: string; bottom: number; height: number }[]>([])
const urls = new Map<number, string>()
const view = useTemplateRef<HTMLElement>('view')
const sheet = useTemplateRef<HTMLElement>('sheet')

let request = 0
async function load() {
  const current = ++request
  stop()
  release()
  status.value = 'loading'
  try {
    const [{ renderCustomScoreJsonToStrips }, scoreJson] = await Promise.all([
      import('@/vendor/sekai-sus2img'),
      props.source.load(),
    ])
    const rendered = await renderCustomScoreJsonToStrips({ scoreJson, pixel: PIXELS, skin: 'custom01', isOfficial: true })
    if (current !== request) return
    strips.value = rendered.map((strip, index) => ({ ...strip, index }))
    status.value = 'ready'
    show(time)
  } catch (e) {
    if (current !== request) return
    console.error('加载谱面失败:', e)
    status.value = 'error'
  }
}

function release() {
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
  near.value = []
  strips.value = []
}

// ----- 位置 -----

let time = 0
let reported = 0
/** 每帧只移动图层，不经过 Vue；曲线上的位置一秒更新十次 */
function show(at: number, exact = true) {
  time = Math.min(length.value || at, Math.max(0, at))
  if (sheet.value) sheet.value.style.transform = `translateY(${(time * PIXELS - LINE).toFixed(1)}px)`
  const now = performance.now()
  if (exact || now - reported > 100) {
    reported = now
    props.clock.set(time)
  }
  mountNear()
}

function mountNear() {
  const span = (view.value?.clientHeight ?? 600) / PIXELS
  const wanted = strips.value.filter(strip => strip.end > time - 1 && strip.start < time + span + 1.5)
  if (wanted.length === near.value.length && wanted.every((strip, i) => strip.index === near.value[i]!.index)) return
  near.value = wanted.map((strip) => {
    let url = urls.get(strip.index)
    if (!url) urls.set(strip.index, url = URL.createObjectURL(new Blob([strip.svg()], { type: 'image/svg+xml' })))
    return { index: strip.index, url, bottom: strip.start * PIXELS, height: strip.height }
  })
}

function seek(at: number) {
  show(at)
  if (silent) {
    media = time
    anchor = performance.now()
  } else if (audio && audio.readyState > 0) {
    audio.currentTime = trim + time
    media = -1
  }
}
defineExpose({ seek, stop })

/** 用鼠标上下拖谱面；手机上留给页面滚动，用下面的滑块 */
let drag: { y: number; time: number } | null = null
function grab(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  drag = { y: event.clientY, time }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function pull(event: PointerEvent) {
  if (drag) seek(drag.time + (event.clientY - drag.y) / PIXELS)
}

// ----- 播放 -----

const isPlaying = ref(false)
const isWaiting = ref(false)
const notice = ref('')
const speed = ref(1)
const loop = ref(false)
let audio: HTMLAudioElement | null = null
/** 没有歌，或歌下载不到：按时钟走 */
let silent = false
let audioOf = 0
let trim = 0
let frame = 0
let media = -1
let anchor = 0

/** currentTime 在有些浏览器上一跳一跳的，两次变化之间按时钟推算 */
function audioTime(element: HTMLAudioElement): number {
  const now = performance.now()
  if (element.currentTime !== media) {
    media = element.currentTime
    anchor = now
  }
  return media - trim + (element.paused || isWaiting.value ? 0 : Math.min(0.3, (now - anchor) / 1000) * element.playbackRate)
}

function tick() {
  frame = 0
  if (!isPlaying.value) return
  const at = silent ? media + (performance.now() - anchor) / 1000 * speed.value : audio ? audioTime(audio) : time
  const section = loop.value ? props.section : null
  if (section && at > section.to + LEAD) seek(Math.max(0, section.from - LEAD))
  else show(at, false)
  if (silent && time >= length.value) return stop()
  frame = requestAnimationFrame(tick)
}

function element(): HTMLAudioElement {
  if (audio) return audio
  const created = new Audio()
  created.preload = 'none'
  created.addEventListener('playing', () => { isWaiting.value = false; media = -1 })
  created.addEventListener('waiting', () => { isWaiting.value = true })
  created.addEventListener('pause', () => { isPlaying.value = false })
  created.addEventListener('ended', () => { isPlaying.value = false })
  return audio = created
}

function playSilently() {
  silent = true
  isPlaying.value = true
  isWaiting.value = false
  seek(time >= length.value ? 0 : time)
  if (!frame) frame = requestAnimationFrame(tick)
}

async function play() {
  notice.value = ''
  silent = false
  const { musicId } = props.source
  if (!musicId) return playSilently()
  // 播放器和这里不同时响
  player.pause()
  const target = element()
  isPlaying.value = true
  isWaiting.value = true
  try {
    if (audioOf !== musicId) {
      const track = await player.trackOf(musicId)
      if (!track) throw new Error('没有可以播放的版本')
      if (musicId !== props.source.musicId || !isPlaying.value) return
      audioOf = musicId
      trim = track.trimStart
      target.src = playbackAudioUrl(player.audioUrl(track))
      target.load()
      await new Promise<void>((resolve, reject) => {
        target.addEventListener('loadedmetadata', () => resolve(), { once: true })
        target.addEventListener('error', () => reject(new Error('歌曲下载失败')), { once: true })
      })
      if (!isPlaying.value) return
    }
    target.volume = player.volume
    target.muted = player.muted
    target.playbackRate = speed.value
    target.currentTime = trim + (time >= length.value ? 0 : time)
    media = -1
    await target.play()
    if (!frame) frame = requestAnimationFrame(tick)
  } catch (e) {
    const wanted = isPlaying.value
    isPlaying.value = false
    if ((e as Error)?.name === 'AbortError' || !wanted) return
    console.error('播放失败:', e)
    audioOf = 0
    notice.value = '歌曲加载失败，先静音播放'
    playSilently()
  }
}

function stop() {
  isPlaying.value = false
  isWaiting.value = false
  audio?.pause()
  if (frame) cancelAnimationFrame(frame)
  frame = 0
  props.clock.set(time)
}

watch(speed, (value) => {
  if (silent) seek(time)
  if (audio) audio.playbackRate = value
}, { flush: 'sync' })
watch(() => player.isPlaying, (value) => { if (value) stop() })
watch(() => props.source.key, load, { immediate: true })
onBeforeUnmount(() => {
  request++
  stop()
  release()
  if (audio) {
    audio.removeAttribute('src')
    audio.load()
  }
})
</script>

<template>
  <div class="scroll">
    <div ref="view" class="scroll__view" @pointerdown="grab" @pointermove="pull" @pointerup="drag = null" @pointercancel="drag = null">
      <div ref="sheet" class="scroll__sheet">
        <img v-for="strip in near" :key="strip.index" :src="strip.url" alt="" draggable="false" :style="{ bottom: `${strip.bottom}px`, height: `${strip.height}px` }" />
        <span v-if="section && strips.length" class="scroll__section" :style="{ bottom: `${section.from * PIXELS}px`, height: `${(section.to - section.from) * PIXELS}px` }"></span>
      </div>
      <span v-if="strips.length" class="scroll__line" :style="{ bottom: `${LINE}px` }"></span>
      <div v-if="status === 'loading'" class="scroll__state"><span class="loading loading-spinner"></span></div>
      <div v-else-if="status === 'error'" class="scroll__state"><p>谱面加载失败</p><button type="button" class="btn btn-sm" @click="load">重试</button></div>
    </div>
    <div class="scroll__bar">
      <button type="button" class="btn btn-primary btn-sm btn-circle" :disabled="status !== 'ready'" :aria-label="isPlaying ? '暂停' : '播放'" @click="isPlaying ? stop() : play()">
        <span v-if="isPlaying && isWaiting" class="loading loading-spinner loading-xs"></span>
        <Pause v-else-if="isPlaying" class="h-4 w-4" />
        <Play v-else class="h-4 w-4" />
      </button>
      <input type="range" class="range range-primary range-xs min-w-0 flex-1" min="0" :max="length || 1" step="0.05" :value="clock.time.value" :disabled="status !== 'ready'" aria-label="播放位置" :aria-valuetext="timeText(clock.time.value)" @input="seek(Number(($event.target as HTMLInputElement).value))" />
      <span class="num w-9 shrink-0 text-right text-xs">{{ timeText(clock.time.value) }}</span>
    </div>
    <div class="flex items-center justify-between gap-2">
      <div class="join" role="group" aria-label="播放速度">
        <button v-for="item in SPEEDS" :key="item" type="button" class="btn btn-xs join-item num" :class="{ 'btn-primary': speed === item }" :aria-pressed="speed === item" @click="speed = item">{{ item }}×</button>
      </div>
      <button type="button" class="btn btn-xs gap-1" :class="{ 'btn-primary': loop }" :aria-pressed="loop" :disabled="!section" @click="loop = !loop"><Repeat class="h-3 w-3" />循环这一段</button>
    </div>
    <p v-if="notice" class="text-xs text-base-content/70" role="status">{{ notice }}</p>
  </div>
</template>

<style scoped>
.scroll {
  display: grid;
  gap: 0.625rem;
  width: 17rem;
  max-width: 100%;
}

.scroll__view {
  position: relative;
  height: clamp(20rem, 58dvh, 34rem);
  overflow: hidden;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-field);
  background-color: #fff;
  cursor: grab;
  user-select: none;
}

.scroll__view:active {
  cursor: grabbing;
}

.scroll__sheet {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 272px;
  height: 0;
  margin-left: -136px;
  will-change: transform;
}

.scroll__sheet img {
  position: absolute;
  left: 0;
  width: 272px;
  max-width: none;
  pointer-events: none;
}

.scroll__section {
  position: absolute;
  inset-inline: 0;
  border-block: 2px solid var(--color-warning);
  background-color: color-mix(in oklab, var(--color-warning) 16%, transparent);
}

.scroll__line {
  position: absolute;
  inset-inline: 0;
  height: 2px;
  background-color: var(--color-primary);
}

.scroll__state {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  gap: 0.75rem;
  justify-items: center;
  background-color: var(--color-base-200);
  font-size: 0.875rem;
}

.scroll__bar {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}
</style>
