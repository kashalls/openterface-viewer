<script setup lang="ts">
import { PRODUCTS, productForChip } from '~/utils/devices'

const settings = useSettings()
const control = useControl()
const videoHid = useVideoHid()
const support = useSupport()
const toast = useToast()

const product = computed(() => PRODUCTS.find(p => p.id === settings.value.product) ?? productForChip(control.chip.value))

async function connect() {
  try {
    await control.requestPort(settings.value.controlChip)
    if (control.chip.value) {
      settings.value.controlChip = control.chip.value
      settings.value.product = productForChip(control.chip.value)?.id ?? settings.value.product
    }
  }
  catch (e) {
    // Closing the picker without choosing is not an error worth reporting.
    if (e instanceof DOMException && e.name === 'NotFoundError') return
    toast.add({ title: 'Could not open the serial port', description: e instanceof Error ? e.message : String(e), color: 'error' })
  }
}

async function connectHid() {
  try {
    await videoHid.request(product.value?.videoChips)
  }
  catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') return
    toast.add({ title: 'Could not open the capture chip', description: e instanceof Error ? e.message : String(e), color: 'error' })
  }
}

const statusLabel = computed(() => ({
  idle: 'Not connected',
  connecting: 'Connecting…',
  connected: 'Connected',
  unresponsive: 'No response',
})[control.status.value])

const statusColor = computed(() => ({
  idle: 'neutral',
  connecting: 'info',
  connected: 'success',
  unresponsive: 'warning',
} as const)[control.status.value])
</script>

<template>
  <SetupStep
    :step="3"
    title="Connect keyboard & mouse"
    description="Open the serial link to the HID controller inside the Openterface."
    :done="control.connected.value"
    :disabled="!support.control"
  >
    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      <dt class="text-muted">Status</dt>
      <dd><UBadge :label="statusLabel" :color="statusColor" variant="subtle" /></dd>
      <template v-if="control.chip.value">
        <dt class="text-muted">Controller</dt>
        <dd>{{ control.chip.value }}<span v-if="control.info.value"> · {{ control.info.value.version }}</span></dd>
        <dt class="text-muted">Baud rate</dt>
        <dd>{{ control.baudRate.value ?? '—' }}</dd>
      </template>
      <template v-if="control.info.value">
        <dt class="text-muted">Target USB</dt>
        <dd>
          <UBadge
            :label="control.info.value.targetConnected ? 'Detected' : 'Not detected'"
            :color="control.info.value.targetConnected ? 'success' : 'warning'"
            variant="subtle"
          />
        </dd>
      </template>
    </dl>

    <UAlert
      v-if="control.lastError.value"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :description="control.lastError.value"
    />

    <USeparator v-if="support.hid" label="Extras" />
    <div v-if="support.hid" class="flex flex-col gap-2 text-sm">
      <p class="text-muted">
        {{ product?.usbSwitch === 'serial'
          ? 'Optional access to the capture chip shows the target\'s real resolution and HDMI status.'
          : 'Optional access to the capture chip shows the target\'s real resolution and enables the host / target USB switch.' }}
      </p>
      <div v-if="videoHid.chip.value" class="flex flex-wrap items-center gap-2">
        <UBadge :label="videoHid.chip.value.chip" variant="subtle" color="success" />
        <span class="text-muted">Firmware {{ videoHid.firmware.value || 'unknown' }}</span>
      </div>
      <UAlert v-if="videoHid.error.value" color="warning" variant="subtle" :description="videoHid.error.value" />
    </div>

    <template #footer>
      <UButton
        v-if="!control.port.value"
        icon="i-lucide-usb"
        :label="product ? `Connect ${product.name}` : 'Connect'"
        :loading="control.status.value === 'connecting'"
        :disabled="!support.control"
        @click="connect"
      />
      <UButton
        v-else
        icon="i-lucide-unplug"
        label="Disconnect"
        color="neutral"
        variant="outline"
        @click="control.disconnect()"
      />
      <UButton
        v-if="support.hid && !videoHid.chip.value"
        icon="i-lucide-cpu"
        label="Enable extras"
        color="neutral"
        variant="soft"
        @click="connectHid"
      />
    </template>
  </SetupStep>
</template>
