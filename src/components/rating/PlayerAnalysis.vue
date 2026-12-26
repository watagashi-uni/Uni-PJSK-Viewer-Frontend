<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, Dumbbell, RefreshCw, Sparkles, Target, UserRound } from 'lucide-vue-next'
import AccountSelector from '@/components/AccountSelector.vue'
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import B30ConstantToggle from './B30ConstantToggle.vue'
import DifficultyBadge from './DifficultyBadge.vue'
import RankBadge from './RankBadge.vue'
import SkillRadar, { type RadarCorner } from './SkillRadar.vue'
import { useB30Constant } from '@/composables/useChartRatings'
import type { RatingMusic } from '@/composables/useRatingMusics'
import { useAccountStore } from '@/stores/account'
import { signed, type ChartRating, type ChartRatings } from '@/utils/chartRating'
import { bestThirty, bestThirtyRating, type MusicResults } from '@/utils/musicResults'
import { analyzePlayer, MIN_CHARTS, pickCharts, playedCharts, type Pick, type SkillResult } from '@/utils/playerSkill'

const props = defineProps<{
  ratings: ChartRatings
  musics: ReadonlyMap<number, RatingMusic>
  playable: ReadonlySet<number>
  results: MusicResults
  hasResults: boolean
  jacket: (musicId: number) => string
}>()
const emit = defineEmits<{ open: [chart: ChartRating] }>()

const accountStore = useAccountStore()
const constant = useB30Constant()
const refreshError = ref('')

async function refresh() {
  const userId = accountStore.currentUserId
  if (!userId) return
  refreshError.value = ''
  try {
    await accountStore.refreshSuite(userId)
  } catch (e) {
    refreshError.value = e instanceof Error ? e.message : String(e)
  }
}

const tagNames = computed(() => props.ratings.tags.map(tag => tag.name))
const meanings = computed(() => new Map(props.ratings.tags.map(tag => [tag.name, tag.meaning])))
const available = computed(() => props.ratings.charts.filter(chart => props.playable.has(chart.musicId)))
const played = computed(() => playedCharts(props.results, available.value))
const skill = computed(() => props.hasResults ? analyzePlayer(played.value, tagNames.value) : null)

const best = (kind: 'official' | 'estimate') => bestThirty(props.results, (musicId, difficulty) => {
  if (!props.playable.has(musicId)) return undefined
  return props.ratings.byKey.get(`${musicId}-${difficulty}`)?.[kind]
})
const officialBest = computed(() => best('official'))
const fittedBest = computed(() => best('estimate'))
const currentBest = computed(() => constant.value === 'fitted' ? fittedBest.value : officialBest.value)

const strong = computed(() => skill.value?.skills.filter(s => s.clear && s.levels > 0).sort((a, b) => b.levels - a.levels).slice(0, 3) ?? [])
const weak = computed(() => skill.value?.skills.filter(s => s.clear && s.levels < 0).sort((a, b) => a.levels - b.levels).slice(0, 3) ?? [])
const ranked = computed(() => [...(skill.value?.skills ?? [])].sort((a, b) => b.levels - a.levels))
/** 图的边缘代表多少级：至少 1 级，偏得更多时跟着放大 */
const reach = computed(() => Math.max(1, ...ranked.value.map(s => Math.abs(s.levels) * 1.1)))
const barReach = computed(() => Math.max(1, ...ranked.value.flatMap(s => [Math.abs(s.low), Math.abs(s.high)])))
const place = (levels: number) => 50 + 50 * Math.min(1, Math.max(-1, levels / barReach.value))

const corners = computed<RadarCorner[]>(() => (skill.value?.skills ?? []).map(s => ({
  name: s.name,
  value: 0.5 + s.levels / reach.value / 2,
  text: signed(s.levels, 1),
  tone: !s.clear ? 'faint' : s.levels > 0 ? 'strong' : 'weak',
  hint: `${meanings.value.get(s.name) ?? ''}。${evidence(s)}`,
})))

function evidence(s: SkillResult): string {
  return `突出它的谱打过 ${s.count} 张，FC ${s.fc} 张，按平均水平约 ${Math.round(s.expected)} 张`
}

const picks = computed(() => skill.value ? pickCharts(skill.value, {
  charts: available.value,
  results: props.results,
  tagNames: tagNames.value,
  constantOf: chart => constant.value === 'fitted' ? chart.estimate : chart.official,
  best: new Map(currentBest.value.map(entry => [`${entry.musicId}-${entry.difficulty}`, entry.score])),
}) : null)

const pickGroups = computed(() => {
  const value = picks.value
  if (!value) return []
  return [
    { key: 'fc', title: '下一批 FC', icon: Target, note: '还没 FC、把握较大，FC 后 B30 会涨', items: value.fc, empty: '暂时没有把握较大又能涨 B30 的谱。' },
    { key: 'ap', title: '下一批 AP', icon: Sparkles, note: 'AP 后 B30 会涨，按把握和涨幅排', items: value.ap, empty: '暂时没有把握较大又能涨 B30 的谱。' },
    {
      key: 'practice', title: '针对练习', icon: Dumbbell, note: value.weak.length ? `难度合适、突出「${value.weak.join('、')}」的谱` : '找出待加强的配置后才会推荐',
      items: value.practice, empty: value.weak.length ? '难度合适的谱都已经 FC 了。' : '目前没有明显待加强的配置。',
    },
  ]
})

/** 每半级一根柱子，从分析范围的最低难度到打过的最高难度 */
const bands = computed(() => {
  const floor = skill.value?.floor
  if (floor === undefined) return []
  const groups = new Map<number, { AP: number; FC: number; C: number; none: number }>()
  let top = 0
  for (const chart of available.value) {
    if (!['expert', 'master', 'append'].includes(chart.difficulty) || chart.estimate < floor) continue
    const key = Math.floor(chart.estimate * 2) / 2
    let group = groups.get(key)
    if (!group) groups.set(key, group = { AP: 0, FC: 0, C: 0, none: 0 })
    const rank = props.results[chart.musicId]?.[chart.difficulty]
    group[rank ?? 'none']++
    if (rank) top = Math.max(top, key)
  }
  return [...groups].filter(([key]) => key <= top).sort((a, b) => a[0] - b[0])
    .map(([key, group]) => ({ key, ...group, total: group.AP + group.FC + group.C + group.none }))
})
const SERIES = [
  { key: 'AP', label: 'AP', color: '#8b5cf6' },
  { key: 'FC', label: 'FC', color: '#ea580c' },
  { key: 'C', label: 'Clear', color: '#0891b2' },
  { key: 'none', label: '没打过', color: 'var(--color-base-300)' },
] as const
const activeBand = ref<number | null>(null)
const bandText = computed(() => {
  const band = bands.value.find(b => b.key === activeBand.value)
  if (!band) return ''
  return `${band.key.toFixed(1)}–${(band.key + 0.5).toFixed(1)}：AP ${band.AP}，FC ${band.FC}，Clear ${band.C}，没打过 ${band.none}，共 ${band.total} 张`
})

const titleOf = (chart: ChartRating) => props.musics.get(chart.musicId)?.title ?? `#${chart.musicId}`
const percent = (pick: Pick) => `${Math.round(Math.min(0.95, pick.chance) * 100)}%`
</script>

<template>
  <div class="space-y-4">
    <div v-if="!accountStore.currentUserId" class="panel empty-state">
      <UserRound />
      <p>绑定游戏账号并同步数据后，可以看自己的 B30、擅长和待加强的配置，以及推荐谱面。</p>
      <RouterLink to="/profile" class="btn btn-sm btn-primary">绑定游戏账号</RouterLink>
    </div>

    <template v-else>
      <div class="toolbar">
        <div class="w-full sm:w-56"><AccountSelector :model-value="accountStore.currentUserId" @update:model-value="accountStore.selectAccount" /></div>
        <button type="button" class="btn btn-sm" :disabled="accountStore.suiteRefreshing" @click="refresh">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': accountStore.suiteRefreshing }" /> 同步数据
        </button>
        <div class="flex items-center gap-2 sm:ml-auto"><span class="text-xs text-base-content/60">B30 按</span><B30ConstantToggle /></div>
      </div>
      <div v-if="refreshError" class="alert alert-error"><AlertTriangle class="h-5 w-5" /><span>同步失败：{{ refreshError }}</span></div>

      <div v-if="!hasResults" class="panel empty-state">
        <RefreshCw />
        <p>这个账号还没有成绩数据，先同步一次。</p>
      </div>

      <template v-else>
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div class="stat p-4 bg-base-100"><div class="stat-title text-xs">B30（拟合定数）</div><div class="stat-value text-2xl" :class="{ 'text-primary': constant === 'fitted' }">{{ bestThirtyRating(fittedBest).toFixed(2) }}</div><div class="stat-desc whitespace-normal">仅供参考</div></div>
          <div class="stat p-4 bg-base-100"><div class="stat-title text-xs">B30（官方等级）</div><div class="stat-value text-2xl" :class="{ 'text-primary': constant === 'official' }">{{ bestThirtyRating(officialBest).toFixed(2) }}</div><div class="stat-desc whitespace-normal">带 + 的按 .5 计</div></div>
          <div class="stat p-4 bg-base-100"><div class="stat-title text-xs">FC 一半把握</div><div class="stat-value text-2xl">{{ skill ? skill.fcLevel.toFixed(1) : '—' }}</div><div class="stat-desc whitespace-normal">约这个难度，能过的谱有一半 FC</div></div>
          <div class="stat p-4 bg-base-100"><div class="stat-title text-xs">AP 一半把握</div><div class="stat-value text-2xl">{{ skill ? skill.apLevel.toFixed(1) : '—' }}</div><div class="stat-desc whitespace-normal">约这个难度，FC 的谱有一半 AP</div></div>
        </div>

        <div v-if="!skill" class="alert alert-info">
          <AlertTriangle class="h-5 w-5" />
          <span>成绩还不够看出擅长什么：至少要有 {{ MIN_CHARTS }} 张难度接近的成绩，而且 FC 和没 FC 的都不能太少。</span>
        </div>

        <template v-else>
          <section class="panel p-4 sm:p-5">
            <h2 class="section-title">擅长和待加强的配置</h2>
            <p class="mt-1 text-xs leading-relaxed text-base-content/60">
              和你自己在同难度谱上的平均水平比。+0.5 表示遇到突出这种配置的谱，相当于难度低了 0.5 级。
              按 {{ skill.charts }} 张成绩推算；成绩只有 Clear、FC、AP 三档，灰色的是还看不准的。
            </p>
            <div class="mt-3 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
              <SkillRadar :corners="corners" label="各配置相对自己平均水平的强弱" middle="中间一圈是你的平均水平，越靠外越擅长" />
              <div class="space-y-5">
                <div v-for="group in [{ title: '擅长', items: strong, tone: 'is-strong', empty: '还没有明显擅长的配置。' }, { title: '待加强', items: weak, tone: 'is-weak', empty: '还没有明显待加强的配置。' }]" :key="group.title">
                  <h3 class="text-sm font-bold">{{ group.title }}</h3>
                  <ul v-if="group.items.length" class="mt-2 space-y-2">
                    <li v-for="s in group.items" :key="s.name" class="well finding" :class="group.tone">
                      <span class="num finding__value">{{ signed(s.levels, 1) }}</span>
                      <span class="min-w-0"><b class="text-sm">{{ s.name }}</b> <span class="text-xs text-base-content/60">{{ meanings.get(s.name) }}</span><span class="block text-xs text-base-content/60">{{ evidence(s) }}</span></span>
                    </li>
                  </ul>
                  <p v-else class="mt-1 text-sm text-base-content/60">{{ group.empty }}</p>
                </div>
              </div>
            </div>
            <details class="mt-4 border-t border-base-300 pt-3">
              <summary class="cursor-pointer text-sm font-semibold text-primary">查看全部配置</summary>
              <div class="mt-3 grid grid-cols-1 gap-x-8 lg:grid-cols-2">
                <div v-for="s in ranked" :key="s.name" class="bar" :class="{ 'is-faint': !s.clear }" :title="evidence(s)">
                  <span class="w-16 shrink-0 text-xs font-medium">{{ s.name }}</span>
                  <span class="bar__track">
                    <i class="bar__zero"></i>
                    <i class="bar__range" :style="{ left: `${place(s.low)}%`, width: `${place(s.high) - place(s.low)}%` }"></i>
                    <i class="bar__fill" :class="{ 'is-weak': s.levels < 0 }" :style="{ left: `${Math.min(50, place(s.levels))}%`, width: `${Math.abs(place(s.levels) - 50)}%` }"></i>
                  </span>
                  <span class="num w-9 shrink-0 text-right text-xs font-semibold">{{ signed(s.levels, 1) }}</span>
                  <span class="num w-16 shrink-0 text-right text-[11px] text-base-content/55">FC {{ s.fc }}/{{ s.count }}</span>
                </div>
              </div>
              <p class="mt-2 text-xs text-base-content/55">细线是 95% 的可能范围；右边是突出这种配置的谱里 FC 了几张。</p>
            </details>
          </section>

          <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section v-for="group in pickGroups" :key="group.key" class="panel p-4">
              <h2 class="flex items-center gap-2 font-bold"><component :is="group.icon" class="h-4 w-4 text-primary" />{{ group.title }}</h2>
              <p class="mt-1 text-xs text-base-content/60">{{ group.note }}</p>
              <ul v-if="group.items.length" class="mt-2">
                <li v-for="pick in group.items" :key="pick.chart.key">
                  <button type="button" class="pick" @click="emit('open', pick.chart)">
                    <AssetImage :src="jacket(pick.chart.musicId)" alt="" class="h-11 w-11 shrink-0 rounded-md object-cover" />
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm font-semibold"><ZhText :text="titleOf(pick.chart)" table="musics" path="title" layout="inline" /></span>
                      <span class="mt-0.5 flex items-center gap-1.5">
                        <DifficultyBadge :difficulty="pick.chart.difficulty" :official="pick.chart.official" />
                        <RankBadge v-if="pick.rank" :rank="pick.rank" class="h-3.5!" />
                        <span v-else class="text-[11px] text-base-content/55">没打过</span>
                        <span v-if="pick.skills.length" class="truncate text-[11px] text-base-content/60">{{ pick.skills.join(' · ') }}</span>
                      </span>
                    </span>
                    <span class="shrink-0 text-right">
                      <b class="num block text-sm">{{ percent(pick) }}</b>
                      <span v-if="pick.gain >= 0.005" class="num text-[11px] text-base-content/60">B30 +{{ pick.gain.toFixed(2) }}</span>
                      <span v-else class="num text-[11px] text-base-content/60">拟合 {{ pick.chart.estimate.toFixed(1) }}</span>
                    </span>
                  </button>
                </li>
              </ul>
              <p v-else class="mt-3 text-sm text-base-content/60">{{ group.empty }}</p>
            </section>
          </div>
          <p class="px-1 text-xs text-base-content/55">百分比是按你同难度的成绩推算的把握，默认能通过这张谱，只适合用来排先后。</p>

          <section v-if="bands.length" class="panel p-4 sm:p-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="section-title">各定数完成情况</h2>
              <ul class="flex flex-wrap gap-3 text-xs text-base-content/70">
                <li v-for="series in SERIES" :key="series.key" class="flex items-center gap-1.5"><i class="h-2.5 w-2.5 rounded-sm" :style="{ background: series.color }"></i>{{ series.label }}</li>
              </ul>
            </div>
            <div class="bands" @pointerleave="activeBand = null">
              <button v-for="band in bands" :key="band.key" type="button" class="band" :class="{ 'is-active': activeBand === band.key }" :aria-label="`拟合定数 ${band.key.toFixed(1)}：AP ${band.AP}，FC ${band.FC}，Clear ${band.C}，没打过 ${band.none}`" @pointerenter="activeBand = band.key" @focus="activeBand = band.key">
                <span class="band__stack">
                  <template v-for="series in [...SERIES].reverse()" :key="series.key">
                    <i v-if="band[series.key]" :style="{ flexGrow: band[series.key], background: series.color }"></i>
                  </template>
                </span>
                <span class="num band__label">{{ band.key % 1 ? '' : band.key }}</span>
              </button>
            </div>
            <p class="mt-1 min-h-5 text-xs text-base-content/65">{{ bandText || '横轴是拟合定数，每半级一柱，包含 EXPERT、MASTER 和 APPEND；柱子按比例画。' }}</p>
          </section>
        </template>
      </template>
    </template>
  </div>
</template>

<style scoped>
.finding {
  display: flex;
  gap: 0.75rem;
  padding: 0.625rem 0.75rem;
  border-left: 3px solid var(--color-primary);
}

.finding.is-weak {
  border-left-color: var(--color-warning);
}

.finding__value {
  flex: none;
  width: 2.5rem;
  font-size: 1.125rem;
  font-weight: 800;
  line-height: 1.5rem;
  text-align: right;
}

.bar {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  height: 1.875rem;
}

.bar__track {
  position: relative;
  flex: 1;
  height: 1rem;
}

.bar__track i {
  position: absolute;
}

.bar__zero {
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  background-color: color-mix(in oklab, var(--color-base-content) 35%, transparent);
}

.bar__range {
  top: calc(50% - 0.5px);
  height: 1px;
  background-color: color-mix(in oklab, var(--color-base-content) 45%, transparent);
}

.bar__fill {
  top: 0.25rem;
  bottom: 0.25rem;
  border-radius: 2px;
  background-color: var(--color-primary);
}

.bar__fill.is-weak {
  background-color: var(--color-warning);
}

.bar.is-faint .bar__fill {
  background-color: color-mix(in oklab, var(--color-base-content) 28%, transparent);
}

.pick {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  width: calc(100% + 1rem);
  margin-inline: -0.5rem;
  padding: 0.5rem;
  border-radius: var(--radius-field);
  text-align: left;
  cursor: pointer;
}

.pick:hover {
  background-color: color-mix(in oklab, var(--color-primary) 7%, transparent);
}

.bands {
  display: flex;
  gap: 2px;
  height: 11rem;
  margin-top: 0.875rem;
}

.band {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  cursor: default;
}

.band__stack {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  max-width: 2.25rem;
  margin-inline: auto;
  border-radius: 4px 4px 0 0;
  overflow: hidden;
}

.band__stack i {
  flex-basis: 0;
}

.band.is-active .band__stack {
  outline: 2px solid var(--color-base-content);
  outline-offset: 1px;
}

.band__label {
  height: 1.25rem;
  color: color-mix(in oklab, var(--color-base-content) 60%, transparent);
  font-size: 0.6875rem;
  line-height: 1.25rem;
  text-align: center;
}
</style>
