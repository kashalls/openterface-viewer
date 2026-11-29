import { onBeforeUnmount, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { useEventListener } from '@vueuse/core'
import { Frames } from '~/utils/ch9329'

/** Where the frame is actually painted inside an `object-fit: contain` video element. */
function contentRect(video: HTMLVideoElement) {
  const rect = video.getBoundingClientRect()
  const vw = video.videoWidth || 16
  const vh = video.videoHeight || 9
  const scale = Math.min(rect.width / vw, rect.height / vh)
  const width = vw * scale
  const height = vh * scale
  return {
    left: rect.left + (rect.width - width) / 2,
    top: rect.top + (rect.height - height) / 2,
    width,
    height,
  }
}

const WHEEL_STEP = 100

export function useRemoteMouse(surface: Ref<HTMLElement | null>, video: Ref<HTMLVideoElement | null>) {
  const control = useControl()
  const settings = useSettings()

  const position = ref({ x: 0, y: 0 })
  const inside = ref(false)
  const locked = ref(false)
  let buttons = 0
  let wheelRemainder = 0
  let relX = 0
  let relY = 0
  let relFrame = 0

  const isRelative = () => settings.value.mouseMode === 'relative'

  function toAbsolute(event: { clientX: number, clientY: number }) {
    if (!video.value) return null
    const box = contentRect(video.value)
    const nx = (event.clientX - box.left) / box.width
    const ny = (event.clientY - box.top) / box.height
    inside.value = nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1
    position.value = {
      x: Math.round(Math.min(1, Math.max(0, nx)) * 4095),
      y: Math.round(Math.min(1, Math.max(0, ny)) * 4095),
    }
    return position.value
  }

  function sendAbsolute(wheel = 0) {
    const { x, y } = position.value
    const frame = Frames.mouseAbsolute(buttons, x, y, wheel)
    if (wheel === 0 && buttons === 0) control.sendMove(frame)
    else control.send(frame)
  }

  function flushRelative() {
    relFrame = 0
    while (relX !== 0 || relY !== 0) {
      const dx = Math.max(-127, Math.min(127, relX))
      const dy = Math.max(-127, Math.min(127, relY))
      relX -= dx
      relY -= dy
      control.send(Frames.mouseRelative(buttons, dx, dy))
    }
  }

  useEventListener(surface, 'pointermove', (event: PointerEvent) => {
    if (isRelative()) {
      if (!locked.value) return
      relX += event.movementX
      relY += event.movementY
      if (!relFrame) relFrame = requestAnimationFrame(flushRelative)
      return
    }
    buttons = event.buttons & 0x07
    if (toAbsolute(event)) sendAbsolute()
  })

  useEventListener(surface, 'pointerdown', (event: PointerEvent) => {
    surface.value?.focus({ preventScroll: true })
    if (isRelative() && !locked.value) {
      // The first click only captures the pointer; it is not forwarded.
      void surface.value?.requestPointerLock?.({ unadjustedMovement: true })?.catch(() => surface.value?.requestPointerLock())
      return
    }
    event.preventDefault()
    if (!isRelative()) surface.value?.setPointerCapture(event.pointerId)
    buttons = event.buttons & 0x07
    if (isRelative()) control.send(Frames.mouseRelative(buttons, 0, 0))
    else if (toAbsolute(event)) sendAbsolute()
  })

  useEventListener(surface, 'pointerup', (event: PointerEvent) => {
    buttons = event.buttons & 0x07
    if (isRelative()) {
      if (locked.value) control.send(Frames.mouseRelative(buttons, 0, 0))
      return
    }
    toAbsolute(event)
    sendAbsolute()
  })

  useEventListener(surface, 'pointercancel', () => release())
  useEventListener(surface, 'pointerleave', () => { inside.value = false })
  useEventListener(surface, 'contextmenu', (event: Event) => event.preventDefault())

  useEventListener(surface, 'wheel', (event: WheelEvent) => {
    event.preventDefault()
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 40 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? event.deltaY * 800 : event.deltaY
    wheelRemainder += pixels
    let notches = Math.trunc(wheelRemainder / WHEEL_STEP)
    if (notches === 0 && Math.abs(pixels) >= 1 && Math.abs(wheelRemainder) >= WHEEL_STEP / 4) notches = Math.sign(wheelRemainder)
    if (notches === 0) return
    wheelRemainder -= notches * WHEEL_STEP
    // Browser deltaY > 0 scrolls down; the chip encodes down as negative notches.
    const wheel = Math.max(-127, Math.min(127, -notches))
    if (isRelative()) control.send(Frames.mouseRelative(buttons, 0, 0, wheel))
    else sendAbsolute(wheel)
  }, { passive: false })

  if (import.meta.client) {
    useEventListener(document, 'pointerlockchange', () => {
      locked.value = document.pointerLockElement === surface.value && !!surface.value
      if (!locked.value) release()
    })
  }

  function release() {
    if (buttons === 0) return
    buttons = 0
    if (isRelative()) control.send(Frames.mouseRelative(0, 0, 0))
    else sendAbsolute()
  }

  function unlock() {
    if (locked.value) document.exitPointerLock()
  }

  watch(() => settings.value.mouseMode, (mode) => {
    if (mode === 'absolute') unlock()
  })

  onBeforeUnmount(() => {
    if (relFrame) cancelAnimationFrame(relFrame)
    release()
    unlock()
  })

  return { position, inside, locked, release, unlock }
}
