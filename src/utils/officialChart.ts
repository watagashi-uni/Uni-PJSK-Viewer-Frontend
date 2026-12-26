import { convertSusToCustomScoreJson } from '@/vendor/sekai-sus2img'
import { expandCompactChart, isCompactChart } from './officialChartJson'
import { versionedChartUrl } from './chartVersions'

export function officialChartUrl(assetsHost: string, musicId: number, difficulty: string): string {
  return `${assetsHost}/startapp/music/music_score/${String(musicId).padStart(4, '0')}_01/${difficulty}`
}

/**
 * 官方谱面，渲染器用的 JSON。优先用 Sekai 发布的紧凑谱面（与 SUS 转换结果相同，附带技能/Fever），
 * 地址带内容哈希，谱面重新生成后不会读到缓存里的旧文件；缺失时回退 SUS。
 */
export async function loadOfficialChart(susUrl: string): Promise<unknown> {
  const compact: unknown = await fetch(await versionedChartUrl(`${susUrl}.v1.json`))
    .then(response => response.ok ? response.json() : null)
    .catch(() => null)
  if (isCompactChart(compact)) return expandCompactChart(compact)
  const response = await fetch(susUrl)
  if (!response.ok) throw new Error(`下载谱面文件失败：HTTP ${response.status}`)
  return convertSusToCustomScoreJson(await response.text())
}
