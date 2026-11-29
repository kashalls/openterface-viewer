import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Roving tabindex for role="toolbar", used only where native `focusgroup` is missing so the
 * toolbar stays a single tab stop with arrow-key navigation either way.
 */
export function useToolbarFocus(bar: Ref<HTMLElement | null>) {
  if (import.meta.server || 'focusGroup' in HTMLElement.prototype) return

  let observer: MutationObserver | null = null
  let active: HTMLElement | null = null

  const items = () => Array.from(bar.value?.querySelectorAll<HTMLElement>('button, a[href]') ?? [])
    .filter(el => !el.closest('[hidden]'))

  function apply() {
    const list = items()
    if (!active || !list.includes(active)) active = list[0] ?? null
    list.forEach(el => el.tabIndex = el === active ? 0 : -1)
  }

  function onFocusIn(event: FocusEvent) {
    const target = event.target as HTMLElement
    if (items().includes(target)) {
      active = target
      apply()
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    const list = items()
    const index = list.indexOf(document.activeElement as HTMLElement)
    if (index === -1) return
    const rtl = getComputedStyle(bar.value!).direction === 'rtl'
    const steps: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }
    let next: number | null = null
    if (event.key in steps) next = (index + steps[event.key]! + list.length) % list.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = list.length - 1
    if (next === null) return
    event.preventDefault()
    list[next]!.focus()
  }

  onMounted(() => {
    const el = bar.value
    if (!el) return
    apply()
    el.addEventListener('focusin', onFocusIn)
    el.addEventListener('keydown', onKeyDown)
    observer = new MutationObserver(apply)
    observer.observe(el, { childList: true, subtree: true })
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    bar.value?.removeEventListener('focusin', onFocusIn)
    bar.value?.removeEventListener('keydown', onKeyDown)
  })
}
