<script setup lang="ts">
import { WORK_MODES } from '~/utils/ch9329'

const open = defineModel<boolean>('open', { default: false })

const settings = useSettings()
const control = useControl()
const capture = useCapture()
const videoHid = useVideoHid()
const toast = useToast()
const config = useRuntimeConfig()

const confirmReset = ref<'reset' | 'factory' | 'forget' | null>(null)

const mouseModes = [
  { value: 'absolute', label: 'Absolute', description: 'The target pointer follows yours. Best for desktops.' },
  { value: 'relative', label: 'Relative', description: 'Captures your pointer like a game. Best for BIOS, VMs and remote desktops. Esc releases it.' },
]

const hex4 = (n?: number) => n === undefined ? '—' : n.toString(16).toUpperCase().padStart(4, '0')

const actions = {
  reset: {
    title: 'Restart the HID controller?',
    description: 'The target briefly loses its keyboard and mouse while the chip reboots.',
    label: 'Restart',
    run: () => control.resetChip(),
  },
  factory: {
    title: 'Restore controller factory settings?',
    description: 'This erases custom USB descriptors and resets the serial speed to 9600 baud. The viewer reconnects automatically. The official app may reconfigure it again next time it runs.',
    label: 'Restore defaults',
    run: () => control.factoryReset(),
  },
  forget: {
    title: 'Forget all devices?',
    description: 'This revokes this site\'s access to the serial port and capture chip. You will be asked to pick them again next time.',
    label: 'Forget',
    run: async () => {
      await control.forget()
      await videoHid.forget()
      capture.stop()
      return true
    },
  },
}

async function runConfirmed() {
  const action = confirmReset.value && actions[confirmReset.value]
  confirmReset.value = null
  if (!action) return
  const ok = await action.run()
  toast.add(ok ? { title: 'Done', color: 'success', icon: 'i-lucide-check' } : { title: 'The controller did not confirm the command', color: 'warning' })
}
</script>

<template>
  <USlideover v-model:open="open" title="Settings" description="Input behaviour and device details.">
    <template #body>
      <div class="flex flex-col gap-6">
        <URadioGroup v-model="settings.mouseMode" legend="Mouse mode" :items="mouseModes" variant="card" />

        <UFormField label="Typing delay" :hint="`${settings.pasteDelay} ms`" help="Used by Paste and shortcuts.">
          <USlider v-model="settings.pasteDelay" :min="5" :max="100" :step="5" />
        </UFormField>

        <USwitch v-model="settings.autoReconnect" label="Reconnect to known devices automatically" />
        <USwitch v-model="settings.autoOpenViewer" label="Skip setup when everything connects on its own" />

        <section aria-labelledby="device-info-title">
          <h3 id="device-info-title" class="mb-2 font-semibold text-highlighted">Device</h3>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-muted">Controller</dt>
            <dd>{{ control.chip.value ?? 'Not connected' }} <template v-if="control.info.value">({{ control.info.value.version }})</template></dd>
            <dt class="text-muted">Serial speed</dt>
            <dd>{{ control.baudRate.value ? `${control.baudRate.value} baud` : '—' }}</dd>
            <template v-if="control.config.value">
              <dt class="text-muted">Work mode</dt>
              <dd>{{ WORK_MODES[control.config.value.mode] ?? `0x${control.config.value.mode.toString(16)}` }}</dd>
              <dt class="text-muted">Target sees</dt>
              <dd class="font-mono">{{ hex4(control.config.value.vid) }}:{{ hex4(control.config.value.pid) }}</dd>
            </template>
            <dt class="text-muted">Capture chip</dt>
            <dd>{{ videoHid.chip.value?.chip ?? 'Not enabled' }}<template v-if="videoHid.firmware.value"> · firmware {{ videoHid.firmware.value }}</template></dd>
            <dt class="text-muted">Capture format</dt>
            <dd>{{ capture.trackSettings.value?.width ? `${capture.trackSettings.value.width} × ${capture.trackSettings.value.height} @ ${Math.round(capture.trackSettings.value.frameRate ?? 0)} fps` : '—' }}</dd>
            <dt class="text-muted">Viewer</dt>
            <dd>{{ config.public.version }}<template v-if="config.public.revision"> ({{ String(config.public.revision).slice(0, 7) }})</template></dd>
          </dl>
        </section>

        <section aria-labelledby="advanced-title" class="flex flex-col gap-2">
          <h3 id="advanced-title" class="font-semibold text-highlighted">Advanced</h3>
          <UButton label="Restart HID controller" icon="i-lucide-rotate-ccw" color="neutral" variant="outline" :disabled="!control.port.value" @click="confirmReset = 'reset'" />
          <UButton label="Restore controller defaults" icon="i-lucide-history" color="warning" variant="outline" :disabled="!control.port.value" @click="confirmReset = 'factory'" />
          <UButton label="Forget devices" icon="i-lucide-trash" color="error" variant="outline" @click="confirmReset = 'forget'" />
        </section>
      </div>

      <UModal
        :open="!!confirmReset"
        :title="confirmReset ? actions[confirmReset].title : ''"
        :description="confirmReset ? actions[confirmReset].description : ''"
        @update:open="v => !v && (confirmReset = null)"
      >
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton label="Cancel" color="neutral" variant="ghost" @click="confirmReset = null" />
            <UButton :label="confirmReset ? actions[confirmReset].label : ''" color="error" @click="runConfirmed" />
          </div>
        </template>
      </UModal>
    </template>
  </USlideover>
</template>
