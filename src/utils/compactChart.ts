/**
 * 把 MusicScoreMakerData 压成 sekai-chart-compact 的行，上传时只有原来的几分之一。
 * 展开见 officialChartJson.ts；note 按位置重新编号，其余不变。
 * 有认不出的内容时返回 null，照原样上传。
 */
export function compactChart(scoreJson: string): string | null {
  const parsed = JSON.parse(scoreJson)
  const chart = parsed?.MusicScoreMakerData ?? parsed
  const list = chart?.NoteList
  const eventList = chart?.MusicScoreEventDataList
  if (!Array.isArray(list) || !Array.isArray(eventList)) return null
  const events = eventList.map(event => [event?.eventType, event?.ticks, event?.changeValue])
  if (!events.every(([type, ticks, value]) => Number.isInteger(type) && Number.isInteger(ticks) && (typeof value === 'number' || typeof value === 'string'))) return null
  const at = new Map<unknown, number>(list.map((note, position) => [note?.id, position]))
  if (at.size !== list.length) return null

  const notes: number[][] = []
  let ticks = 0
  for (const [position, note] of list.entries()) {
    const next = note.nextConnectionId === -1 ? position : at.get(note.nextConnectionId)
    // 前后要互相指着，不然展开后就不是原来的谱了
    if (next === undefined || (next !== position && list[next].previousConnectionId !== note.id)) return null
    if (note.previousConnectionId !== -1 && list[at.get(note.previousConnectionId) ?? -1]?.nextConnectionId !== note.id) return null
    if (note.type !== 0 && note.type !== 1) return null
    const flags = note.type | (note.isSkip ? 2 : 0) | (note.IsSingle ? 4 : 0) | (note.IsConnectedFirst ? 8 : 0) | (note.IsConnectedLast ? 16 : 0)
    const row = [
      note.ticks - ticks, note.laneStart, note.laneEnd - note.laneStart, note.category, note.noteBaseType, flags,
      note.direction, note.noteLineType, next - position, 0, note.speedRatio,
    ]
    if (!row.every(Number.isFinite)) return null
    ticks = note.ticks
    if (note.speedRatio === 1) {
      row.pop()
      while (row.length > 1 && row[row.length - 1] === 0) row.pop()
    }
    notes.push(row)
  }
  return JSON.stringify({ format: 'sekai-chart-compact', v: 1, events, notes })
}
