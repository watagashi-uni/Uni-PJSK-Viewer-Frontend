<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import { ChevronRight, Radar } from 'lucide-vue-next'
import RatingDetailDialog from './RatingDetailDialog.vue'
import { useChartRatings } from '@/composables/useChartRatings'
import { useAccountStore } from '@/stores/account'
import { chartKey, FC_BANDS, signed, type ChartRating } from '@/utils/chartRating'
import { parseMusicResults } from '@/utils/musicResults'

/** 歌曲详情里选中难度的拟合定数，点开看单谱分析；没有数据或加载失败时不显示 */
const props = defineProps<{ musicId: number; difficulty: string; title: string; jacket: string }>()

const accountStore = useAccountStore()
const { ratings, error, ensure } = useChartRatings()
onMounted(ensure)

const chart = computed(() => ratings.value?.byKey.get(chartKey(props.musicId, props.difficulty)))
const tags = computed(() => {
  const value = chart.value
  if (!value) return []
  return [...value.tags]
    .sort((a, b) => value.relative[b]! - value.relative[a]!)
    .slice(0, 3)
    .map(index => ratings.value!.tags[index]!.name)
})

const selected = shallowRef<ChartRating | null>(null)
const results = computed(() => parseMusicResults(accountStore.currentUserId ? accountStore.getSuiteCache(accountStore.currentUserId) : null))
</script>

<template>
  <div v-if="!ratings && !error" class="skeleton mt-2 h-16"></div>
  <button v-else-if="chart" type="button" class="song-rating" aria-haspopup="dialog" @click="selected = chart">
    <span class="song-rating__value">
      <span class="text-[11px] leading-none text-base-content/60">拟合定数</span>
      <span class="flex items-baseline gap-1.5">
        <b class="num text-2xl font-extrabold leading-tight text-primary">{{ chart.estimate.toFixed(2) }}</b>
        <span class="num text-xs text-base-content/60" title="与官方等级的差">{{ signed(chart.estimate - chart.official) }}</span>
      </span>
    </span>
    <span class="min-w-0 flex-1">
      <span class="flex flex-wrap gap-1">
        <span v-for="tag in tags" :key="tag" class="song-rating__tag">{{ tag }}</span>
        <span v-if="!tags.length" class="text-xs text-base-content/60">没有明显突出的配置</span>
      </span>
      <span class="mt-1 block text-[11px] text-base-content/55">
        <template v-if="chart.fcBand !== null">FC 同级{{ FC_BANDS[chart.fcBand + 2] }} · </template>仅供参考
      </span>
    </span>
    <span class="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-primary">
      <Radar class="h-4 w-4" /><span class="hidden sm:inline">谱面分析</span><ChevronRight class="h-4 w-4" />
    </span>
  </button>
  <RatingDetailDialog v-model="selected" :title="title" :jacket="jacket" :results="results" hide-song-link />
</template>

<style scoped>
.song-rating {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  width: 100%;
  margin-top: 0.5rem;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-field);
  background-color: var(--color-base-100);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

.song-rating:hover {
  border-color: var(--color-primary);
}

.song-rating__value {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 0.125rem;
}

.song-rating__tag {
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  background-color: color-mix(in oklab, var(--color-primary) 11%, transparent);
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1.125rem;
}
</style>
