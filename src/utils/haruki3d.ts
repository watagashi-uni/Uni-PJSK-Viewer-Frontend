import type { HarukiCostumeShopContent } from 'alone-3d-engine'

/**
 * 日服衣装 3D 预览的资源目录。引擎直接读取游戏原始资源包，不经过导出转换：
 * current.json 指向当前版本的资源目录表，master/characters/<id>.json 是单个角色的衣装数据，
 * bundles/ 下是原始包，bundles/packed/ 下是同样内容的 br 压缩版，约小一半，由浏览器自动解压。
 * 本地调试可用 VITE_COSTUME_3D_BASE_URL 换成别的地址。
 */
export const COSTUME_3D_BASE_URL: string = import.meta.env.VITE_COSTUME_3D_BASE_URL
    || 'https://3d-export.unipjsk.com/raw/jp/'

export function isWebGL2Supported(): boolean {
    try {
        const canvas = document.createElement('canvas')
        return !!canvas.getContext('webgl2')
    } catch {
        return false
    }
}

export interface CostumeDownloadListener {
    started(): void
    /** bytes 是传输大小；失败或拿不到长度时为 0 */
    finished(bytes: number): void
}

const downloadListeners = new Set<CostumeDownloadListener>()

/** 监听资源包下载，返回取消函数。需要哪些包由引擎逐步解析，事先不知道总数。 */
export function onCostumeDownload(listener: CostumeDownloadListener): () => void {
    downloadListeners.add(listener)
    return () => { downloadListeners.delete(listener) }
}

type ProvideBundle = HarukiCostumeShopContent['provideBundle']

async function readBundle(url: string | URL, signal: AbortSignal): Promise<{ data: ArrayBuffer; bytes: number }> {
    const response = await fetch(url, { signal })
    if (!response.ok) throw new Error(`3D 资源请求失败 (HTTP ${response.status})`)
    // br 压缩的包，正文长度是解压后的大小，传输大小只能看响应头
    const bytes = Number(response.headers.get('content-length')) || 0
    return { data: await response.arrayBuffer(), bytes }
}

/** 先取 br 压缩版（文件名带 crc 和大小，内容不会变），取不到再取原包。 */
async function fetchBundle(
    { bundleName, crc, fileSize }: Parameters<ProvideBundle>[0],
    originalUrl: string,
    signal: AbortSignal,
): Promise<ArrayBuffer> {
    const listeners = [...downloadListeners]
    listeners.forEach(listener => listener.started())
    let bytes = 0
    try {
        // 以前下载过、还在 Service Worker 缓存里的原包继续用，不重新下载
        const kept = await globalThis.caches?.match(originalUrl).catch(() => undefined)
        const packed = kept ? null : await readBundle(
            new URL(`bundles/packed/${bundleName}-${crc}-${fileSize}.bundle.br`, new URL(COSTUME_3D_BASE_URL, window.location.href)), signal,
        ).catch(error => {
            if (signal.aborted) throw error
            return null
        })
        const result = packed ?? await readBundle(originalUrl, signal)
        bytes = result.bytes
        return result.data
    } finally {
        listeners.forEach(listener => listener.finished(bytes))
    }
}

let contentPromise: Promise<HarukiCostumeShopContent> | null = null

/** 整个页面共用一份资源来源：引擎按这个对象复用 worker、角色数据和已解析的部件。 */
export function loadCostumeContent(): Promise<HarukiCostumeShopContent> {
    if (contentPromise) return contentPromise
    const request = (async () => {
        const { createMirrorContent } = await import('alone-3d-engine')
        const mirror = await createMirrorContent(COSTUME_3D_BASE_URL, { masterLayout: 'characters' })
        return {
            ...mirror,
            provideBundle: async (bundle, context) =>
                fetchBundle(bundle, String(await mirror.provideBundle(bundle, context)), context.signal),
        } satisfies HarukiCostumeShopContent
    })()
    contentPromise = request
    void request.catch(() => {
        if (contentPromise === request) contentPromise = null
    })
    return request
}
