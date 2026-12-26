<script setup lang="ts">
import { computed, onMounted, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertTriangle, ChartNoAxesColumn } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader.vue'
import PlayerAnalysis from '@/components/rating/PlayerAnalysis.vue'
import RatingDetailDialog from '@/components/rating/RatingDetailDialog.vue'
import RatingNote from '@/components/rating/RatingNote.vue'
import RatingTable from '@/components/rating/RatingTable.vue'
import { useChartRatings } from '@/composables/useChartRatings'
import { useRatingMusics } from '@/composables/useRatingMusics'
import { useAccountStore } from '@/stores/account'
import type { ChartRating } from '@/utils/chartRating'
import { parseMusicResults } from '@/utils/musicResults'

const route = useRoute()
const router = useRouter()
const accountStore = useAccountStore()
const { ratings, isLoading: ratingsLoading, error: ratingsError, ensure } = useChartRatings()
const { musics, playable, visible, isLoading: musicsLoading, error: musicsError, load, jacket } = useRatingMusics()

const tab = computed(() => route.query.tab === 'me' ? 'me' : 'table')
function open(value: 'table' | 'me') {
  void router.replace({ query: { ...route.query, tab: value === 'me' ? 'me' : undefined } })
}

const isLoading = computed(() => musicsLoading.value || (ratingsLoading.value && !ratings.value))
const error = computed(() => musicsError.value || ratingsError.value)
function retry() {
  void ensure()
  if (!musics.value.size) void load()
}

const suite = computed(() => accountStore.currentUserId ? accountStore.getSuiteCache(accountStore.currentUserId) : null)
const results = computed(() => parseMusicResults(suite.value))
const hasResults = computed(() => Object.keys(results.value).length > 0)

const selected = shallowRef<ChartRating | null>(null)
const selectedTitle = computed(() => selected.value ? musics.value.get(selected.value.musicId)?.title ?? '' : '')

// 带 ?chart=585-append 打开时直接显示这张谱，只处理一次
watch([ratings, visible], ([value, ids]) => {
  const key = route.query.chart
  if (!value || !ids.size || typeof key !== 'string') return
  const chart = value.byKey.get(key)
  if (chart && ids.has(chart.musicId)) selected.value = chart
  void router.replace({ query: { ...route.query, chart: undefined } })
}, { immediate: true })

onMounted(() => {
  void ensure()
  void load()
})
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-4">
    <PageHeader title="谱面定数" description="程序拟合的谱面定数、配置分析，以及你的成绩分析">
      <template #icon><ChartNoAxesColumn /></template>
      <template #actions>
        <div role="tablist" class="tabs tabs-box w-full sm:w-auto">
          <button type="button" role="tab" class="tab flex-1 whitespace-nowrap" :class="{ 'tab-active': tab === 'table' }" :aria-selected="tab === 'table'" @click="open('table')">定数表</button>
          <button type="button" role="tab" class="tab flex-1 whitespace-nowrap" :class="{ 'tab-active': tab === 'me' }" :aria-selected="tab === 'me'" @click="open('me')">成绩分析</button>
        </div>
      </template>
    </PageHeader>
    <RatingNote :updated-at="ratings?.updatedAt" />

    <div v-if="isLoading" class="space-y-4"><div class="skeleton h-24"></div><div class="skeleton h-96"></div></div>
    <div v-else-if="error || !ratings" class="alert alert-error">
      <AlertTriangle class="h-5 w-5" /><span>{{ error || '数据加载失败' }}</span>
      <button type="button" class="btn btn-sm" @click="retry">重试</button>
    </div>
    <RatingTable v-else-if="tab === 'table'" :ratings="ratings" :musics="musics" :visible="visible" :results="results" :has-results="hasResults" :jacket="jacket" @open="selected = $event" />
    <PlayerAnalysis v-else :ratings="ratings" :musics="musics" :playable="playable" :results="results" :has-results="hasResults" :jacket="jacket" @open="selected = $event" />

    <RatingDetailDialog v-model="selected" :title="selectedTitle" :jacket="selected ? jacket(selected.musicId) : ''" :results="results" />
  </div>
</template>
