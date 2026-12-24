import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function load(path) {
  const compiled = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  new Function('exports', compiled)(exports)
  return exports
}
const { mergeData, baseOf, cleanData, sameData } = load('../src/utils/accountMerge.ts')

const account = (userId, lastRefresh = 1, name = `P${userId}`) => ({ userId, name, lastRefresh })
const token = (name, expiresAt = 100) => ({ accessToken: `${name}-access`, refreshToken: `${name}-refresh`, scope: 's', expiresAt })
const data = (ids, tokens = {}) => ({ accounts: ids.map((id) => account(id)), tokens })
const ids = (merged) => merged.accounts.map((a) => a.userId)

test('first time: both sides are kept', () => {
  const merged = mergeData(data(['1', '2'], { 1: token('a') }), data(['2', '3'], { 3: token('b') }), null)
  assert.deepEqual(ids(merged), ['1', '2', '3'])
  assert.deepEqual(Object.keys(merged.tokens), ['1', '3'])
})

test('later: added on one side is added, removed on one side is removed', () => {
  const base = baseOf(data(['1', '2', '3']))
  assert.deepEqual(ids(mergeData(data(['1', '2', '3', '4']), data(['1', '3', '5']), base)), ['1', '3', '4', '5'])
  assert.deepEqual(ids(mergeData(data(['1']), data(['1', '2', '3']), base)), ['1'])
  // an empty browser that never synced takes everything, it does not empty the copy
  assert.deepEqual(ids(mergeData(data([]), data(['1', '2']), null)), ['1', '2'])
})

test('the later token pair wins, whichever side has it', () => {
  const old = token('old', 100), fresh = token('new', 200), base = baseOf(data(['1'], { 1: old }))
  assert.equal(mergeData(data(['1'], { 1: old }), data(['1'], { 1: fresh }), base).tokens[1], fresh)
  assert.equal(mergeData(data(['1'], { 1: fresh }), data(['1'], { 1: old }), base).tokens[1], fresh)
  // a tab that still holds the old pair does not put it back, even without a base
  assert.equal(mergeData(data(['1'], { 1: old }), data(['1'], { 1: fresh }), null).tokens[1], fresh)
})

test('a token dropped on one side goes, unless the other side has a newer one', () => {
  const old = token('old', 100), fresh = token('new', 200), base = baseOf(data(['1'], { 1: old }))
  assert.deepEqual(mergeData(data(['1']), data(['1'], { 1: old }), base).tokens, {})
  assert.deepEqual(mergeData(data(['1'], { 1: old }), data(['1']), base).tokens, {})
  assert.equal(mergeData(data(['1']), data(['1'], { 1: fresh }), base).tokens[1], fresh)
  assert.equal(mergeData(data(['1'], { 1: fresh }), data(['1']), base).tokens[1], fresh)
})

test('names follow the later refresh; upload times never go back', () => {
  const merged = mergeData(
    { accounts: [{ ...account('1', 5, 'old'), uploadTime: 9 }], tokens: {} },
    { accounts: [{ ...account('1', 8, 'new'), uploadTime: 3 }], tokens: {} }, null)
  assert.deepEqual(merged.accounts, [{ userId: '1', name: 'new', lastRefresh: 8, uploadTime: 9 }])
})

test('merging again with the result changes nothing, in either order', () => {
  const a = data(['1', '2'], { 1: token('a') }), b = data(['3', '2'], { 2: token('b') })
  const merged = mergeData(a, b, null), base = baseOf(merged)
  assert.ok(sameData(mergeData(merged, merged, base), merged))
  assert.ok(sameData(mergeData(b, a, null), merged))
})

test('malformed entries are left out', () => {
  const cleaned = cleanData(
    [account('1'), account('1'), account('x'), { userId: '2', name: undefined, lastRefresh: NaN }],
    { 1: token('a', 10.4), 2: { accessToken: '', refreshToken: '', scope: '', expiresAt: null }, unknown: token('u') })
  assert.deepEqual(cleaned, { accounts: [account('1'), { userId: '2', name: '', lastRefresh: 0 }], tokens: { 1: token('a', 10) } })
})
