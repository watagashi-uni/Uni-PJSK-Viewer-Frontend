// @ts-nocheck
import { Score, Tap, Directional, Slide } from './model'
import { applyRebase, stringifyRebaseFromScore } from './rebase'
import { parseSusText } from './parser'
import { renderScoreToStrips, renderScoreToSvg, type ChartStrip } from './renderer'
import { scoreFromCustomScoreJson } from './customScoreJson'
import { convertSusToCustomScoreJson } from './susToJsonWasm'
import { renderCustomScoreJsonWithRust } from './rustRendererWasm'
import { buildGhostNotesFromDiagnostics, buildCrashMarkersFromDiagnostics, buildFocusAnchorsFromDiagnostics, type CrashMarkerRender } from './ghostNote'

export { analyzeSusConflicts, type ConflictDiagnostic } from '@/utils/susConflictAudit'
export { buildGhostNotesFromDiagnostics, buildCrashMarkersFromDiagnostics, buildFocusAnchorsFromDiagnostics, type CrashMarkerRender } from './ghostNote'
export { convertSusToCustomScoreJson, calculateSusComboCount } from './susToJsonWasm'
export { convertCustomScoreJsonToSus, type JsonToSusOptions } from './jsonToSusWasm'
export type { ChartStrip } from './renderer'

export const generateRebaseJsonFromSus = (sus: string): string =>
    stringifyRebaseFromScore(parseSusText(sus))

export const generateRebaseJsonFromCustomScore = (
    scoreJson: unknown,
    meta: import('./customScoreJson').CustomScoreJsonRenderInputMeta = {},
): string => stringifyRebaseFromScore(scoreFromCustomScoreJson(scoreJson, meta))

export type Sus2ImgSkin = 'custom01' | 'custom02'

export interface Sus2ImgRenderInput {
    sus: string
    rebase?: string
    title?: string
    artist?: string
    author?: string
    difficulty?: string
    playlevel?: string
    pixel?: string | number
    skin?: Sus2ImgSkin
    jacket?: string
    /** 设为 true 则不显示"創作譜面"标签（用于官方谱面） */
    isOfficial?: boolean
    /** 密集 highspeed 变化折叠为趋势箭头，默认开启 */
    condenseSpeedTrend?: boolean
    interactiveJudgment?: boolean
}

export interface CustomScoreJsonRenderInput {
    scoreJson: unknown
    rebase?: string
    title?: string
    artist?: string
    author?: string
    difficulty?: string
    playlevel?: string
    pixel?: string | number
    skin?: Sus2ImgSkin
    jacket?: string
    songId?: string | number
    ticksPerBeat?: number
    /** 设为 true 则不显示"創作譜面"标签（用于官方谱面） */
    isOfficial?: boolean
    /** 密集 highspeed 变化折叠为趋势箭头，默认开启 */
    condenseSpeedTrend?: boolean
    interactiveJudgment?: boolean
}

export interface Sus2ImgRuntimeOptions {
    assetOrigin?: string
    pngRenderer?: (svg: string, width: number, height: number) => Promise<Blob>
    /** An image (data URL) repeated over the whole chart. */
    cover?: () => Promise<string | null>
}

export interface Sus2ImgFrontendResult {
    source: 'frontend'
    format: 'svg' | 'png'
    url: string
    blob: Blob
    width: number
    height: number
    svgText: string
}

const normalizeBase = (value: string): string => {
    const trimmed = value.trim()
    if (!trimmed || trimmed === '/') {
        return ''
    }
    return trimmed.replace(/\/+$/, '')
}

const joinAssetPath = (base: string, relativePath: string): string => {
    const relative = relativePath.replace(/^\/+/, '')
    if (!base) {
        return `/${relative}`
    }
    return `${base}/${relative}`
}

const resolveAssetBase = (override?: string): string => {
    if (override && override.trim()) {
        return normalizeBase(override)
    }
    return ''
}

const resolveJacketPath = (assetBase: string, jacket?: string): string => {
    const trimmed = (jacket ?? '').trim()
    if (!trimmed) {
        return joinAssetPath(assetBase, 'logo.png')
    }

    if (
        trimmed.startsWith('data:') ||
        trimmed.startsWith('blob:') ||
        trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('/')
    ) {
        return trimmed
    }

    return joinAssetPath(assetBase, trimmed)
}

const normalizePixel = (pixel: string | number | undefined): number => {
    if (pixel === undefined || pixel === '') {
        return 240
    }
    const value = Number(pixel)
    if (!Number.isFinite(value) || Number.isNaN(value)) {
        throw new Error('每秒长度必须是数字')
    }
    if (value > 600) {
        throw new Error('每秒长度不能超过 600')
    }
    return Math.max(1, Math.floor(value))
}

const parseRebaseJson = (text: string): Record<string, unknown> => {
    if (!text.trim()) {
        return {}
    }

    let parsed: unknown
    try {
        parsed = JSON.parse(text)
    } catch {
        throw new Error('rebase.json 不是合法 JSON')
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('rebase.json 必须是对象')
    }

    return parsed as RebaseInput
}

const createCustomScoreJsonScore = (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): {
    score: Score
    noteHost: string
    pixel: number
} => {
    const assetBase = resolveAssetBase(runtimeOptions?.assetOrigin)
    const skin = input.skin ?? 'custom01'
    const parsedScore = scoreFromCustomScoreJson(input.scoreJson, {
        title: input.title ?? '',
        artist: input.artist ?? '',
        author: input.author ?? '',
        difficulty: input.difficulty ?? '',
        playlevel: input.playlevel ?? '',
        songId: input.songId ?? '',
        ticksPerBeat: input.ticksPerBeat,
    })
    const rebaseInput = parseRebaseJson(input.rebase ?? '')
    const score = input.rebase?.trim() ? applyRebase(parsedScore, rebaseInput) : parsedScore

    score.meta.jacket = resolveJacketPath(assetBase, input.jacket)

    let playlevel = `${input.playlevel ?? ''}`
    if (!input.isOfficial) {
        playlevel += ` 創作譜面`
    }
    if ((input.author ?? '').trim()) {
        playlevel += ` by ${input.author?.trim()}`
    }
    score.meta.playlevel = playlevel.trim()

    return {
        score,
        noteHost: joinAssetPath(assetBase, `static/notes_new/${skin}`),
        pixel: normalizePixel(input.pixel),
    }
}

const customScoreJsonToSvgPayload = (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
    ghostNotes?: (Tap | Directional | Slide)[],
    crashMarkers?: CrashMarkerRender[],
    focusAnchors?: CrashMarkerRender[],
): { svgText: string; width: number; height: number } => {
    const { score, noteHost, pixel } = createCustomScoreJsonScore(input, runtimeOptions)
    const rendered = renderScoreToSvg(score, {
        noteHost,
        noteSize: 18,
        timeHeight: pixel,
        ghostNotes,
        crashMarkers,
        focusAnchors,
        condenseSpeedTrend: input.condenseSpeedTrend,
        interactiveJudgment: input.interactiveJudgment,
    })
    return {
        svgText: rendered.svg,
        width: rendered.width,
        height: rendered.height,
    }
}

const scoreJsonText = (scoreJson: unknown): string =>
    typeof scoreJson === 'string' ? scoreJson : JSON.stringify(scoreJson)

const svgCanvasSize = (svgText: string): { width: number; height: number } => {
    const openingTag = svgText.match(/^<svg\b[^>]*>/u)?.[0] ?? ''
    const width = Number(openingTag.match(/\bwidth="([^"]+)"/u)?.[1])
    const height = Number(openingTag.match(/\bheight="([^"]+)"/u)?.[1])
    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
        throw new Error('Rust WASM 返回的 SVG 缺少有效尺寸')
    }
    return { width, height }
}

const customScoreJsonToRustSvgPayload = async (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<{ svgText: string; width: number; height: number }> => {
    const assetBase = resolveAssetBase(runtimeOptions?.assetOrigin)
    let playlevel = `${input.playlevel ?? ''}`
    if (!input.isOfficial) {
        playlevel += ` 創作譜面`
    }
    if ((input.author ?? '').trim()) {
        playlevel += ` by ${input.author?.trim()}`
    }

    const svgText = await renderCustomScoreJsonWithRust({
        scoreJson: scoreJsonText(input.scoreJson),
        rebase: input.rebase,
        meta: {
            title: input.title ?? '',
            artist: input.artist ?? '',
            designer: input.author ?? '',
            difficulty: input.difficulty ?? '',
            playlevel: playlevel.trim(),
            songid: `${input.songId ?? ''}`,
            jacket: resolveJacketPath(assetBase, input.jacket),
        },
        noteHost: joinAssetPath(assetBase, `static/notes_new/${input.skin ?? 'custom01'}`),
        noteSize: 18,
        timeHeight: normalizePixel(input.pixel),
    })

    return { svgText, ...svgCanvasSize(svgText) }
}

const blobToDataUrl = async (blob: Blob): Promise<string> =>
    await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result ?? ''))
        reader.onerror = () => reject(new Error('读取图片资源失败'))
        reader.readAsDataURL(blob)
    })

const canInlineImages = (): boolean =>
    typeof window !== 'undefined' &&
    typeof fetch !== 'undefined' &&
    typeof FileReader !== 'undefined'

const resolveHrefForFetch = (href: string): string => {
    if (href.startsWith('http://') || href.startsWith('https://')) {
        return href
    }
    if (href.startsWith('//')) {
        return `${window.location.protocol}${href}`
    }
    return new URL(href, window.location.href).toString()
}

const finishSvg = async (rawSvgText: string, width: number, height: number, runtimeOptions?: Sus2ImgRuntimeOptions): Promise<string> => {
    const [svgText, cover] = await Promise.all([inlineSvgImages(rawSvgText), runtimeOptions?.cover?.()])
    const end = svgText.lastIndexOf('</svg>')
    if (!cover || end < 0) return svgText
    const side = Math.max(384, Math.round(width / 2))
    return `${svgText.slice(0, end)}<pattern id="chart-cover" width="${side}" height="${side}" patternUnits="userSpaceOnUse"><image href="${cover}" width="${side}" height="${side}"/></pattern><rect width="${width}" height="${height}" fill="url(#chart-cover)" pointer-events="none"/>${svgText.slice(end)}`
}

const inlineSvgImages = async (svgText: string): Promise<string> => (await imageInliner(svgText))(svgText)

/** Downloads the images an SVG refers to; the result puts them into any SVG that uses the same ones. */
const imageInliner = async (svgText: string): Promise<(svgText: string) => string> => {
    if (!canInlineImages()) {
        return (text) => text
    }

    const hrefRegex = /href="([^"]+)"/g
    const matches = [...svgText.matchAll(hrefRegex)]
    const hrefs = Array.from(
        new Set(
            matches
                .map((match) => match[1])
                .filter((href) => href && !href.startsWith('#') && !href.startsWith('data:') && !href.startsWith('blob:')),
        ),
    )

    if (!hrefs.length) {
        return (text) => text
    }

    const dataUrlMap = new Map<string, string>()
    await Promise.all(
        hrefs.map(async (href) => {
            try {
                const response = await fetch(resolveHrefForFetch(href))
                if (!response.ok) {
                    return
                }
                const blob = await response.blob()
                const dataUrl = await blobToDataUrl(blob)
                dataUrlMap.set(href, dataUrl)
            } catch {
                // keep original href when fetch fails
            }
        }),
    )

    return (text) => {
        let inlined = text
        for (const [href, dataUrl] of dataUrlMap) {
            inlined = inlined.replaceAll(`href="${href}"`, `href="${dataUrl}"`)
        }
        return inlined
    }
}

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
    new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error('PNG 编码失败'))
                return
            }
            resolve(blob)
        }, 'image/png')
    })

const defaultPngRenderer = async (svgText: string, width: number, height: number): Promise<Blob> => {
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
        throw new Error('当前环境不支持前端 PNG 转换')
    }

    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)

    try {
        const image = new Image()
        image.decoding = 'async'

        await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve()
            image.onerror = () => reject(new Error('加载 SVG 图像失败'))
            image.src = svgUrl
        })

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext('2d')
        if (!ctx) {
            throw new Error('无法创建 Canvas 上下文')
        }

        ctx.clearRect(0, 0, width, height)
        ctx.drawImage(image, 0, 0, width, height)

        return await canvasToBlob(canvas)
    } finally {
        URL.revokeObjectURL(svgUrl)
    }
}

const susToCustomScoreJsonInput = async (input: Sus2ImgRenderInput): Promise<CustomScoreJsonRenderInput> => ({
    ...input,
    scoreJson: await convertSusToCustomScoreJson(input.sus),
})

export const renderSusToSvg = async (
    input: Sus2ImgRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    return renderCustomScoreJsonToSvg(await susToCustomScoreJsonInput(input), runtimeOptions)
}

/**
 * Render SUS text to SVG with conflict audit overlay baked in.
 *
 * Ghost notes (suppressed/deduped notes) are rendered semi-transparently
 * using sus2img's own note rendering. Crash markers are drawn as colored
 * indicators directly in the SVG.
 *
 * Requires pre-computed diagnostics from analyzeSusConflicts.
 */
export const renderSusToSvgWithConflictOverlay = async (
    input: Sus2ImgRenderInput & { diagnostics: import('@/utils/susConflictAudit').ConflictDiagnostic[] },
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    const ghostNotes = buildGhostNotesFromDiagnostics(input.diagnostics)
    const crashMarkers = buildCrashMarkersFromDiagnostics(input.diagnostics)
    const focusAnchors = buildFocusAnchorsFromDiagnostics(input.diagnostics)

    const susJsonInput = await susToCustomScoreJsonInput(input)
    const { svgText: rawSvgText, width, height } = customScoreJsonToSvgPayload(
        susJsonInput,
        runtimeOptions,
        ghostNotes,
        crashMarkers,
        focusAnchors,
    )
    const svgText = await finishSvg(rawSvgText, width, height, runtimeOptions)
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    return {
        source: 'frontend',
        format: 'svg',
        url,
        blob,
        width,
        height,
        svgText,
    }
}

export const renderCustomScoreJsonToSvg = async (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    const { svgText: rawSvgText, width, height } = customScoreJsonToSvgPayload(input, runtimeOptions)
    const svgText = await finishSvg(rawSvgText, width, height, runtimeOptions)
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    return {
        source: 'frontend',
        format: 'svg',
        url,
        blob,
        width,
        height,
        svgText,
    }
}

/** The chart as strips of a few bars, for a view that scrolls through time. */
export const renderCustomScoreJsonToStrips = async (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<ChartStrip[]> => {
    const { score, noteHost, pixel } = createCustomScoreJsonScore(input, runtimeOptions)
    const strips = renderScoreToStrips(score, { noteHost, noteSize: 18, timeHeight: pixel })
    const first = strips[0]
    if (!first) return []
    const inline = await imageInliner(first.svg())
    return strips.map((strip) => ({ ...strip, svg: () => inline(strip.svg()) }))
}

export const renderCustomScoreJsonToSvgWithRust = async (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    const { svgText: rawSvgText, width, height } = await customScoreJsonToRustSvgPayload(input, runtimeOptions)
    const svgText = await finishSvg(rawSvgText, width, height, runtimeOptions)
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)

    return {
        source: 'frontend',
        format: 'svg',
        url,
        blob,
        width,
        height,
        svgText,
    }
}

export const renderCustomScoreJsonToPng = async (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    const { svgText: rawSvgText, width, height } = customScoreJsonToSvgPayload(input, runtimeOptions)
    const svgText = await finishSvg(rawSvgText, width, height, runtimeOptions)
    const pngBlob = await (runtimeOptions?.pngRenderer ?? defaultPngRenderer)(svgText, width, height)
    const url = URL.createObjectURL(pngBlob)

    return {
        source: 'frontend',
        format: 'png',
        url,
        blob: pngBlob,
        width,
        height,
        svgText,
    }
}

export const renderCustomScoreJsonToPngWithRust = async (
    input: CustomScoreJsonRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    const { svgText: rawSvgText, width, height } = await customScoreJsonToRustSvgPayload(input, runtimeOptions)
    const svgText = await finishSvg(rawSvgText, width, height, runtimeOptions)
    const pngBlob = await (runtimeOptions?.pngRenderer ?? defaultPngRenderer)(svgText, width, height)
    const url = URL.createObjectURL(pngBlob)

    return {
        source: 'frontend',
        format: 'png',
        url,
        blob: pngBlob,
        width,
        height,
        svgText,
    }
}

export const renderSusToPng = async (
    input: Sus2ImgRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> => {
    return renderCustomScoreJsonToPng(await susToCustomScoreJsonInput(input), runtimeOptions)
}

export const renderSusToSvgWithRust = async (
    input: Sus2ImgRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> =>
    renderCustomScoreJsonToSvgWithRust(await susToCustomScoreJsonInput(input), runtimeOptions)

export const renderSusToPngWithRust = async (
    input: Sus2ImgRenderInput,
    runtimeOptions?: Sus2ImgRuntimeOptions,
): Promise<Sus2ImgFrontendResult> =>
    renderCustomScoreJsonToPngWithRust(await susToCustomScoreJsonInput(input), runtimeOptions)

export const revokeSus2ImgResult = (result: { url?: string | null } | null | undefined) => {
    if (!result?.url) {
        return
    }
    if (result.url.startsWith('blob:')) {
        URL.revokeObjectURL(result.url)
    }
}
