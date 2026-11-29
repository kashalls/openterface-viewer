<script setup lang="ts">
defineProps<{ pointer: { x: number, y: number }, pointerInside: boolean }>()

const control = useControl()
const capture = useCapture()
const videoHid = useVideoHid()
const keyboard = useKeyboard()
const usb = useUsbSwitch()

const leds = computed(() => {
  const info = control.info.value
  return [
    { code: 'NumLock' as const, label: 'Num', on: !!info?.numLock },
    { code: 'CapsLock' as const, label: 'Caps', on: !!info?.capsLock },
    { code: 'ScrollLock' as const, label: 'Scroll', on: !!info?.scrollLock },
  ]
})

const now = useNow({ scheduler: cb => useIntervalFn(cb, 1000) })
const recordingTime = computed(() => {
  const since = capture.recordingSince.value
  if (!since) return null
  const s = Math.max(0, Math.floor((now.value.getTime() - since) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
})

const inputLabel = computed(() => {
  const input = videoHid.input.value
  if (!input) return null
  if (!input.hdmiConnected) return 'No HDMI signal'
  return `${input.width} × ${input.height} @ ${Math.round(input.fps)} Hz`
})

const captureLabel = computed(() => {
  const s = capture.trackSettings.value
  return s?.width ? `${s.width} × ${s.height} · ${Math.round(s.frameRate ?? 0)} fps` : 'No video'
})
</script>

<template>
  <footer class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-default px-3 py-1.5 text-xs text-muted">
    <span class="flex items-center gap-1.5">
      <UIcon name="i-lucide-video" class="size-3.5" aria-hidden="true" />
      <span class="sr-only">Capture:</span> {{ captureLabel }}
    </span>

    <span v-if="inputLabel" class="flex items-center gap-1.5">
      <UIcon name="i-lucide-hdmi-port" class="size-3.5" aria-hidden="true" />
      <span class="sr-only">Target output:</span> {{ inputLabel }}
    </span>

    <span class="flex items-center gap-1.5">
      <UIcon name="i-lucide-keyboard" class="size-3.5" aria-hidden="true" />
      <template v-if="control.connected.value">
        {{ control.chip.value }} · {{ control.baudRate.value }} baud
        <UBadge
          :label="control.info.value?.targetConnected ? 'Target linked' : 'Target USB not detected'"
          :color="control.info.value?.targetConnected ? 'success' : 'warning'"
          variant="subtle"
          size="sm"
        />
      </template>
      <template v-else-if="control.status.value === 'unresponsive'">
        <UBadge label="No status from controller" color="warning" variant="subtle" size="sm" />
      </template>
      <template v-else>Keyboard and mouse not connected</template>
    </span>

    <span v-if="usb.via.value && usb.toTarget.value !== null" class="flex items-center gap-1.5">
      <UIcon name="i-lucide-arrow-left-right" class="size-3.5" aria-hidden="true" />
      USB on {{ usb.toTarget.value ? 'target' : 'host' }}
    </span>

    <span v-if="keyboard.typing.value" class="flex items-center gap-2" role="status">
      Typing {{ keyboard.typing.value.done }} / {{ keyboard.typing.value.total }}
      <UProgress :model-value="keyboard.typing.value.done" :max="keyboard.typing.value.total" size="xs" class="w-24" />
      <UButton label="Stop" size="xs" color="neutral" variant="outline" @click="keyboard.cancelTyping()" />
    </span>

    <span v-if="recordingTime" class="flex items-center gap-1.5 text-error">
      <span class="size-2 rounded-full bg-error motion-safe:animate-pulse" aria-hidden="true" />
      Recording {{ recordingTime }}
    </span>

    <span class="ms-auto flex items-center gap-3">
      <span v-if="pointerInside" class="tabular-nums" aria-hidden="true">{{ pointer.x }}, {{ pointer.y }}</span>
      <span v-if="control.info.value" role="group" aria-label="Target lock keys" class="flex gap-1">
        <UTooltip v-for="led in leds" :key="led.code" :text="`Toggle ${led.label} Lock on the target`">
          <UButton
            :label="led.label"
            size="xs"
            :color="led.on ? 'success' : 'neutral'"
            :variant="led.on ? 'soft' : 'ghost'"
            :aria-pressed="led.on"
            @click="keyboard.pressLock(led.code)"
          />
        </UTooltip>
      </span>
    </span>
  </footer>
</template>
