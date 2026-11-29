/// <reference types="w3c-web-hid" />
import { ref, shallowRef } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { VIDEO_HID_IDS, videoChipFor } from '~/utils/devices'
import type { VideoChip } from '~/utils/devices'
import { VideoHidChip } from '~/utils/video-hid'
import type { InputStatus } from '~/utils/video-hid'
import { defineSingleton } from '~/utils/singleton'

export const useVideoHid = defineSingleton(() => {
  const chip = shallowRef<VideoHidChip | null>(null)
  const input = ref<InputStatus | null>(null)
  const usbToTarget = ref<boolean | null>(null)
  const firmware = ref('')
  const error = ref<string | null>(null)
  let polling = false

  async function attach(device: HIDDevice) {
    const kind = videoChipFor(device.vendorId, device.productId)
    if (!kind) return false
    try {
      if (!device.opened) await device.open()
      const next = new VideoHidChip(device, kind)
      firmware.value = await next.readFirmware()
      chip.value = next
      error.value = null
      await poll()
      return true
    }
    catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      return false
    }
  }

  async function request(preferred?: VideoChip[]) {
    const filters = (preferred?.length ? preferred : Object.keys(VIDEO_HID_IDS) as VideoChip[])
      .map(c => VIDEO_HID_IDS[c])
    const [device] = await navigator.hid.requestDevice({ filters })
    return device ? attach(device) : false
  }

  async function reconnect() {
    if (!('hid' in navigator)) return false
    const devices = await navigator.hid.getDevices()
    const device = devices.find(d => videoChipFor(d.vendorId, d.productId))
    return device ? attach(device) : false
  }

  async function detach() {
    const current = chip.value
    chip.value = null
    input.value = null
    usbToTarget.value = null
    try { await current?.device.close() } catch {}
  }

  async function forget() {
    const current = chip.value?.device
    await detach()
    await current?.forget?.()
  }

  async function poll() {
    const current = chip.value
    if (!current || polling) return
    polling = true
    try {
      input.value = await current.readInputStatus()
      usbToTarget.value = await current.readUsbSwitch()
    }
    catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    }
    finally {
      polling = false
    }
  }

  async function setUsbTarget(toTarget: boolean) {
    if (!chip.value) return false
    await chip.value.setUsbSwitch(toTarget)
    usbToTarget.value = await chip.value.readUsbSwitch()
    return usbToTarget.value === toTarget
  }

  useIntervalFn(() => void poll(), 2000)

  if (import.meta.client && 'hid' in navigator) {
    navigator.hid.addEventListener('disconnect', (event) => {
      if (event.device === chip.value?.device) void detach()
    })
  }

  return { chip, input, usbToTarget, firmware, error, request, reconnect, detach, forget, setUsbTarget }
})
