// From fingers, wheel and keys to moves of the free camera of the 3D MV.
export type Pair = readonly [number, number]

/** A drag on the screen as one on the picture, which lies on its side on a phone held upright. */
export const dragOnPicture = (dx: number, dy: number, turned: boolean): Pair => (turned ? [dy, -dx] : [dx, dy])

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

export function heldMotion(held: ReadonlySet<string>): { move: Pair; lift: number; fast: boolean } {
  let [x, y, lift] = [0, 0, 0]
  for (const code of held) {
    x += MOVES[code]?.[0] ?? 0
    y += MOVES[code]?.[1] ?? 0
    lift += LIFTS[code] ?? 0
  }
  return { move: [x, y], lift, fast: held.has('ShiftLeft') || held.has('ShiftRight') }
}
