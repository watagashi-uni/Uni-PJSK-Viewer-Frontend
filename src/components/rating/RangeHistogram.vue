<script setup lang="ts">
import { computed } from 'vue'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER, difficultyStyle } from '@/utils/difficulty'
import type { Histogram } from '@/utils/ratingLibrary'

/** 定数分布和范围选择。一格 0.1，按难度分色叠起来；两个滑块选范围 */
const props = defineProps<{ data: Histogram; difficulties: readonly string[] }>()
const min = defineModel<number | null>('min', { required: true })
const max = defineModel<number | null>('max', { required: true })

const order = computed(() => DIFFICULTY_ORDER.filter(difficulty => props.difficulties.includes(difficulty)))
const count = computed(() => Math.max(1, props.data.high - props.data.low + 1))
const clamp = (at: number) => Math.min(props.data.high, Math.max(props.data.low, at))
const from = computed(() => min.value === null ? props.data.low : clamp(Math.round(min.value * 10)))
const to = computed(() => max.value === null ? props.data.high : clamp(Math.round(max.value * 10)))

const bins = computed(() => {
  const rows = Array.from({ length: count.value }, (_, i) => props.data.bins.get(props.data.low + i))
  const totals = rows.map(row => row ? [...row.values()].reduce((sum, n) => sum + n, 0) : 0)
  const top = Math.max(1, ...totals)
  return rows.map((row, i) => ({
    at: props.data.low + i,
    total: totals[i]!,
    parts: row ? order.value.flatMap(difficulty => row.get(difficulty) ? [{ difficulty, height: row.get(difficulty)! / top * 100 }] : []) : [],
  }))
})
/** 整数的刻度，太挤时隔几个写一个 */
const marks = computed(() => {
  const first = Math.ceil(props.data.low / 10)
  const last = Math.floor(props.data.high / 10)
  const step = Math.max(1, Math.ceil((last - first) / 12))
  const out: { whole: number; left: number }[] = []
  for (let whole = first; whole <= last; whole += step) out.push({ whole, left: (whole * 10 - props.data.low + 0.5) / count.value * 100 })
  return out
})

function move(event: Event, end: 'min' | 'max') {
  const input = event.target as HTMLInputElement
  const value = Number(input.value)
  if (end === 'min') {
    const at = Math.min(value, to.value)
    input.value = String(at)
    min.value = at <= props.data.low ? null : at / 10
  } else {
    const at = Math.max(value, from.value)
    input.value = String(at)
    max.value = at >= props.data.high ? null : at / 10
  }
}
const text = (at: number) => (at / 10).toFixed(1)
</script>

<template>
  <div class="histo" :style="{ '--half': `${50 / count}%`, '--from': `${(from - data.low) / count * 100}%`, '--to': `${(to - data.low + 1) / count * 100}%` }">
    <div class="mb-1 flex flex-wrap items-baseline justify-between gap-x-4 text-xs text-base-content/70">
      <span>拟合定数 <b class="num text-sm text-base-content">{{ text(from) }} – {{ text(to) }}</b></span>
      <span class="flex flex-wrap gap-x-3">
        <span v-for="difficulty in order" :key="difficulty" class="inline-flex items-center gap-1"><i class="histo__key" :style="{ background: difficultyStyle(difficulty).background }"></i>{{ DIFFICULTY_LABELS[difficulty] }}</span>
      </span>
    </div>
    <div class="histo__bins" aria-hidden="true">
      <span v-for="bin in bins" :key="bin.at" :class="{ 'is-out': bin.at < from || bin.at > to }" :title="`${text(bin.at)}：${bin.total} 张`">
        <i v-for="part in bin.parts" :key="part.difficulty" :style="{ height: `${part.height}%`, background: difficultyStyle(part.difficulty).background }"></i>
      </span>
    </div>
    <div class="histo__handles">
      <input type="range" :min="data.low" :max="data.high" step="1" :value="from" aria-label="最低定数" :aria-valuetext="text(from)" :style="{ zIndex: from >= data.high - 1 ? 2 : 1 }" @input="move($event, 'min')" />
      <input type="range" :min="data.low" :max="data.high" step="1" :value="to" aria-label="最高定数" :aria-valuetext="text(to)" @input="move($event, 'max')" />
    </div>
    <div class="histo__marks num" aria-hidden="true"><span v-for="mark in marks" :key="mark.whole" :style="{ left: `${mark.left}%` }">{{ mark.whole }}</span></div>
  </div>
</template>

<style scoped>
.histo__key {
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 2px;
}

.histo__bins {
  display: flex;
  align-items: flex-end;
  height: 4rem;
}

.histo__bins > span {
  display: flex;
  flex: 1 1 0;
  flex-direction: column-reverse;
  min-width: 0;
  height: 100%;
  padding-inline: 0.5px;
  transition: opacity 0.15s ease;
}

.histo__bins i {
  display: block;
  flex: none;
}

.histo__bins i:last-child {
  border-radius: 2px 2px 0 0;
}

.histo__bins .is-out {
  opacity: 0.2;
}

/* 两个 range 叠在同一条轨道上，只有滑块能点到 */
.histo__handles {
  position: relative;
  height: 1.5rem;
}

.histo__handles::before,
.histo__handles::after {
  position: absolute;
  top: 0.625rem;
  right: 0;
  left: 0;
  height: 0.25rem;
  border-radius: 999px;
  background-color: var(--color-base-300);
  content: '';
}

.histo__handles::after {
  right: calc(100% - var(--to));
  left: var(--from);
  background-color: var(--color-primary);
}

.histo__handles input {
  position: absolute;
  z-index: 1;
  top: 0;
  left: calc(var(--half) - 0.75rem);
  width: calc(100% - 2 * var(--half) + 1.5rem);
  height: 1.5rem;
  margin: 0;
  appearance: none;
  background: none;
  pointer-events: none;
}

.histo__handles input::-webkit-slider-runnable-track {
  height: 1.5rem;
  background: none;
}

.histo__handles input::-moz-range-track {
  height: 1.5rem;
  background: none;
}

.histo__handles input::-webkit-slider-thumb {
  width: 1.5rem;
  height: 1.5rem;
  appearance: none;
  border: 4px solid var(--color-base-100);
  border-radius: 50%;
  background-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-base-300), 0 1px 4px rgb(0 0 0 / 0.25);
  pointer-events: auto;
  cursor: grab;
}

.histo__handles input::-moz-range-thumb {
  width: 1rem;
  height: 1rem;
  border: 4px solid var(--color-base-100);
  border-radius: 50%;
  background-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-base-300), 0 1px 4px rgb(0 0 0 / 0.25);
  pointer-events: auto;
  cursor: grab;
}

.histo__handles input:focus-visible {
  outline: none;
}

.histo__handles input:focus-visible::-webkit-slider-thumb {
  outline: 2px solid var(--color-primary);
}

.histo__handles input:focus-visible::-moz-range-thumb {
  outline: 2px solid var(--color-primary);
}

.histo__marks {
  position: relative;
  height: 1rem;
  color: color-mix(in oklab, var(--color-base-content) 60%, transparent);
  font-size: 0.6875rem;
  line-height: 1rem;
}

.histo__marks span {
  position: absolute;
  transform: translateX(-50%);
}
</style>
