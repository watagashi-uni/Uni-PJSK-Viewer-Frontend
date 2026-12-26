<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ExternalLink, X } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import DifficultyBadge from './DifficultyBadge.vue'
import LoadCurve from './LoadCurve.vue'
import RankBadge from './RankBadge.vue'
import RatingNote from './RatingNote.vue'
import SkillRadar, { type RadarCorner } from './SkillRadar.vue'
import { useChartRatings } from '@/composables/useChartRatings'
import { useModalDialog } from '@/composables/useModalDialog'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER, difficultyStyle } from '@/utils/difficulty'
import {
  chartKey, FC_BANDS, HANDS, officialText, radarNames, signed, timeText,
  type ChartDetail, type ChartRating,
} from '@/utils/chartRating'
import type { MusicResults } from '@/utils/musicResults'

const props = defineProps<{ title: string; jacket: string; results: MusicResults; hideSongLink?: boolean }>()
/** 正在看的谱；null 时关闭 */
const chart = defineModel<ChartRating | null>({ required: true })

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

const corners = computed<RadarCorner[]>(() => {
  const current = chart.value
  if (!current) return []
  return radarNames(current.difficulty).map((name) => {
    const index = tags.value.findIndex(tag => tag.name === name)
    const value = current.relative[index] ?? 0
    return {
      name,
      value: value / 100,
      text: value ? String(value) : '无',
      tone: !value ? 'faint' : value >= 80 ? 'strong' : undefined,
      hint: tags.value[index]?.meaning,
    }
  })
})

const topTags = computed(() => [...(chart.value?.tags ?? [])].sort((a, b) => chart.value!.relative[b]! - chart.value!.relative[a]!))

const facts = computed(() => {
  const c = chart.value
  if (!c) return []
  const out: { label: string; value: string; note?: string }[] = []
  if (c.fcBand !== null) out.push({ label: '初次 FC', value: `同级${FC_BANDS[c.fcBand + 2]}`, note: c.fcRank ? `同级第 ${c.fcRank[0]} 难，共 ${c.fcRank[1]} 张` : undefined })
  if (c.ap !== null) out.push({ label: 'AP 定数', value: c.ap.toFixed(2), note: '按社区 AP 难度表估计' })
  if (c.load !== null) {
    const edge = c.loadEdge > 0 ? '≥ ' : c.loadEdge < 0 ? '≤ ' : ''
    out.push({ label: '多指动作负荷', value: `${edge}MASTER ${c.load.toFixed(1)}`, note: '只看动作强度，不含读谱' })
  }
  out.push({ label: '建议手法', value: HANDS[c.hands] ?? '—', note: `${c.combo.toLocaleString()} 物量 · ${timeText(c.seconds)}` })
  return out
})
</script>

<template>
  <dialog ref="ratingDialog" class="modal modal-bottom sm:modal-middle" aria-labelledby="rating-dialog-title" @close="onDialogClose">
    <div v-if="chart" class="modal-box max-w-4xl">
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

      <section class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[13rem_minmax(0,1fr)]">
        <div class="well flex flex-col justify-center px-4 py-3">
          <span class="text-xs text-base-content/60">拟合定数</span>
          <span class="num text-4xl font-bold leading-tight text-primary">{{ chart.estimate.toFixed(2) }}</span>
          <span class="text-xs text-base-content/70">官方 {{ officialText(chart.official) }}，差 <b class="num">{{ signed(chart.estimate - chart.official) }}</b></span>
        </div>
        <dl class="grid grid-cols-2 gap-3">
          <div v-for="fact in facts" :key="fact.label" class="well px-3 py-2.5 last:odd:col-span-2">
            <dt class="text-xs text-base-content/60">{{ fact.label }}</dt>
            <dd class="num text-base font-bold leading-snug">{{ fact.value }}</dd>
            <dd v-if="fact.note" class="text-[11px] leading-snug text-base-content/55">{{ fact.note }}</dd>
          </div>
        </dl>
      </section>

      <section class="mt-5 grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div>
          <h3 class="section-title">配置</h3>
          <SkillRadar :corners="corners" :label="`${title} 的配置图`" middle="数字是比百分之几的同级谱更多，中间一圈是 50" />
        </div>
        <div>
          <h3 class="section-title">突出的配置</h3>
          <ul v-if="topTags.length" class="mt-3 space-y-2.5">
            <li v-for="index in topTags" :key="index" class="flex gap-3">
              <span class="num w-8 shrink-0 text-right text-lg font-bold leading-6 text-primary">{{ chart.relative[index] }}</span>
              <span class="min-w-0"><b class="text-sm">{{ tags[index]?.name }}</b><span class="block text-xs leading-relaxed text-base-content/60">{{ tags[index]?.meaning }}</span></span>
            </li>
          </ul>
          <p v-else class="mt-3 text-sm text-base-content/60">没有明显突出的配置。</p>
        </div>
      </section>

      <section class="mt-4">
        <h3 class="section-title">负荷曲线</h3>
        <p v-if="detailError" class="mt-2 text-sm text-base-content/60">曲线加载失败，重新打开可以再试一次。</p>
        <div v-else-if="!detail" class="skeleton mt-3 h-24"></div>
        <template v-else>
          <LoadCurve :detail="detail" :seconds="chart.seconds" />
          <ol class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <li v-for="(w, i) in detail.windows" :key="i" class="well px-3 py-2 text-xs">
              <b class="num">{{ i + 1 }}. {{ timeText(w.time) }}</b>
              <span class="ml-2 text-base-content/65">{{ w.tags.map(t => tags[t]?.name).join('、') }}</span>
            </li>
          </ol>
        </template>
      </section>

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
