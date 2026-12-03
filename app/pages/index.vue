<script setup lang="ts">
useSeoMeta({ title: 'Openterface Viewer · Set up' })

const settings = useSettings()
const capture = useCapture()
const control = useControl()
const auto = useAutoDetect()
const support = useSupport()
const config = useRuntimeConfig()
const toast = useToast()

const detecting = ref(true)
const connecting = ref(false)

const ready = computed(() => capture.active.value)
const complete = computed(() => ready.value && (control.connected.value || !support.control))

onMounted(async () => {
  const entry = auto.takeEntry()
  try {
    await auto.detect()
  }
  finally {
    detecting.value = false
  }
  const addonUndecided = support.firefox && !support.serial && !settings.value.serialAddonDeclined
  if (entry && settings.value.autoOpenViewer && complete.value && !auto.multiple.value && !addonUndecided) await navigateTo('/session')
})

async function connectAll() {
  connecting.value = true
  try {
    await auto.connectAll()
  }
  catch (e) {
    toast.add({ title: 'Could not open the serial port', description: e instanceof Error ? e.message : String(e), color: 'error' })
  }
  finally {
    connecting.value = false
  }
}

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
            Plug it in and press Connect. Nothing to install: video, keyboard and mouse go straight between
            this tab and the USB device.
          </p>
        </div>

        <SupportNotice />
        <FirefoxAddonPrompt />

        <UCard v-if="!complete" :ui="{ body: 'flex flex-col sm:flex-row sm:items-center gap-4' }">
          <div class="flex-1">
            <h2 class="font-semibold text-highlighted">
              <template v-if="detecting">Looking for your Openterface…</template>
              <template v-else-if="auto.product.value">{{ auto.product.value.name }} found</template>
              <template v-else>Plug in your Openterface</template>
            </h2>
            <p v-if="support.control" class="text-sm text-muted text-pretty">
              Connect both USB cables, then press Connect. Choose the Openterface in the serial port list, then allow
              camera access. Next time it reconnects on its own.
            </p>
            <p v-else class="text-sm text-muted text-pretty">
              Connect the Openterface, then press Connect and allow camera access.
            </p>
          </div>
          <UButton
            size="xl"
            icon="i-lucide-plug-zap"
            label="Connect"
            :loading="connecting || detecting"
            :disabled="!support.media && !support.control"
            @click="connectAll"
          />
        </UCard>

        <UAlert
          v-if="auto.multiple.value"
          color="info"
          variant="subtle"
          icon="i-lucide-layers"
          title="More than one Openterface"
          description="Use one tab per device: pick its screen below, then choose its serial port. The browser cannot tell identical units apart, so the port list may show only COM or tty names. Moving the mouse is the quickest way to check the pairing."
        />

        <div class="grid gap-4 lg:grid-cols-2">
          <SetupStepVideo :step="1" />
          <SetupStepControl :step="2" />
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
            <template v-if="!ready">Start the capture in step 1 to continue.</template>
            <template v-else-if="!control.port.value && support.control">Keyboard and mouse can also be connected later from the viewer.</template>
            <template v-else>Everything is ready.</template>
          </p>
        </div>

        <section aria-labelledby="faq-title" class="max-w-3xl">
          <h2 id="faq-title" class="text-lg font-semibold text-highlighted mb-2">Troubleshooting</h2>
          <UAccordion :items="faq" type="multiple" />
          <UButton
            class="mt-3"
            to="/guides/flash-controller"
            label="Controller not answering? Reflash it on Windows"
            icon="i-lucide-cpu"
            color="neutral"
            variant="link"
            trailing-icon="i-lucide-arrow-right"
          />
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
