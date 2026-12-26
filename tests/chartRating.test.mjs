import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function load(name) {
  const source = readFileSync(new URL(`../src/utils/${name}.ts`, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const mod = {}
  new Function('exports', compiled)(mod)
  return mod
}

const { parseRatings, parseDetail, officialText, signed, timeText } = load('chartRating')
const { parseMusicResults, bestThirty, bestThirtyRating } = load('musicResults')
const { SKILLS, analyzePlayer, playedCharts, pickCharts } = load('playerSkill')

const FIELDS = ['musicId', 'difficulty', 'official', 'estimate', 'ap', 'fcBand', 'fcIndex', 'fcRank', 'load', 'loadEdge', 'hands', 'combo', 'seconds', 'tags', 'relative']
const DIFFICULTIES = ['easy', 'normal', 'hard', 'expert', 'master', 'append']
const dataOf = charts => ({ schema: 1, version: 'v', updatedAt: 1, difficulties: DIFFICULTIES, tags: SKILLS.map(name => [name, `${name}的说明`]), fields: FIELDS, charts })

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

/** 600 张 MASTER，等级 25–34，配置随机 */
function sampleRatings() {
  const next = random(3)
  return parseRatings(dataOf(Array.from({ length: 600 }, (_, i) => {
    const level = 25 + i % 10
    const relative = SKILLS.map(() => 1 + Math.floor(next() * 99))
    return [i + 1, 4, level, level + next() - 0.5, level, 0, 0, [1, 60], null, 0, 0, 900, 120, relative.map((v, k) => [v, k]).filter(([v]) => v >= 80).map(([, k]) => k), relative]
  })))
}

/** 按难度和一项配置的强弱模拟成绩 */
function play(ratings, skillIndex, effect, seed) {
  const next = random(seed)
  const chance = z => 1 / (1 + Math.exp(-z))
  const rows = []
  for (const chart of ratings.charts) {
    const shift = effect * (chart.relative[skillIndex] - 50) / 28
    const fc = next() < chance(1.4 * (30 - chart.estimate) + shift)
    const ap = fc && next() < chance(1.4 * (27.5 - chart.estimate) + shift)
    rows.push({ musicId: chart.musicId, musicDifficultyType: 'master', playResult: ap ? 'full_perfect' : fc ? 'full_combo' : 'clear' })
  }
  return parseMusicResults({ userMusicResults: rows })
}

test('ratings are read by field name and unknown formats are refused', () => {
  const ratings = parseRatings(dataOf([[585, 5, 31.5, 32.12, null, null, null, null, 28.9, 1, 2, 1288, 99, [0], SKILLS.map(() => 50)]]))
  const chart = ratings.byKey.get('585-append')
  assert.equal(chart.estimate, 32.12)
  assert.equal(chart.official, 31.5)
  assert.equal(chart.loadEdge, 1)
  assert.throws(() => parseRatings({ ...dataOf([]), schema: 2 }))
  assert.throws(() => parseRatings(null))

  const detail = parseDetail({ charts: { '585-5': [1.5, '0z', [[23, [1, 2]]]] } }, chart, DIFFICULTIES)
  assert.deepEqual(detail, { start: 1.5, curve: [0, 1], windows: [{ time: 23, tags: [1, 2] }] })
  assert.equal(parseDetail({ charts: {} }, chart, DIFFICULTIES), null)
})

test('numbers are written the way the page shows them', () => {
  assert.equal(officialText(31.5), '31+')
  assert.equal(officialText(31), '31')
  assert.equal(signed(0.36), '+0.36')
  assert.equal(signed(-0.6, 1), '−0.6')
  assert.equal(signed(-0.04, 1), '0.0')
  assert.equal(timeText(126.7), '2:06')
})

test('the best result of each chart counts', () => {
  const row = (musicId, playResult) => ({ musicId, musicDifficultyType: 'master', playResult })
  const results = parseMusicResults({ userMusicResults: [row(1, 'full_combo'), row(1, 'clear'), row(2, 'clear'), row(2, 'full_perfect'), row(3, 'not_clear')] })
  assert.deepEqual(results, { 1: { master: 'FC' }, 2: { master: 'AP' } })
  assert.deepEqual(parseMusicResults(null), {})
})

test('B30 adds 1.5 for AP, ignores clears and charts without a constant, and always divides by 30', () => {
  const results = { 1: { master: 'FC' }, 2: { master: 'AP' }, 3: { master: 'C' }, 4: { master: 'AP' } }
  const best = bestThirty(results, id => id === 4 ? undefined : 30)
  assert.deepEqual(best.map(entry => [entry.musicId, entry.score]), [[2, 31.5], [1, 30]])
  assert.equal(bestThirtyRating(best), 61.5 / 30)
  const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, { master: 'FC' }]))
  assert.equal(bestThirty(many, id => id).length, 30)
  assert.equal(bestThirty(many, id => id)[29].score, 11)
})

test('a real weakness and a real strength are found, with the right sign', () => {
  const ratings = sampleRatings()
  const tagNames = ratings.tags.map(tag => tag.name)
  for (const effect of [-0.9, 0.9]) {
    const skill = analyzePlayer(playedCharts(play(ratings, 3, effect, 11), ratings.charts), tagNames)
    const found = skill.skills[3]
    assert.ok(found.clear, `effect ${effect}`)
    assert.equal(Math.sign(found.levels), Math.sign(effect))
    assert.ok(found.low < found.levels && found.levels < found.high)
    assert.ok(Math.abs(skill.fcLevel - 30) < 0.6, `fc level ${skill.fcLevel}`)
  }
})

test('too few results give no analysis', () => {
  const ratings = sampleRatings()
  const tagNames = ratings.tags.map(tag => tag.name)
  const results = play(ratings, 0, 0, 5)
  assert.equal(analyzePlayer(playedCharts(results, ratings.charts.slice(0, 20)), tagNames), null)
  assert.equal(analyzePlayer([], tagNames), null)
})

test('suggested charts are not done yet and raise B30', () => {
  const ratings = sampleRatings()
  const tagNames = ratings.tags.map(tag => tag.name)
  const results = play(ratings, 3, -0.9, 11)
  const skill = analyzePlayer(playedCharts(results, ratings.charts), tagNames)
  const best = new Map(bestThirty(results, id => ratings.byKey.get(`${id}-master`)?.estimate).map(entry => [`${entry.musicId}-${entry.difficulty}`, entry.score]))
  const picks = pickCharts(skill, { charts: ratings.charts, results, tagNames, constantOf: chart => chart.estimate, best })
  assert.ok(picks.fc.length && picks.ap.length && picks.practice.length)
  for (const pick of picks.fc) assert.ok(pick.rank !== 'FC' && pick.rank !== 'AP' && pick.gain > 0)
  for (const pick of picks.ap) assert.ok(pick.rank !== 'AP' && pick.gain > 0)
  assert.ok(picks.weak.includes(SKILLS[3]))
  for (const pick of picks.practice) assert.ok(pick.skills.length > 0)
})
