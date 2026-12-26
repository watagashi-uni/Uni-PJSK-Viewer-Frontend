import { ref, shallowRef, watch } from 'vue'
import { masterApiBaseUrl } from '@/api/masterClient'
import { parseDetail, parseRatings, type ChartDetail, type ChartRating, type ChartRatings } from '@/utils/chartRating'
import { DIFFICULTY_ORDER } from '@/utils/difficulty'

/**
 * 拟合定数。第一次用到时下载，浏览器按响应头缓存；各页面共用一份。
 * 单谱的负荷曲线另放一个文件，打开单谱分析时才下载。
 */

const ratings = shallowRef<ChartRatings | null>(null)
const isLoading = ref(false)
const error = ref('')
let details: Promise<any> | null = null

async function fetchJson(name: string): Promise<any> {
  const response = await fetch(`${masterApiBaseUrl}/chart-rating/${name}.json`, { credentials: 'omit' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

/** 可以重复调用；失败后再调用会重试 */
async function ensure(): Promise<void> {
  if (ratings.value || isLoading.value) return
  isLoading.value = true
  error.value = ''
  try {
    ratings.value = parseRatings(await fetchJson('index'))
  } catch (e) {
    console.error('获取拟合定数失败:', e)
    error.value = '拟合定数加载失败，请稍后重试'
  } finally {
    isLoading.value = false
  }
}

async function loadDetail(chart: ChartRating): Promise<ChartDetail | null> {
  details ??= fetchJson('details')
  try {
    return parseDetail(await details, chart, DIFFICULTY_ORDER)
  } catch (e) {
    details = null
    throw e
  }
}

export function useChartRatings() {
  return { ratings, isLoading, error, ensure, loadDetail }
}

export type B30Constant = 'official' | 'fitted'
const B30_KEY = 'b30_constant'

function storedConstant(): B30Constant {
  try {
    return localStorage.getItem(B30_KEY) === 'fitted' ? 'fitted' : 'official'
  } catch {
    return 'official'
  }
}

/** B30 用哪种定数，歌曲页和成绩分析共用 */
const b30Constant = ref<B30Constant>(storedConstant())
watch(b30Constant, (value) => {
  try { localStorage.setItem(B30_KEY, value) } catch { /* 存储不可用 */ }
})

export function useB30Constant() {
  return b30Constant
}
