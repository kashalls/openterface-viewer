<script setup lang="ts">
defineProps<{
  step: number
  title: string
  description: string
  done?: boolean
  optional?: boolean
  disabled?: boolean
}>()
</script>

<template>
  <UCard
    as="section"
    :aria-labelledby="`step-${step}-title`"
    :class="['flex flex-col', disabled && 'opacity-60']"
    :ui="{ body: 'flex-1 flex flex-col gap-4', footer: 'flex flex-wrap gap-2' }"
  >
    <template #header>
      <div class="flex items-start gap-3">
        <span
          :class="[
            'grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold',
            done ? 'bg-success text-inverted' : 'bg-elevated text-highlighted ring ring-default',
          ]"
          aria-hidden="true"
        >
          <UIcon v-if="done" name="i-lucide-check" class="size-4" />
          <template v-else>{{ step }}</template>
        </span>
        <div class="min-w-0">
          <h2 :id="`step-${step}-title`" class="flex items-center gap-2 font-semibold text-highlighted">
            {{ title }}
            <UBadge v-if="optional" label="Optional" size="sm" variant="subtle" color="neutral" />
            <span v-if="done" class="sr-only">(done)</span>
          </h2>
          <p class="text-sm text-muted">{{ description }}</p>
        </div>
      </div>
    </template>

    <slot />

    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </UCard>
</template>
