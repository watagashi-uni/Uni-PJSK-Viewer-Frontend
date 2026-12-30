export type Region = 'cn' | 'global'

// 地区决定第一次访问用哪个源，源里才有 /api/version，所以这里不能等 version 下发的 endpoint
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '' : 'https://viewer-api.unipjsk.com')).replace(/\/+$/, '')
const TIMEOUT_MS = 10_000

let regionPromise: Promise<Region | null> | null = null

/**
 * 访问端在大陆还是海外（/api/location，返回 { isChina: boolean }）。
 * 会话级共享：数据与资源的源站、推送订阅上报共用一次请求。
 * 失败时返回 null，并清除缓存允许下次调用重试。
 */
export function detectRegion(): Promise<Region | null> {
    regionPromise ??= (async () => {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
        try {
            const response = await fetch(`${apiBaseUrl}/api/location`, { credentials: 'omit', cache: 'no-store', signal: controller.signal })
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const data = await response.json() as { isChina?: boolean }
            return data?.isChina === true ? 'cn' : 'global'
        } catch (error) {
            console.error('Failed to detect location:', error)
            regionPromise = null
            return null
        } finally {
            clearTimeout(timer)
        }
    })()

    return regionPromise
}

/** 失败时按海外处理 */
export async function detectIsChina(): Promise<boolean> {
    return await detectRegion() === 'cn'
}
