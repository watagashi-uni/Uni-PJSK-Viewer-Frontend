import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'
const mod = {}
new Function('exports', ts.transpileModule(readFileSync(new URL('../src/utils/cardTrail.ts', import.meta.url), 'utf8'),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(mod)
const { newTrailKey, rememberCards, cardNeighbors } = mod

test('preserves actual filtered order across pagination and guards boundaries', () => {
  const cards = Array.from({ length: 31 }, (_, i) => ({ id: 999 - i * 3 }))
  const key = newTrailKey()
  rememberCards(key, cards, 2, false, null)
  const at = i => cardNeighbors(key, cards[i].id, 2, false, '')
  assert.equal(at(0).prev, undefined)
  assert.equal(at(29).next, cards[30].id)
  assert.equal(at(30).next, undefined)
  assert.equal(at(30).index, 31)
  assert.equal(cardNeighbors(key, 1, 2, false, ''), null)
})

test('direct entry, stale versions, spoilers, account changes and eviction', () => {
  const key = newTrailKey()
  rememberCards(key, [{id:9},{id:3}], 5, true, 'one')
  assert.equal(cardNeighbors(key, 9, 5, true, 'one').next, 3)
  for (const args of [[undefined,9,5,true,'one'],[key,9,6,true,'one'],[key,9,5,false,'one'],[key,9,5,true,'two']])
    assert.equal(cardNeighbors(...args), null)
  for (let i=0;i<5;++i) rememberCards(newTrailKey(), [], 5, true, null)
  assert.equal(cardNeighbors(key, 9, 5, true, 'one'), null)
})

test('origin belongs to the specific visit, filter and account', () => {
  const key = newTrailKey()
  const origin = {id:7, top:120, path:'/cards?owned=1'}
  rememberCards(key,[{id:7}],12,false,'a',origin)
  assert.deepEqual(mod.cardOrigin(key,origin.path,12,false,'a'),origin)
  assert.equal(mod.cardOrigin(key,'/cards',12,false,'a'),null)
  assert.equal(mod.cardOrigin(key,origin.path,12,false,'b'),null)
  assert.equal(mod.cardOrigin(key,origin.path,13,false,'a'),null)
})
