<script setup lang="ts">
useSeoMeta({ title: 'Openterface Viewer · Set up' })

const settings = useSettings()
const capture = useCapture()
const control = useControl()
const videoHid = useVideoHid()
const support = useSupport()
const config = useRuntimeConfig()

onMounted(async () => {
  if (support.media) {
    await capture.refreshDevices()
    if (capture.permission.value === 'granted' && settings.value.videoDeviceId && !capture.active.value) void capture.start()
  }
  if (support.control && settings.value.autoReconnect && !control.port.value) void control.reconnect(settings.value.controlChip)
  if (support.hid && !videoHid.chip.value) void videoHid.reconnect()
})

const ready = computed(() => capture.active.value)

const faq = [
  {
    label: 'Nothing shows up in the serial port picker',
    content: 'Use the USB cable marked "host" on the Openterface. On Windows the CH340 / CH9329 driver must be installed; on Linux your user needs access to /dev/ttyUSB* or /dev/ttyACM* (usually the dialout or uucp group). Close the official Openterface app, since only one program can open the port.',
  },
  {
    label: 'The picture is black or says "No signal"',
    content: 'Check the HDMI cable from the target into the Openterface and that the target is awake. Some laptops only output to an external display after you press a display-switch key (often Win + P).',
  },
  {
    label: 'Keyboard works but the mouse lands in the wrong place',
    content: 'Absolute mode maps the picture to the whole target screen. If the target scales or letterboxes its output, switch to relative mode from the viewer toolbar and click the picture to capture the pointer (press Esc to release).',
  },
  {
    label: 'Which browsers are supported?',
    content: 'Full control needs Web Serial, which Chromium-based desktop browsers (Chrome, Edge, Opera, Brave, Arc) provide. Other browsers can still show the picture in view-only mode.',
  },
]
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppHeader />

    <UMain class="flex-1">
      <UContainer class="py-8 sm:py-12 flex flex-col gap-8">
        <div class="max-w-2xl">
          <h1 class="text-3xl sm:text-4xl font-bold tracking-tight text-highlighted text-balance">
            Control your Openterface from the browser
          </h1>
          <p class="mt-3 text-muted text-pretty">
            Three steps and you are in. Nothing to install: video, keyboard and mouse go straight between
            this tab and the USB device.
          </p>
        </div>

        <SupportNotice />

        <div class="grid gap-4 lg:grid-cols-3">
          <SetupStepDevice />
          <SetupStepVideo />
          <SetupStepControl />
        </div>

        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <UButton
            to="/session"
            size="xl"
            icon="i-lucide-monitor-play"
            :label="control.connected.value || !support.control ? 'Open viewer' : 'Open viewer (view only)'"
            :disabled="!ready"
          />
          <p class="text-sm text-muted">
            <template v-if="!ready">Start the capture in step 2 to continue.</template>
            <template v-else-if="!control.port.value && support.control">Keyboard and mouse can also be connected later from the viewer.</template>
            <template v-else>Everything is ready.</template>
          </p>
        </div>

        <section aria-labelledby="faq-title" class="max-w-3xl">
          <h2 id="faq-title" class="text-lg font-semibold text-highlighted mb-2">Troubleshooting</h2>
          <UAccordion :items="faq" type="multiple" />
        </section>
      </UContainer>
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-sm text-muted">
          A community project, supported by the Openterface developers but not an official TechxArtisan product.
          <span class="whitespace-nowrap">Version {{ config.public.version }}</span>
        </p>
      </template>
      <template #right>
        <UButton to="https://openterface.com" target="_blank" label="openterface.com" color="neutral" variant="link" trailing-icon="i-lucide-arrow-up-right" />
        <UButton to="https://github.com/TechxArtisanStudio/Openterface_QT" target="_blank" label="Official desktop app" color="neutral" variant="link" trailing-icon="i-lucide-arrow-up-right" />
      </template>
    </UFooter>
  </div>
</template>
