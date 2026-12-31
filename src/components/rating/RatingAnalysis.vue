<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { ChevronDown, ListFilter, Play } from 'lucide-vue-next'
import ChartScroll, { createChartClock, type ChartSource } from './ChartScroll.vue'
import PracticeLink from './PracticeLink.vue'
import { curveSection } from '@/utils/practiceLink'
import LoadCurve from './LoadCurve.vue'
import SkillRadar, { type RadarCorner } from './SkillRadar.vue'
import {
  FC_BANDS, HANDS, officialText, radarNames, signed, timeText,
  type ChartAnalysis, type ChartDetail, type RatingTag,
} from '@/utils/chartRating'

/** 单谱分析的正文，官方谱和自制谱共用。左边（手机上在曲线下面）是能播放的谱面 */
const props = defineProps<{
  chart: ChartAnalysis
  tags: readonly RatingTag[]
  detail: ChartDetail | null
  detailError?: boolean
  source: ChartSource
  title: string
  /** 可以从配置跳到定数表里找同类的谱 */
  searchable?: boolean
}>()
const emit = defineEmits<{ leave: [] }>()

/** 数据里每段都是两秒 */
const SPAN = 2

const corners = computed<RadarCorner[]>(() => radarNames(props.chart.difficulty).map((name) => {
  const index = props.tags.findIndex(tag => tag.name === name)
  const value = props.chart.relative[index] ?? 0
  return {
    name,
    value: value / 100,
    text: value ? String(value) : '无',
    tone: !value ? 'faint' : value >= 80 ? 'strong' : undefined,
    hint: props.tags[index]?.meaning,
  }
}))

const byShare = (a: number, b: number) => props.chart.relative[b]! - props.chart.relative[a]!
const topTags = computed(() => [...props.chart.tags].sort(byShare))
/** 其他能指出在哪一段的配置 */
const otherTags = computed(() => (props.detail?.peaks ?? [])
  .flatMap((peak, index) => peak !== null && props.chart.relative[index] && !props.chart.tags.includes(index) ? [index] : [])
  .sort(byShare))

const facts = computed(() => {
  const c = props.chart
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

// ----- 谱面 -----

const clock = createChartClock()
const scroll = useTemplateRef<InstanceType<typeof ChartScroll>>('scroll')
const preview = useTemplateRef<HTMLElement>('preview')
const section = ref<{ from: number; to: number; name: string } | null>(null)

function selectAt(at: number) {
  const range = curveSection(at, props.chart.seconds)
  if (!range) return
  section.value = { ...range, name: '手选' }
  scroll.value?.seek(range.from)
}

function goTo(from: number, name: string) {
  section.value = { from, to: from + SPAN, name }
  // 从前面一点开始，看得到是怎么接过来的
  scroll.value?.seek(Math.max(0, from - 0.5))
  // 手机上谱面在下面，点了要看得到
  void nextTick(() => preview.value?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
}
const isAt = (from: number, name: string) => section.value?.from === from && section.value.name === name
const windowName = (index: number) => `难段 ${index + 1}`

// 打开时停在最难的一段
watch(() => props.detail, async (detail) => {
  section.value = null
  const hardest = detail?.windows[0]
  if (!hardest) return
  section.value = { from: hardest.time, to: hardest.time + SPAN, name: windowName(0) }
  await nextTick()
  scroll.value?.seek(Math.max(0, hardest.time - 0.5))
}, { immediate: true })

const searchLink = (index: number) => {
  const name = props.tags[index]!.name
  const { difficulty } = props.chart
  return { path: '/chart-rating', query: { d: difficulty, tag: name, sort: name } }
}
</script>

<template>
  <div class="analysis">
    <section class="grid grid-cols-1 gap-3 sm:grid-cols-[13rem_minmax(0,1fr)]">
      <div class="well flex flex-col justify-center px-4 py-3">
        <span class="text-xs text-base-content/60">拟合定数</span>
        <span class="num text-4xl font-bold leading-tight text-primary">{{ chart.estimate.toFixed(2) }}</span>
        <span class="text-xs text-base-content/70">
          <slot name="official">
            <template v-if="chart.official !== null">官方 {{ officialText(chart.official) }}，差 <b class="num">{{ signed(chart.estimate - chart.official) }}</b></template>
          </slot>
        </span>
      </div>
      <dl class="grid grid-cols-2 gap-3">
        <div v-for="fact in facts" :key="fact.label" class="well px-3 py-2.5 last:odd:col-span-2">
          <dt class="text-xs text-base-content/60">{{ fact.label }}</dt>
          <dd class="num text-base font-bold leading-snug">{{ fact.value }}</dd>
          <dd v-if="fact.note" class="text-[11px] leading-snug text-base-content/55">{{ fact.note }}</dd>
        </div>
      </dl>
    </section>

    <section>
      <h3 class="section-title">难在哪里</h3>
      <p v-if="detailError" class="mt-2 text-sm text-base-content/60">曲线加载失败，重新打开可以再试一次。</p>
      <div v-else-if="!detail" class="skeleton mt-3 h-24"></div>
      <template v-else>
        <LoadCurve :detail="detail" :seconds="chart.seconds" :clock="clock" @seek="selectAt" :selection="section" />
        <ol v-if="detail.windows.length" class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="最难的几段，点开看谱面">
          <li v-for="(w, i) in detail.windows" :key="i">
            <button type="button" class="jump well" :class="{ 'is-active': isAt(w.time, windowName(i)) }" :aria-pressed="isAt(w.time, windowName(i))" @click="goTo(w.time, windowName(i))">
              <b class="num">{{ i + 1 }}. {{ timeText(w.time) }}</b>
              <span class="block text-base-content/65">{{ w.tags.map(t => tags[t]?.name).join('、') }}</span>
            </button>
          </li>
        </ol>
        <PracticeLink v-if="source.musicId && section" :music-id="source.musicId" :title="title"
          :duration="chart.seconds" :difficulty="chart.difficulty" :from="section.from" :to="section.to" @open="scroll?.stop()" />
      </template>
    </section>

    <aside ref="preview" class="analysis__chart" aria-label="谱面预览">
      <ChartScroll ref="scroll" :source="source" :clock="clock" :section="section" />
    </aside>

    <section class="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div>
        <h3 class="section-title">配置</h3>
        <SkillRadar :corners="corners" :label="`${title} 的配置图`" middle="数字是比百分之几的同级谱更多，中间一圈是 50" />
      </div>
      <div>
        <h3 class="section-title">突出的配置</h3>
        <ul v-if="topTags.length" class="mt-3 space-y-2.5">
          <li v-for="index in topTags" :key="index" class="flex gap-3">
            <span class="num w-8 shrink-0 text-right text-lg font-bold leading-6 text-primary">{{ chart.relative[index] }}</span>
            <span class="min-w-0 flex-1">
              <b class="text-sm">{{ tags[index]?.name }}</b>
              <span class="block text-xs leading-relaxed text-base-content/60">{{ tags[index]?.meaning }}</span>
              <span class="mt-1 flex flex-wrap gap-1.5">
                <button v-if="detail && detail.peaks[index] != null" type="button" class="spot" :class="{ 'is-active': isAt(detail.peaks[index]!, tags[index]!.name) }" :title="`看${tags[index]!.name}最密的一段`" @click="goTo(detail.peaks[index]!, tags[index]!.name)">
                  <Play class="h-3 w-3" /><span class="num">{{ timeText(detail.peaks[index]!) }}</span>
                </button>
                <RouterLink v-if="searchable" :to="searchLink(index)" class="spot" @click="emit('leave')"><ListFilter class="h-3 w-3" />同类谱面</RouterLink>
              </span>
            </span>
          </li>
        </ul>
        <p v-else class="mt-3 text-sm text-base-content/60">没有明显突出的配置。</p>
        <details v-if="detail && otherTags.length" class="group mt-4">
          <summary class="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-base-content/70"><ChevronDown class="h-3.5 w-3.5 transition-transform group-open:rotate-180" />其他配置在哪一段</summary>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button v-for="index in otherTags" :key="index" type="button" class="spot" :class="{ 'is-active': isAt(detail.peaks[index]!, tags[index]!.name) }" @click="goTo(detail.peaks[index]!, tags[index]!.name)">
              {{ tags[index]!.name }} <span class="num opacity-65">{{ timeText(detail.peaks[index]!) }}</span>
            </button>
          </div>
        </details>
      </div>
    </section>
  </div>
</template>

<style scoped>
.analysis {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
}

.analysis__chart {
  justify-self: center;
  max-width: 100%;
  scroll-margin-block: 1rem;
}

@media (min-width: 1024px) {
  .analysis {
    grid-template-columns: 17rem minmax(0, 1fr);
    grid-template-rows: auto auto 1fr;
    gap: 1.25rem 1.75rem;
  }

  .analysis > section {
    grid-column: 2;
  }

  .analysis__chart {
    position: sticky;
    top: 0;
    grid-row: 1 / -1;
    grid-column: 1;
    align-self: start;
  }
}

.jump {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid transparent;
  font-size: 0.75rem;
  text-align: left;
  cursor: pointer;
}

.spot {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  height: 1.625rem;
  padding: 0 0.5rem;
  border: 1px solid var(--color-base-300);
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 600;
  cursor: pointer;
}

.jump:hover,
.spot:hover,
.jump.is-active,
.spot.is-active {
  border-color: var(--color-primary);
}

.jump.is-active,
.spot.is-active {
  background-color: color-mix(in oklab, var(--color-primary) 11%, transparent);
}
</style>
