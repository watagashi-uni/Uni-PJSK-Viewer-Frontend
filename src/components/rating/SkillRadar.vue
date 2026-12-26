<script setup lang="ts">
import { computed, ref } from 'vue'

export interface RadarCorner {
  name: string
  /** 0 到 1，越靠外越高 */
  value: number
  text: string
  /** strong 用主题色，weak 用警示色，faint 是没有或看不准 */
  tone?: 'strong' | 'weak' | 'faint'
  hint?: string
}

const props = defineProps<{ corners: RadarCorner[]; label: string; middle?: string }>()

const SIZE = 132
/** 0 也离中心有一点距离，低的角连起来仍看得出形状 */
const CORE = 0.12
const active = ref<number | null>(null)

const at = (index: number, share: number, extra = 0) => {
  const turn = 2 * Math.PI * index / props.corners.length
  const reach = SIZE * (CORE + (1 - CORE) * Math.min(1, Math.max(0, share))) + extra
  return [reach * Math.sin(turn), -reach * Math.cos(turn)] as const
}
const ring = (share: number) => props.corners.map((_, i) => at(i, share).map(v => v.toFixed(1)).join(',')).join(' ')
const shape = computed(() => props.corners.map((corner, i) => at(i, corner.value).map(v => v.toFixed(1)).join(',')).join(' '))
const points = computed(() => props.corners.map((corner, i) => {
  const [x, y] = at(i, corner.value)
  const [lx, ly] = at(i, 1, 21)
  const [sx, sy] = at(i, 1)
  return { ...corner, x, y, lx: lx * 1.06, ly, sx, sy }
}))
const shown = computed(() => active.value === null ? null : props.corners[active.value])
</script>

<template>
  <figure class="radar" @pointerleave="active = null">
    <svg viewBox="-190 -176 380 352" role="img" :aria-label="label">
      <polygon v-for="share in [0.25, 0.75, 1]" :key="share" :points="ring(share)" class="radar__ring" />
      <line v-for="(p, i) in points" :key="`s${i}`" x1="0" y1="0" :x2="p.sx" :y2="p.sy" class="radar__ring" />
      <polygon :points="ring(0.5)" class="radar__middle" />
      <polygon :points="shape" class="radar__shape" />
      <template v-for="(p, i) in points" :key="p.name">
        <circle v-if="p.tone === 'strong' || p.tone === 'weak' || active === i" :cx="p.x" :cy="p.y" r="4.5" class="radar__dot" :class="`is-${p.tone ?? 'plain'}`" />
        <text :x="p.lx" :y="p.ly - 2" class="radar__name" :class="{ 'is-faint': p.tone === 'faint' }">{{ p.name }}</text>
        <text :x="p.lx" :y="p.ly + 11" class="radar__value num" :class="`is-${p.tone ?? 'plain'}`">{{ p.text }}</text>
        <circle :cx="p.lx" :cy="p.ly" r="19" fill="transparent" tabindex="-1" @pointerenter="active = i" @pointerdown="active = i" />
      </template>
    </svg>
    <figcaption class="radar__hint" aria-live="polite">
      <template v-if="shown"><strong>{{ shown.name }}</strong> {{ shown.hint }}</template>
      <template v-else>{{ middle }}</template>
    </figcaption>
  </figure>
</template>

<style scoped>
.radar {
  width: 100%;
  max-width: 27rem;
  margin: 0 auto;
}

.radar svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.radar__ring {
  fill: none;
  stroke: var(--color-base-300);
  stroke-width: 1;
}

.radar__middle {
  fill: none;
  stroke: color-mix(in oklab, var(--color-base-content) 38%, transparent);
  stroke-width: 1.25;
}

.radar__shape {
  fill: color-mix(in oklab, var(--color-primary) 22%, transparent);
  stroke: var(--color-primary);
  stroke-width: 2;
  stroke-linejoin: round;
}

.radar__dot {
  fill: var(--color-primary);
  stroke: var(--color-base-100);
  stroke-width: 2;
}

.radar__dot.is-weak {
  fill: var(--color-warning);
}

.radar__name,
.radar__value {
  text-anchor: middle;
  fill: color-mix(in oklab, var(--color-base-content) 72%, transparent);
  font-size: 10.5px;
  pointer-events: none;
}

.radar__value {
  fill: var(--color-base-content);
  font-size: 11.5px;
  font-weight: 600;
}

.radar__value.is-strong {
  font-weight: 800;
}

.radar__name.is-faint,
.radar__value.is-faint {
  fill: color-mix(in oklab, var(--color-base-content) 42%, transparent);
  font-weight: 400;
}

.radar__hint {
  min-height: 2.5rem;
  padding: 0 0.5rem;
  color: color-mix(in oklab, var(--color-base-content) 62%, transparent);
  font-size: 0.75rem;
  line-height: 1.25rem;
  text-align: center;
}

.radar__hint strong {
  color: var(--color-base-content);
}
</style>
