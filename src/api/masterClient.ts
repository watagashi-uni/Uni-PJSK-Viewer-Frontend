import { detectRegion, type Region } from '@/utils/location'

// master、译文、歌词、公告、别名和拟合定数在两个源各有一份，路径和内容相同：
// 国内源是 COS（EdgeOne），海外源是 R2（Cloudflare）。用哪个跟着「资源源站」设置走，
// 选中的源连不上时这次访问自动改用另一个，不改用户的设置。

const DEFAULT_CN_BASE = 'https://jp-master.unipjsk.com'
const DEFAULT_GLOBAL_BASE = 'https://jp-master-r2.unipjsk.com'
const trimBase = (value: string) => value.replace(/\/+$/, '')
const cnBase = trimBase(import.meta.env.VITE_MASTER_API_BASE_URL || DEFAULT_CN_BASE)
// 预览环境把 master 指到同源代理时，两个源都走它
const globalBase = trimBase(import.meta.env.VITE_MASTER_GLOBAL_BASE_URL || (cnBase === DEFAULT_CN_BASE ? DEFAULT_GLOBAL_BASE : cnBase))

/** 首次访问等地区结果的上限，超过就先用海外源 */
const REGION_WAIT_MS = 3_000
/** 还有另一个源可换时，等响应头的上限 */
const FAILOVER_MS = 6_000
const TIMEOUT_MS = 30_000
/** 换源成功后，这段时间内直接用能连上的那个 */
const AVOID_MS = 5 * 60_000

let source: Region | null = readSavedSource()
let avoid: { base: string; until: number } | null = null

function readSavedSource(): Region | null {
    try {
        const saved = localStorage.getItem('settings_assetsSource')
        return saved === 'cn' || saved === 'global' ? saved : null
    } catch {
        return null   // Worker 里没有 localStorage
    }
}

/** 由设置 store 调用：源站设置变化时跟着换 */
export function setMasterSource(value: Region): void {
    if (source !== value) avoid = null
    source = value
}

async function currentSource(): Promise<Region> {
    if (source) return source
    const region = await Promise.race([
        detectRegion(),
        new Promise<null>(resolve => setTimeout(resolve, REGION_WAIT_MS, null)),
    ])
    if (region) source ??= region
    return source ?? 'global'
}

/** 按先后顺序尝试的源 */
async function masterBases(): Promise<string[]> {
    const bases = await currentSource() === 'cn' ? [cnBase, globalBase] : [globalBase, cnBase]
    if (bases[0] === bases[1]) return [cnBase]
    if (avoid && avoid.base === bases[0] && Date.now() < avoid.until) bases.reverse()
    return bases
}

/** 只能传 URL 的场合用（Worker）；调用方自己处理失败 */
export async function masterUrl(path: string): Promise<string> {
    return `${(await masterBases())[0]}${path}`
}

export class MasterHttpError extends Error {
    readonly status: number
    constructor(status: number, path: string) {
        super(`HTTP ${status} ${path}`)
        this.status = status
    }
}

async function request<T>(base: string, path: string, init: RequestInit, headerMs: number): Promise<T> {
    const controller = new AbortController()
    const total = setTimeout(() => controller.abort(), TIMEOUT_MS)
    const header = setTimeout(() => controller.abort(), headerMs)
    try {
        // Content-Encoding: br 由浏览器解压
        const response = await fetch(`${base}${path}`, { credentials: 'omit', ...init, signal: controller.signal })
        clearTimeout(header)
        if (!response.ok) throw new MasterHttpError(response.status, path)
        return await response.json() as T
    } finally {
        clearTimeout(header)
        clearTimeout(total)
    }
}

/** 读一个 JSON 文件；选中的源失败（连不上、超时、错误状态）时换另一个源再试一次 */
export async function fetchMasterJson<T>(path: string, init: Pick<RequestInit, 'cache'> = {}): Promise<T> {
    const [first, second] = await masterBases() as [string, string?]
    if (!second) return request<T>(first, path, init, TIMEOUT_MS)
    let failure: unknown
    try {
        return await request<T>(first, path, init, FAILOVER_MS)
    } catch (error) {
        failure = error
    }
    try {
        const data = await request<T>(second, path, init, TIMEOUT_MS)
        // 只是缺这一个文件时，不必把整个源都换掉
        if (!(failure instanceof MasterHttpError) || failure.status >= 500) avoid = { base: first, until: Date.now() + AVOID_MS }
        return data
    } catch {
        throw failure
    }
}
