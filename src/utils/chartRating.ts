/** 拟合定数：由 pjsk-rating 只看谱面算出的难度，仅供参考。数据按谱面更新，不跟 master 版本走 */

export const RATING_REPOSITORY = 'https://github.com/watagashi-uni/pjsk-rating'

export interface ChartRating {
  key: string
  musicId: number
  difficulty: string
  /** 官方等级，带 + 的按 .5 计 */
  official: number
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
    tags: (data.tags as [string, string][]).map(([name, meaning]) => ({ name, meaning })),
    charts,
    byKey: new Map(charts.map(chart => [chart.key, chart])),
  }
}

export function parseDetail(data: any, chart: ChartRating, difficulties: readonly string[]): ChartDetail | null {
  const row = data?.charts?.[`${chart.musicId}-${difficulties.indexOf(chart.difficulty)}`]
  if (!row) return null
  const [start, curve, windows] = row as [number, string, [number, number[]][]]
  return {
    start,
    curve: [...curve].map(digit => parseInt(digit, 36) / 35),
    windows: windows.map(([time, tags]) => ({ time, tags })),
  }
}

/** 官方等级的写法：31.5 → "31+" */
export function officialText(official: number): string {
  return `${Math.floor(official)}${official % 1 ? '+' : ''}`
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
const RADAR = ['手速', '交互', '楼梯', '纵连', '4K', '双押', '体力', '节奏精度', '变拍', '大小键', '小粒', '大移动', '出张', '滑键', '描点', '曲折长条', '锁手', '换手', '尾判', '变速']
const RADAR_APPEND = ['手速', '交互', '楼梯', '4K', '多指键盘', '多押', '换指', '体力', '节奏精度', '变拍', '大小键', '小粒', '大移动', '出张', '滑键', '描点', '曲折长条', '锁手', '尾判', '变速']

export function radarNames(difficulty: string): readonly string[] {
  return difficulty === 'append' ? RADAR_APPEND : RADAR
}
