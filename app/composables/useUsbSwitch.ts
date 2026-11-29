import { computed } from 'vue'

/** KVM-Go switches its USB port over serial; the Mini-KVM does it through the capture chip's HID registers. */
export function useUsbSwitch() {
  const control = useControl()
  const videoHid = useVideoHid()

  const via = computed<'serial' | 'hid' | null>(() => {
    if (control.chip.value === 'CH32V208' && control.connected.value) return 'serial'
    if (videoHid.chip.value?.canSwitchUsb) return 'hid'
    return null
  })

  const toTarget = computed(() => via.value === 'serial'
    ? control.usbToTarget.value
    : via.value === 'hid' ? videoHid.usbToTarget.value : null)

  async function set(target: boolean) {
    if (via.value === 'serial') return control.setUsbTarget(target)
    if (via.value === 'hid') return videoHid.setUsbTarget(target)
    return false
  }

  return { via, toTarget, set }
}
