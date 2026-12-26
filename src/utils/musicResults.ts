/** 游戏里的成绩只有三档：Clear、FC、AP；没打过或没通过的没有记录 */
export type ResultRank = 'AP' | 'FC' | 'C'
export type MusicResults = Record<number, Record<string, ResultRank>>

const RANKS: Record<string, ResultRank> = { full_perfect: 'AP', full_combo: 'FC', clear: 'C' }
const ORDER: Record<ResultRank, number> = { AP: 3, FC: 2, C: 1 }

/** 从同步的游戏数据里取每张谱的最好成绩（单人、协力各有一条，取高的） */
export function parseMusicResults(suite: any): MusicResults {
  const results: MusicResults = {}
  const rows = suite?.userMusicResults ?? suite?.user_music_results
  if (!Array.isArray(rows)) return results
  for (const row of rows) {
    const rank = RANKS[row?.playResult]
    if (!rank) continue
    const entry = results[row.musicId] ??= {}
    const current = entry[row.musicDifficultyType]
    if (!current || ORDER[rank] > ORDER[current]) entry[row.musicDifficultyType] = rank
  }
  return results
}

export const AP_BONUS = 1.5

export interface BestEntry {
  musicId: number
  difficulty: string
  rank: 'AP' | 'FC'
  constant: number
  score: number
}

/** B30：FC 得定数，AP 得定数 + 1.5，取最高的 30 张。constantOf 返回 undefined 的谱不计入 */
export function bestThirty(
  results: MusicResults,
  constantOf: (musicId: number, difficulty: string) => number | undefined,
): BestEntry[] {
  const entries: BestEntry[] = []
  for (const [id, difficulties] of Object.entries(results)) {
    const musicId = Number(id)
    for (const [difficulty, rank] of Object.entries(difficulties)) {
      if (rank === 'C') continue
      const constant = constantOf(musicId, difficulty)
      if (constant === undefined) continue
      entries.push({ musicId, difficulty, rank, constant, score: constant + (rank === 'AP' ? AP_BONUS : 0) })
    }
  }
  return entries.sort((a, b) => b.score - a.score).slice(0, 30)
}

export function bestThirtyRating(entries: readonly BestEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.score, 0) / 30
}
