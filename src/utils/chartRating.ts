/** 拟合定数：由 pjsk-rating 只看谱面算出的难度，仅供参考。数据按谱面更新，不跟 master 版本走 */

export const RATING_REPOSITORY = 'https://github.com/watagashi-uni/pjsk-rating'

/** 一张谱的分析结果；自制谱没有编号，等级也可能没填 */
export interface ChartAnalysis {
  difficulty: string
  /** 官方等级（自制谱是作者写的），带 + 的按 .5 计 */
  official: number | null
  /** 拟合定数 */
  estimate: number
  /** 按社区 AP 难度表估计的 AP 定数，只有 MASTER 和 APPEND 有 */
  ap: number | null
  /** 初次 FC 在同等级里的难度，-2（明显偏易）到 2（明显偏难）；参考不足时为空 */
  fcBand: number | null
  fcIndex: number | null
  /** 同难度同等级里的 FC 难度名次（1 最难）和总数 */
  fcRank: [number, number] | null
  /** 熟练多指后的动作负荷相当于 MASTER 几级；loadEdge 为 1 表示不低于，-1 表示不高于 */
  load: number | null
  loadEdge: number
  /** 0 双指，1 建议多指，2 必须多指 */
  hands: number
  combo: number
  seconds: number
  /** 突出的配置（tags 的下标），最明显的在前 */
  tags: number[]
  /** 每种配置在同类别相近等级里强过百分之几的谱，0 表示没有 */
  relative: number[]
}

/** 官方谱面 */
export interface ChartRating extends ChartAnalysis {
  key: string
  musicId: number
  official: number
}

export interface RatingTag { name: string; meaning: string }

export interface ChartRatings {
  version: string
  updatedAt: number
  tags: RatingTag[]
  charts: ChartRating[]
  byKey: Map<string, ChartRating>
}

export interface ChartDetail {
  /** 第一颗键的时间（秒） */
  start: number
  /** 负荷曲线，相对这张谱自己的最高点，0 到 1 */
  curve: number[]
  /** 最难的几段：开始时间（秒，长 2 秒）和主要配置 */
  windows: { time: number; tags: number[] }[]
  /** 每种配置最密的两秒从第几秒开始，下标同 tags；没有这种配置时为 null */
  peaks: (number | null)[]
}

export const FC_BANDS = ['明显偏易', '偏易', '适中', '偏难', '明显偏难'] as const
export const HANDS = ['双指', '建议多指', '必须多指'] as const

export function chartKey(musicId: number, difficulty: string): string {
  return `${musicId}-${difficulty}`
}

export function parseRatings(data: any): ChartRatings {
  if (data?.schema !== 1 || !Array.isArray(data.charts)) throw new Error('拟合定数的数据格式不支持')
  const column = Object.fromEntries((data.fields as string[]).map((name, index) => [name, index]))
  const charts = (data.charts as any[][]).map((row): ChartRating => {
    const get = (name: string) => row[column[name]!]
    const musicId = get('musicId') as number
    const difficulty = data.difficulties[get('difficulty')] as string
    return {
      key: chartKey(musicId, difficulty),
      musicId,
      difficulty,
      official: get('official'),
      estimate: get('estimate'),
      ap: get('ap'),
      fcBand: get('fcBand'),
      fcIndex: get('fcIndex'),
      fcRank: get('fcRank'),
      load: get('load'),
      loadEdge: get('loadEdge'),
      hands: get('hands'),
      combo: get('combo'),
      seconds: get('seconds'),
      tags: get('tags'),
      relative: get('relative'),
    }
  })
  return {
    version: data.version,
    updatedAt: data.updatedAt,
    tags: parseTags(data.tags),
    charts,
    byKey: new Map(charts.map(chart => [chart.key, chart])),
  }
}

const parseTags = (tags: [string, string][]): RatingTag[] =>
  tags.map(([name, meaning]) => ({ name: traceWording(name), meaning: traceWording(meaning) }))

/** 数据里把 trace 写作「描点」，页面统一用玩家常用的叫法 */
function traceWording(text: string): string {
  return text
    .replace(/描点滑键/g, 'trace flick')
    .replace(/描点/g, 'trace')
    .replace(/(\p{Script=Han})(?=trace)/gu, '$1 ')
    .replace(/(trace|flick)(?=\p{Script=Han})/gu, '$1 ')
}

/** 配置高峰的时刻按 0.25 秒一格记 */
const PEAK_STEP = 0.25

/** 每张谱各配置的强度，和所有等级的谱比；用来跨等级排序。0 是没有这种配置 */
export type ChartLevels = ReadonlyMap<string, readonly number[]>

export function parseLevels(data: any, difficulties: readonly string[]): ChartLevels {
  if (data?.schema !== 1 || !data.charts) throw new Error('配置强度的数据格式不支持')
  return new Map(Object.entries(data.charts as Record<string, number[]>).map(([key, levels]) => {
    const [musicId, difficulty] = key.split('-')
    return [chartKey(Number(musicId), difficulties[Number(difficulty)]!), levels]
  }))
}

export function parseDetail(data: any, chart: ChartRating, difficulties: readonly string[]): ChartDetail | null {
  const row = data?.charts?.[`${chart.musicId}-${difficulties.indexOf(chart.difficulty)}`]
  return row ? detailOf(row) : null
}

type DetailRow = [number, string, [number, number[]][], number[]?]

function detailOf([start, curve, windows, peaks = []]: DetailRow): ChartDetail {
  return {
    start,
    curve: [...curve].map(digit => parseInt(digit, 36) / 35),
    windows: windows.map(([time, tags]) => ({ time, tags })),
    peaks: peaks.map(step => step < 0 ? null : start + step * PEAK_STEP),
  }
}

export interface CustomRating { chart: ChartAnalysis; detail: ChartDetail; tags: RatingTag[] }

/** 自制谱的分析结果，每次单独计算，配置的名字和说明也在里面 */
export function parseCustomRating(data: any): CustomRating {
  if (data?.schema !== 1 || !data.chart || !data.detail) throw new Error('分析结果的格式不支持')
  return { chart: data.chart, detail: detailOf(data.detail), tags: parseTags(data.tags) }
}

/** 官方等级的写法：31.5 → "31+" */
export function officialText(official: number): string {
  return `${Math.floor(official)}${official % 1 ? '+' : ''}`
}

/** "33"、"33+"、"33.5" → 33、33.5、33.5；认不出时为 null */
export function parseLevelText(text: string): number | null {
  const match = /^\s*(\d{1,2})(\+|\.[05])?\s*$/.exec(text)
  const level = match ? Number(match[1]) + (match[2] === '+' || match[2] === '.5' ? 0.5 : 0) : 0
  return level >= 1 && level <= 45 ? level : null
}

export function signed(value: number, digits = 2): string {
  const text = Math.abs(value).toFixed(digits)
  return Number(text) === 0 ? text : `${value < 0 ? '−' : '+'}${text}`
}

export function timeText(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** 配置图的各个角，相近的挨着；APPEND 换上多指才有的几种 */
const RADAR = ['手速', '交互', '楼梯', '纵连', '4K', '双押', '体力', '节奏精度', '变拍', '大小键', '小粒', '大移动', '出张', '滑键', 'trace', '曲折长条', '锁手', '换手', '尾判', '变速']
const RADAR_APPEND = ['手速', '交互', '楼梯', '4K', '多指键盘', '多押', '换指', '体力', '节奏精度', '变拍', '大小键', '小粒', '大移动', '出张', '滑键', 'trace', '曲折长条', '锁手', '尾判', '变速']

export function radarNames(difficulty: string): readonly string[] {
  return difficulty === 'append' ? RADAR_APPEND : RADAR
}
