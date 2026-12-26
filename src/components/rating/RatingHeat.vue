<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { ArrowDown, ArrowUp } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import DifficultyBadge from './DifficultyBadge.vue'
import RankBadge from './RankBadge.vue'
import { signed, timeText, type ChartRating, type RatingTag } from '@/utils/chartRating'
import type { MusicResults } from '@/utils/musicResults'

/** 每种配置一列的表，颜色越深越多。点表头换排序 */
const props = defineProps<{
  charts: readonly ChartRating[]
  tags: readonly RatingTag[]
  standings: ReadonlyMap<string, readonly number[]>
  peers: boolean
  results: MusicResults
  titleOf: (chart: ChartRating) => string
  jacket: (musicId: number) => string
  sort: string
  rising: boolean
}>()
const emit = defineEmits<{ open: [chart: ChartRating]; sort: [key: string] }>()

const PAGE = 50
const COLUMNS: { key: string; label: string; text: (chart: ChartRating) => string }[] = [
  { key: 'estimate', label: '拟合', text: c => c.estimate.toFixed(2) },
  { key: 'delta', label: '与官方差', text: c => signed(c.estimate - c.official) },
  { key: 'ap', label: 'AP', text: c => c.ap?.toFixed(2) ?? '—' },
  { key: 'fc', label: '同级 FC', text: c => c.fcRank ? `${c.fcRank[0]}/${c.fcRank[1]}` : '—' },
  { key: 'load', label: '负荷', text: c => c.load?.toFixed(1) ?? '—' },
  { key: 'combo', label: '物量', text: c => String(c.combo) },
  { key: 'seconds', label: '时长', text: c => timeText(c.seconds) },
]
const step = (value: number) => value >= 95 ? 5 : value >= 80 ? 4 : value >= 60 ? 3 : value >= 40 ? 2 : value ? 1 : 0

const box = useTemplateRef<HTMLElement>('box')
const sentinel = useTemplateRef<HTMLElement>('sentinel')
const shown = ref(PAGE)
watch(() => props.charts, () => {
  shown.value = PAGE
  if (box.value) box.value.scrollTop = 0
})
const rows = computed(() => props.charts.slice(0, shown.value).map(chart => ({ chart, standing: props.standings.get(chart.key) ?? chart.relative })))
let observer: IntersectionObserver | null = null
watch(sentinel, (element) => {
  observer?.disconnect()
  if (!element) return
  observer = new IntersectionObserver((entries) => { if (entries[0]?.isIntersecting) shown.value += PAGE }, { root: box.value, rootMargin: '600px' })
  observer.observe(element)
})
onBeforeUnmount(() => observer?.disconnect())

const order = (key: string) => props.sort === key ? props.rising ? 'ascending' as const : 'descending' as const : undefined
</script>

<template>
  <div class="space-y-2">
    <p class="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-base-content/65">
      <span>数字是比{{ peers ? '同级谱' : '选中难度的谱' }}里百分之几的更多，点表头排序</span>
      <span class="inline-flex items-center gap-1">少<i v-for="n in 5" :key="n" class="heat__key" :class="`is-${n}`"></i>多</span>
    </p>
    <div ref="box" class="panel heat" tabindex="0" role="region" aria-label="配置表，可以横向滚动">
      <table>
        <thead>
          <tr>
            <th scope="col" class="heat__song" :aria-sort="order('title')"><button type="button" @click="emit('sort', 'title')">歌曲<component :is="rising ? ArrowUp : ArrowDown" v-if="sort === 'title'" class="h-3 w-3" /></button></th>
            <th v-for="column in COLUMNS" :key="column.key" scope="col" class="heat__number" :aria-sort="order(column.key)"><button type="button" @click="emit('sort', column.key)">{{ column.label }}<component :is="rising ? ArrowUp : ArrowDown" v-if="sort === column.key" class="h-3 w-3" /></button></th>
            <th v-for="tag in tags" :key="tag.name" scope="col" class="heat__tag" :class="{ 'is-sorted': sort === tag.name }" :aria-sort="order(tag.name)"><button type="button" :title="tag.meaning" @click="emit('sort', tag.name)"><span>{{ tag.name }}</span><component :is="rising ? ArrowUp : ArrowDown" v-if="sort === tag.name" class="h-3 w-3" /></button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ chart, standing } in rows" :key="chart.key">
            <th scope="row" class="heat__song">
              <button type="button" @click="emit('open', chart)">
                <AssetImage :src="jacket(chart.musicId)" alt="" class="h-9 w-9 shrink-0 rounded object-cover" />
                <span class="min-w-0">
                  <span class="block truncate text-xs font-semibold"><ZhText :text="titleOf(chart)" table="musics" path="title" layout="inline" /></span>
                  <span class="mt-0.5 flex items-center gap-1"><DifficultyBadge :difficulty="chart.difficulty" :official="chart.official" /><RankBadge :rank="results[chart.musicId]?.[chart.difficulty]" /></span>
                </span>
              </button>
            </th>
            <td v-for="column in COLUMNS" :key="column.key" class="heat__number num" :class="{ 'is-main': column.key === 'estimate' }">{{ column.text(chart) }}</td>
            <td v-for="(tag, i) in tags" :key="tag.name" class="heat__cell num" :class="`is-${step(standing[i] ?? 0)}`">{{ standing[i] || '' }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="shown < charts.length" ref="sentinel" class="h-8"></div>
    </div>
  </div>
</template>

<style scoped>
.heat {
  max-height: 82dvh;
  overflow: auto;
  overscroll-behavior-x: contain;
}

.heat table {
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.75rem;
}

.heat th,
.heat td {
  border-bottom: 1px solid var(--color-base-300);
}

.heat thead th {
  position: sticky;
  z-index: 2;
  top: 0;
  padding: 0;
  background-color: var(--color-base-100);
  font-weight: 600;
  vertical-align: bottom;
}

.heat button {
  cursor: pointer;
}

.heat thead button {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.125rem;
  width: 100%;
  padding: 0.5rem;
  white-space: nowrap;
}

.heat thead button:hover {
  color: var(--color-primary);
}

.heat .heat__song {
  position: sticky;
  z-index: 1;
  left: 0;
  width: 13rem;
  min-width: 13rem;
  max-width: 13rem;
  padding: 0;
  border-right: 1px solid var(--color-base-300);
  background-color: var(--color-base-100);
  font-weight: 400;
  text-align: left;
}

.heat thead .heat__song {
  z-index: 3;
}

.heat thead .heat__song button {
  justify-content: flex-start;
  font-weight: 600;
}

.heat tbody .heat__song button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.3125rem 0.5rem;
  text-align: left;
}

.heat tbody tr:hover .heat__song {
  background-color: color-mix(in oklab, var(--color-primary) 7%, var(--color-base-100));
}

.heat__number {
  padding: 0 0.5rem;
  text-align: right;
  white-space: nowrap;
}

.heat__number.is-main {
  color: var(--color-primary);
  font-size: 0.9375rem;
  font-weight: 700;
}

.heat__tag button {
  flex-direction: column;
  justify-content: flex-end;
  padding: 0.5rem 0;
}

.heat__tag span {
  letter-spacing: 0.02em;
  writing-mode: vertical-rl;
}

.heat__tag.is-sorted {
  color: var(--color-primary);
}

.heat__cell {
  width: 1.875rem;
  min-width: 1.875rem;
  border-left: 1px solid var(--color-base-100);
  font-size: 0.6875rem;
  text-align: center;
}

.heat__key {
  width: 0.875rem;
  height: 0.75rem;
  border-radius: 2px;
}

.is-1 { background-color: color-mix(in oklab, var(--color-primary) 6%, var(--color-base-100)); }
.is-2 { background-color: color-mix(in oklab, var(--color-primary) 15%, var(--color-base-100)); }
.is-3 { background-color: color-mix(in oklab, var(--color-primary) 30%, var(--color-base-100)); }
.is-4 { background-color: color-mix(in oklab, var(--color-primary) 50%, var(--color-base-100)); font-weight: 600; }
.is-5 { background-color: var(--color-primary); color: var(--color-primary-content); font-weight: 700; }

@media (max-width: 639px) {
  .heat .heat__song {
    width: 9.5rem;
    min-width: 9.5rem;
    max-width: 9.5rem;
  }
}
</style>
