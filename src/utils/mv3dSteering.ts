// From fingers, wheel and keys to moves of the camera of the 3D MV.
export type Pair = readonly [number, number]

/** A drag on the screen as one on the picture, which lies on its side on a phone held upright. */
export const dragOnPicture = (dx: number, dy: number, turned: boolean): Pair => (turned ? [dy, -dx] : [dx, dy])

/** Where the knob of the stick goes, -1 to 1 each way: never out of its circle, and still around the middle. */
export function stickAt(dx: number, dy: number, reach: number, turned: boolean): Pair {
  const [x, y] = dragOnPicture(dx, dy, turned)
  const length = Math.hypot(x, y)
  if (length < reach * 0.15) return [0, 0]
  const scale = 1 / Math.max(length, reach)
  return [x * scale, y * scale]
}

interface Box { left: number; right: number; top: number; width: number; height: number }
/** A point of the screen on the picture, from its upper left corner, and how wide the picture is. */
export function onPicture(x: number, y: number, box: Box, turned: boolean): { at: Pair; width: number } {
  return turned ? { at: [y - box.top, box.right - x], width: box.height } : { at: [x - box.left, y - box.top], width: box.width }
}

/** Steps forward for two fingers moving apart. */
export function pinchSteps(before: readonly Pair[], after: readonly Pair[]): number {
  const distance = ([a, b]: readonly Pair[]) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0)
  const [from, to] = [distance(before), distance(after)]
  return from > 1 && to > 1 ? (to / from - 1) * 14 : 0
}

/** Steps forward for a turn of the wheel; some browsers count lines instead of pixels. */
export function wheelSteps(deltaY: number, deltaMode: number): number {
  const pixels = deltaMode === 0 ? deltaY : deltaY * 33
  return Math.max(-1.5, Math.min(1.5, -pixels / 200))
}

const MOVES: Record<string, Pair> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] }
const LIFTS: Record<string, number> = { KeyE: 1, KeyQ: -1 }
export const STEER_KEYS: ReadonlySet<string> = new Set([...Object.keys(MOVES), ...Object.keys(LIFTS), 'ShiftLeft', 'ShiftRight'])

export interface Motion { move: Pair; lift: number; fast: boolean }

export function heldMotion(held: ReadonlySet<string>): Motion {
  let [x, y, lift] = [0, 0, 0]
  for (const code of held) {
    x += MOVES[code]?.[0] ?? 0
    y += MOVES[code]?.[1] ?? 0
    lift += LIFTS[code] ?? 0
  }
  return { move: [x, y], lift, fast: held.has('ShiftLeft') || held.has('ShiftRight') }
}

/** Keys and pad at once. */
export function combined(keys: Motion, pad: { move: Pair; lift: number }): Motion {
  const sum = (a: number, b: number) => Math.max(-1, Math.min(1, a + b))
  return { move: [sum(keys.move[0], pad.move[0]), sum(keys.move[1], pad.move[1])], lift: sum(keys.lift, pad.lift), fast: keys.fast }
}
