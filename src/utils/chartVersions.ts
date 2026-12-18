import { frontendVersion } from '@/data/changelog'

// Sekai publishes music_score/chart-versions.json next to the official charts:
// a short content hash for every compact chart JSON (<difficulty>.v1.json).
// The CDN keeps a URL for a year, so charts are fetched as
// <difficulty>.v1.json?h=<hash>: a remade chart gets a new URL.
//
// Same rules as sekai-mmw-preview-web src/lib/chartVersions.ts: the index is
// read at most once a Beijing-time day (and again after a release), from a URL
// carrying the day and the app version, so visitors share one CDN copy a day.
// Charts the index does not list keep the plain URL.

export const CHART_INDEX_PATH = '/startapp/music/music_score/chart-versions.json'
export const CHART_VERSIONS_KEY = 'viewer-chart-versions-v1'
const INDEX_TIMEOUT_MS = 6000
const CHART_PATH = /^(.*)\/startapp\/music\/music_score\/([a-zA-Z0-9_-]+)\/(easy|normal|hard|expert|master|append)\.v1\.json$/
const HASH = /^[0-9a-f]{8,32}$/

export type ChartVersions = Record<string, Record<string, string>>
interface Stored { day: string; app: string; charts: ChartVersions }

const readings = new Map<string, Promise<ChartVersions | null>>()

/** YYYYMMDD in Beijing time, the same day for every visitor. */
export function chartIndexDay(now = Date.now()): string {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10).replace(/-/g, '')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Keeps only well-formed entries, so a damaged index cannot produce odd URLs. */
export function parseChartIndex(value: unknown): ChartVersions | null {
  if (!isRecord(value) || value.format !== 'sekai-chart-versions' || value.v !== 1 || !isRecord(value.charts)) return null
  const charts: ChartVersions = {}
  for (const [song, difficulties] of Object.entries(value.charts)) {
    if (!/^[a-zA-Z0-9_-]+$/.test(song) || !isRecord(difficulties)) continue
    for (const [difficulty, hash] of Object.entries(difficulties)) {
      if (typeof hash === 'string' && HASH.test(hash)) (charts[song] ??= {})[difficulty] = hash
    }
  }
  return charts
}

function readStored(): Record<string, Stored> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CHART_VERSIONS_KEY) ?? '{}')
    return isRecord(value) ? value as Record<string, Stored> : {}
  } catch {
    return {}
  }
}

function writeStored(base: string, entry: Stored) {
  try {
    localStorage.setItem(CHART_VERSIONS_KEY, JSON.stringify({ ...readStored(), [base]: entry }))
  } catch { /* Storage full or blocked: read again on the next page. */ }
}

async function fetchIndex(base: string, day: string, fetcher: typeof fetch): Promise<ChartVersions> {
  const response = await fetcher(`${base}${CHART_INDEX_PATH}?d=${day}&v=${encodeURIComponent(frontendVersion)}`,
    { credentials: 'omit', signal: AbortSignal.timeout(INDEX_TIMEOUT_MS) })
  // Not published on this origin: every chart keeps its plain URL today.
  if (response.status === 404) return {}
  if (!response.ok) throw new Error(`chart-versions.json: HTTP ${response.status}`)
  const charts = parseChartIndex(await response.json())
  if (!charts) throw new Error('chart-versions.json: unknown format')
  return charts
}

/** Today's stored copy for an asset origin, else a fresh reading; a failed one falls back to the last copy. */
export function loadChartVersions(base: string, fetcher: typeof fetch = fetch, now = Date.now()): Promise<ChartVersions | null> {
  const day = chartIndexDay(now)
  const stored = readStored()[base]
  if (stored && stored.day === day && stored.app === frontendVersion && isRecord(stored.charts)) return Promise.resolve(stored.charts)
  let reading = readings.get(base)
  if (!reading) {
    reading = fetchIndex(base, day, fetcher).then(
      (charts) => { writeStored(base, { day, app: frontendVersion, charts }); return charts },
      () => (stored && isRecord(stored.charts) ? stored.charts : null),
    )
    readings.set(base, reading)
  }
  return reading
}

/** `<difficulty>.v1.json` with `?h=<hash>` from the index of its origin; other URLs unchanged. */
export async function versionedChartUrl(href: string, fetcher: typeof fetch = fetch): Promise<string> {
  let url: URL
  try { url = new URL(href) } catch { return href }
  const match = CHART_PATH.exec(url.pathname)
  if (!match) return href
  const charts = await loadChartVersions(url.origin + match[1], fetcher)
  const hash = charts?.[match[2]!]?.[match[3]!]
  if (hash) url.searchParams.set('h', hash)
  else url.searchParams.delete('h')
  return url.href
}
