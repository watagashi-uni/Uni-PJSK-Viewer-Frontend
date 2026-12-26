<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowDown, ArrowUp, ChevronDown, LayoutGrid, LayoutList, RotateCcw, Search, SearchX, Table2 } from 'lucide-vue-next'
import RangeHistogram from './RangeHistogram.vue'
import RatingCard from './RatingCard.vue'
import RatingHeat from './RatingHeat.vue'
import RatingWall from './RatingWall.vue'
import { useChartRatings } from '@/composables/useChartRatings'
import { useMusicAliases } from '@/composables/useMusicAliases'
import type { RatingMusic } from '@/composables/useRatingMusics'
import { useZh } from '@/composables/useZh'
import { FC_BANDS, officialText, signed, timeText, type ChartRating, type ChartRatings } from '@/utils/chartRating'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER, difficultyStyle } from '@/utils/difficulty'
import { joinSearchText, matchAlias, normalizeSearchText } from '@/utils/globalSearch'
import { toRomaji } from '@/utils/kanaToRomaji'
import type { MusicResults } from '@/utils/musicResults'
import {
  CHOICE_KEYS, DEFAULT_CHOICE, histogram, inRange, readChoice, risingAtFirst, sortCharts, SORTS, standingsOf, writeChoice,
  type RatingView,
} from '@/utils/ratingLibrary'

const props = defineProps<{
  ratings: ChartRatings
  musics: ReadonlyMap<number, RatingMusic>
  visible: ReadonlySet<number>
  results: MusicResults
  hasResults: boolean
  jacket: (musicId: number) => string
}>()
const emit = defineEmits<{ open: [chart: ChartRating] }>()

const PAGE = 48
const VIEWS: { value: RatingView; label: string; icon: typeof LayoutGrid }[] = [
  { value: 'cards', label: '卡片', icon: LayoutList },
  { value: 'table', label: '配置表', icon: Table2 },
  { value: 'wall', label: '封面墙', icon: LayoutGrid },
]

const { levels, ensureLevels } = useChartRatings()
onMounted(ensureLevels)

// ----- 条件，和地址同步 -----

const route = useRoute()
const router = useRouter()
const tagNames = computed(() => props.ratings.tags.map(tag => tag.name))
const choice = reactive(readChoice(route.query, tagNames.value))
const signature = () => JSON.stringify(writeChoice(choice))

let timer: ReturnType<typeof setTimeout> | undefined
const page = route.path
watch(signature, () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    timer = undefined
    if (route.path !== page) return
    const query: Record<string, unknown> = { ...route.query }
    for (const key of CHOICE_KEYS) delete query[key]
    void router.replace({ query: { ...query, ...writeChoice(choice) } as typeof route.query })
  }, 250)
})
onBeforeUnmount(() => clearTimeout(timer))
// 后退，或从单谱分析点「同类谱面」过来
watch(() => route.query, (query) => {
  if (route.path !== page) return
  const next = readChoice(query, tagNames.value)
  if (JSON.stringify(writeChoice(next)) === signature() || timer !== undefined) return
  Object.assign(choice, next)
})

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value]
}
function toggleDifficulty(value: string) {
  const next = toggle(choice.difficulties, value)
  // 至少留一个
  if (next.length) choice.difficulties = DIFFICULTY_ORDER.filter(difficulty => next.includes(difficulty))
}
function sortBy(key: string) {
  if (choice.sort === key) choice.rising = !choice.rising
  else {
    choice.sort = key
    choice.rising = risingAtFirst(key)
  }
}
function pickSort(key: string) {
  choice.sort = key
  choice.rising = risingAtFirst(key)
}
const isFiltered = computed(() => !!choice.query.trim() || choice.min !== null || choice.max !== null || choice.official !== null
  || !!choice.tags.length || !!choice.result || choice.difficulties.join() !== DEFAULT_CHOICE.difficulties.join())
function reset() {
  const { sort, rising, view, peers } = choice
  Object.assign(choice, { ...DEFAULT_CHOICE, difficulties: [...DEFAULT_CHOICE.difficulties], tags: [], sort, rising, view, peers })
}

// ----- 搜索 -----

const zhMusics = useZh('musics')
const aliases = useMusicAliases()
watch(() => choice.query, (text) => { if (text.trim()) aliases.ensure() }, { immediate: true })
const searchTexts = computed(() => new Map([...props.musics.values()].map(music => [music.id, joinSearchText([
  zhMusics.searchText('title', music.title), music.pronunciation, toRomaji(music.pronunciation ?? ''), music.composer,
])])))
const matched = computed(() => {
  const query = normalizeSearchText(choice.query)
  if (!query) return null
  const ids = new Set<number>()
  for (const [id, text] of searchTexts.value) {
    const list = aliases.lists.value?.get(id)
    if (text.includes(query) || String(id) === query || (list && matchAlias(list, query))) ids.add(id)
  }
  return ids
})

// ----- 筛选与排序 -----

const pool = computed(() => props.ratings.charts.filter(c => choice.difficulties.includes(c.difficulty) && props.visible.has(c.musicId)))
const officials = computed(() => [...new Set(pool.value.map(c => c.official))].sort((a, b) => b - a))
watch(officials, (list) => { if (choice.official !== null && list.length && !list.includes(choice.official)) choice.official = null })
const wantedTags = computed(() => choice.tags.map(name => tagNames.value.indexOf(name)))
const rankOf = (chart: ChartRating) => props.results[chart.musicId]?.[chart.difficulty]

/** 除定数范围外都符合的，用来画分布 */
const candidates = computed(() => pool.value.filter((chart) => {
  if (choice.official !== null && chart.official !== choice.official) return false
  if (!wantedTags.value.every(tag => chart.tags.includes(tag))) return false
  if (matched.value && !matched.value.has(chart.musicId)) return false
  if (props.hasResults && choice.result) {
    const rank = rankOf(chart)
    if (rank === 'AP' || (choice.result === 'no_fc' && rank === 'FC')) return false
  }
  return true
}))
const axis = computed(() => histogram(pool.value))
const distribution = computed(() => ({ ...histogram(candidates.value, axis.value.low), high: axis.value.high }))
const filtered = computed(() => candidates.value.filter(chart => inRange(chart, choice)))
/** 和同级谱比时不用跨等级的数据 */
const scale = computed(() => choice.peers ? null : levels.value)
const sorted = computed(() => sortCharts(filtered.value, { sort: choice.sort, rising: choice.rising }, { tagNames: tagNames.value, levels: scale.value, musics: props.musics }))
const standings = computed(() => standingsOf(pool.value, scale.value, tagNames.value.length))
const sortedTag = computed(() => tagNames.value.indexOf(choice.sort))
const sortedMeaning = computed(() => props.ratings.tags[sortedTag.value]?.meaning)

const day = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'numeric', day: 'numeric' })
/** 卡片上写出排序用的那一项；定数和官方等级本来就有 */
function valueText(chart: ChartRating): string {
  switch (choice.sort) {
    case 'estimate': case 'official': case 'title': return ''
    case 'delta': return `差 ${signed(chart.estimate - chart.official)}`
    case 'ap': return chart.ap === null ? 'AP —' : `AP ${chart.ap.toFixed(2)}`
    case 'fc': return chart.fcBand === null ? 'FC —' : `FC ${FC_BANDS[chart.fcBand + 2]}`
    case 'load': return chart.load === null ? '负荷 —' : `负荷 ${chart.load.toFixed(1)}`
    case 'combo': return `${chart.combo.toLocaleString()} 物量`
    case 'seconds': return timeText(chart.seconds)
    case 'date': return day.format(props.musics.get(chart.musicId)?.publishedAt ?? 0)
    default: return `${choice.sort} ${standings.value.get(chart.key)?.[sortedTag.value] || '无'}`
  }
}
const titleOf = (chart: ChartRating) => props.musics.get(chart.musicId)?.title ?? `#${chart.musicId}`

// ----- 配置按钮：平时只放常用的一排 -----

const COMMON = ['手速', '交互', '楼梯', '纵连', '双押', '体力', '节奏精度', '变拍', '大移动', '出张', '滑键', 'trace', '锁手', '尾判', '变速']
const showsAllTags = ref(false)
const tagChips = computed(() => showsAllTags.value ? props.ratings.tags : props.ratings.tags.filter(tag => COMMON.includes(tag.name) || choice.tags.includes(tag.name)))

// ----- 往下滚时继续显示 -----

const shown = ref(PAGE)
watch(sorted, () => { shown.value = PAGE })
const sentinel = useTemplateRef<HTMLElement>('sentinel')
let observer: IntersectionObserver | null = null
watch(sentinel, (element) => {
  observer?.disconnect()
  if (!element) return
  observer = new IntersectionObserver((entries) => { if (entries[0]?.isIntersecting) shown.value += PAGE }, { rootMargin: '600px' })
  observer.observe(element)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="space-y-4">
    <section class="panel grid gap-4 p-4" aria-label="筛选">
      <div class="flex flex-wrap items-center gap-2">
        <label class="input flex min-w-52 flex-1 items-center gap-2">
          <Search class="h-4 w-4 opacity-50" />
          <input v-model="choice.query" type="search" class="min-w-0 grow" placeholder="搜索歌曲、别名" aria-label="搜索歌曲" maxlength="60" />
        </label>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="难度">
          <button
            v-for="item in DIFFICULTY_ORDER"
            :key="item"
            type="button"
            class="chip"
            :style="choice.difficulties.includes(item) ? { ...difficultyStyle(item), borderColor: 'transparent', fontWeight: 700 } : undefined"
            :aria-pressed="choice.difficulties.includes(item)"
            @click="toggleDifficulty(item)"
          >
            {{ DIFFICULTY_LABELS[item] }}
          </button>
        </div>
      </div>

      <RangeHistogram v-model:min="choice.min" v-model:max="choice.max" :data="distribution" :difficulties="choice.difficulties" />

      <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="突出的配置，可以多选">
        <button v-for="item in tagChips" :key="item.name" type="button" class="chip" :class="{ 'is-active': choice.tags.includes(item.name) }" :aria-pressed="choice.tags.includes(item.name)" :title="item.meaning" @click="choice.tags = toggle(choice.tags, item.name)">{{ item.name }}</button>
        <button type="button" class="btn btn-ghost btn-sm gap-1" :aria-expanded="showsAllTags" @click="showsAllTags = !showsAllTags">{{ showsAllTags ? '收起' : `全部 ${ratings.tags.length} 种` }}<ChevronDown class="h-3.5 w-3.5 transition-transform" :class="{ 'rotate-180': showsAllTags }" /></button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select v-model="choice.official" class="select select-sm w-auto" aria-label="官方等级">
          <option :value="null">全部官方等级</option>
          <option v-for="item in officials" :key="item" :value="item">官方 {{ officialText(item) }}</option>
        </select>
        <select v-if="hasResults" v-model="choice.result" class="select select-sm w-auto" aria-label="我的成绩">
          <option value="">全部成绩</option>
          <option value="no_fc">还没 FC</option>
          <option value="no_ap">还没 AP</option>
        </select>
        <button v-if="isFiltered" type="button" class="btn btn-ghost btn-sm ml-auto gap-1" @click="reset"><RotateCcw class="h-3.5 w-3.5" />清空条件</button>
      </div>
    </section>

    <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
      <p class="mr-auto text-sm" aria-live="polite"><b class="num text-lg">{{ filtered.length }}</b> 张谱<span v-if="sortedMeaning && choice.view !== 'wall'" class="ml-3 text-xs text-base-content/65">{{ choice.sort }}：{{ sortedMeaning }}</span></p>
      <div v-if="choice.view !== 'wall'" class="flex items-center gap-1.5">
        <select class="select select-sm w-auto" aria-label="排序" :value="choice.sort" @change="pickSort(($event.target as HTMLSelectElement).value)">
          <option v-for="item in SORTS" :key="item.key" :value="item.key">按{{ item.label }}</option>
          <optgroup label="按配置">
            <option v-for="item in tagNames" :key="item" :value="item">{{ item }}</option>
          </optgroup>
        </select>
        <button type="button" class="btn btn-sm btn-square" :aria-label="choice.rising ? '现在从小到大，点击反过来' : '现在从大到小，点击反过来'" :title="choice.rising ? '从小到大' : '从大到小'" @click="choice.rising = !choice.rising"><component :is="choice.rising ? ArrowUp : ArrowDown" class="h-4 w-4" /></button>
      </div>
      <select v-if="choice.view === 'table' || (choice.view === 'cards' && sortedTag >= 0)" v-model="choice.peers" class="select select-sm w-auto" aria-label="配置的数值和哪些谱比">
        <option :value="false">和全部谱比</option>
        <option :value="true">和同级谱比</option>
      </select>
      <div class="join" role="group" aria-label="显示方式">
        <button v-for="item in VIEWS" :key="item.value" type="button" class="btn btn-sm join-item gap-1.5" :class="{ 'btn-primary': choice.view === item.value }" :aria-pressed="choice.view === item.value" @click="choice.view = item.value"><component :is="item.icon" class="h-4 w-4" />{{ item.label }}</button>
      </div>
    </div>

    <div v-if="!filtered.length" class="panel empty-state">
      <SearchX />
      <p>没有符合条件的谱面</p>
      <button type="button" class="btn btn-sm btn-ghost" @click="reset">清空条件</button>
    </div>
    <RatingWall v-else-if="choice.view === 'wall'" :charts="filtered" :results="results" :title-of="titleOf" :jacket="jacket" @open="emit('open', $event)" />
    <RatingHeat v-else-if="choice.view === 'table'" :charts="sorted" :tags="ratings.tags" :standings="standings" :peers="choice.peers" :results="results" :title-of="titleOf" :jacket="jacket" :sort="choice.sort" :rising="choice.rising" @open="emit('open', $event)" @sort="sortBy" />
    <template v-else>
      <div class="cards">
        <RatingCard v-for="chart in sorted.slice(0, shown)" :key="chart.key" :chart="chart" :title="titleOf(chart)" :jacket="jacket(chart.musicId)" :rank="rankOf(chart)" :tags="ratings.tags" :wanted="choice.tags" :sorted="sortedTag" :value="valueText(chart)" @open="emit('open', chart)" />
      </div>
      <div v-if="shown < sorted.length" ref="sentinel" class="h-8"></div>
    </template>
  </div>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 18.5rem), 1fr));
  gap: 0.75rem;
}
</style>
