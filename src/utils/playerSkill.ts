import type { ChartRating } from './chartRating'
import type { MusicResults, ResultRank } from './musicResults'

/**
 * 成绩分析：从每张谱的 Clear / FC / AP 看玩家在哪些配置上比自己的平均水平强或弱。
 *
 * 每张通过的谱是一次「有没有 FC」，每张 FC 的谱再是一次「有没有 AP」。两者都写成难度的
 * 逻辑回归，并共用一组配置系数：谱面某种配置比同级谱多出越多，成功率偏移越大。系数的先验
 * 以 0 为中心，成绩说明不了的配置会停在 0 附近，并带着很宽的区间。
 *
 * 难度取自拟合结果（FC 用官方与拟合的平均再按同级 FC 难度修正，AP 用 AP 定数），
 * 所以结论是「和同难度的谱相比」，不是和其他玩家相比。
 */

/** 拿来分析的配置，去掉了和别的几乎重合、或很少出现的 */
export const SKILLS = ['手速', '交互', '楼梯', '纵连', '4K', '双押', '体力', '变拍', '大小键', '小粒', '大移动', '滑键', '曲折长条', '锁手', '尾判', '变速'] as const

/** 比八成同级谱更多时，算「突出」这种配置 */
export const ASKS = 80
/** 分析至少要这么多张谱，成功和失败都不能太少 */
export const MIN_CHARTS = 40
const MIN_EACH = 10
/** 比 B30 最低一张再低这么多级以上的谱不分析：多半只是随手打过一次 */
const REACH = 5
/** 配置系数的先验标准差：配置多出一个标准差时成功率 logit 的变化。是假设值，不是统计出来的 */
const PRIOR = 0.3
const SCALE = 28
/** 突出某配置的谱，平均多出约 1.3 个标准差 */
const MARKED = 1.3
/** 95% 区间；差得太少的即使看得准也不算强弱 */
const SURE = 1.96
const LEAST = 0.2
const AP_ABOVE_FC = 0.33

export interface SkillResult {
  name: string
  /** 遇到突出这种配置的谱，相当于难度低了（正）或高了（负）多少级 */
  levels: number
  low: number
  high: number
  /** 95% 区间不含 0，并且差得够多 */
  clear: boolean
  /** 分析范围里突出这种配置的谱：张数、其中 FC 的张数、按平均水平预计的 FC 张数 */
  count: number
  fc: number
  expected: number
}

export interface PlayerSkill {
  /** 分析了多少张谱，和它们的最低难度 */
  charts: number
  floor: number
  /** FC、AP（已 FC 的前提下）各有一半把握的难度 */
  fcLevel: number
  apLevel: number
  skills: SkillResult[]
  /** 通过后 FC、AP 的把握 */
  chance: (chart: ChartRating) => { fc: number; ap: number }
}

export function fcDifficulty(chart: ChartRating): number {
  return (chart.official + chart.estimate) / 2 + 0.25 * (chart.fcIndex ?? 0)
}

export function apDifficulty(chart: ChartRating): number {
  return chart.ap ?? (chart.official + chart.estimate) / 2 + AP_ABOVE_FC
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

/** 正定矩阵求逆（Cholesky）；不正定时返回 null */
function invert(m: number[][]): number[][] | null {
  const n = m.length
  const l = m.map(() => new Array<number>(n).fill(0))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = m[i]![j]!
      for (let k = 0; k < j; k++) sum -= l[i]![k]! * l[j]![k]!
      if (i === j) {
        if (!(sum > 0)) return null
        l[i]![i] = Math.sqrt(sum)
      } else l[i]![j] = sum / l[j]![j]!
    }
  }
  const out = m.map(() => new Array<number>(n).fill(0))
  for (let c = 0; c < n; c++) {
    for (let i = 0; i < n; i++) {
      let sum = i === c ? 1 : 0
      for (let k = 0; k < i; k++) sum -= l[i]![k]! * out[k]![c]!
      out[i]![c] = sum / l[i]![i]!
    }
    for (let i = n - 1; i >= 0; i--) {
      let sum = out[i]![c]!
      for (let k = i + 1; k < n; k++) sum -= l[k]![i]! * out[k]![c]!
      out[i]![c] = sum / l[i]![i]!
    }
  }
  return out
}

// 参数顺序：FC 截距、FC 斜率、AP 截距、AP 斜率、APPEND 的偏移、各配置
const FC0 = 0
const FC1 = 1
const AP0 = 2
const AP1 = 3
const APPEND = 4
const FIRST = 5
/** 难度每高一级，成功率 logit 大约降多少（先验） */
const SLOPE = 1.5

export interface PlayedChart { chart: ChartRating; rank: ResultRank }

/** 取出有拟合数据的成绩；accept 用来排除已下架的歌 */
export function playedCharts(
  results: MusicResults,
  charts: readonly ChartRating[],
  accept: (chart: ChartRating) => boolean = () => true,
): PlayedChart[] {
  const out: PlayedChart[] = []
  for (const chart of charts) {
    const rank = results[chart.musicId]?.[chart.difficulty]
    if (rank && accept(chart)) out.push({ chart, rank })
  }
  return out
}

/** 成绩太少，或几乎全是 FC、全没有 FC 时返回 null */
export function analyzePlayer(played: readonly PlayedChart[], tagNames: readonly string[]): PlayerSkill | null {
  const columns = SKILLS.map(name => tagNames.indexOf(name))
  if (columns.some(column => column < 0)) return null
  const cleared = played.filter(({ rank }) => rank !== 'C').map(({ chart }) => fcDifficulty(chart)).sort((a, b) => b - a)
  const floor = (cleared[Math.min(29, cleared.length - 1)] ?? 0) - REACH
  const set = played.filter(({ chart }) => fcDifficulty(chart) >= floor)
  const failed = set.filter(({ rank }) => rank === 'C').length
  if (set.length < MIN_CHARTS || failed < MIN_EACH || set.length - failed < MIN_EACH) return null

  const size = FIRST + columns.length
  const middle = set.reduce((sum, { chart }) => sum + fcDifficulty(chart), 0) / set.length
  const raw = (chart: ChartRating) => columns.map(column => (chart.relative[column]! - 50) / SCALE)
  const means = columns.map(() => 0)
  for (const { chart } of set) raw(chart).forEach((v, i) => { means[i]! += v / set.length })
  const features = (chart: ChartRating) => raw(chart).map((v, i) => v - means[i]!)

  const rows: { x: number[]; hit: number }[] = []
  const row = (chart: ChartRating, x: number[], ap: boolean) => {
    const out = new Array<number>(size).fill(0)
    out[ap ? AP0 : FC0] = 1
    out[ap ? AP1 : FC1] = middle - (ap ? apDifficulty(chart) : fcDifficulty(chart))
    out[APPEND] = chart.difficulty === 'append' ? 1 : 0
    x.forEach((v, i) => { out[FIRST + i] = v })
    return out
  }
  for (const { chart, rank } of set) {
    const x = features(chart)
    rows.push({ x: row(chart, x, false), hit: rank === 'C' ? 0 : 1 })
    if (rank !== 'C') rows.push({ x: row(chart, x, true), hit: rank === 'AP' ? 1 : 0 })
  }

  const prior = new Array<number>(size).fill(0)
  const precision = new Array<number>(size).fill(1 / PRIOR ** 2)
  for (const i of [FC0, AP0]) precision[i] = 1 / 100
  for (const i of [FC1, AP1]) { prior[i] = SLOPE; precision[i] = 1 / 0.75 ** 2 }
  precision[APPEND] = 1 / 9

  const objective = (w: readonly number[]) => {
    let sum = 0
    for (let i = 0; i < size; i++) sum -= precision[i]! * (w[i]! - prior[i]!) ** 2 / 2
    for (const { x, hit } of rows) {
      let z = 0
      for (let i = 0; i < size; i++) z += x[i]! * w[i]!
      sum -= Math.log1p(Math.exp(-Math.abs(z))) + (hit ? Math.max(0, -z) : Math.max(0, z))
    }
    return sum
  }

  let guess = [...prior]
  let covariance: number[][] | null = null
  for (let turn = 0; turn < 60; turn++) {
    const gradient = guess.map((v, i) => precision[i]! * (prior[i]! - v))
    const hessian = guess.map((_, i) => {
      const line = new Array<number>(size).fill(0)
      line[i] = precision[i]!
      return line
    })
    for (const { x, hit } of rows) {
      let z = 0
      for (let i = 0; i < size; i++) z += x[i]! * guess[i]!
      const p = sigmoid(z)
      const weight = p * (1 - p)
      for (let i = 0; i < size; i++) {
        if (!x[i]) continue
        gradient[i]! += (hit - p) * x[i]!
        for (let j = 0; j < size; j++) hessian[i]![j]! += weight * x[i]! * x[j]!
      }
    }
    covariance = invert(hessian)
    if (!covariance) return null
    const step = covariance.map(line => line.reduce((sum, v, j) => sum + v * gradient[j]!, 0))
    // 牛顿法偶尔会走过头，目标变差时减半
    const before = objective(guess)
    let rate = 1
    let next = guess.map((v, i) => v + step[i]!)
    while (rate > 1e-3 && objective(next) < before - 1e-9) {
      rate /= 2
      next = guess.map((v, i) => v + rate * step[i]!)
    }
    guess = next
    if (Math.max(...step.map(Math.abs)) < 1e-6) break
  }
  if (!covariance || guess.some(v => !Number.isFinite(v)) || guess[FC1]! < 0.1 || guess[AP1]! < 0.1) return null

  const logit = (x: readonly number[], skills: boolean) => {
    let z = 0
    for (let i = 0; i < (skills ? size : FIRST); i++) z += x[i]! * guess[i]!
    return z
  }
  const perLevel = (guess[FC1]! + guess[AP1]!) / 2
  const skills = SKILLS.map((name, i): SkillResult => {
    const toLevels = MARKED / perLevel
    const value = guess[FIRST + i]!
    const spread = SURE * Math.sqrt(covariance![FIRST + i]![FIRST + i]!)
    let count = 0
    let fc = 0
    let expected = 0
    for (const { chart, rank } of set) {
      if (chart.relative[columns[i]!]! < ASKS) continue
      count++
      if (rank !== 'C') fc++
      expected += sigmoid(logit(row(chart, [], false), false))
    }
    return {
      name,
      levels: value * toLevels,
      low: (value - spread) * toLevels,
      high: (value + spread) * toLevels,
      clear: Math.abs(value) > spread && Math.abs(value) * toLevels >= LEAST,
      count,
      fc,
      expected,
    }
  })

  return {
    charts: set.length,
    floor,
    fcLevel: middle + guess[FC0]! / guess[FC1]!,
    apLevel: middle + guess[AP0]! / guess[AP1]!,
    skills,
    chance: (chart) => {
      const x = features(chart)
      const fc = sigmoid(logit(row(chart, x, false), true))
      return { fc, ap: fc * sigmoid(logit(row(chart, x, true), true)) }
    },
  }
}

export interface Pick {
  chart: ChartRating
  rank: ResultRank | null
  chance: number
  /** 达成后 B30 平均能涨多少 */
  gain: number
  /** 练习推荐：这张谱突出了哪些待加强的配置 */
  skills: string[]
}

export interface PickOptions {
  charts: readonly ChartRating[]
  results: MusicResults
  tagNames: readonly string[]
  constantOf: (chart: ChartRating) => number
  /** 当前 B30：每张的得分，和它们的谱面键 */
  best: ReadonlyMap<string, number>
  size?: number
}

/** 每首歌只留一张，按 order 从大到小取前几张 */
function take(picks: Pick[], order: (pick: Pick) => number, size: number): Pick[] {
  const seen = new Set<number>()
  return picks
    .sort((a, b) => order(b) - order(a) || b.chart.estimate - a.chart.estimate)
    .filter(({ chart }) => !seen.has(chart.musicId) && seen.add(chart.musicId))
    .slice(0, size)
}

export function pickCharts(skill: PlayerSkill, options: PickOptions): { fc: Pick[]; ap: Pick[]; practice: Pick[]; weak: string[] } {
  const { charts, results, tagNames, constantOf, best, size = 6 } = options
  const scores = [...best.values()]
  const lowest = scores.length < 30 ? 0 : Math.min(...scores)
  const gainOf = (chart: ChartRating, bonus: number) => Math.max(0, constantOf(chart) + bonus - (best.get(chart.key) ?? lowest)) / 30

  const sure = skill.skills.filter(s => s.clear && s.levels < 0)
  const weak = sure.sort((a, b) => a.levels - b.levels).slice(0, 3).map(s => s.name)
  const columns = weak.map(name => tagNames.indexOf(name))

  const fc: Pick[] = []
  const ap: Pick[] = []
  const practice: Pick[] = []
  for (const chart of charts) {
    if (fcDifficulty(chart) < skill.floor) continue
    const rank = results[chart.musicId]?.[chart.difficulty] ?? null
    if (rank === 'AP') continue
    const chance = skill.chance(chart)
    // 已经 FC 的谱，AP 不用再乘一次 FC 的把握
    const apChance = rank === 'FC' ? chance.ap / chance.fc : chance.ap
    ap.push({ chart, rank, chance: apChance, gain: gainOf(chart, 1.5), skills: [] })
    if (rank === 'FC') continue
    fc.push({ chart, rank, chance: chance.fc, gain: gainOf(chart, 0), skills: [] })
    const asked = weak.filter((_, i) => chart.relative[columns[i]!]! >= ASKS)
    if (asked.length && chance.fc >= 0.3 && chance.fc <= 0.8) {
      practice.push({ chart, rank, chance: chance.fc, gain: gainOf(chart, 0), skills: asked })
    }
  }
  const worthwhile = (picks: Pick[]) => picks.filter(p => p.chance >= 0.3 && p.gain >= 0.005)
  return {
    fc: take(worthwhile(fc), p => p.chance * p.gain, size),
    ap: take(worthwhile(ap), p => p.chance * p.gain, size),
    practice: take(practice, p => p.skills.length - Math.abs(p.chance - 0.55), size),
    weak,
  }
}
