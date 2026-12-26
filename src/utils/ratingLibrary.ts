import type { ChartLevels, ChartRating } from './chartRating'
import { DIFFICULTY_ORDER } from './difficulty'

/** 定数表的筛选与排序：都是纯函数，条件写在地址里，可以直接把链接发给别人 */

export type RatingView = 'cards' | 'table' | 'wall'

export interface RatingChoice {
  query: string
  difficulties: string[]
  /** 拟合定数的范围，精确到 0.1；null 是不限 */
  min: number | null
  max: number | null
  /** 官方等级，31.5 是 31+ */
  official: number | null
  tags: string[]
  result: '' | 'no_fc' | 'no_ap'
  /** SORTS 里的一项，或配置的名字 */
  sort: string
  rising: boolean
  view: RatingView
  /** 配置的数值只和同级谱比；否则和选中难度的全部谱比 */
  peers: boolean
}

export const DEFAULT_CHOICE: Readonly<RatingChoice> = {
  query: '', difficulties: ['master', 'append'], min: null, max: null, official: null, tags: [],
  result: '', sort: 'estimate', rising: false, view: 'cards', peers: false,
}

export const SORTS: readonly { key: string; label: string }[] = [
  { key: 'estimate', label: '拟合定数' },
  { key: 'official', label: '官方等级' },
  { key: 'delta', label: '与官方的差' },
  { key: 'ap', label: 'AP 定数' },
  { key: 'fc', label: '同级 FC 难度' },
  { key: 'load', label: '动作负荷' },
  { key: 'combo', label: '物量' },
  { key: 'seconds', label: '时长' },
  { key: 'date', label: '收录时间' },
  { key: 'title', label: '曲名' },
]
const SORT_KEYS = new Set(SORTS.map(sort => sort.key))

/** 比八成的谱更多时画成深色 */
export const MARKED = 80

/** 只有曲名从小到大开始排 */
export const risingAtFirst = (sort: string) => sort === 'title'

/** 地址里由筛选占用的参数，其余的（如 tab）不动 */
export const CHOICE_KEYS = ['q', 'd', 'min', 'max', 'level', 'tag', 'result', 'sort', 'order', 'view', 'by'] as const

type Query = Record<string, unknown>
const text = (query: Query, key: string) => typeof query[key] === 'string' ? query[key] as string : ''
const tenth = (value: string) => /^\d{1,2}(\.\d)?$/.test(value) ? Number(value) : null

export function readChoice(query: Query, tagNames: readonly string[]): RatingChoice {
  const wanted = text(query, 'd').split(',')
  const difficulties = DIFFICULTY_ORDER.filter(difficulty => wanted.includes(difficulty))
  const sort = text(query, 'sort')
  const known = SORT_KEYS.has(sort) || tagNames.includes(sort) ? sort : DEFAULT_CHOICE.sort
  const result = text(query, 'result')
  const view = text(query, 'view')
  return {
    query: text(query, 'q').slice(0, 60),
    difficulties: difficulties.length ? difficulties : [...DEFAULT_CHOICE.difficulties],
    min: tenth(text(query, 'min')),
    max: tenth(text(query, 'max')),
    official: tenth(text(query, 'level')),
    tags: [...new Set(text(query, 'tag').split(','))].filter(tag => tagNames.includes(tag)),
    result: result === 'no_fc' || result === 'no_ap' ? result : '',
    sort: known,
    rising: text(query, 'order') ? text(query, 'order') === 'asc' : risingAtFirst(known),
    view: view === 'table' || view === 'wall' ? view : 'cards',
    peers: text(query, 'by') === 'level',
  }
}

/** 和默认一样的不写 */
export function writeChoice(choice: RatingChoice): Record<string, string> {
  const query: Record<string, string> = {}
  const put = (key: string, value: string | number | null, usual = '') => {
    if (value !== null && String(value) !== usual) query[key] = String(value)
  }
  put('q', choice.query.trim())
  put('d', choice.difficulties.join(','), DEFAULT_CHOICE.difficulties.join(','))
  put('min', choice.min)
  put('max', choice.max)
  put('level', choice.official)
  put('tag', choice.tags.join(','))
  put('result', choice.result)
  put('sort', choice.sort, DEFAULT_CHOICE.sort)
  put('order', choice.rising ? 'asc' : 'desc', risingAtFirst(choice.sort) ? 'asc' : 'desc')
  put('view', choice.view, DEFAULT_CHOICE.view)
  put('by', choice.peers ? 'level' : '')
  return query
}

export const tenthOf = (chart: ChartRating) => Math.floor(chart.estimate * 10 + 1e-6)

export function inRange(chart: ChartRating, choice: Pick<RatingChoice, 'min' | 'max'>): boolean {
  const at = tenthOf(chart)
  return (choice.min === null || at >= Math.round(choice.min * 10)) && (choice.max === null || at <= Math.round(choice.max * 10))
}

/**
 * 各配置在这些谱里比百分之几的更多，1–99，没有这种配置时为 0。
 * 没有跨等级的数据时退回和同级谱比的数值。
 */
export function standingsOf(charts: readonly ChartRating[], levels: ChartLevels | null, tagCount: number): Map<string, readonly number[]> {
  if (!levels) return new Map(charts.map(chart => [chart.key, chart.relative]))
  const order = Array.from({ length: tagCount }, (_, tag) => {
    const values: number[] = []
    for (const chart of charts) {
      const level = levels.get(chart.key)?.[tag] ?? 0
      if (level > 0) values.push(level)
    }
    return Uint16Array.from(values).sort()
  })
  const below = (values: Uint16Array, level: number) => {
    let low = 0
    let high = values.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (values[middle]! < level) low = middle + 1
      else high = middle
    }
    return low
  }
  return new Map(charts.map((chart) => {
    const own = levels.get(chart.key)
    if (!own) return [chart.key, chart.relative]
    return [chart.key, own.map((level, tag) => level > 0 ? Math.min(99, Math.max(1, Math.round(100 * below(order[tag]!, level) / order[tag]!.length))) : 0)]
  }))
}

interface SortContext {
  tagNames: readonly string[]
  levels: ChartLevels | null
  musics: ReadonlyMap<number, { title: string; pronunciation?: string; publishedAt: number }>
}

/** 没有这项数据时为 null */
export function sortValue(chart: ChartRating, sort: string, { tagNames, levels, musics }: SortContext): number | string | null {
  switch (sort) {
    case 'estimate': return chart.estimate
    case 'official': return chart.official
    case 'delta': return chart.estimate - chart.official
    case 'ap': return chart.ap
    case 'fc': return chart.fcIndex
    case 'load': return chart.load
    case 'combo': return chart.combo
    case 'seconds': return chart.seconds
    case 'date': return musics.get(chart.musicId)?.publishedAt ?? null
    case 'title': {
      const music = musics.get(chart.musicId)
      return music ? music.pronunciation || music.title : null
    }
    default: {
      const tag = tagNames.indexOf(sort)
      return (levels?.get(chart.key) ?? chart.relative)[tag] || null
    }
  }
}

const words = new Intl.Collator(['ja', 'zh-CN', 'en'], { numeric: true, sensitivity: 'base' })

/** 没有这项数据的谱不论方向都排在最后；相同时定数高的在前 */
export function sortCharts(charts: readonly ChartRating[], choice: Pick<RatingChoice, 'sort' | 'rising'>, context: SortContext): ChartRating[] {
  const sign = choice.rising ? 1 : -1
  return charts
    .map(chart => ({ chart, value: sortValue(chart, choice.sort, context) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value !== b.value) return a.value === null ? 1 : -1
      } else {
        const order = typeof a.value === 'string' ? words.compare(a.value, String(b.value)) : a.value - Number(b.value)
        if (order) return sign * order
      }
      return b.chart.estimate - a.chart.estimate || a.chart.musicId - b.chart.musicId
    })
    .map(row => row.chart)
}

export interface Histogram { low: number; high: number; bins: Map<number, Map<string, number>> }

/** 每 0.1 一格按难度计数。远低于其他谱的几张并进第一格，免得左边空一大片 */
export function histogram(charts: readonly ChartRating[], from?: number): Histogram {
  const tenths = charts.map(tenthOf).sort((a, b) => a - b)
  const low = from ?? tenths[Math.floor(tenths.length / 100)] ?? 0
  const bins = new Map<number, Map<string, number>>()
  for (const chart of charts) {
    const at = Math.max(low, tenthOf(chart))
    let counts = bins.get(at)
    if (!counts) bins.set(at, counts = new Map())
    counts.set(chart.difficulty, (counts.get(chart.difficulty) ?? 0) + 1)
  }
  return { low, high: tenths[tenths.length - 1] ?? 0, bins }
}
