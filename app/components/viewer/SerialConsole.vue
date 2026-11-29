<script setup lang="ts">
import { buildFrame, parseHex, toHex } from '~/utils/ch9329'
import type { LogKind } from '~/composables/useControl'

const open = defineModel<boolean>('open', { default: false })

const control = useControl()
const toast = useToast()

const filters: { value: LogKind, label: string }[] = [
  { value: 'keyboard', label: 'Keyboard' },
  { value: 'media', label: 'Media' },
  { value: 'mouse-abs', label: 'Mouse abs' },
  { value: 'mouse-rel', label: 'Mouse rel' },
  { value: 'info', label: 'Chip info' },
  { value: 'usb', label: 'USB switch' },
  { value: 'config', label: 'Config' },
  { value: 'other', label: 'Other' },
]
const shown = ref<LogKind[]>(['keyboard', 'media', 'mouse-rel', 'config', 'usb', 'other'])
const raw = ref('')
const autoChecksum = ref(true)

watch(open, (value) => { control.logEnabled.value = value }, { immediate: true })

const entries = computed(() => control.log.value.filter(e => shown.value.includes(e.kind)).slice(-300).reverse())

const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour12: false, fractionalSecondDigits: 3 } as Intl.DateTimeFormatOptions)

function sendRaw() {
  const bytes = parseHex(raw.value)
  if (!bytes || bytes.length < 5) {
    toast.add({ title: 'Enter at least 5 hex bytes', description: 'For example: 57 AB 00 01 00', color: 'warning' })
    return
  }
  const frame = autoChecksum.value ? buildFrame(bytes[3]!, bytes.slice(5)) : bytes
  control.send(frame)
}

function exportLog() {
  const text = control.log.value.map(e => `${new Date(e.time).toISOString()} ${e.dir === 'tx' ? '>>' : '<<'} ${e.label.padEnd(16)} ${e.hex}${e.error ? `  ! ${e.error}` : ''}`).join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
  Object.assign(document.createElement('a'), { href: url, download: 'openterface-serial.log' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const preview = computed(() => {
  const bytes = parseHex(raw.value)
  return bytes && bytes.length >= 5 && autoChecksum.value ? toHex(buildFrame(bytes[3]!, bytes.slice(5))) : null
})
</script>

<template>
  <USlideover
    v-model:open="open"
    title="Serial console"
    description="Every frame exchanged with the HID controller. >> is sent, << is received."
    :ui="{ content: 'max-w-xl', body: 'flex flex-col gap-3 p-0 sm:p-0' }"
  >
    <template #body>
      <div class="flex flex-col gap-3 px-4 pt-4">
        <UCheckboxGroup v-model="shown" :items="filters" orientation="horizontal" legend="Show" size="sm" :ui="{ fieldset: 'flex-wrap gap-x-4 gap-y-1' }" />
        <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Sent {{ control.stats.value.tx }}</span>
          <span>Received {{ control.stats.value.rx }}</span>
          <span :class="{ 'text-error': control.stats.value.errors > 0 }">Errors {{ control.stats.value.errors }}</span>
          <span class="ms-auto flex gap-1">
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-download" label="Export" @click="exportLog" />
            <UButton size="xs" color="neutral" variant="ghost" icon="i-lucide-trash" label="Clear" @click="control.clearLog()" />
          </span>
        </div>
      </div>

      <ol class="flex-1 overflow-y-auto px-4 font-mono text-xs leading-relaxed" aria-label="Serial frames, newest first">
        <li v-for="entry in entries" :key="entry.id" class="flex gap-2 border-b border-default py-1">
          <span class="text-dimmed tabular-nums">{{ time(entry.time) }}</span>
          <span :class="entry.dir === 'tx' ? 'text-info' : 'text-success'" :aria-label="entry.dir === 'tx' ? 'sent' : 'received'">{{ entry.dir === 'tx' ? '>>' : '<<' }}</span>
          <span class="w-24 shrink-0 truncate">{{ entry.label }}</span>
          <span class="break-all">{{ entry.hex }}</span>
          <span v-if="entry.error" class="text-error">{{ entry.error }}</span>
        </li>
        <li v-if="!entries.length" class="py-6 text-center text-muted font-sans">
          No frames yet.
        </li>
      </ol>
    </template>

    <template #footer>
      <form class="flex w-full flex-col gap-2" @submit.prevent="sendRaw">
        <UFormField label="Send raw frame" help="Hex bytes, header included. The checksum is appended for you.">
          <UFieldGroup class="w-full">
            <UInput v-model="raw" placeholder="57 AB 00 01 00" class="flex-1 font-mono" spellcheck="false" autocomplete="off" :disabled="!control.port.value" />
            <UButton type="submit" label="Send" :disabled="!control.port.value" />
          </UFieldGroup>
        </UFormField>
        <div class="flex items-center justify-between gap-2">
          <USwitch v-model="autoChecksum" label="Rebuild length and checksum" size="sm" />
          <code v-if="preview" class="text-xs text-muted">{{ preview }}</code>
        </div>
      </form>
    </template>
  </USlideover>
</template>
