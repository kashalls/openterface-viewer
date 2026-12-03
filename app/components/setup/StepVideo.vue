<script setup lang="ts">
defineProps<{ step: number }>()

const settings = useSettings()
const selection = useSelection()
const capture = useCapture()
const support = useSupport()

const preview = useTemplateRef<HTMLVideoElement>('preview')

const cameraItems = computed(() => capture.cameras.value.map(d => ({
  label: `${d.label || 'Unnamed camera'}${capture.busy.value.includes(d.deviceId) ? ' (open in another tab)' : ''}`,
  value: d.deviceId,
})))

const camera = computed({
  get: () => selection.value.videoDeviceId,
  set: id => capture.selectCamera(id),
})
const audioItems = computed(() => capture.audioDevices.value.map(d => ({ label: d.label || 'Unnamed input', value: d.deviceId })))
const resolutionItems = computed(() => capture.resolutions.value.map(r => ({ label: r.replace('x', ' × '), value: r })))
const frameRateItems = [60, 50, 30, 25, 15].map(f => ({ label: `${f} fps`, value: f }))

const actual = computed(() => {
  const s = capture.trackSettings.value
  return s?.width ? `${s.width} × ${s.height} @ ${Math.round(s.frameRate ?? 0)} fps` : null
})

watch([capture.stream, preview], ([stream, el]) => {
  if (el) el.srcObject = stream
})

watch(() => settings.value.showAllCameras, () => void capture.refreshDevices())

watch(() => selection.value.videoDeviceId, () => {
  if (capture.active.value) void capture.start()
})

watch(() => [settings.value.resolution, settings.value.frameRate], () => {
  if (capture.active.value) void capture.applyFormat()
})

watch(() => [settings.value.audioEnabled, selection.value.audioDeviceId], () => {
  if (capture.active.value) void capture.start()
})
</script>

<template>
  <SetupStep
    :step="step"
    title="Show the screen"
    description="Grant camera access to the Openterface capture device."
    :done="capture.active.value"
    :disabled="!support.media"
  >
    <div class="relative aspect-video overflow-hidden rounded-md bg-black ring ring-default">
      <video
        ref="preview"
        class="size-full object-contain"
        autoplay
        muted
        playsinline
        aria-label="Capture preview"
      />
      <div v-if="!capture.active.value" class="absolute inset-0 grid place-items-center p-4 text-center text-sm text-dimmed">
        <span v-if="capture.starting.value" class="flex items-center gap-2">
          <UIcon name="i-lucide-loader-circle" class="size-4 animate-spin" aria-hidden="true" /> Starting capture…
        </span>
        <span v-else>No signal yet</span>
      </div>
    </div>

    <template v-if="capture.permission.value === 'granted'">
      <UFormField label="Capture device" :hint="settings.showAllCameras || !capture.recognised.value.length ? undefined : 'Openterface only'">
        <USelect
          v-model="camera"
          :items="cameraItems"
          placeholder="Choose a capture device"
          class="w-full"
        />
      </UFormField>
      <p v-if="!cameraItems.length" class="text-sm text-warning">
        No camera detected. Check the USB cable.
      </p>
      <p v-else-if="!capture.recognised.value.length" class="text-sm text-muted">
        No camera was recognised as an Openterface, so every camera is listed. Pick the Openterface by hand.
      </p>
      <USwitch v-if="capture.recognised.value.length" v-model="settings.showAllCameras" label="List every camera" size="sm" />

      <div class="grid grid-cols-2 gap-3">
        <UFormField label="Resolution">
          <USelect v-model="settings.resolution" :items="resolutionItems" class="w-full" />
        </UFormField>
        <UFormField label="Frame rate">
          <USelect v-model="settings.frameRate" :items="frameRateItems" class="w-full" />
        </UFormField>
      </div>
      <p v-if="actual" class="text-xs text-muted">
        Receiving {{ actual }}
      </p>

      <USwitch v-model="settings.audioEnabled" label="Play target audio" size="sm" />
      <UFormField v-if="settings.audioEnabled" label="Audio input">
        <USelect v-model="selection.audioDeviceId" :items="audioItems" placeholder="No audio input" class="w-full" />
      </UFormField>
    </template>

    <UAlert v-if="capture.error.value" color="error" variant="subtle" icon="i-lucide-circle-alert" :description="capture.error.value" />

    <template #footer>
      <UButton
        v-if="capture.permission.value !== 'granted'"
        icon="i-lucide-video"
        label="Allow camera access"
        :disabled="!support.media"
        @click="capture.requestAccess().then(ok => ok && capture.start())"
      />
      <UButton
        v-else-if="!capture.active.value"
        icon="i-lucide-play"
        label="Start capture"
        :loading="capture.starting.value"
        :disabled="!selection.videoDeviceId"
        @click="capture.start()"
      />
      <UButton
        v-else
        icon="i-lucide-square"
        label="Stop"
        color="neutral"
        variant="outline"
        @click="capture.stop()"
      />
    </template>
  </SetupStep>
</template>
