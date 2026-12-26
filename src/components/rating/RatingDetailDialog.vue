<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ExternalLink, X } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import DifficultyBadge from './DifficultyBadge.vue'
import RankBadge from './RankBadge.vue'
import RatingAnalysis from './RatingAnalysis.vue'
import RatingNote from './RatingNote.vue'
import type { ChartSource } from './ChartScroll.vue'
import { useChartRatings } from '@/composables/useChartRatings'
import { useModalDialog } from '@/composables/useModalDialog'
import { useSettingsStore } from '@/stores/settings'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER, difficultyStyle } from '@/utils/difficulty'
import { chartKey, type ChartDetail, type ChartRating } from '@/utils/chartRating'
import { loadOfficialChart, officialChartUrl } from '@/utils/officialChart'
import type { MusicResults } from '@/utils/musicResults'

const props = defineProps<{ title: string; jacket: string; results: MusicResults; hideSongLink?: boolean }>()
/** 正在看的谱；null 时关闭 */
const chart = defineModel<ChartRating | null>({ required: true })

const settings = useSettingsStore()
const { ratings, loadDetail } = useChartRatings()
const { onDialogClose } = useModalDialog('ratingDialog', () => !!chart.value, () => { chart.value = null })

const detail = ref<ChartDetail | null>(null)
const detailError = ref(false)
watch(chart, async (value) => {
  detail.value = null
  detailError.value = false
  if (!value) return
  try {
    const loaded = await loadDetail(value)
    if (chart.value === value) detail.value = loaded
  } catch (e) {
    console.error('加载负荷曲线失败:', e)
    if (chart.value === value) detailError.value = true
  }
}, { immediate: true })

const tags = computed(() => ratings.value?.tags ?? [])
const siblings = computed(() => {
  const current = chart.value
  if (!current) return []
  // 高难度在前，手机上不用横向滑动就能点到
  return [...DIFFICULTY_ORDER].reverse()
    .map(difficulty => ratings.value?.byKey.get(chartKey(current.musicId, difficulty)))
    .filter((c): c is ChartRating => !!c)
})
const rank = computed(() => chart.value ? props.results[chart.value.musicId]?.[chart.value.difficulty] : undefined)

const source = computed<ChartSource | null>(() => {
  const current = chart.value
  if (!current) return null
  const url = officialChartUrl(settings.assetsHost, current.musicId, current.difficulty)
  return { key: url, musicId: current.musicId, load: () => loadOfficialChart(url) }
})
</script>

<template>
  <dialog ref="ratingDialog" class="modal modal-bottom sm:modal-middle" aria-labelledby="rating-dialog-title" @close="onDialogClose">
    <div v-if="chart" class="modal-box max-w-6xl">
      <form method="dialog" class="modal-x"><button class="btn btn-sm btn-circle" aria-label="关闭"><X class="h-4 w-4" /></button></form>

      <header class="flex items-center gap-4 pr-10">
        <AssetImage :src="jacket" alt="" :lazy="false" class="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24" />
        <div class="min-w-0">
          <h2 id="rating-dialog-title" class="text-lg font-bold leading-snug sm:text-xl"><ZhText :text="title" table="musics" path="title" sub-class="text-sm font-normal text-base-content/60" /></h2>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <DifficultyBadge :difficulty="chart.difficulty" :official="chart.official" />
            <RankBadge :rank="rank" />
            <RouterLink v-if="!hideSongLink" :to="`/musics/${chart.musicId}`" class="link link-hover inline-flex items-center gap-1 text-xs text-primary">歌曲详情 <ExternalLink class="h-3 w-3" /></RouterLink>
          </div>
        </div>
      </header>

      <div class="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="切换难度">
        <button
          v-for="item in siblings"
          :key="item.key"
          type="button"
          class="sibling"
          :class="{ 'is-active': item === chart }"
          :aria-pressed="item === chart"
          @click="chart = item"
        >
          <i :style="{ background: difficultyStyle(item.difficulty).background }"></i>
          <span>{{ DIFFICULTY_LABELS[item.difficulty] }}</span>
          <b class="num">{{ item.estimate.toFixed(1) }}</b>
        </button>
      </div>

      <RatingAnalysis v-if="source" class="mt-4" :chart="chart" :tags="tags" :detail="detail" :detail-error="detailError" :source="source" :title="title" searchable @leave="chart = null" />

      <footer class="mt-5 border-t border-base-300 pt-3"><RatingNote /></footer>
    </div>
    <form method="dialog" class="modal-backdrop"><button>关闭</button></form>
  </dialog>
</template>

<style scoped>
.sibling {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.375rem;
  height: 2rem;
  padding: 0 0.625rem;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-field);
  color: color-mix(in oklab, var(--color-base-content) 70%, transparent);
  font-size: 0.6875rem;
  font-weight: 600;
  cursor: pointer;
}

.sibling i {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
}

.sibling b {
  color: var(--color-base-content);
  font-size: 0.8125rem;
}

.sibling:hover,
.sibling.is-active {
  border-color: var(--color-primary);
}

.sibling.is-active {
  background-color: color-mix(in oklab, var(--color-primary) 11%, transparent);
  color: var(--color-base-content);
}
</style>
