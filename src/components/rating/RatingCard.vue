<script setup lang="ts">
import { computed } from 'vue'
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import DifficultyBadge from './DifficultyBadge.vue'
import RankBadge from './RankBadge.vue'
import { radarNames, type ChartRating, type RatingTag } from '@/utils/chartRating'
import type { ResultRank } from '@/utils/musicResults'
import { MARKED } from '@/utils/ratingLibrary'

const props = defineProps<{
  chart: ChartRating
  title: string
  jacket: string
  rank?: ResultRank
  tags: readonly RatingTag[]
  /** 正在筛选的配置，写在最前面 */
  wanted: readonly string[]
  /** 按哪种配置排序，没有时为 -1 */
  sorted: number
  /** 排序的那一项，写成文字 */
  value: string
}>()
const emit = defineEmits<{ open: [] }>()

const shown = computed(() => {
  const first = (index: number) => props.wanted.includes(props.tags[index]!.name) ? 1 : 0
  return [...props.chart.tags]
    .sort((a, b) => first(b) - first(a) || props.chart.relative[b]! - props.chart.relative[a]!)
    .slice(0, 4)
    .map(index => ({ name: props.tags[index]!.name, wanted: !!first(index) }))
})
/** 配置条：每根是一种配置，和同级谱比，越高越多 */
const bars = computed(() => {
  const names = radarNames(props.chart.difficulty)
  const indexes = names.map(name => props.tags.findIndex(tag => tag.name === name)).filter(index => index >= 0)
  if (props.sorted >= 0 && !indexes.includes(props.sorted)) indexes.push(props.sorted)
  return indexes.map(index => ({ index, name: props.tags[index]!.name, value: props.chart.relative[index] ?? 0 }))
})
</script>

<template>
  <button type="button" class="panel card-chart" @click="emit('open')">
    <span class="flex items-start gap-3">
      <AssetImage :src="jacket" alt="" class="h-16 w-16 shrink-0 rounded-lg object-cover" />
      <span class="min-w-0 flex-1">
        <span class="line-clamp-2 text-sm font-semibold leading-snug"><ZhText :text="title" table="musics" path="title" layout="inline" /></span>
        <span class="mt-1.5 flex items-center gap-1.5"><DifficultyBadge :difficulty="chart.difficulty" :official="chart.official" /><RankBadge :rank="rank" /></span>
      </span>
      <span class="shrink-0 text-right">
        <b class="num block text-2xl font-extrabold leading-7 text-primary">{{ chart.estimate.toFixed(2) }}</b>
        <span v-if="value" class="num block max-w-28 text-xs leading-4 text-base-content/70">{{ value }}</span>
      </span>
    </span>
    <span class="mt-2.5 flex min-h-5 flex-wrap gap-1 overflow-hidden">
      <span v-for="tag in shown" :key="tag.name" class="card-chart__tag" :class="{ 'is-wanted': tag.wanted }">{{ tag.name }}</span>
      <span v-if="!shown.length" class="text-xs leading-5 text-base-content/55">配置比较平均</span>
    </span>
    <span class="card-chart__bars" aria-hidden="true">
      <i v-for="bar in bars" :key="bar.index" :title="`${bar.name}：${bar.value || '无'}`" :class="{ 'is-marked': bar.value >= MARKED, 'is-sorted': bar.index === sorted }"><b :style="{ height: `${bar.value}%` }"></b></i>
    </span>
  </button>
</template>

<style scoped>
.card-chart {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0.75rem;
  text-align: left;
  cursor: pointer;
  content-visibility: auto;
  contain-intrinsic-size: auto 156px;
  transition: border-color 0.15s ease;
}

.card-chart:hover {
  border-color: var(--color-primary);
}

.card-chart__tag {
  padding: 0 0.4375rem;
  border-radius: 999px;
  background-color: color-mix(in oklab, var(--color-base-content) 7%, transparent);
  font-size: 0.6875rem;
  font-weight: 500;
  line-height: 1.25rem;
  white-space: nowrap;
}

.card-chart__tag.is-wanted {
  background-color: var(--color-primary);
  color: var(--color-primary-content);
}

.card-chart__bars {
  display: flex;
  gap: 2px;
  height: 1.75rem;
  margin-top: auto;
  padding-top: 0.5rem;
  border-bottom: 1px solid var(--color-base-300);
}

.card-chart__bars i {
  display: flex;
  flex: 1 1 0;
  align-items: flex-end;
  height: 100%;
}

.card-chart__bars b {
  width: 100%;
  border-radius: 2px 2px 0 0;
  background-color: color-mix(in oklab, var(--color-base-content) 20%, transparent);
}

.card-chart__bars .is-marked b {
  background-color: var(--color-primary);
}

.card-chart__bars .is-sorted b {
  background-color: var(--color-warning);
}
</style>
