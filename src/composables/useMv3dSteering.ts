import { onBeforeUnmount, watch } from 'vue'
import { dragOnPicture, heldMotion, pinchSteps, STEER_KEYS, wheelSteps, type Pair } from '@/utils/mv3dSteering'

/** What moves the camera of the free view; distances in CSS pixels of the picture. */
export interface Mv3dSteer { look?: Pair; pan?: Pair; dolly?: number; move?: Pair; lift?: number; fast?: boolean; reset?: boolean }

/** A press that moves less than this is still a click. */
const DRAG_PX = 6
/** Held keys are repeated: the player lets go of them by itself after 0.6 s. */
const KEY_REPEAT_MS = 200

/**
 * The free view is steered from the page, since the picture does not get the pointer: drag to turn,
 * right button or two fingers to shift, wheel or pinch to go forward, WASD and QE to walk and rise.
 */
export function useMv3dSteering({ active, turned, send }: { active: () => boolean; turned: () => boolean; send: (steer: Mv3dSteer) => void }) {
  const pointers = new Map<number, { x: number; y: number; startX: number; startY: number; shift: boolean }>()
  let dragging = false
  const held = new Set<string>()
  let timer: ReturnType<typeof setInterval> | undefined

  function releaseKeys() {
    if (!held.size) return
    held.clear()
    clearInterval(timer)
    send(heldMotion(held))
  }
  watch(active, (value) => {
    if (value) return
    pointers.clear()
    releaseKeys()
  }, { flush: 'sync' })
  onBeforeUnmount(() => clearInterval(timer))

  function onPointerdown(event: PointerEvent) {
    // The first finger of a new gesture: whatever is left of the last one never told it ended.
    if (event.isPrimary) {
      pointers.clear()
      dragging = false
    }
    if (!active()) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, shift: event.button > 0 })
  }

  function onPointermove(event: PointerEvent) {
    const pointer = pointers.get(event.pointerId)
    if (!pointer) return
    const moved = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY)
    if (!dragging && pointers.size < 2 && moved < DRAG_PX) return
    // Only now: a captured pointer would take the click away from a button on the picture.
    if (!dragging) (event.currentTarget as Element).setPointerCapture(event.pointerId)
    dragging = true
    const before = [...pointers.values()].map(({ x, y }) => [x, y] as const)
    const drag = dragOnPicture(event.clientX - pointer.x, event.clientY - pointer.y, turned())
    pointer.x = event.clientX
    pointer.y = event.clientY
    if (pointers.size === 1) {
      send(pointer.shift ? { pan: drag } : { look: drag })
      return
    }
    // The middle of two fingers moves half as far as the one that moved.
    const after = [...pointers.values()].map(({ x, y }) => [x, y] as const)
    send({ pan: [drag[0] / 2, drag[1] / 2], dolly: pinchSteps(before, after) })
  }

  function onPointerup(event: PointerEvent) {
    pointers.delete(event.pointerId)
  }

  function onWheel(event: WheelEvent) {
    if (!active()) return
    event.preventDefault()
    const dolly = wheelSteps(event.deltaY, event.deltaMode)
    if (dolly) send({ dolly })
  }

  /** Whether the key belongs to the free view. */
  function onKey(event: KeyboardEvent, down: boolean): boolean {
    if (!STEER_KEYS.has(event.code)) return false
    if (!down) {
      if (held.delete(event.code)) send(heldMotion(held))
      if (!held.size) clearInterval(timer)
      return false
    }
    if (!active() || event.ctrlKey || event.metaKey || event.altKey) return false
    if (!held.has(event.code)) {
      if (!held.size) timer = setInterval(() => send(heldMotion(held)), KEY_REPEAT_MS)
      held.add(event.code)
      send(heldMotion(held))
    }
    return true
  }

  return { onPointerdown, onPointermove, onPointerup, onWheel, onKey, releaseKeys, /** The press that just ended moved the camera: its click means nothing. */ dragged: () => dragging }
}
