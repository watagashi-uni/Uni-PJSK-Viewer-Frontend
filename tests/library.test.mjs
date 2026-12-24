import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const cache = {}
function load(name) {
  if (cache[name]) return cache[name]
  const source = readFileSync(new URL(name.includes('/') ? `../src/${name}.ts` : `../src/utils/${name}.ts`, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const exports = cache[name] = {}
  new Function('exports', 'require', compiled)(exports, (path) => load(path.replace('@/utils/', '').replace('@/', '')))
  return exports
}
const { cleanItems, mergeItems, mergePositions, unsent, writesOf, dropOldRemovals, STORY_POSITIONS } = load('library')
const { describeOutfit, cleanOutfit, sameChoice } = load('savedOutfits')
const { castOf, withCast, outfitsFor, stagedLook, MV3D_ROLES } = load('mv3dCast')
const { defaultOutfitOf } = load('data/defaultOutfits')
const { withTracks, withoutTrack, cleanPlaylist, entryOf } = load('playlists')

test('the later edit wins, a removal included', () => {
  const local = { a: { at: 5, data: 'mine' }, b: { at: 5, data: 'mine' }, c: { at: 5, data: 'mine' } }
  const merged = mergeItems(local, { a: { at: 6, data: 'theirs' }, b: { at: 4, data: 'theirs' }, c: { at: 9, data: null }, d: { at: 1, data: 1 } }, 100)
  assert.deepEqual(merged, { a: { at: 6, data: 'theirs' }, b: { at: 5, data: 'mine' }, c: { at: 9, data: null }, d: { at: 1, data: 1 } })
  assert.deepEqual(local.a, { at: 5, data: 'mine' })
})

test('an edit the account dated by its own clock is not sent again', () => {
  // This browser's clock runs an hour ahead: the account takes the edit as made now.
  const merged = mergeItems({ a: { at: 3_600_100, data: { x: 1 } } }, { a: { at: 100, data: { x: 1 } } }, 3_600_200)
  assert.deepEqual(unsent(merged, { a: 100 }), [])
  assert.deepEqual(unsent({ a: { at: 1, data: 1 }, b: { at: 2, data: 2 } }, { a: 1 }), ['b'])
})

test('two browsers end up with the same reading progress and stop sending it', () => {
  const a = { [STORY_POSITIONS]: { at: 10, data: { s1: [3, 10], s2: [7, 2] } } }
  const cloud = { [STORY_POSITIONS]: { at: 12, data: { s1: [1, 5], s3: [4, 12] } } }
  const merged = mergeItems(a, cloud, 20)
  assert.deepEqual(merged[STORY_POSITIONS], { at: 20, data: { s3: [4, 12], s1: [3, 10], s2: [7, 2] } })
  assert.deepEqual(unsent(merged, { [STORY_POSITIONS]: 12 }), [STORY_POSITIONS])
  // the other browser takes that in, whatever the order of the entries, and has nothing to add
  const other = mergeItems(cloud, { [STORY_POSITIONS]: { at: 19, data: { s1: [3, 10], s2: [7, 2], s3: [4, 12] } } }, 30)
  assert.equal(other[STORY_POSITIONS].at, 19)
  const many = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`s${i}`, [1, i]]))
  assert.equal(Object.keys(mergePositions(many, {})).length, 100); assert.ok('s149' in mergePositions(many, {})); assert.ok(!('s0' in mergePositions(many, {})))
})

test('writes stay within the limits', () => {
  const items = Object.fromEntries(Array.from({ length: 450 }, (_, i) => [`k${i}`, { at: 1, data: 'x' }]))
  assert.deepEqual(writesOf(items, Object.keys(items)).map((w) => w.length), [200, 200, 50])
  const large = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`k${i}`, { at: 1, data: 'x'.repeat(15_000) }]))
  for (const write of writesOf(large, Object.keys(large))) assert.ok(JSON.stringify(write).length < 256 * 1024)
  assert.deepEqual(writesOf({ big: { at: 1, data: 'x'.repeat(20_000) } }, ['big', 'gone']), [])
  assert.deepEqual(writesOf({}, []), [])
})

test('malformed storage is left out, old removals are forgotten', () => {
  assert.deepEqual(cleanItems([{ key: 'a', at: 1, data: null }, { key: 'BAD KEY', at: 1, data: 1 }, { key: 'b', at: 'x', data: 1 }, null]), { a: { at: 1, data: null } })
  assert.deepEqual(cleanItems({ a: { at: 2, data: 3 }, b: 5 }), { a: { at: 2, data: 3 } })
  assert.deepEqual(cleanItems('nonsense'), {})
  const day = 86_400_000
  assert.deepEqual(Object.keys(dropOldRemovals({ a: { at: day, data: null }, b: { at: day, data: 1 }, c: { at: 95 * day, data: null } }, 100 * day)), ['b', 'c'])
})

const rows = {
  costume3ds: [{ id: 1, name: '未設定', assetbundleName: 'head_default', archivePublishedAt: 5 }, { id: 2, name: '衣装', colorName: 'アナザー1', assetbundleName: 'cos_body', publishedAt: 50 }, { id: 3, name: '髪', assetbundleName: 'cos_hair', publishedAt: 90 }, { id: 4, name: 'SET', assetbundleName: 'cos_set', publishedAt: 10 }, { id: 5, name: '帽子', assetbundleName: 'cos_hat', publishedAt: 10 }],
  costume3dModels: [
    { costume3dId: 1, unit: 'piapro', headCostume3dAssetbundleType: 'head_only' },
    { costume3dId: 2, unit: 'piapro', assetbundleName: '99/0641', colorAssetbundleName: '02' },
    { costume3dId: 3, unit: 'idol', assetbundleName: '29/0000', headCostume3dAssetbundleType: 'head_and_hair' }, { costume3dId: 3, unit: 'piapro', assetbundleName: '21/0000', headCostume3dAssetbundleType: 'head_and_hair' },
    { costume3dId: 4, unit: 'piapro', assetbundleName: '21/0001', headCostume3dAssetbundleType: 'head_and_hair' },
    { costume3dId: 5, unit: 'piapro', assetbundleName: '0065/a05', colorAssetbundleName: '01', headCostume3dAssetbundleType: 'head_all', part: 'a05' },
  ],
}
const choice = (over = {}) => ({ characterId: 21, unit: 'piapro', body: 2, head: 1, hair: 3, ...over })

test('an outfit is described by the models behind it', () => {
  const bare = describeOutfit(choice(), rows)
  assert.deepEqual(bare.models, { body: { asset: '99/0641', color: '02' }, face: { asset: '21/0000' }, head: null })
  assert.equal(bare.publishedAt, 90); assert.equal(bare.thumb, 'cos_body'); assert.equal(bare.costumeName, '衣装 アナザー1')
  // a whole head brings its own hair
  assert.deepEqual(describeOutfit(choice({ head: 4 }), rows).models, { body: { asset: '99/0641', color: '02' }, face: { asset: '21/0001', set: true }, head: null })
  assert.deepEqual(describeOutfit(choice({ head: 5 }), rows).models, { body: { asset: '99/0641', color: '02' }, face: { asset: '21/0000', hat: 'head_all' }, head: { asset: '0065/a05', part: 'a05', color: '01' } })
  assert.equal(describeOutfit(choice({ unit: 'idol' }), rows).models.face.asset, '29/0000')
  assert.equal(describeOutfit(choice({ body: 77 }), rows), null)
  // the body of someone else is looked up among theirs
  const theirs = { costume3ds: [{ id: 8, name: '制服', assetbundleName: 'cos_other', publishedAt: 200 }], costume3dModels: [{ costume3dId: 8, unit: 'street', assetbundleName: '11/0001' }] }
  const crossed = describeOutfit(choice({ body: 8, bodyFrom: { characterId: 11, unit: 'street' } }), rows, theirs)
  assert.equal(crossed.models.body.asset, '11/0001'); assert.equal(crossed.publishedAt, 200)
})

test('a saved outfit survives storage, anything else does not get through', () => {
  const { costumeName, ...outfit } = { ...describeOutfit(choice({ head: 5 }), rows), name: '舞台' }
  assert.equal(costumeName, '衣装 アナザー1')
  assert.deepEqual(cleanOutfit(JSON.parse(JSON.stringify(outfit))), outfit)
  assert.ok(sameChoice(outfit, choice({ head: 5 }))); assert.ok(!sameChoice(outfit, choice()))
  for (const bad of [null, 5, {}, { ...outfit, characterId: 99 }, { ...outfit, body: 'x' }, { ...outfit, models: { ...outfit.models, body: { asset: 'https://x' } } }, { ...outfit, models: {} }]) assert.equal(cleanOutfit(bad), null)
})

test('who performs is kept per song, outfits per character', () => {
  const kanade = { characterId: 17, unit: 'school_refusal' }, miku = { characterId: 21, unit: 'school_refusal' }, ichika = { characterId: 1, unit: 'light_sound' }
  let stored = withCast(null, 74, [{ from: kanade, to: ichika }, { from: miku, to: miku }])
  assert.deepEqual(castOf(stored, 74), [{ from: kanade, to: ichika }]); assert.deepEqual(castOf(stored, 75), [])
  stored = withCast(stored, 75, [{ from: ichika, to: miku }]); assert.equal(withCast(withCast(stored, 74, []), 75, []), null)
  assert.deepEqual(castOf({ 74: { nonsense: 5, '17:school_refusal': 'x' } }, 74), []); assert.deepEqual(castOf('?', 1), [])

  const mikuOutfit = { ...describeOutfit(choice(), rows), name: 'n' }
  assert.equal(MV3D_ROLES.length, 56)
  const all = outfitsFor(new Map([[21, mikuOutfit]]), () => true), of = (list, { characterId, unit }) => list.find((outfit) => outfit.characterId === characterId && outfit.unit === unit)
  // Everybody has something on: the outfit put together for them, or their default one.
  assert.equal(all.length, 56); assert.ok(all.every((outfit) => outfit.body.asset && outfit.face.asset))
  assert.equal(all.filter((outfit) => outfit.body.asset === mikuOutfit.models.body.asset).length, 6)
  assert.deepEqual(of(all, kanade), { ...kanade, ...defaultOutfitOf(17).models })
  const plain = outfitsFor(new Map([[21, mikuOutfit]]), (outfit) => outfit.publishedAt <= 80)
  assert.deepEqual(of(plain, miku), { ...miku, ...defaultOutfitOf(21, 'school_refusal').models })

  // Only what shows in this song counts as a change.
  assert.equal(stagedLook([kanade], [], all), stagedLook([kanade], [], plain))
  assert.notEqual(stagedLook([miku], [], all), stagedLook([miku], [], plain))
  assert.notEqual(stagedLook([kanade], [{ from: kanade, to: miku }], all), stagedLook([kanade], [], all))
})

test('every character has a default outfit', () => {
  for (const { characterId, unit } of MV3D_ROLES) {
    const outfit = defaultOutfitOf(characterId, unit)
    assert.equal(outfit.characterId, characterId); assert.deepEqual(cleanOutfit(JSON.parse(JSON.stringify(outfit))), outfit)
  }
  assert.equal(defaultOutfitOf(21, 'idol').unit, 'idol'); assert.equal(defaultOutfitOf(22, 'idol').unit, 'piapro')
})

test('playlists keep each recording once', () => {
  const track = (musicId, vocalId, more = {}) => ({ uid: 'q1', musicId, vocalId, title: 't', composer: 'c', caption: 'k', vocalType: 'sekai', musicAssetbundle: 'jacket_s_001', vocalAssetbundle: '0001_01', trimStart: 0, singers: [], ...more })
  const live = track(0, 0, { connectLive: { bundle: 'se_010_x', liveId: 3 } })
  assert.deepEqual(entryOf(track(1, 2)), [1, 2]); assert.ok(!('uid' in entryOf(live)))
  let list = withTracks({ name: 'n', tracks: [[1, 2]] }, [track(1, 2), track(3, 4), live, live, track(3, 4)].map(entryOf))
  assert.equal(list.tracks.length, 3)
  list = cleanPlaylist(JSON.parse(JSON.stringify({ ...list, tracks: [...list.tracks, [1], ['a', 2], { nope: 1 }, 7] })))
  assert.equal(list.tracks.length, 3); assert.equal(withoutTrack(list, entryOf(live)).tracks.length, 2)
  assert.equal(cleanPlaylist({ name: 5, tracks: [] }), null)
})
