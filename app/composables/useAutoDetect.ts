import { computed } from 'vue'
import { productForCameraLabel, productForChip, productForVideoChip } from '~/utils/devices'
import { defineSingleton } from '~/utils/singleton'

export const useAutoDetect = defineSingleton(() => {
  const settings = useSettings()
  const capture = useCapture()
  const control = useControl()
  const videoHid = useVideoHid()
  const support = useSupport()

  /** Only the first page load of a tab may jump straight to the viewer; coming back to setup must stay there. */
  let entryHandled = false

  const product = computed(() => productForChip(control.chip.value)
    ?? productForCameraLabel(capture.selected.value?.label ?? '')
    ?? productForVideoChip(videoHid.chip.value?.chip ?? null))

  const multiple = computed(() => capture.cameras.value.length > 1 || control.grantedCount.value > 1)

  /** Reopens whatever this origin was already granted, without prompting. */
  async function detect() {
    if (support.media) {
      await capture.refreshDevices()
      if (capture.permission.value === 'granted' && capture.selected.value && !capture.active.value) await capture.start()
    }
    if (support.control && settings.value.autoReconnect && !control.port.value) {
      await control.autoConnect(product.value?.controlChip)
    }
    if (support.hid && settings.value.autoReconnect) void videoHid.autoConnect(product.value?.videoChips)
  }

  /**
   * First-run path from a single click. The serial chooser goes first because it needs the click's
   * user activation; the camera prompt does not, so it can follow once the chooser closes.
   */
  async function connectAll() {
    let serialError: unknown = null
    if (support.control && !control.port.value) {
      try {
        await control.requestPort(product.value?.controlChip)
      }
      catch (e) {
        if (!(e instanceof DOMException && e.name === 'NotFoundError')) serialError = e
      }
    }
    if (support.media && !capture.active.value) {
      if (capture.permission.value !== 'granted') await capture.requestAccess()
      else await capture.refreshDevices()
      if (capture.permission.value === 'granted' && capture.selected.value) await capture.start()
    }
    if (support.hid && settings.value.autoReconnect) void videoHid.autoConnect(product.value?.videoChips)
    if (serialError) throw serialError
  }

  function takeEntry() {
    const first = !entryHandled
    entryHandled = true
    return first
  }

  return { product, multiple, detect, connectAll, takeEntry }
})
