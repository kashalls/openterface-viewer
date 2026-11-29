<script setup lang="ts">
const support = useSupport()
const settings = useSettings()

const ADDON_URL = 'https://addons.mozilla.org/firefox/addon/webserial-for-firefox/'

// Dismissing the dialog in any way counts as choosing view only, so it does not come back on every visit.
const open = computed({
  get: () => support.firefox && !support.serial && !settings.value.serialAddonDeclined,
  set: (value) => {
    if (!value) settings.value.serialAddonDeclined = true
  },
})

function reload() {
  window.location.reload()
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Keyboard and mouse in Firefox"
    description="Firefox cannot talk to serial devices on its own. A free community add-on adds that, so you can control the target from this tab."
  >
    <template #body>
      <ol class="flex list-decimal flex-col gap-2 ps-5 text-sm">
        <li>Install the <strong>WebSerial for Firefox</strong> add-on.</li>
        <li>
          Install its companion app. The add-on offers the download the first time you connect; it is available for
          Windows, Linux (x86-64) and macOS.
        </li>
        <li>Reload this page.</li>
      </ol>
      <p class="mt-3 text-xs text-muted">
        The add-on is a community project, not part of Firefox or Openterface. Without it you can still watch the target screen.
      </p>
    </template>
    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-2">
        <UButton label="Continue view only" color="neutral" variant="ghost" @click="open = false" />
        <UButton label="Reload" icon="i-lucide-rotate-ccw" color="neutral" variant="outline" @click="reload" />
        <UButton label="Get the add-on" icon="i-lucide-puzzle" trailing-icon="i-lucide-arrow-up-right" :to="ADDON_URL" target="_blank" />
      </div>
    </template>
  </UModal>
</template>
