<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { MEDIA_KEYS, mediaFrames } from '~/utils/ch9329'
import { SHORTCUTS } from '~/utils/hid-keys'

const muted = defineModel<boolean>('muted', { required: true })
const zoom = defineModel<number>('zoom', { required: true })

const props = defineProps<{ fullscreen: boolean }>()
const emit = defineEmits<{
  screenshot: []
  toggleFullscreen: []
  openPaste: []
  openConsole: []
  openSettings: []
  connect: []
}>()

const bar = useTemplateRef<HTMLElement>('bar')
useToolbarFocus(bar)

const settings = useSettings()
const control = useControl()
const keyboard = useKeyboard()
const capture = useCapture()
const usb = useUsbSwitch()
const support = useSupport()
const toast = useToast()

const canControl = computed(() => !!control.port.value)

const modifiers = [
  { bit: keyboard.Mod.Ctrl, label: 'Ctrl', name: 'Control' },
  { bit: keyboard.Mod.Alt, label: 'Alt', name: 'Alt' },
  { bit: keyboard.Mod.Shift, label: 'Shift', name: 'Shift' },
  { bit: keyboard.Mod.Meta, label: 'Win', name: 'Windows / Command' },
]

const shortcutItems = computed<DropdownMenuItem[][]>(() => {
  const groups = new Map<string, DropdownMenuItem[]>()
  for (const s of SHORTCUTS) {
    const list = groups.get(s.group) ?? [{ type: 'label', label: s.group }]
    list.push({ label: s.label, kbds: s.kbds, onSelect: () => void keyboard.sendStrokes(s.strokes) })
    groups.set(s.group, list)
  }
  return [...groups.values()]
})

async function pressMedia(id: string) {
  const key = MEDIA_KEYS.find(k => k.id === id)!
  const [down, up] = mediaFrames(key)
  control.send(down)
  await new Promise(r => setTimeout(r, 80))
  control.send(up)
}

const mediaItems = computed<DropdownMenuItem[][]>(() => [
  [{ type: 'label', label: 'Power' }, ...MEDIA_KEYS.filter(k => k.kind === 'acpi').map(k => ({ label: k.label, icon: k.icon, onSelect: () => void pressMedia(k.id) }))],
  [{ type: 'label', label: 'Media' }, ...MEDIA_KEYS.filter(k => k.kind === 'media').map(k => ({ label: k.label, icon: k.icon, onSelect: () => void pressMedia(k.id) }))],
])

const zoomItems = computed<DropdownMenuItem[]>(() => [1, 1.5, 2, 3].map(z => ({
  label: z === 1 ? 'Fit to window' : `${z * 100}%`,
  type: 'checkbox' as const,
  checked: zoom.value === z,
  onSelect: () => { zoom.value = z },
})))

const recording = computed(() => !!capture.recorder.value)

function toggleRecording() {
  if (recording.value) capture.stopRecording()
  else {
    capture.startRecording()
    toast.add({ title: 'Recording started', description: 'The file downloads when you stop.', icon: 'i-lucide-circle-dot' })
  }
}

async function switchUsb() {
  const toTarget = !usb.toTarget.value
  const ok = await usb.set(toTarget)
  toast.add(ok
    ? { title: `USB port switched to the ${toTarget ? 'target' : 'host'}`, icon: 'i-lucide-arrow-left-right' }
    : { title: 'The USB switch did not respond', color: 'warning' })
}
</script>

<template>
  <div
    ref="bar"
    role="toolbar"
    aria-label="Viewer controls"
    aria-controls="remote-screen"
    focusgroup="toolbar wrap"
    class="flex flex-wrap items-center gap-1"
  >
    <div role="group" aria-label="Session" class="flex items-center gap-1">
      <UTooltip text="Back to setup">
        <UButton to="/" icon="i-lucide-arrow-left" color="neutral" variant="ghost" aria-label="Back to setup" />
      </UTooltip>
      <UButton
        v-if="!canControl && support.control"
        icon="i-lucide-usb"
        label="Connect keyboard & mouse"
        size="sm"
        @click="emit('connect')"
      />
    </div>

    <template v-if="canControl">
      <USeparator orientation="vertical" class="h-6 mx-1" />

      <div role="group" aria-label="Mouse mode" class="flex items-center">
        <UFieldGroup size="sm">
          <UTooltip text="Absolute: target pointer follows yours">
            <UButton
              icon="i-lucide-mouse-pointer-2"
              :color="settings.mouseMode === 'absolute' ? 'primary' : 'neutral'"
              :variant="settings.mouseMode === 'absolute' ? 'soft' : 'ghost'"
              aria-label="Absolute mouse"
              :aria-pressed="settings.mouseMode === 'absolute'"
              @click="settings.mouseMode = 'absolute'"
            />
          </UTooltip>
          <UTooltip text="Relative: capture the pointer (Esc releases)">
            <UButton
              icon="i-lucide-move"
              :color="settings.mouseMode === 'relative' ? 'primary' : 'neutral'"
              :variant="settings.mouseMode === 'relative' ? 'soft' : 'ghost'"
              aria-label="Relative mouse"
              :aria-pressed="settings.mouseMode === 'relative'"
              @click="settings.mouseMode = 'relative'"
            />
          </UTooltip>
        </UFieldGroup>
      </div>

      <USeparator orientation="vertical" class="h-6 mx-1" />

      <div role="group" aria-label="Latch modifier keys" class="flex items-center gap-0.5">
        <UTooltip v-for="m in modifiers" :key="m.bit" :text="`Hold ${m.name} for the next key`">
          <UButton
            :label="m.label"
            size="sm"
            :color="keyboard.sticky.value & m.bit ? 'primary' : 'neutral'"
            :variant="keyboard.sticky.value & m.bit ? 'solid' : 'ghost'"
            :aria-pressed="Boolean(keyboard.sticky.value & m.bit)"
            @click="keyboard.toggleSticky(m.bit)"
          />
        </UTooltip>
      </div>

      <USeparator orientation="vertical" class="h-6 mx-1" />

      <div role="group" aria-label="Send keys" class="flex items-center gap-0.5">
        <UDropdownMenu :items="shortcutItems" :content="{ align: 'start' }" :ui="{ content: 'max-h-[70dvh] w-72' }">
          <UButton icon="i-lucide-command" label="Keys" trailing-icon="i-lucide-chevron-down" color="neutral" variant="ghost" size="sm" />
        </UDropdownMenu>
        <UDropdownMenu :items="mediaItems" :content="{ align: 'start' }">
          <UButton icon="i-lucide-power" label="Power & media" trailing-icon="i-lucide-chevron-down" color="neutral" variant="ghost" size="sm" />
        </UDropdownMenu>
        <UTooltip text="Type text on the target">
          <UButton icon="i-lucide-clipboard-type" label="Paste" color="neutral" variant="ghost" size="sm" @click="emit('openPaste')" />
        </UTooltip>
      </div>

      <template v-if="usb.via.value">
        <USeparator orientation="vertical" class="h-6 mx-1" />
        <div role="group" aria-label="USB port" class="flex items-center">
          <UTooltip :text="`The switchable USB port is on the ${usb.toTarget.value ? 'target' : 'host'}. Click to move it.`">
            <UButton
              icon="i-lucide-arrow-left-right"
              :label="usb.toTarget.value === null ? 'USB: unknown' : usb.toTarget.value ? 'USB: target' : 'USB: host'"
              color="neutral"
              variant="ghost"
              size="sm"
              @click="switchUsb"
            />
          </UTooltip>
        </div>
      </template>
    </template>

    <div role="group" aria-label="View" class="ms-auto flex items-center gap-0.5">
      <UDropdownMenu :items="zoomItems" :content="{ align: 'end' }">
        <UButton icon="i-lucide-zoom-in" :label="zoom === 1 ? 'Fit' : `${zoom * 100}%`" color="neutral" variant="ghost" size="sm" aria-label="Zoom" />
      </UDropdownMenu>
      <UTooltip v-if="capture.hasAudio.value" :text="muted ? 'Play target audio' : 'Mute target audio'">
        <UButton
          :icon="muted ? 'i-lucide-volume-off' : 'i-lucide-volume-2'"
          color="neutral"
          variant="ghost"
          aria-label="Target audio"
          :aria-pressed="!muted"
          @click="muted = !muted"
        />
      </UTooltip>
      <UTooltip text="Save screenshot">
        <UButton icon="i-lucide-camera" color="neutral" variant="ghost" aria-label="Save screenshot" :disabled="!capture.active.value" @click="emit('screenshot')" />
      </UTooltip>
      <UTooltip v-if="support.recorder" :text="recording ? 'Stop recording' : 'Record video'">
        <UButton
          :icon="recording ? 'i-lucide-square' : 'i-lucide-circle-dot'"
          :color="recording ? 'error' : 'neutral'"
          variant="ghost"
          aria-label="Record video"
          :aria-pressed="recording"
          :disabled="!capture.active.value"
          @click="toggleRecording"
        />
      </UTooltip>
      <UTooltip :text="props.fullscreen ? 'Exit full screen' : 'Full screen'">
        <UButton
          :icon="props.fullscreen ? 'i-lucide-minimize' : 'i-lucide-maximize'"
          color="neutral"
          variant="ghost"
          aria-label="Full screen"
          :aria-pressed="props.fullscreen"
          @click="emit('toggleFullscreen')"
        />
      </UTooltip>

      <USeparator orientation="vertical" class="h-6 mx-1" />

      <UTooltip text="Serial console">
        <UButton icon="i-lucide-terminal" color="neutral" variant="ghost" aria-label="Serial console" @click="emit('openConsole')" />
      </UTooltip>
      <UTooltip text="Settings">
        <UButton icon="i-lucide-settings" color="neutral" variant="ghost" aria-label="Settings" @click="emit('openSettings')" />
      </UTooltip>
      <UColorModeButton />
    </div>
  </div>
</template>
