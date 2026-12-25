import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const compiled = ts.transpileModule(readFileSync(new URL('../src/utils/globalSearch.ts', import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
const search = {}
new Function('exports', compiled)(search)
const { normalizeSearchText, joinSearchText, searchEntries, buildAliasList, matchAlias } = search

function entry(id, title, extra = {}) {
  return {
    kind: 'music', id: String(id), title, sub: '', meta: '', path: `/musics/${id}`, image: '',
    keys: joinSearchText([title, ...(extra.names ?? [])]),
    hay: joinSearchText([title, ...(extra.names ?? []), ...(extra.more ?? [])]),
    order: extra.order ?? id, hiddenUntil: extra.hiddenUntil ?? 0, num: id,
  }
}
const options = { limit: 10, now: 1000, showSpoilers: false }

test('text is folded so width, case and kana type do not matter', () => {
  assert.equal(normalizeSearchText('  ＭＩＫＵ ミク '), 'miku みく')
  assert.equal(joinSearchText(['Tell Your World', null, 'TELL YOUR WORLD', 'てるゆあわーるど']), 'tell your world\nてるゆあわーるど')
})

test('exact names come first, then prefixes, then matches inside a name, then other fields', () => {
  const entries = [
    entry(1, 'アイドル新鋭隊'),
    entry(2, '新世界', { order: 5 }),
    entry(3, '新'),
    entry(4, 'ロキ', { more: ['新人作曲者'] }),
  ]
  assert.deepEqual(searchEntries(entries, '新', options).items.map(e => e.id), ['3', '2', '1', '4'])
})

test('katakana queries match hiragana readings and the other way round', () => {
  const entries = [entry(1, 'Tell Your World', { names: ['てるゆあわーるど'] }), entry(2, 'ロキ')]
  assert.deepEqual(searchEntries(entries, 'テルユア', options).items.map(e => e.id), ['1'])
  assert.deepEqual(searchEntries(entries, 'ろき', options).items.map(e => e.id), ['2'])
})

test('several words must all appear, in any field', () => {
  const entries = [entry(1, 'Happy Birthday', { more: ['東雲彰人'] }), entry(2, 'Happy Anniversary', { more: ['MEIKO'] })]
  assert.deepEqual(searchEntries(entries, 'happy 彰人', options).items.map(e => e.id), ['1'])
})

test('a number or #number finds the entry with that id ahead of names containing the digits', () => {
  const entries = [entry(25, 'ロキ'), entry(7, '25時、ナイトコードで。'), entry(250, 'テオ')]
  assert.deepEqual(searchEntries(entries, '25', options).items.map(e => e.id), ['25', '7'])
  assert.deepEqual(searchEntries(entries, '#25', options).items.map(e => e.id), ['25', '7'])
})

test('unreleased entries stay hidden unless spoilers are on, and the total counts every match', () => {
  const entries = [entry(1, 'Song A'), entry(2, 'Song B', { hiddenUntil: 2000 }), entry(3, 'Song C')]
  assert.deepEqual(searchEntries(entries, 'song', options).items.map(e => e.id), ['3', '1'])
  const all = searchEntries(entries, 'song', { ...options, showSpoilers: true, limit: 2 })
  assert.deepEqual(all.items.map(e => e.id), ['3', '2'])
  assert.equal(all.total, 3)
})

test('an exact alias ranks right after an exact name, and the alias that matched is reported', () => {
  const entries = [
    { ...entry(74, '独りんぼエンヴィー'), aliases: buildAliasList(['160小时', 'ebi', '虾', '炒虾']) },
    { ...entry(2, '虾虾大冒险'), aliases: buildAliasList(['冒险']) },
    entry(3, '虾'),
  ]
  const { items } = searchEntries(entries, '虾', options)
  assert.deepEqual(items.map(e => [e.id, e.matchedAlias]), [['3', undefined], ['74', '虾'], ['2', undefined]])
  // 大小写、全角不影响匹配，显示的是别名原文
  assert.equal(searchEntries(entries, 'ＥＢＩ', options).items[0].matchedAlias, 'ebi')
  assert.equal(entries[0].matchedAlias, undefined)
})

test('partial alias matches rank below names, and need at least two characters', () => {
  const entries = [
    { ...entry(1, 'Tell Your World', { order: 9 }), aliases: buildAliasList(['初音3D', 'Google Chrome']) },
    { ...entry(2, '初音ミクの消失', { order: 1 }), aliases: buildAliasList(['消失']) },
    { ...entry(5, 'テオ'), aliases: buildAliasList(['神曲']) },
  ]
  assert.deepEqual(searchEntries(entries, '初音', options).items.map(e => e.id), ['2', '1'])
  assert.equal(searchEntries(entries, 'chrome', options).items[0].matchedAlias, 'Google Chrome')
  assert.equal(searchEntries(entries, '神', options).total, 0)
  assert.equal(searchEntries(entries, '神曲', options).total, 1)
})

test('#number ignores aliases, and hidden songs stay hidden when an alias matches', () => {
  const entries = [
    { ...entry(7, 'ロキ'), aliases: buildAliasList(['25']) },
    { ...entry(8, '未公开', { hiddenUntil: 2000 }), aliases: buildAliasList(['虾']) },
  ]
  assert.equal(searchEntries(entries, '#25', options).total, 0)
  assert.equal(searchEntries(entries, '25', options).items[0].matchedAlias, '25')
  assert.equal(searchEntries(entries, '虾', options).total, 0)
})

test('aliases that fold to the same text are kept once and stay aligned with their names', () => {
  const list = buildAliasList(['Miku', 'MIKU', ' ', 'ミク', 'a\nb'])
  assert.deepEqual(list.names, ['Miku', 'ミク', 'a\nb'])
  assert.deepEqual(matchAlias(list, 'みく'), { name: 'ミク', level: 'exact' })
  assert.deepEqual(matchAlias(list, 'mi'), { name: 'Miku', level: 'prefix' })
  assert.deepEqual(matchAlias(list, 'ik'), { name: 'Miku', level: 'inside' })
  assert.deepEqual(matchAlias(list, 'a b'), { name: 'a\nb', level: 'exact' })
})
