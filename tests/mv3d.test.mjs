import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

function load(name) {
  const source = readFileSync(new URL(`../src/utils/${name}.ts`, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const exports = {}
  new Function('exports', 'require', compiled)(exports, () => ({}))
  return exports
}
const { combined, dragOnPicture, onPicture, pinchSteps, stickAt, wheelSteps, heldMotion } = load('mv3dSteering')
const { soloSinger } = load('mv3dCast')

test('a drag follows the picture when the phone shows it on its side', () => {
  assert.deepEqual(dragOnPicture(10, 4, false), [10, 4])
  // A quarter turn clockwise: down the screen is to the right of the picture, left on the screen is down.
  assert.deepEqual(dragOnPicture(0, 10, true).map((n) => n + 0), [10, 0])
  assert.deepEqual(dragOnPicture(-10, 0, true).map((n) => n + 0), [0, 10])
})

test('apart is forward, together is back, and one finger is neither', () => {
  assert.ok(pinchSteps([[0, 0], [100, 0]], [[0, 0], [110, 0]]) > 0)
  assert.ok(pinchSteps([[0, 0], [100, 0]], [[0, 0], [90, 0]]) < 0)
  assert.equal(pinchSteps([[0, 0]], [[5, 5]]), 0)
})

test('a point is found on the picture, also when it lies on its side', () => {
  const box = { left: 10, right: 210, top: 100, width: 200, height: 400 }
  assert.deepEqual(onPicture(30, 150, box, false), { at: [20, 50], width: 200 })
  // The upper left corner of a picture turned clockwise is at the upper right.
  assert.deepEqual(onPicture(210, 100, box, true), { at: [0, 0], width: 400 })
  assert.deepEqual(onPicture(110, 500, box, true), { at: [400, 100], width: 400 })
})

test('the knob stays in its circle, rests in the middle and turns with the picture', () => {
  assert.deepEqual(stickAt(2, 2, 32, false), [0, 0])
  assert.deepEqual(stickAt(16, 0, 32, false), [0.5, 0])
  assert.deepEqual(stickAt(0, -320, 32, false), [0, -1])
  assert.deepEqual(stickAt(0, 32, 32, true).map((n) => n + 0), [1, 0])
})

test('keys and pad add up, but not to more than full speed', () => {
  const keys = heldMotion(new Set(['KeyW']))
  assert.deepEqual(combined(keys, { move: [0.5, 0.5], lift: -1 }), { move: [0.5, 1], lift: -1, fast: false })
})

test('the wheel goes forward when rolled up, by lines as by pixels, and never leaps', () => {
  assert.equal(wheelSteps(-100, 0), 0.5)
  assert.ok(Math.abs(wheelSteps(-3, 1) - 0.5) < 0.01)
  assert.equal(wheelSteps(5000, 0), -1.5)
})

test('opposite keys cancel out and nothing held stands still', () => {
  assert.deepEqual(heldMotion(new Set(['KeyW', 'KeyD', 'ShiftLeft'])), { move: [1, 1], lift: 0, fast: true })
  assert.deepEqual(heldMotion(new Set(['KeyA', 'KeyD', 'KeyQ'])), { move: [0, 0], lift: -1, fast: false })
  assert.deepEqual(heldMotion(new Set()), { move: [0, 0], lift: 0, fast: false })
})

test('a solo needs exactly one singer, who is on stage', () => {
  const leads = [{ characterId: 1, unit: 'light_sound' }, { characterId: 21, unit: 'light_sound' }]
  const game = (id) => ({ type: 'game', id })
  assert.deepEqual(soloSinger(leads, [game(21)]), leads[1])
  assert.equal(soloSinger(leads, [game(1), game(21)]), null)
  assert.equal(soloSinger(leads, [game(5)]), null)
  assert.equal(soloSinger(leads, [{ type: 'outside', id: 1 }]), null)
  assert.equal(soloSinger(leads, []), null)
})

test('MV return expires, belongs to one song and cannot cancel a later one', () => {
  const { rememberMv3d, pendingMv3d, forgetMv3d, RETURN_WINDOW_MS } = load('mv3dReturn')
  const data = new Map()
  const realNow = Date.now
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  let now = 10_000
  try {
    Date.now = () => now
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
      getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
    } })
    rememberMv3d(7)
    assert.equal(pendingMv3d(9), null)
    const first = pendingMv3d(7)
    assert.deepEqual(first, {musicId:7, until:now+RETURN_WINDOW_MS})
    now += 5
    rememberMv3d(7)
    forgetMv3d(first)
    assert.ok(pendingMv3d(7))
    now += RETURN_WINDOW_MS
    assert.equal(pendingMv3d(7), null)
    assert.equal(data.size, 0)
    data.set('mv3dReturn','7')
    const legacy = pendingMv3d(7)
    assert.equal(legacy.musicId, 7)
    forgetMv3d(legacy)
    assert.equal(data.size, 0)
    for (const raw of ['?','null','{}','-1','{"musicId":7,"until":9999999999}']) {
      data.set('mv3dReturn',raw)
      assert.equal(pendingMv3d(7), null)
      assert.equal(data.size, 0)
    }
    Object.defineProperty(globalThis, 'sessionStorage', {configurable:true,get(){throw Error('blocked')}})
    rememberMv3d(7)
    assert.equal(pendingMv3d(7),null)
    forgetMv3d(first)
  } finally {
    Date.now = realNow
    if (descriptor) Object.defineProperty(globalThis,'sessionStorage',descriptor)
    else delete globalThis.sessionStorage
  }
})
