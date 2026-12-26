import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function load(name, modules = {}) {
  const source = readFileSync(new URL(`../src/utils/${name}.ts`, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const mod = {}
  new Function('exports', 'require', compiled)(mod, path => modules[path])
  return mod
}

const { parseRatings, parseDetail, parseLevels, parseLevelText, parseCustomRating, radarNames, officialText, signed, timeText } = load('chartRating')
const { readChoice, writeChoice, inRange, standingsOf, sortCharts, histogram } = load('ratingLibrary', { './difficulty': load('difficulty') })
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
  assert.deepEqual(detail, { start: 1.5, curve: [0, 1], windows: [{ time: 23, tags: [1, 2] }], peaks: [] })
  assert.equal(parseDetail({ charts: {} }, chart, DIFFICULTIES), null)
})

test('the trace tag goes by the name players use', () => {
  const tags = [['滑键', '独立滑键、滑尾或描点滑键'], ['描点', '持续触摸可判定的描点和描点滑键'], ['尾判', '不含滑尾和描点尾']]
  const names = parseRatings({ ...dataOf([]), tags }).tags
  assert.deepEqual(names, [
    { name: '滑键', meaning: '独立滑键、滑尾或 trace flick' },
    { name: 'trace', meaning: '持续触摸可判定的 trace 和 trace flick' },
    { name: '尾判', meaning: '不含滑尾和 trace 尾' },
  ])
  for (const difficulty of ['master', 'append']) assert.ok(radarNames(difficulty).includes('trace'))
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

test('filters survive a round trip through the address, and defaults are left out', () => {
  const names = ['楼梯', '纵连']
  assert.deepEqual(writeChoice(readChoice({}, names)), {})
  const query = { q: '初音', d: 'expert,append', min: '30.5', max: '33', level: '31.5', tag: '纵连,楼梯', result: 'no_fc', sort: '楼梯', order: 'asc', view: 'table', by: 'level' }
  assert.deepEqual(writeChoice(readChoice(query, names)), query)
  assert.equal(readChoice({ sort: 'title' }, names).rising, true)
})

test('nonsense in the address falls back to the defaults', () => {
  const choice = readChoice({ d: 'ultima', min: '1e9', max: ['3'], level: 'x', tag: '不存在,楼梯,楼梯', result: 'all', sort: 'hack', order: 'up', view: 'x' }, ['楼梯'])
  assert.deepEqual(choice, { query: '', difficulties: ['master', 'append'], min: null, max: null, official: null, tags: ['楼梯'], result: '', sort: 'estimate', rising: false, view: 'cards', peers: false })
})

const chartOf = (key, estimate, extra = {}) => ({ key, musicId: Number(key.split('-')[0]), difficulty: key.split('-')[1], official: 30, estimate, ap: null, fcIndex: null, load: null, combo: 1, seconds: 1, tags: [], relative: [0, 0], ...extra })

test('a range includes both of its ends', () => {
  const range = { min: 30.1, max: 30.3 }
  assert.deepEqual([30.09, 30.1, 30.25, 30.39, 30.4].map(value => inRange(chartOf('1-master', value), range)), [false, true, true, true, false])
})

test('patterns are compared among the chosen charts, across levels', () => {
  const charts = ['1-master', '2-master', '3-append', '4-append'].map((key, i) => chartOf(key, 30 + i, { relative: [50, 0] }))
  const levels = parseLevels({ schema: 1, charts: { '1-4': [100, 0], '2-4': [300, 0], '3-5': [200, 7], '4-5': [0, 0] } }, DIFFICULTIES)
  const standings = standingsOf(charts, levels, 2)
  assert.deepEqual(charts.map(chart => standings.get(chart.key)), [[1, 0], [67, 0], [33, 1], [0, 0]])
  const order = rising => sortCharts(charts, { sort: '楼梯', rising }, { tagNames: ['楼梯', '纵连'], levels, musics: new Map() }).map(chart => chart.musicId)
  assert.deepEqual(order(false), [2, 3, 1, 4])
  assert.deepEqual(order(true), [1, 3, 2, 4], 'charts without the pattern stay last')
  assert.deepEqual(standingsOf(charts, null, 2).get('1-master'), [50, 0], 'without that data the numbers among equals are used')
})

test('the distribution counts by tenths and folds stragglers into the first bin', () => {
  const charts = [chartOf('1-master', 20), chartOf('2-master', 30.12), chartOf('3-append', 30.19), chartOf('4-master', 31)]
  const { low, high, bins } = histogram(charts, 300)
  assert.deepEqual([low, high], [300, 310])
  assert.deepEqual([...bins].map(([at, counts]) => [at, Object.fromEntries(counts)]), [[300, { master: 1 }], [301, { master: 1, append: 1 }], [310, { master: 1 }]])
})

test('levels are read as players write them', () => {
  assert.deepEqual(['33', '33+', ' 33.5 ', '33.0', '', '99', '33.7', 'MASTER'].map(parseLevelText), [33, 33.5, 33.5, 33, null, null, null, null])
})

test('a rated custom chart brings its own pattern names and peak times', () => {
  const chart = { difficulty: 'master', official: null, estimate: 33.1 }
  const rated = parseCustomRating({ schema: 1, tags: [['描点', '说明']], chart, detail: [1.5, '0z', [[10, [0]]], [4, -1]] })
  assert.deepEqual(rated, { chart, tags: [{ name: 'trace', meaning: '说明' }], detail: { start: 1.5, curve: [0, 1], windows: [{ time: 10, tags: [0] }], peaks: [2.5, null] } })
  assert.throws(() => parseCustomRating({ error: 'x' }))
})

test('a chart is the same after being packed for upload', () => {
  const { compactChart } = load('compactChart')
  const { expandCompactChart } = load('officialChartJson')
  const note = (id, ticks, extra = {}) => ({ $id: 'x', id, ticks, laneStart: 2, laneEnd: 4, category: 0, type: 0, speedRatio: 1, noteLineType: 0, noteBaseType: 1, previousConnectionId: -1, nextConnectionId: -1, direction: 0, isSkip: false, IsSingle: true, IsConnectedFirst: false, IsConnectedLast: false, ...extra })
  const chart = {
    MusicScoreEventDataList: [{ $id: '2', id: 1, eventType: 0, ticks: 0, changeValue: 180 }, { $id: '3', id: 2, eventType: 1, ticks: 0, changeValue: '4/4' }],
    NoteList: [
      note(7, 480),
      note(9, 960, { category: 1, noteBaseType: 2, nextConnectionId: 12, IsSingle: false, IsConnectedFirst: true, speedRatio: 0.5 }),
      note(3, 960, { type: 1, direction: 2, noteBaseType: 3 }),
      note(12, 1440, { noteBaseType: 5, noteLineType: 2, previousConnectionId: 9, nextConnectionId: 13, IsSingle: false, isSkip: true }),
      note(13, 1200, { previousConnectionId: 12, IsSingle: false, IsConnectedLast: true }),
    ],
  }
  const packed = compactChart(JSON.stringify(chart))
  const back = expandCompactChart({ ...JSON.parse(packed), chartKey: '' })
  const plain = ({ NoteList: list }) => list.map(note => ({ ...note, $id: '', id: 0, previousConnectionId: list.findIndex(n => n.id === note.previousConnectionId), nextConnectionId: list.findIndex(n => n.id === note.nextConnectionId) }))
  assert.deepEqual(plain(back), plain(chart))
  assert.deepEqual(back.MusicScoreEventDataList.map(e => [e.eventType, e.ticks, e.changeValue]), [[0, 0, 180], [1, 0, '4/4']])
  assert.equal(compactChart(JSON.stringify({ MusicScoreMakerData: chart })), packed)

  // 断开的长条、重复的编号和缺字段的谱照原样上传，由服务器说明哪里不对
  const broken = change => compactChart(JSON.stringify({ ...chart, NoteList: change }))
  assert.equal(broken([note(1, 0, { nextConnectionId: 5 })]), null)
  assert.equal(broken([note(1, 0, { previousConnectionId: 5 })]), null)
  assert.equal(broken([note(1, 0), note(1, 5)]), null)
  assert.equal(broken([{ id: 1, ticks: 0, nextConnectionId: -1, previousConnectionId: -1 }]), null)
  assert.equal(compactChart('{}'), null)
})
