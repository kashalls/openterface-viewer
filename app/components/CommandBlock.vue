<script setup lang="ts">
import { useClipboard } from '@vueuse/core'

const props = defineProps<{ command: string, label?: string }>()
const { copy, copied } = useClipboard({ legacy: true })
</script>

<template>
  <div class="relative rounded-md bg-elevated ring ring-default">
    <pre class="overflow-x-auto p-3 pe-12 text-sm"><code>{{ props.command }}</code></pre>
    <UButton
      class="absolute end-1.5 top-1.5"
      :icon="copied ? 'i-lucide-copy-check' : 'i-lucide-copy'"
      color="neutral"
      variant="ghost"
      size="sm"
      :aria-label="copied ? 'Copied' : `Copy ${props.label ?? 'command'}`"
      @click="copy(props.command)"
    />
  </div>
</template>
