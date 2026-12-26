<script lang="ts">
export interface CustomChart {
  title: string
  /** MusicScoreMakerData 的文本 */
  scoreJson: string
  /** 表单里填的，认不出时为空 */
  difficulty: string
  level: string
}
</script>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { ChartNoAxesColumn, X } from 'lucide-vue-next'
import type { ChartSource } from './ChartScroll.vue'
import RatingAnalysis from './RatingAnalysis.vue'
import RatingNote from './RatingNote.vue'
import { rateCustomChart } from '@/api/chartRating'
import { useModalDialog } from '@/composables/useModalDialog'
import { trackEvent } from '@/utils/analytics'
import { officialText, parseLevelText, signed, type CustomRating } from '@/utils/chartRating'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER } from '@/utils/difficulty'

/** 自制谱的拟合定数和分析；null 时关闭 */
const chart = defineModel<CustomChart | null>({ required: true })
const { onDialogClose } = useModalDialog('customRatingDialog', () => !!chart.value, () => { chart.value = null })

const difficulty = ref('')
const level = ref('')
const levelError = ref(false)
const result = shallowRef<CustomRating | null>(null)
const error = ref('')
const isLoading = ref(false)
let serial = 0

async function analyze() {
  const current = chart.value
  const wanted = parseLevelText(level.value)
  levelError.value = !!level.value.trim() && wanted === null
  if (!current || levelError.value) return
  const request = ++serial
  isLoading.value = true
  error.value = ''
  try {
    const rated = await rateCustomChart(current.scoreJson, { difficulty: difficulty.value, level: wanted })
    if (request !== serial) return
    result.value = rated
    trackEvent('chart-rating-custom', { status: 'done', difficulty: difficulty.value || 'auto' })
  } catch (e) {
    if (request !== serial) return
    result.value = null
    error.value = e instanceof Error ? e.message : '分析失败'
    trackEvent('chart-rating-custom', { status: 'failed', difficulty: difficulty.value || 'auto' })
  } finally {
    if (request === serial) isLoading.value = false
  }
}

let opened = 0
const source = computed<ChartSource | null>(() => {
  const current = chart.value
  return current && { key: `custom-${opened}`, musicId: null, load: async () => JSON.parse(current.scoreJson) as unknown }
})
watch(chart, (value) => {
  serial++
  opened++
  result.value = null
  error.value = ''
  isLoading.value = false
  if (!value) return
  difficulty.value = value.difficulty
  level.value = value.level
  void analyze()
}, { flush: 'sync' })
</script>

<template>
  <dialog ref="customRatingDialog" class="modal modal-bottom sm:modal-middle" aria-labelledby="custom-rating-title" @close="onDialogClose">
    <div v-if="chart" class="modal-box max-w-6xl">
      <form method="dialog" class="modal-x"><button class="btn btn-sm btn-circle" aria-label="关闭"><X class="h-4 w-4" /></button></form>
      <header class="pr-10">
        <h2 id="custom-rating-title" class="flex items-center gap-2 text-lg font-bold leading-snug sm:text-xl"><ChartNoAxesColumn class="h-5 w-5 shrink-0 text-primary" /><span class="min-w-0 break-words">{{ chart.title }}</span></h2>
        <form class="mt-3 flex flex-wrap items-center gap-2" @submit.prevent="analyze">
          <select v-model="difficulty" class="select select-sm w-auto" aria-label="难度类别">
            <option value="">自动判断难度</option>
            <option v-for="item in DIFFICULTY_ORDER" :key="item" :value="item">{{ DIFFICULTY_LABELS[item] }}</option>
          </select>
          <input v-model="level" type="text" inputmode="text" class="input input-sm w-28" :class="{ 'input-error': levelError }" placeholder="等级，如 33+" aria-label="等级" :aria-invalid="levelError" maxlength="4" />
          <button type="submit" class="btn btn-sm" :disabled="isLoading">重新计算</button>
          <span v-if="levelError" class="text-xs text-error">等级写成 33 或 33+</span>
          <span v-else class="text-xs text-base-content/60">填了等级才有 FC、AP 的估计</span>
        </form>
      </header>

      <div v-if="isLoading && !result" class="mt-6 grid place-items-center gap-3 py-16 text-sm text-base-content/70"><span class="loading loading-spinner loading-lg text-primary"></span>正在计算，一般几秒就好</div>
      <div v-else-if="error" class="alert alert-error mt-4"><span>{{ error }}</span><button type="button" class="btn btn-sm" @click="analyze">重试</button></div>
      <RatingAnalysis v-else-if="result && source" class="mt-4" :class="{ 'opacity-50': isLoading }" :chart="result.chart" :tags="result.tags" :detail="result.detail" :source="source" :title="chart.title" searchable @leave="chart = null">
        <template #official>
          <template v-if="result.chart.official !== null">按 {{ DIFFICULTY_LABELS[result.chart.difficulty] }} {{ officialText(result.chart.official) }} 计算，差 <b class="num">{{ signed(result.chart.estimate - result.chart.official) }}</b></template>
          <template v-else>按 {{ DIFFICULTY_LABELS[result.chart.difficulty] }} 计算</template>
        </template>
      </RatingAnalysis>

      <footer class="mt-5 border-t border-base-300 pt-3">
        <RatingNote />
        <p class="mt-1 text-xs text-base-content/60">自制谱会发到服务器计算，算完不保存。</p>
      </footer>
    </div>
    <form method="dialog" class="modal-backdrop"><button>关闭</button></form>
  </dialog>
</template>
