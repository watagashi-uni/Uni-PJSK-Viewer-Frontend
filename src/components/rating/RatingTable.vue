<script lang="ts">
// 切到成绩分析、进歌曲详情再回来时恢复筛选；关闭标签页后还原
const STATE_KEY = 'chartRating_state'
type ViewMode = 'wall' | 'list'
type SortKey = 'estimate' | 'delta' | 'ap' | 'fc'
interface StoredState { difficulty: string; level: string; tag: string; result: string; mode: ViewMode; sort: SortKey; descending: boolean }

function restore(): Partial<StoredState> {
  try {
    const value = JSON.parse(sessionStorage.getItem(STATE_KEY) || '{}')
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, LayoutGrid, List, Search, SearchX, TrendingDown, TrendingUp } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import DifficultyBadge from './DifficultyBadge.vue'
import RankBadge from './RankBadge.vue'
import { useMusicAliases } from '@/composables/useMusicAliases'
import { useZh } from '@/composables/useZh'
import type { RatingMusic } from '@/composables/useRatingMusics'
import { FC_BANDS, officialText, signed, type ChartRating, type ChartRatings } from '@/utils/chartRating'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER, difficultyStyle } from '@/utils/difficulty'
import { joinSearchText, matchAlias, normalizeSearchText } from '@/utils/globalSearch'
import { toRomaji } from '@/utils/kanaToRomaji'
import type { MusicResults } from '@/utils/musicResults'

const props = defineProps<{
  ratings: ChartRatings
  musics: ReadonlyMap<number, RatingMusic>
  visible: ReadonlySet<number>
  results: MusicResults
  hasResults: boolean
  jacket: (musicId: number) => string
}>()
const emit = defineEmits<{ open: [chart: ChartRating] }>()

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'estimate', label: '拟合定数' },
  { value: 'delta', label: '与官方的差' },
  { value: 'ap', label: 'AP 定数' },
  { value: 'fc', label: '同级 FC 难度' },
]
/** 与官方等级相差这么多时在封面上标出来 */
const NOTABLE = 0.75
const PAGE = 60

const saved = restore()
const difficulties = [...DIFFICULTY_ORDER].reverse()
const difficulty = ref(difficulties.find(d => d === saved.difficulty) ?? 'master')
const level = ref(typeof saved.level === 'string' ? saved.level : '')
const tag = ref(typeof saved.tag === 'string' ? saved.tag : '')
const result = ref(['no_fc', 'no_ap'].includes(saved.result ?? '') ? saved.result! : '')
const mode = ref<ViewMode>(saved.mode === 'list' ? 'list' : 'wall')
const sort = ref<SortKey>(SORTS.find(s => s.value === saved.sort)?.value ?? 'estimate')
const descending = ref(saved.descending !== false)
const search = ref('')
watch([difficulty, level, tag, result, mode, sort, descending], () => {
  const state: StoredState = { difficulty: difficulty.value, level: level.value, tag: tag.value, result: result.value, mode: mode.value, sort: sort.value, descending: descending.value }
  try { sessionStorage.setItem(STATE_KEY, JSON.stringify(state)) } catch { /* 存储不可用 */ }
})

const zhMusics = useZh('musics')
const aliases = useMusicAliases()
watch(search, (text) => { if (text.trim()) aliases.ensure() })
const searchTexts = computed(() => new Map([...props.musics.values()].map(music => [music.id, joinSearchText([
  zhMusics.searchText('title', music.title), music.pronunciation, toRomaji(music.pronunciation ?? ''), music.composer,
])])))
const matched = computed(() => {
  const query = normalizeSearchText(search.value)
  if (!query) return null
  const ids = new Set<number>()
  for (const [id, text] of searchTexts.value) {
    const list = aliases.lists.value?.get(id)
    if (text.includes(query) || String(id) === query || (list && matchAlias(list, query))) ids.add(id)
  }
  return ids
})

const ofDifficulty = computed(() => props.ratings.charts.filter(c => c.difficulty === difficulty.value && props.visible.has(c.musicId)))
const levels = computed(() => [...new Set(ofDifficulty.value.map(c => c.official))].sort((a, b) => b - a))
watch(levels, (list) => { if (level.value && !list.includes(Number(level.value))) level.value = '' })
const tagIndex = computed(() => props.ratings.tags.findIndex(t => t.name === tag.value))
const rankOf = (chart: ChartRating) => props.results[chart.musicId]?.[chart.difficulty]

const filtered = computed(() => ofDifficulty.value.filter((chart) => {
  if (level.value && chart.official !== Number(level.value)) return false
  if (tagIndex.value >= 0 && !chart.tags.includes(tagIndex.value)) return false
  if (matched.value && !matched.value.has(chart.musicId)) return false
  if (props.hasResults && result.value) {
    const rank = rankOf(chart)
    if (rank === 'AP' || (result.value === 'no_fc' && rank === 'FC')) return false
  }
  return true
}))

const valueOf: Record<SortKey, (chart: ChartRating) => number | null> = {
  estimate: chart => chart.estimate,
  delta: chart => chart.estimate - chart.official,
  ap: chart => chart.ap,
  fc: chart => chart.fcIndex,
}
/** 没有这项数据的谱始终排在最后 */
const sorted = computed(() => {
  const value = valueOf[sort.value]
  const sign = descending.value ? -1 : 1
  return [...filtered.value].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    if (x === null || y === null) return x === y ? b.estimate - a.estimate : x === null ? 1 : -1
    return sign * (x - y) || b.estimate - a.estimate
  })
})

/** 封面墙：整数分大段，每 0.1 一行 */
const sections = computed(() => {
  const tenths = new Map<number, ChartRating[]>()
  for (const chart of [...filtered.value].sort((a, b) => b.estimate - a.estimate || a.musicId - b.musicId)) {
    const key = Math.floor(chart.estimate * 10 + 1e-6)
    const row = tenths.get(key)
    if (row) row.push(chart)
    else tenths.set(key, [chart])
  }
  const out: { whole: number; count: number; rows: { key: number; text: string; charts: ChartRating[] }[] }[] = []
  for (const [key, charts] of tenths) {
    const whole = Math.floor(key / 10)
    let section = out[out.length - 1]
    if (section?.whole !== whole) out.push(section = { whole, count: 0, rows: [] })
    section.count += charts.length
    section.rows.push({ key, text: (key / 10).toFixed(1), charts })
  }
  return out
})

const shown = ref(PAGE)
watch(sorted, () => { shown.value = PAGE })
const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
watch(sentinel, (element) => {
  observer?.disconnect()
  if (!element) return
  observer = new IntersectionObserver((entries) => { if (entries[0]?.isIntersecting) shown.value += PAGE }, { rootMargin: '400px' })
  observer.observe(element)
})
onBeforeUnmount(() => observer?.disconnect())

const titleOf = (chart: ChartRating) => props.musics.get(chart.musicId)?.title ?? `#${chart.musicId}`
const tooltip = (chart: ChartRating) => `${zhMusics.inline('title', titleOf(chart))}\n拟合 ${chart.estimate.toFixed(2)} · 官方 ${officialText(chart.official)}`
const delta = (chart: ChartRating) => chart.estimate - chart.official

function sortBy(key: SortKey) {
  if (sort.value === key) descending.value = !descending.value
  else {
    sort.value = key
    descending.value = true
  }
}

function reset() {
  level.value = ''
  tag.value = ''
  result.value = ''
  search.value = ''
}
</script>

<template>
  <div class="space-y-4">
    <div class="toolbar">
      <div class="flex w-full gap-1.5 overflow-x-auto" role="group" aria-label="难度">
        <button
          v-for="item in difficulties"
          :key="item"
          type="button"
          class="chip"
          :style="difficulty === item ? { ...difficultyStyle(item), borderColor: 'transparent', fontWeight: 700 } : undefined"
          :aria-pressed="difficulty === item"
          @click="difficulty = item"
        >
          {{ DIFFICULTY_LABELS[item] }}
        </button>
      </div>
      <label class="input input-sm flex min-w-44 flex-1 items-center gap-2">
        <Search class="h-4 w-4 opacity-50" />
        <input v-model="search" type="search" class="min-w-0 grow" placeholder="搜索歌曲、别名" aria-label="搜索歌曲" />
      </label>
      <select v-model="level" class="select select-sm w-auto" aria-label="官方等级">
        <option value="">全部官方等级</option>
        <option v-for="item in levels" :key="item" :value="String(item)">官方 {{ officialText(item) }}</option>
      </select>
      <select v-model="tag" class="select select-sm w-auto" aria-label="突出的配置">
        <option value="">全部配置</option>
        <option v-for="item in ratings.tags" :key="item.name" :value="item.name">{{ item.name }}</option>
      </select>
      <select v-if="hasResults" v-model="result" class="select select-sm w-auto" aria-label="我的成绩">
        <option value="">全部成绩</option>
        <option value="no_fc">还没 FC</option>
        <option value="no_ap">还没 AP</option>
      </select>
      <div class="join ml-auto">
        <button type="button" class="btn btn-sm join-item" :class="{ 'btn-primary': mode === 'wall' }" :aria-pressed="mode === 'wall'" title="定数表" aria-label="定数表" @click="mode = 'wall'"><LayoutGrid class="h-4 w-4" /></button>
        <button type="button" class="btn btn-sm join-item" :class="{ 'btn-primary': mode === 'list' }" :aria-pressed="mode === 'list'" title="列表，可以换排序" aria-label="列表" @click="mode = 'list'"><List class="h-4 w-4" /></button>
      </div>
    </div>

    <div v-if="!filtered.length" class="panel empty-state">
      <SearchX />
      <p>没有符合条件的谱面</p>
      <button type="button" class="btn btn-sm btn-ghost" @click="reset">清除筛选</button>
    </div>

    <!-- 定数表 -->
    <template v-else-if="mode === 'wall'">
      <p class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-base-content/60">
        <span>{{ filtered.length }} 张谱，点封面看单谱分析</span>
        <span class="inline-flex items-center gap-1"><span class="mark is-up"><TrendingUp /></span>比官方等级高 {{ NOTABLE }} 以上</span>
        <span class="inline-flex items-center gap-1"><span class="mark is-down"><TrendingDown /></span>低 {{ NOTABLE }} 以上</span>
      </p>
      <section v-for="section in sections" :key="section.whole" class="panel wall">
        <header class="wall__head">
          <span class="num wall__whole">{{ section.whole }}</span>
          <span class="text-xs text-base-content/55">{{ section.count }} 张</span>
        </header>
        <div class="wall__rows">
          <div v-for="row in section.rows" :key="row.key" class="wall__row">
            <span class="num wall__tenth">{{ row.text }}</span>
            <div class="wall__charts">
              <button v-for="chart in row.charts" :key="chart.key" type="button" class="cover" :title="tooltip(chart)" :aria-label="tooltip(chart)" @click="emit('open', chart)">
                <AssetImage :src="jacket(chart.musicId)" alt="" class="cover__image" />
                <span v-if="Math.abs(delta(chart)) >= NOTABLE" class="mark cover__mark" :class="delta(chart) > 0 ? 'is-up' : 'is-down'"><TrendingUp v-if="delta(chart) > 0" /><TrendingDown v-else /></span>
                <RankBadge :rank="rankOf(chart)" class="cover__rank" />
                <span class="num cover__level">{{ officialText(chart.official) }}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </template>

    <!-- 列表 -->
    <template v-else>
      <div class="flex flex-wrap items-center gap-1.5 px-1" role="group" aria-label="排序">
        <button v-for="item in SORTS" :key="item.value" type="button" class="chip" :class="{ 'is-active': sort === item.value }" :aria-pressed="sort === item.value" @click="sortBy(item.value)">
          {{ item.label }}
          <component :is="descending ? ArrowDown : ArrowUp" v-if="sort === item.value" class="h-3.5 w-3.5" />
        </button>
        <span class="ml-auto text-xs text-base-content/60">{{ filtered.length }} 张谱</span>
      </div>
      <div class="panel divide-y divide-base-300 overflow-hidden">
        <button v-for="chart in sorted.slice(0, shown)" :key="chart.key" type="button" class="line" @click="emit('open', chart)">
          <AssetImage :src="jacket(chart.musicId)" alt="" class="h-12 w-12 shrink-0 rounded-md object-cover" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-semibold"><ZhText :text="titleOf(chart)" table="musics" path="title" layout="inline" /></span>
            <span class="mt-1 flex items-center gap-1.5 overflow-hidden">
              <DifficultyBadge :difficulty="chart.difficulty" :official="chart.official" />
              <RankBadge :rank="rankOf(chart)" class="shrink-0" />
              <span class="truncate text-xs text-base-content/60">{{ chart.tags.slice(0, 4).map(t => ratings.tags[t]?.name).join(' · ') }}</span>
            </span>
          </span>
          <span class="line__cell hidden md:block"><b class="num">{{ chart.ap === null ? '—' : chart.ap.toFixed(2) }}</b><i>AP 定数</i></span>
          <span class="line__cell hidden md:block"><b>{{ chart.fcBand === null ? '—' : FC_BANDS[chart.fcBand + 2] }}</b><i>同级 FC</i></span>
          <span class="line__cell"><b class="num text-lg! text-primary">{{ chart.estimate.toFixed(2) }}</b><i class="num">{{ signed(delta(chart)) }}</i></span>
        </button>
      </div>
      <div v-if="shown < sorted.length" ref="sentinel" class="h-8"></div>
    </template>
  </div>
</template>

<style scoped>
.wall {
  display: flex;
  flex-direction: column;
  content-visibility: auto;
  contain-intrinsic-size: auto 480px;
}

.wall__head {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.625rem 0.875rem 0;
}

.wall__whole {
  color: var(--color-primary);
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
}

.wall__rows {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 0.875rem 1.125rem;
  min-width: 0;
  padding: 0.75rem 0.875rem 1rem;
}

/* 定数写在一条细线上，下面是这一档的封面；谱少的几档并排，多的自己占满一行 */
.wall__row {
  min-width: 0;
}

.wall__tenth {
  display: block;
  margin-bottom: 0.4375rem;
  border-bottom: 1px solid var(--color-base-300);
  color: color-mix(in oklab, var(--color-base-content) 78%, transparent);
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.5rem;
}

.wall__charts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.cover {
  position: relative;
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 0.5rem;
  background-color: var(--color-base-300);
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.cover:hover {
  z-index: 1;
  box-shadow: 0 0 0 2px var(--color-primary);
  transform: scale(1.06);
}

.cover__image {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.cover__level {
  position: absolute;
  right: 0.1875rem;
  bottom: 0.1875rem;
  padding: 0 0.25rem;
  border-radius: 0.25rem;
  background-color: rgb(12 14 20 / 0.76);
  color: #fff;
  font-size: 0.625rem;
  font-weight: 600;
  line-height: 0.9375rem;
}

.cover__rank {
  position: absolute;
  top: 0.125rem;
  right: 0.125rem;
  height: 0.9375rem;
  filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.5));
}

.mark {
  display: inline-grid;
  place-items: center;
  width: 1rem;
  height: 1rem;
  border-radius: 0.25rem;
}

.mark :deep(svg) {
  width: 0.75rem;
  height: 0.75rem;
  stroke-width: 3;
}

.mark.is-up {
  background-color: #c2410c;
  color: #fff;
}

.mark.is-down {
  background-color: #0369a1;
  color: #fff;
}

.cover__mark {
  position: absolute;
  bottom: 0.1875rem;
  left: 0.1875rem;
}

.line {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.625rem 0.875rem;
  text-align: left;
  cursor: pointer;
  content-visibility: auto;
  contain-intrinsic-size: auto 68px;
}

.line:hover {
  background-color: color-mix(in oklab, var(--color-primary) 6%, transparent);
}

.line__cell {
  flex: none;
  width: 4.75rem;
  text-align: right;
}

.line__cell b {
  display: block;
  font-size: 0.875rem;
  line-height: 1.375rem;
}

.line__cell i {
  color: color-mix(in oklab, var(--color-base-content) 55%, transparent);
  font-size: 0.6875rem;
  font-style: normal;
}

@media (min-width: 768px) {
  .wall {
    flex-direction: row;
  }

  .wall__head {
    flex: none;
    flex-direction: column;
    gap: 0.25rem;
    width: 5.5rem;
    padding: 1rem 0 1rem 1.125rem;
    border-right: 1px solid var(--color-base-300);
  }

  .wall__whole {
    font-size: 2.75rem;
  }

  .cover {
    width: 3.875rem;
    height: 3.875rem;
  }
}
</style>
