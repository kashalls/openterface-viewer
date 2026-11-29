<script setup lang="ts">
import { PRODUCTS } from '~/utils/devices'

const settings = useSettings()

const items = PRODUCTS.map(p => ({
  value: p.id,
  label: p.name,
  description: p.tagline,
}))

const product = computed({
  get: () => settings.value.product ?? undefined,
  set: (id) => {
    settings.value.product = id ?? null
    settings.value.controlChip = PRODUCTS.find(p => p.id === id)?.controlChip ?? null
  },
})
</script>

<template>
  <SetupStep
    :step="1"
    title="Pick your device"
    description="This narrows the browser's device picker to the right hardware."
    :done="!!product"
  >
    <URadioGroup
      v-model="product"
      legend="Openterface model"
      :items="items"
      variant="card"
      :ui="{ legend: 'sr-only', fieldset: 'gap-2', item: 'w-full' }"
    />
    <p class="text-xs text-muted">
      Not sure? Look at the label on the bottom of the unit. You can also skip this; the viewer detects the chip when it connects.
    </p>
  </SetupStep>
</template>
