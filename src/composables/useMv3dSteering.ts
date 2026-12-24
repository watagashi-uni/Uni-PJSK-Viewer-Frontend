import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { combined, dragOnPicture, heldMotion, onPicture, pinchSteps, STEER_KEYS, stickAt, wheelSteps, type Pair } from '@/utils/mv3dSteering'

/** What moves the camera; distances in CSS pixels of the picture. */
export interface Mv3dSteer { look?: Pair; pan?: Pair; dolly?: number; move?: Pair; lift?: number; fast?: boolean; reset?: boolean }

/** A press that moves less than this is still a click. */
const DRAG_PX = 6
/** What is held is repeated: the player lets go of it by itself after 0.6 s. */
const REPEAT_MS = 200
/** How far the knob of the stick goes from the middle. */
export const STICK_REACH_PX = 36
/** Two fingers down this close together, in time and place, are one gesture; two thumbs are further apart. */
const TOGETHER_MS = 150
const TOGETHER_PX = 260

interface Finger {
  x: number
  y: number
  startX: number
  startY: number
  at: number
  /** `press`: not moved yet. `spent`: does nothing until it is lifted. */
  role: 'press' | 'turn' | 'shift' | 'walk' | 'pinch' | 'spent'
}

/**
 * The camera is steered from the page, since the picture does not get the pointer.
 *
 * Free view: a finger on the left half is a stick that walks, one on the right half turns; two fingers shift
 * and pinch. A mouse turns everywhere, shifts with the right button and goes forward with the wheel.
 * Front view: any drag is a stick that only goes forward and back. Keys walk in both.
 */
export function useMv3dSteering({ mode, turned, picture, send }: {
  /** Null when the camera is not theirs. */
  mode: () => 'free' | 'front' | null
  turned: () => boolean
  picture: () => HTMLElement | undefined
  send: (steer: Mv3dSteer) => void
}) {
  const fingers = new Map<number, Finger>()
  let dragging = false
  const held = new Set<string>()
  let timer: ReturnType<typeof setInterval> | undefined
  /** The stick under the finger, where it was put down on the picture. */
  const stick = ref<{ at: Pair; knob: Pair } | null>(null)

  const motion = () => combined(heldMotion(held), { move: stick.value ? [stick.value.knob[0], -stick.value.knob[1]] : [0, 0], lift: 0 })
  function hold() {
    clearInterval(timer)
    timer = undefined
    send(motion())
    if (held.size || stick.value) timer = setInterval(() => send(motion()), REPEAT_MS)
  }

  function dropStick() {
    if (!stick.value) return
    stick.value = null
    hold()
  }
  function releaseKeys() {
    if (!held.size) return
    held.clear()
    hold()
  }
  watch(mode, () => {
    fingers.clear()
    dropStick()
    releaseKeys()
  }, { flush: 'sync' })

  // With one of two fingers beside the small picture, the browser would zoom the page: `touch-action`
  // counts only where a finger is, and Safari has a gesture of its own. So the whole page, while it matters.
  function keepZoom(event: Event) {
    if (mode() && event.cancelable && (!('touches' in event) || (event as TouchEvent).touches.length > 1)) event.preventDefault()
  }
  const ZOOMS = ['gesturestart', 'gesturechange', 'touchmove']
  onMounted(() => ZOOMS.forEach((name) => document.addEventListener(name, keepZoom, { passive: false })))
  onBeforeUnmount(() => {
    ZOOMS.forEach((name) => document.removeEventListener(name, keepZoom))
    clearInterval(timer)
  })

  const having = (role: Finger['role']) => [...fingers.values()].filter((finger) => finger.role === role)

  function onPointerdown(event: PointerEvent) {
    // The first finger of a new gesture: whatever is left of the last one never told it ended.
    if (event.isPrimary) {
      fingers.clear()
      dropStick()
    }
    if (!fingers.size) dragging = false
    if (!mode()) return
    const finger: Finger = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, at: event.timeStamp, role: event.button > 0 ? 'shift' : 'press' }
    const [other] = fingers.values()
    fingers.set(event.pointerId, finger)
    if (fingers.size !== 2 || !other || other.role === 'spent') return
    const together = other.role === 'press' || finger.at - other.at < TOGETHER_MS
    if (!together || Math.hypot(finger.x - other.x, finger.y - other.y) > TOGETHER_PX) return
    finger.role = other.role = 'pinch'
    dragging = true
    dropStick()
  }

  /** What a finger does once it moves. */
  function roleOf(event: PointerEvent, finger: Finger): Finger['role'] {
    const box = picture()?.getBoundingClientRect()
    const { at, width } = box ? onPicture(finger.startX, finger.startY, box, turned()) : { at: [0, 0] as Pair, width: 0 }
    const walks = mode() === 'front' || (event.pointerType !== 'mouse' && at[0] < width / 2)
    if (having(walks ? 'walk' : 'turn').length) return 'spent'
    if (walks) stick.value = { at, knob: [0, 0] }
    return walks ? 'walk' : 'turn'
  }

  function onPointermove(event: PointerEvent) {
    const finger = fingers.get(event.pointerId)
    if (!finger || finger.role === 'spent') return
    if (finger.role === 'press' || (finger.role === 'shift' && !dragging)) {
      if (Math.hypot(event.clientX - finger.startX, event.clientY - finger.startY) < DRAG_PX) return
      // Only now: a captured pointer would take the click away from a button on the picture.
      ;(event.currentTarget as Element).setPointerCapture(event.pointerId)
      dragging = true
      if (finger.role === 'press') finger.role = roleOf(event, finger)
    }
    const pinching = having('pinch')
    const before = pinching.map(({ x, y }) => [x, y] as const)
    const drag = dragOnPicture(event.clientX - finger.x, event.clientY - finger.y, turned())
    finger.x = event.clientX
    finger.y = event.clientY
    if (finger.role === 'turn') {
      send({ look: drag })
    } else if (finger.role === 'shift') {
      if (mode() === 'free') send({ pan: drag })
    } else if (finger.role === 'pinch') {
      const dolly = pinchSteps(before, pinching.map(({ x, y }) => [x, y] as const))
      // The middle of two fingers moves half as far as the one that moved.
      send(mode() === 'free' ? { pan: [drag[0] / 2, drag[1] / 2], dolly } : { dolly })
    } else if (finger.role === 'walk' && stick.value) {
      const [x, y] = stickAt(finger.x - finger.startX, finger.y - finger.startY, STICK_REACH_PX, turned())
      stick.value = { ...stick.value, knob: mode() === 'front' ? [0, y] : [x, y] }
      hold()
    }
  }

  function onPointerup(event: PointerEvent) {
    const finger = fingers.get(event.pointerId)
    fingers.delete(event.pointerId)
    if (finger?.role === 'walk') dropStick()
    // The finger left over from a pinch would turn the camera on its way up.
    if (finger?.role === 'pinch') for (const rest of having('pinch')) rest.role = 'spent'
  }

  function onWheel(event: WheelEvent) {
    if (mode() !== 'free') return
    event.preventDefault()
    const dolly = wheelSteps(event.deltaY, event.deltaMode)
    if (dolly) send({ dolly })
  }

  /** Whether the key belongs to the camera. */
  function onKey(event: KeyboardEvent, down: boolean): boolean {
    if (!STEER_KEYS.has(event.code)) return false
    if (!down) {
      if (held.delete(event.code)) hold()
      return false
    }
    if (!mode() || event.ctrlKey || event.metaKey || event.altKey) return false
    if (!held.has(event.code)) {
      held.add(event.code)
      hold()
    }
    return true
  }

  return { onPointerdown, onPointermove, onPointerup, onWheel, onKey, releaseKeys, stick: computed(() => stick.value), /** The press that just ended moved the camera: its click means nothing. */ dragged: () => dragging }
}
