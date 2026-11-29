<script setup lang="ts">
import { useFullscreen, useWakeLock } from '@vueuse/core'
import { productForChip } from '~/utils/devices'

useSeoMeta({ title: 'Openterface Viewer · Session' })

const settings = useSettings()
const capture = useCapture()
const control = useControl()
const videoHid = useVideoHid()
const keyboard = useKeyboard()
const support = useSupport()
const toast = useToast()

const root = useTemplateRef<HTMLElement>('root')
const surface = useTemplateRef<HTMLElement>('surface')
const video = useTemplateRef<HTMLVideoElement>('video')

const muted = ref(true)
const zoom = ref(1)
const focused = ref(false)
const pasteOpen = ref(false)
const consoleOpen = ref(false)
const settingsOpen = ref(false)

const { isFullscreen, toggle: toggleFullscreen } = useFullscreen(root)
const wakeLock = useWakeLock()
const mouse = useRemoteMouse(surface, video)

watch([capture.stream, video], ([stream, el]) => {
  if (el && el.srcObject !== stream) el.srcObject = stream
})

watch(muted, (value) => {
  if (video.value) video.value.muted = value
})

// In full screen, Keyboard Lock lets system shortcuts (Esc, Alt+Tab, Win) reach the target.
watch(isFullscreen, async (value) => {
  const kb = (navigator as any).keyboard
  if (!support.keyboardLock) return
  if (value) {
    try {
      await kb.lock()
      toast.add({ title: 'Full keyboard capture on', description: 'Hold Esc to leave full screen.', icon: 'i-lucide-keyboard' })
    }
    catch {}
  }
  else {
    kb.unlock()
  }
})

const capturesInput = computed(() => !!control.port.value && !keyboard.typing.value)

function onKeyDown(event: KeyboardEvent) {
  // Ctrl + Shift + F12 hands focus back to the page so keyboard users are never trapped.
  if (event.ctrlKey && event.shiftKey && event.code === 'F12') {
    event.preventDefault()
    keyboard.releaseAll()
    root.value?.querySelector<HTMLElement>('[role="toolbar"] button, [role="toolbar"] a')?.focus()
    return
  }
  if (capturesInput.value) keyboard.onKeyDown(event)
}

function onKeyUp(event: KeyboardEvent) {
  if (capturesInput.value) keyboard.onKeyUp(event)
}

function onBlur() {
  focused.value = false
  if (control.port.value) keyboard.releaseAll()
  mouse.release()
}

async function screenshot() {
  if (!video.value) return
  try {
    await capture.screenshot(video.value)
    toast.add({ title: 'Screenshot saved', icon: 'i-lucide-camera' })
  }
  catch (e) {
    toast.add({ title: 'Screenshot failed', description: String(e), color: 'error' })
  }
}

async function connectControl() {
  try {
    await control.requestPort(settings.value.controlChip)
    if (control.chip.value) {
      settings.value.controlChip = control.chip.value
      settings.value.product = productForChip(control.chip.value)?.id ?? settings.value.product
    }
    surface.value?.focus()
  }
  catch (e) {
    if (!(e instanceof DOMException && e.name === 'NotFoundError')) {
      toast.add({ title: 'Could not open the serial port', description: String(e), color: 'error' })
    }
  }
}

onMounted(async () => {
  if (wakeLock.isSupported.value) void wakeLock.request('screen').catch(() => {})
  if (!capture.active.value && support.media) {
    await capture.refreshDevices()
    await capture.start()
  }
  if (support.control && !control.port.value && settings.value.autoReconnect) await control.reconnect(settings.value.controlChip)
  if (support.hid && !videoHid.chip.value) void videoHid.reconnect()
  surface.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  if (control.port.value) keyboard.releaseAll()
  void wakeLock.release().catch(() => {})
})

const surfaceLabel = computed(() => control.port.value
  ? 'Remote screen. Keys and pointer input go to the target computer. Press Control Shift F12 to return to the toolbar.'
  : 'Remote screen, view only.')
</script>

<template>
  <div ref="root" class="flex h-dvh flex-col bg-default">
    <header class="border-b border-default px-2 py-1.5">
      <ViewerToolbar
        v-model:muted="muted"
        v-model:zoom="zoom"
        :fullscreen="isFullscreen"
        @screenshot="screenshot"
        @toggle-fullscreen="toggleFullscreen"
        @open-paste="pasteOpen = true"
        @open-console="consoleOpen = true"
        @open-settings="settingsOpen = true"
        @connect="connectControl"
      />
    </header>

    <main class="relative min-h-0 flex-1 bg-black">
      <div
        id="remote-screen"
        ref="surface"
        tabindex="0"
        :role="control.port.value ? 'application' : 'img'"
        :aria-label="surfaceLabel"
        :class="[
          'size-full overflow-auto outline-none',
          zoom === 1 ? 'grid place-items-center' : '',
          control.port.value && settings.mouseMode === 'relative' && !mouse.locked.value ? 'cursor-pointer' : '',
          focused && control.port.value ? 'ring-2 ring-inset ring-primary' : '',
        ]"
        style="touch-action: none"
        @keydown="onKeyDown"
        @keyup="onKeyUp"
        @focus="focused = true"
        @blur="onBlur"
      >
        <video
          ref="video"
          autoplay
          playsinline
          :muted="muted"
          :class="zoom === 1 ? 'max-h-full max-w-full size-full object-contain' : 'max-w-none object-contain'"
          :style="zoom === 1 ? undefined : { width: `${zoom * 100}%` }"
          aria-hidden="true"
        />
      </div>

      <div
        v-if="!capture.active.value"
        class="pointer-events-none absolute inset-0 grid place-items-center p-6"
      >
        <UEmpty
          class="pointer-events-auto max-w-md"
          variant="naked"
          :icon="capture.starting.value ? 'i-lucide-loader-circle' : 'i-lucide-video-off'"
          :title="capture.starting.value ? 'Starting capture…' : 'No video'"
          :description="capture.error.value ?? 'The capture device is not running.'"
          :actions="capture.starting.value ? [] : [
            { label: 'Retry', icon: 'i-lucide-rotate-ccw', onClick: () => capture.start() },
            { label: 'Back to setup', to: '/', color: 'neutral', variant: 'outline' },
          ]"
          :ui="{ title: 'text-white', description: 'text-zinc-300', avatar: 'bg-transparent' }"
        />
      </div>

      <div
        v-else-if="control.port.value && !focused"
        class="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center"
        aria-hidden="true"
      >
        <span class="rounded-full bg-black/70 px-3 py-1 text-sm text-white ring ring-white/20">
          Click the screen to send keyboard and mouse input
        </span>
      </div>

      <div
        v-else-if="mouse.locked.value"
        class="pointer-events-none absolute inset-x-0 top-3 flex justify-center"
        aria-hidden="true"
      >
        <span class="rounded-full bg-black/70 px-3 py-1 text-xs text-white">
          Pointer captured · press <UKbd value="Esc" size="sm" /> to release
        </span>
      </div>
    </main>

    <ViewerStatusBar :pointer="mouse.position.value" :pointer-inside="mouse.inside.value" />

    <ViewerPasteDialog v-model:open="pasteOpen" />
    <ViewerSerialConsole v-model:open="consoleOpen" />
    <ViewerSettingsPanel v-model:open="settingsOpen" />
  </div>
</template>
