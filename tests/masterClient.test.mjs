import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afterEach, mock, test } from 'node:test'
import ts from 'typescript'

const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('import.meta.env', '__env'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText
const client = compile('../src/api/masterClient.ts')
const location = compile('../src/utils/location.ts')

const CN = 'https://jp-master.unipjsk.com'
const GLOBAL = 'https://jp-master-r2.unipjsk.com'
const LOCATION = 'https://viewer-api.unipjsk.com/api/location'

// respond(url) 返回数据、状态码（数字）、'down'（连不上）或 'hang'（一直没有响应）
function load(respond, { saved = null, env = {} } = {}) {
  const requests = []
  globalThis.localStorage = { getItem: key => key === 'settings_assetsSource' ? saved : null }
  globalThis.fetch = (url, init) => {
    requests.push(url)
    const answer = respond(url)
    if (answer === 'hang') return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))
    if (answer === 'down') return Promise.reject(new TypeError('Failed to fetch'))
    const status = typeof answer === 'number' ? answer : 200
    return Promise.resolve({ ok: status === 200, status, json: async () => answer })
  }
  const run = (code, deps) => {
    const module = { exports: {} }
    new Function('require', 'module', 'exports', '__env', code)(name => deps[name], module, module.exports, env)
    return module.exports
  }
  const region = run(location, {})
  return { ...run(client, { '@/utils/location': region }), ...region, requests }
}

const host = base => url => url.startsWith(base)
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
afterEach(() => { mock.timers.reset(); mock.restoreAll() })

test('the saved source decides the host and no location request is made', async () => {
  for (const [saved, base] of [['cn', CN], ['global', GLOBAL]]) {
    const api = load(() => ({ ok: 1 }), { saved })
    assert.deepEqual(await api.fetchMasterJson('/lyrics/version.json'), { ok: 1 })
    assert.deepEqual(api.requests, [`${base}/lyrics/version.json`])
    assert.equal(await api.masterUrl('/x'), `${base}/x`)
  }
})

test('a first visit asks for the region once', async () => {
  for (const [isChina, base] of [[true, CN], [false, GLOBAL]]) {
    const api = load(url => url === LOCATION ? { isChina } : { ok: 1 })
    await Promise.all([api.fetchMasterJson('/a'), api.fetchMasterJson('/b')])
    assert.deepEqual(api.requests, [LOCATION, `${base}/a`, `${base}/b`])
  }
})

test('a slow or failing region answer does not block the first visit', async () => {
  mock.method(console, 'error', () => {})
  const failing = load(url => url === LOCATION ? 'down' : { ok: 1 })
  await failing.fetchMasterJson('/a')
  assert.equal(failing.requests.at(-1), `${GLOBAL}/a`)
  assert.equal(await failing.detectRegion(), null, 'a failure is not taken for "overseas"')

  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const slow = load(url => url === LOCATION ? 'hang' : { ok: 1 })
  const pending = slow.fetchMasterJson('/a')
  await settle()
  mock.timers.tick(3000)
  await pending
  assert.equal(slow.requests.at(-1), `${GLOBAL}/a`)
})

test('an unreachable source is replaced by the other one for a while', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  for (const failure of ['down', 522]) {
    const api = load(url => host(CN)(url) ? failure : { from: 'r2' }, { saved: 'cn' })
    assert.deepEqual(await api.fetchMasterJson('/a'), { from: 'r2' })
    await api.fetchMasterJson('/b')
    assert.deepEqual(api.requests, [`${CN}/a`, `${GLOBAL}/a`, `${GLOBAL}/b`], 'later requests skip the broken source')
    mock.timers.tick(5 * 60_000)
    await api.fetchMasterJson('/c')
    assert.equal(api.requests.at(-2), `${CN}/c`, 'the chosen source is tried again later')
  }
})

test('a source that never answers is given up after six seconds', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const api = load(url => host(GLOBAL)(url) ? 'hang' : { from: 'cos' }, { saved: 'global' })
  const pending = api.fetchMasterJson('/a')
  await settle()
  mock.timers.tick(5999)
  await settle()
  assert.equal(api.requests.length, 1)
  mock.timers.tick(1)
  assert.deepEqual(await pending, { from: 'cos' })
})

test('one missing file is read from the other source without leaving the chosen one', async () => {
  const api = load(url => url === `${GLOBAL}/new` ? 404 : { ok: 1 }, { saved: 'global' })
  await api.fetchMasterJson('/new')
  await api.fetchMasterJson('/b')
  assert.deepEqual(api.requests, [`${GLOBAL}/new`, `${CN}/new`, `${GLOBAL}/b`])
})

test('when both fail the first error is reported and the choice stays', async () => {
  let offline = true
  const api = load(() => offline ? 'down' : { ok: 1 }, { saved: 'cn' })
  await assert.rejects(api.fetchMasterJson('/a'), TypeError)
  offline = false
  await api.fetchMasterJson('/b')
  assert.equal(api.requests.at(-1), `${CN}/b`)
})

test('switching the setting switches the host, and a proxied preview uses one host', async () => {
  const api = load(() => ({ ok: 1 }), { saved: 'cn' })
  api.setMasterSource('global')
  await api.fetchMasterJson('/a')
  assert.deepEqual(api.requests, [`${GLOBAL}/a`])
  const preview = load(() => 500, { saved: 'global', env: { VITE_MASTER_API_BASE_URL: '/master-proxy/' } })
  await assert.rejects(preview.fetchMasterJson('/a'), /HTTP 500/)
  assert.deepEqual(preview.requests, ['/master-proxy/a'])
})
