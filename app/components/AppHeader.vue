<script setup lang="ts">
defineProps<{ compact?: boolean }>()
</script>

<template>
  <UHeader :toggle="false" :ui="{ root: compact ? 'h-12' : undefined }">
    <template #left>
      <NuxtLink to="/" class="flex items-center gap-2 font-semibold">
        <UIcon name="i-lucide-monitor-smartphone" class="size-5 text-primary" aria-hidden="true" />
        <span>Openterface Viewer</span>
        <UBadge label="Community" variant="subtle" color="neutral" size="sm" />
      </NuxtLink>
    </template>

    <template #right>
      <slot name="right" />
      <UColorModeButton />
      <UTooltip text="Source code">
        <UButton
          icon="i-tabler-brand-github"
          color="neutral"
          variant="ghost"
          to="https://github.com/kashalls/openterface-viewer"
          target="_blank"
          aria-label="Source code on GitHub"
        />
      </UTooltip>
    </template>
  </UHeader>
</template>
