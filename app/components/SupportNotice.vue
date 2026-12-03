<script setup lang="ts">
const support = useSupport()
const settings = useSettings()

const notice = computed(() => {
  if (!support.secure) {
    return {
      color: 'error' as const,
      icon: 'i-lucide-shield-alert',
      title: 'This page must be served over HTTPS',
      description: 'Browsers only expose camera, serial and HID access to secure origins (https:// or localhost).',
    }
  }
  if (!support.media) {
    return {
      color: 'error' as const,
      icon: 'i-lucide-video-off',
      title: 'This browser cannot capture video',
      description: 'Use a current version of Chrome, Edge or another Chromium-based browser.',
    }
  }
  if (!support.serial && support.firefox) {
    return {
      color: 'warning' as const,
      icon: 'i-lucide-eye',
      title: 'View-only mode',
      description: 'Firefox has no built-in Web Serial support. For keyboard and mouse control, install the community WebSerial for Firefox add-on and its companion app, then reload this page.',
      actions: [{ label: 'Set up keyboard & mouse', color: 'neutral' as const, variant: 'outline' as const, onClick: () => { settings.value.serialAddonDeclined = false } }],
    }
  }
  if (!support.serial) {
    return {
      color: 'warning' as const,
      icon: 'i-lucide-eye',
      title: 'View-only mode',
      description: 'This browser has no Web Serial support, so keyboard and mouse control is unavailable. You can still watch the target screen. Use Chrome, Edge or another Chromium-based browser on desktop for full control.',
      actions: [{ label: 'Browser support', to: 'https://developer.mozilla.org/docs/Web/API/Web_Serial_API#browser_compatibility', target: '_blank', color: 'neutral' as const, variant: 'outline' as const }],
    }
  }
  return null
})
</script>

<template>
  <UAlert v-if="notice" variant="subtle" v-bind="notice" />
</template>
