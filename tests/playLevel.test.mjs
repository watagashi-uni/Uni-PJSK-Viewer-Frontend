import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const compiled = ts.transpileModule(readFileSync(new URL('../src/utils/playLevel.ts', import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
const mod = {}
new Function('exports', compiled)(mod)
const { formatPlayLevel, formatDifficultyLevel, playLevelSortKey } = mod

test('plus levels show a trailing +', () => {
  assert.equal(formatPlayLevel(26, true), '26+')
  assert.equal(formatPlayLevel(26, false), '26')
  assert.equal(formatPlayLevel(26), '26')
  assert.equal(formatPlayLevel(undefined, true), '')
  assert.equal(formatDifficultyLevel({ playLevel: 31, isPlus: true }), '31+')
  assert.equal(formatDifficultyLevel({ playLevel: 31 }), '31')
  assert.equal(formatDifficultyLevel(null), '')
})

test('N < N+ < N+1', () => {
  assert.ok(playLevelSortKey(26) < playLevelSortKey(26, true))
  assert.ok(playLevelSortKey(26, true) < playLevelSortKey(27))
  assert.equal(playLevelSortKey(undefined), 0)
})
