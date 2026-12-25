import { shallowRef } from 'vue'
import { masterApiBaseUrl } from '@/api/masterClient'
import { buildAliasList, type AliasList } from '@/utils/globalSearch'

/**
 * 歌曲别名（玩家常用的叫法），每天更新一次。整份只有几十 KB，第一次搜索时下载，
 * 之后都在本地匹配；浏览器按响应头缓存，内容没变时只有一次 304。
 * 下载失败时搜索照常可用，只是搜不到别名。
 */

const RETRY_AFTER_MS = 60_000
/** 每处理这么多首让出一次主线程 */
const SLICE_SIZE = 100

const lists = shallowRef<ReadonlyMap<number, AliasList> | null>(null)
let loading = false
let retryAt = 0

async function load(): Promise<void> {
  const response = await fetch(`${masterApiBaseUrl}/aliases/musics.json`, { credentials: 'omit' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = await response.json() as Record<string, string[]>
  const built = new Map<number, AliasList>()
  for (const [id, names] of Object.entries(data)) {
    if (Array.isArray(names)) built.set(Number(id), buildAliasList(names))
    if (built.size % SLICE_SIZE === 0) await new Promise(resolve => setTimeout(resolve))
  }
  lists.value = built
}

/** 需要搜索时调用，可以重复调用 */
function ensure(): void {
  if (lists.value || loading || Date.now() < retryAt) return
  loading = true
  void load()
    .catch((error) => {
      retryAt = Date.now() + RETRY_AFTER_MS
      console.warn('获取歌曲别名失败:', error)
    })
    .finally(() => { loading = false })
}

export function useMusicAliases() {
  return { lists, ensure }
}
