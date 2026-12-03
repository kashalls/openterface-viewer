import { computed, ref } from 'vue'
import { Frames } from '~/utils/ch9329'
import { HID_USAGE, MODIFIER_BITS, Mod, charToStroke } from '~/utils/hid-keys'
import type { KeyStroke } from '~/utils/hid-keys'
import { defineSingleton } from '~/utils/singleton'

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

export const useKeyboard = defineSingleton(() => {
  const control = useControl()
  const settings = useSettings()

  const held = ref<number[]>([])
  const physicalModifiers = ref(0)
  /** Latched from the toolbar so touch users can build combinations. */
  const sticky = ref(0)
  const typing = ref<{ done: number, total: number } | null>(null)
  let abortTyping: AbortController | null = null

  const modifiers = computed(() => physicalModifiers.value | sticky.value)

  function flush() {
    control.send(Frames.keyboard(modifiers.value, held.value))
  }

  function onKeyDown(event: KeyboardEvent) {
    if (typing.value) return
    event.preventDefault()
    if (event.repeat) return
    const bit = MODIFIER_BITS[event.code]
    if (bit) {
      physicalModifiers.value |= bit
    }
    else {
      const usage = HID_USAGE[event.code]
      if (!usage || held.value.includes(usage)) return
      held.value = [...held.value, usage].slice(-6)
    }
    flush()
  }

  function onKeyUp(event: KeyboardEvent) {
    if (typing.value) return
    event.preventDefault()
    const bit = MODIFIER_BITS[event.code]
    if (bit) {
      physicalModifiers.value &= ~bit
    }
    else {
      const usage = HID_USAGE[event.code]
      if (!usage) return
      held.value = held.value.filter(k => k !== usage)
      // Latched modifiers apply to one keystroke, like a phone keyboard's shift.
      if (sticky.value && held.value.length === 0) sticky.value = 0
    }
    flush()
  }

  function releaseAll() {
    held.value = []
    physicalModifiers.value = 0
    control.send(Frames.keyboard(sticky.value, []))
  }

  function toggleSticky(bit: number) {
    sticky.value ^= bit
    flush()
  }

  async function tap(stroke: KeyStroke, delay = settings.value.pasteDelay) {
    control.send(Frames.keyboard(stroke.modifiers, stroke.key ? [stroke.key] : []))
    await sleep(delay)
    control.send(Frames.keyboard(0, []))
    await sleep(delay)
  }

  async function sendStrokes(strokes: KeyStroke[]) {
    for (const stroke of strokes) await tap(stroke, Math.max(30, settings.value.pasteDelay))
    held.value = []
    physicalModifiers.value = 0
    sticky.value = 0
  }

  async function pressLock(code: 'NumLock' | 'CapsLock' | 'ScrollLock') {
    await tap({ modifiers: 0, key: HID_USAGE[code]! }, 40)
  }

  /** Returns characters that have no US-layout keystroke and were skipped. */
  async function typeText(text: string): Promise<string[]> {
    abortTyping?.abort()
    const controller = new AbortController()
    abortTyping = controller
    const normalized = text.replace(/\r\n?/g, '\n')
    const chars = Array.from(normalized)
    const skipped = new Set<string>()
    typing.value = { done: 0, total: chars.length }
    releaseAll()
    try {
      for (const char of chars) {
        if (controller.signal.aborted) break
        const stroke = charToStroke(char)
        if (stroke) await tap(stroke)
        else skipped.add(char)
        typing.value = { done: typing.value!.done + 1, total: chars.length }
      }
    }
    finally {
      control.send(Frames.keyboard(0, []))
      typing.value = null
      abortTyping = null
    }
    return [...skipped]
  }

  function cancelTyping() {
    abortTyping?.abort()
  }

  return {
    held,
    modifiers,
    sticky,
    typing,
    Mod,
    onKeyDown,
    onKeyUp,
    releaseAll,
    toggleSticky,
    sendStrokes,
    pressLock,
    typeText,
    cancelTyping,
  }
})
