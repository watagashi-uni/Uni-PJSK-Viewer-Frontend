import { resolveApiUrl } from './endpoint'
import { parseCustomRating, type CustomRating } from '@/utils/chartRating'
import { compactChart } from '@/utils/compactChart'

const TIMEOUT_MS = 45_000
const MAX_BYTES = 4 * 1024 * 1024

async function pack(text: string): Promise<Blob> {
  const plain = new Blob([text])
  if (typeof CompressionStream === 'undefined') return plain
  return new Response(plain.stream().pipeThrough(new CompressionStream('gzip'))).blob()
}

const MESSAGES: Record<number, string> = {
  413: '谱面太大，分析不了',
  422: '这张谱分析不了，请确认谱面完整、能正常转换',
  429: '分析得太频繁了，过一会儿再试',
  503: '现在分析的人太多，过一会儿再试',
}

/**
 * 分析一张自制谱，scoreJson 是 MusicScoreMakerData 的文本。
 * 难度类别和等级都可以不填；类别不填时由程序判断，填了等级才有 FC 和 AP 的估计。
 */
export async function rateCustomChart(scoreJson: string, options: { difficulty?: string; level?: number | null }): Promise<CustomRating> {
  const body = await pack(compactChart(scoreJson) ?? scoreJson)
  if (body.size > MAX_BYTES) throw new Error(MESSAGES[413])
  const query = new URLSearchParams()
  if (options.difficulty) query.set('difficulty', options.difficulty)
  if (options.level) query.set('level', String(options.level))
  const url = await resolveApiUrl('/chart-rating/analyze')
  let response: Response
  try {
    response = await fetch(query.size ? `${url}?${query}` : url, {
      method: 'POST', body, credentials: 'omit', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'Content-Type': 'application/json' },
    })
  } catch (e) {
    console.error('谱面分析请求失败:', e)
    throw new Error('连不上分析服务，请稍后重试')
  }
  if (!response.ok) {
    console.error('谱面分析失败:', response.status, await response.text().catch(() => ''))
    throw new Error(MESSAGES[response.status] ?? '分析服务出错了，请稍后重试')
  }
  return parseCustomRating(await response.json())
}
