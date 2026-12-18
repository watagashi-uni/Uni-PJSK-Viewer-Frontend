import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

// Official chart JSON is fetched as <difficulty>.v1.json?h=<hash> from the
// chart-versions.json published next to the charts, read at most once a
// Beijing-time day per asset origin and again after a release.
const compiled = ts.transpileModule(readFileSync(new URL('../src/utils/chartVersions.ts', import.meta.url), 'utf8'),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
const storage = new Map()
const localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) }
// Each load is a new page sharing localStorage.
function load(version = '2.22.8') {
  const exports = {}
  new Function('exports', 'require', 'localStorage', compiled)(exports, () => ({ frontendVersion: version }), localStorage)
  return exports
}
const ORIGIN = 'https://assets.unipjsk.com'
const chart = (song, difficulty, origin = ORIGIN) => `${origin}/startapp/music/music_score/${song}/${difficulty}.v1.json`
const indexUrl = (day, version = '2.22.8', origin = ORIGIN) => `${origin}/startapp/music/music_score/chart-versions.json?d=${day}&v=${version}`
const index = charts => JSON.stringify({ format: 'sekai-chart-versions', v: 1, rule: 'chart-json-v1-2', charts })
function server(body, status = 200) {
  const requests = []
  const fetcher = async url => {
    requests.push(url)
    if (body instanceof Error) throw body
    return new Response(body, { status })
  }
  return { requests, fetcher }
}
const at = iso => Date.parse(iso)

test('the day turns at midnight Beijing time', () => {
  const { chartIndexDay } = load()
  assert.equal(chartIndexDay(at('2026-12-18T15:59:59Z')), '20261218')
  assert.equal(chartIndexDay(at('2026-12-18T16:00:00Z')), '20261219')
})

test('damaged index entries are dropped', () => {
  const { parseChartIndex } = load()
  assert.deepEqual(parseChartIndex(JSON.parse(index({ '0001_01': { master: 'abcdef01', easy: 'NOT-HEX' }, '../x': { master: 'abcdef01' } }))),
    { '0001_01': { master: 'abcdef01' } })
  assert.equal(parseChartIndex({ format: 'other', v: 1, charts: {} }), null)
})

test('charts get their hash; the index is read once a day and again after a release', async (t) => {
  storage.clear()
  t.mock.timers.enable({ apis: ['Date'], now: at('2026-12-18T03:00:00Z') })
  const first = server(index({ '0487_01': { master: 'aaaaaaaa' } }))
  const page = load()
  assert.equal(await page.versionedChartUrl(chart('0487_01', 'master'), first.fetcher), `${chart('0487_01', 'master')}?h=aaaaaaaa`)
  assert.equal(await page.versionedChartUrl(chart('0999_01', 'master'), first.fetcher), chart('0999_01', 'master'))
  assert.equal(await page.versionedChartUrl(`${ORIGIN}/startapp/music/music_score/0487_01/master`, first.fetcher), `${ORIGIN}/startapp/music/music_score/0487_01/master`)
  assert.deepEqual(first.requests, [indexUrl('20261218')])

  const unused = server(new Error('unused'))
  assert.equal(await load().versionedChartUrl(chart('0487_01', 'master'), unused.fetcher), `${chart('0487_01', 'master')}?h=aaaaaaaa`)
  assert.deepEqual(unused.requests, [])

  t.mock.timers.setTime(at('2026-12-18T16:00:01Z'))
  const nextDay = server(index({ '0487_01': { master: 'cccccccc' } }))
  assert.equal(await load().versionedChartUrl(chart('0487_01', 'master'), nextDay.fetcher), `${chart('0487_01', 'master')}?h=cccccccc`)
  assert.deepEqual(nextDay.requests, [indexUrl('20261219')])

  const offline = server(new TypeError('offline'))
  assert.equal(await load('2.22.9').versionedChartUrl(chart('0487_01', 'master'), offline.fetcher), `${chart('0487_01', 'master')}?h=cccccccc`)
  const released = server(index({ '0487_01': { master: 'dddddddd' } }))
  assert.equal(await load('2.22.9').versionedChartUrl(chart('0487_01', 'master'), released.fetcher), `${chart('0487_01', 'master')}?h=dddddddd`)
  assert.deepEqual(released.requests, [indexUrl('20261219', '2.22.9')])

  const esa = 'https://assets-esa.unipjsk.com'
  const missing = server('missing', 404)
  const page2 = load('2.22.9')
  assert.equal(await page2.versionedChartUrl(chart('0487_01', 'master', esa), missing.fetcher), chart('0487_01', 'master', esa))
  assert.equal(await load('2.22.9').versionedChartUrl(chart('0487_01', 'master', esa), unused.fetcher), chart('0487_01', 'master', esa))
  assert.deepEqual(missing.requests, [indexUrl('20261219', '2.22.9', esa)])
})
