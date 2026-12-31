<script setup lang="ts">
import { computed, ref } from 'vue'
import { timeText, type ChartDetail } from '@/utils/chartRating'
import type { ChartClock } from './ChartScroll.vue'

const props = defineProps<{ detail: ChartDetail; seconds: number; clock?: ChartClock; selection?: { from: number; to: number } | null }>()
/** 点曲线：跳到这一秒 */
const emit = defineEmits<{ seek: [time: number] }>()

const WIDTH = 720
const HEIGHT = 96
const length = computed(() => Math.max(1, props.seconds - props.detail.start))
const xOf = (time: number) => Math.min(1, Math.max(0, (time - props.detail.start) / length.value))
const line = computed(() => props.detail.curve.map((v, i, all) =>
  `${((i + 0.5) / all.length * WIDTH).toFixed(1)},${(HEIGHT - 2 - v * (HEIGHT - 12)).toFixed(1)}`))
const area = computed(() => `0,${HEIGHT} ${line.value.join(' ')} ${WIDTH},${HEIGHT}`)
/** 难段只有 2 秒，画得至少看得见 */
const windows = computed(() => props.detail.windows.map((w, i) => ({
  ...w, index: i + 1, left: Math.min(0.985, xOf(w.time)) * 100, width: Math.max(1.5, 2 / length.value * 100),
})))

const hover = ref<number | null>(null)
function shareOf(event: MouseEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))
}
function move(event: PointerEvent) {
  const share = shareOf(event)
  hover.value = Math.min(props.detail.curve.length - 1, Math.floor(share * props.detail.curve.length))
}
const hovered = computed(() => {
  if (hover.value === null) return null
  const share = (hover.value + 0.5) / props.detail.curve.length
  return { left: share * 100, time: timeText(props.detail.start + share * length.value), value: Math.round(props.detail.curve[hover.value]! * 100) }
})
const ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map(share => timeText(props.detail.start + share * length.value)))
</script>

<template>
  <div>
    <div class="curve" @pointermove="move" @pointerdown="move" @pointerleave="hover = null" @click="emit('seek', detail.start + shareOf($event) * length)">
      <span v-if="selection" class="curve__selection" :style="{ left: xOf(selection.from) * 100 + '%', width: (xOf(selection.to) - xOf(selection.from)) * 100 + '%' }"></span>
      <span v-for="w in windows" :key="w.index" class="curve__window" :style="{ left: `${w.left}%`, width: `${w.width}%` }">
        <i>{{ w.index }}</i>
      </span>
      <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" preserveAspectRatio="none" role="img" aria-label="整首的负荷曲线">
        <polygon :points="area" class="curve__area" />
        <polyline :points="line.join(' ')" class="curve__line" vector-effect="non-scaling-stroke" />
      </svg>
      <span v-if="clock" class="curve__now" :style="{ left: `${xOf(clock.time.value) * 100}%` }"></span>
      <template v-if="hovered">
        <span class="curve__cross" :style="{ left: `${hovered.left}%` }"></span>
        <span class="curve__tip num" :style="{ left: `clamp(3rem, ${hovered.left}%, calc(100% - 3rem))` }">{{ hovered.time }} · {{ hovered.value }}%</span>
      </template>
    </div>
    <div class="curve__axis num"><span v-for="(tick, i) in ticks" :key="i">{{ tick }}</span></div>
    <div class="mt-1 flex min-h-8 items-center gap-3 text-xs text-base-content/70">
      <span>选段起点</span>
      <input
        type="range" class="range range-primary range-xs min-w-0 flex-1" aria-label="按秒选择难段"
        :min="0" :max="Math.max(0, seconds - 2)" :value="selection?.from ?? 0" step="1"
        :aria-valuetext="timeText(selection?.from ?? 0)"
        @input="emit('seek', Number(($event.target as HTMLInputElement).value))"
      />
      <span class="num">{{ timeText(selection?.from ?? 0) }}</span>
    </div>
  </div>
</template>

<style scoped>
.curve__selection {
  position: absolute;
  inset-block: 0;
  pointer-events: none;
  background: color-mix(in srgb, var(--color-primary) 22%, transparent);
  border-inline: 1px solid var(--color-primary);
}

.curve {
  position: relative;
  height: 6rem;
  margin-top: 1.25rem;
  border-bottom: 1px solid var(--color-base-300);
  cursor: pointer;
}

.curve__now {
  position: absolute;
  inset-block: -0.25rem 0;
  width: 2px;
  margin-left: -1px;
  border-radius: 1px;
  background-color: var(--color-base-content);
  pointer-events: none;
}

.curve svg {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}

.curve__area {
  fill: color-mix(in oklab, var(--color-primary) 16%, transparent);
}

.curve__line {
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 2;
  stroke-linejoin: round;
}

.curve__window {
  position: absolute;
  inset-block: 0;
  background-color: color-mix(in oklab, var(--color-warning) 34%, transparent);
}

.curve__window i {
  position: absolute;
  top: -1.125rem;
  left: 50%;
  color: color-mix(in oklab, var(--color-base-content) 75%, transparent);
  font-family: var(--font-display);
  font-size: 0.6875rem;
  font-style: normal;
  font-weight: 700;
  line-height: 1rem;
  transform: translateX(-50%);
}

.curve__cross {
  position: absolute;
  inset-block: 0;
  width: 1px;
  background-color: color-mix(in oklab, var(--color-base-content) 45%, transparent);
  pointer-events: none;
}

.curve__tip {
  position: absolute;
  top: 0.25rem;
  padding: 0.125rem 0.5rem;
  border: 1px solid var(--color-base-300);
  border-radius: 0.375rem;
  background-color: var(--color-base-100);
  font-size: 0.75rem;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}

.curve__axis {
  display: flex;
  justify-content: space-between;
  margin-top: 0.25rem;
  color: color-mix(in oklab, var(--color-base-content) 50%, transparent);
  font-size: 0.6875rem;
}
</style>
