<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const keyboard = useKeyboard()
const settings = useSettings()
const toast = useToast()
const text = ref('')

async function readClipboard() {
  try {
    text.value = await navigator.clipboard.readText()
  }
  catch {
    toast.add({ title: 'Clipboard access was blocked', description: 'Paste into the box with Ctrl + V instead.', color: 'warning' })
  }
}

async function send() {
  const content = text.value
  open.value = false
  const skipped = await keyboard.typeText(content)
  toast.add(skipped.length
    ? { title: 'Text sent with gaps', description: `These characters have no US-layout key and were skipped: ${skipped.join(' ')}`, color: 'warning' }
    : { title: 'Text sent to target', color: 'success', icon: 'i-lucide-check' })
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Type text on the target"
    description="Each character is typed as a key press using a US keyboard layout. Input from the viewer pauses until it finishes."
  >
    <template #body>
      <div class="flex flex-col gap-4">
        <UFormField label="Text to type" name="paste-text">
          <UTextarea
            v-model="text"
            :rows="8"
            autoresize
            :maxrows="16"
            class="w-full font-mono"
            autofocus
            spellcheck="false"
          />
        </UFormField>
        <UFormField label="Delay between keys" :hint="`${settings.pasteDelay} ms`" help="Raise this if characters go missing on slow targets or BIOS screens.">
          <USlider v-model="settings.pasteDelay" :min="5" :max="100" :step="5" />
        </UFormField>
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-between gap-2">
        <UButton label="Read clipboard" icon="i-lucide-clipboard" color="neutral" variant="outline" @click="readClipboard" />
        <UButton label="Type it" icon="i-lucide-keyboard" :disabled="!text" @click="send" />
      </div>
    </template>
  </UModal>
</template>
