<script setup lang="ts">
useSeoMeta({
  title: 'Openterface Viewer · Reflash the controller on Windows',
  description: 'Recover a KVM-Go or other CH32V208-based Openterface controller by reflashing its firmware on Windows with wchisp.',
})

const images = [
  { device: 'KVM-Go', image: 'kvmgo', note: 'v0.0.6-beta.1 or later. On the unit this guide was tested with, the v0.0.5 image did not answer status queries.' },
  { device: 'Mini-KVM V2', image: 'minikvm', note: 'V2 only. The original Mini-KVM uses a CH9329 and cannot be flashed this way.' },
  { device: 'KeyMod Plus', image: 'keymod-plus', note: 'Production units' },
  { device: 'KeyMod Plus beta', image: 'keymod-plus-beta', note: 'R&D prototypes only' },
  { device: 'KeyMod Mini', image: 'keymod-mini', note: '' },
]

const guideSteps = [
  { id: 'prepare', title: 'Download the tools' },
  { id: 'isp', title: 'Put the controller in ISP mode' },
  { id: 'driver', title: 'Install the WCH driver' },
  { id: 'check', title: 'Check the chip' },
  { id: 'unprotect', title: 'Remove read protection' },
  { id: 'flash', title: 'Flash the firmware' },
  { id: 'finish', title: 'Reconnect and check' },
]

const WCHISP = 'cd $env:USERPROFILE\\Downloads\\wchisp-win-x64'
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppHeader />

    <UMain class="flex-1">
      <UContainer class="py-8 sm:py-12">
        <UPageHeader
          headline="Guide"
          title="Reflash the controller on Windows"
          description="Recover a KVM-Go, Mini-KVM V2 or KeyMod whose CH32V208 controller has stopped answering, by writing fresh firmware with wchisp."
          :links="[{ label: 'Back to setup', to: '/', icon: 'i-lucide-arrow-left', color: 'neutral', variant: 'outline' }]"
        />

        <div class="mt-8 grid gap-10 lg:grid-cols-[1fr_14rem]">
          <article class="flex min-w-0 max-w-3xl flex-col gap-10 text-pretty">
            <UAlert
              color="warning"
              variant="subtle"
              icon="i-lucide-triangle-alert"
              title="Community guide, at your own risk"
              description="This is not an official Openterface procedure. It is the sequence that recovered a KVM-Go whose controller accepted input but never answered status queries. The CH32V208 bootloader lives in ROM, so a failed flash can be retried, but read every step before you start."
            />

            <section aria-labelledby="when-title" class="flex flex-col gap-3">
              <h2 id="when-title" class="text-xl font-semibold text-highlighted">When to use this</h2>
              <ul class="list-disc ps-5 text-muted flex flex-col gap-1">
                <li>The viewer or the official app says the controller does not answer, on every cable and USB port.</li>
                <li>The official app's hardware diagnostics report <q>No response at 115200 baudrate</q> and <q>No response at 9600 baudrate</q>.</li>
                <li>Keyboard and mouse may still reach the target; only status (lock lights, target detection, USB switch state) is missing.</li>
              </ul>
              <p class="text-muted">
                Only CH32V208-based devices take this firmware. The release has one image per device; flash the one that matches yours.
              </p>
              <UTable
                :data="images"
                :ui="{ td: 'whitespace-normal align-top' }"
                :columns="[
                  { accessorKey: 'device', header: 'Device' },
                  { accessorKey: 'image', header: 'Firmware file' },
                  { accessorKey: 'note', header: 'Notes' },
                ]"
              >
                <template #image-cell="{ row }">
                  <code>openterface-km-firmware-{{ row.original.image }}.hex</code>
                </template>
              </UTable>
            </section>

            <section id="prepare" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">1. Download the tools</h2>
              <ol class="list-decimal ps-5 flex flex-col gap-2">
                <li>
                  Firmware: from the
                  <ULink to="https://github.com/TechxArtisanStudio/Openterface_KM/releases" target="_blank" class="text-primary">Openterface_KM releases</ULink>,
                  download the <code>.hex</code> for your device into <code>Downloads</code>. v0.0.6-beta.1 is the first release whose KVM-Go image answers status queries.
                </li>
                <li>
                  Check the file against the SHA-256 shown next to it on the release page:
                  <CommandBlock class="mt-2" command="Get-FileHash $env:USERPROFILE\Downloads\openterface-km-firmware-kvmgo.hex" label="hash command" />
                </li>
                <li>
                  Flasher: download <code>wchisp-win-x64.zip</code> from the
                  <ULink to="https://github.com/ch32-rs/wchisp/releases/tag/nightly" target="_blank" class="text-primary">wchisp nightly release</ULink>
                  and extract it to <code>Downloads\wchisp-win-x64</code>. Use the nightly: v0.3.0 only talks to the WinUSB driver and fails with
                  <q>It's likely no WinUSB/LibUSB drivers installed</q>.
                </li>
                <li>Close the official Openterface app and any viewer tabs so nothing holds the device.</li>
              </ol>
            </section>

            <section id="isp" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">2. Put the controller in ISP mode</h2>
              <p class="text-muted">
                On the KVM-Go, the button that switches the SD card between host and target doubles as the CH32V208 BOOT button.
                The chip only checks it while starting up, so the controller must power up with the button held.
              </p>
              <ol class="list-decimal ps-5 flex flex-col gap-2">
                <li>Unplug every cable from the KVM-Go, including HDMI.</li>
                <li>Press and hold the SD card toggle button.</li>
                <li>While holding it, plug the <strong>target-side</strong> USB cable into the Windows PC. Keep holding for about five seconds, then release.</li>
              </ol>
              <UAlert
                color="info"
                variant="subtle"
                icon="i-lucide-info"
                description="Plugging in the host-side cable while holding the button only works while the old firmware is still running, because it is the firmware that resets the chip. With erased or broken firmware, use the target-side cable."
              />
              <p class="text-muted">
                In ISP mode the controller appears as USB device <code>4348:55E0</code> (or <code>1A86:55E0</code>). Device Manager shows it as an
                unknown device until the driver is installed.
              </p>
            </section>

            <section id="driver" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">3. Install the WCH driver</h2>
              <p class="text-muted">
                Install WCH's CH372/CH375 USB driver from
                <ULink to="https://www.wch-ic.com/downloads/CH372DRV_ZIP.html" target="_blank" class="text-primary">wch-ic.com</ULink>.
                Afterwards the device shows as <strong>USB Module</strong> under <strong>WCH</strong> in Device Manager, and
                <code>CH375DLL64.DLL</code> is in <code>C:\Windows\System32</code>. Do not replace it with WinUSB through Zadig; the official app's flash tool needs this driver.
              </p>
            </section>

            <section id="check" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">4. Check the chip</h2>
              <p class="text-muted">In PowerShell:</p>
              <CommandBlock :command="`${WCHISP}\n.\\wchisp.exe info`" label="info command" />
              <p class="text-muted">
                Expect <code>Chip: CH32V208GBU6</code> and a bootloader version (<code>BTVER</code>). Note the
                <code>Code Flash protected</code> line. If it says <code>false</code>, skip to step 6.
              </p>
            </section>

            <section id="unprotect" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">5. Remove read protection</h2>
              <p class="text-muted">
                With read protection on, erase and write report success but the chip keeps nothing, and <code>flash</code> ends with
                <code>Error: Verify failed, mismatch</code>. Remove the protection first:
              </p>
              <CommandBlock :command="`${WCHISP}\n.\\wchisp.exe config unprotect`" label="unprotect command" />
              <UAlert
                color="warning"
                variant="subtle"
                icon="i-lucide-triangle-alert"
                description="This wipes the existing firmware and resets the chip, which drops it out of ISP mode. Repeat step 2 (target-side cable, button held), then run step 4 again. It should now say Code Flash protected: false."
              />
            </section>

            <section id="flash" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">6. Flash the firmware</h2>
              <CommandBlock :command="`${WCHISP}\n.\\wchisp.exe flash $env:USERPROFILE\\Downloads\\openterface-km-firmware-kvmgo.hex`" label="flash command" />
              <p class="text-muted">
                It erases, writes and verifies, and should finish with <code>Verify OK</code> followed by a reset. Do not unplug the device until it does.
              </p>
            </section>

            <section id="finish" class="flex flex-col gap-3 scroll-mt-20">
              <h2 class="text-xl font-semibold text-highlighted">7. Reconnect and check</h2>
              <ol class="list-decimal ps-5 flex flex-col gap-2">
                <li>Unplug the device, then connect it normally without pressing the button: host cable to this PC, target cable to the target.</li>
                <li>
                  Open the <ULink to="/" class="text-primary">viewer setup</ULink> and connect keyboard &amp; mouse.
                  The status should read <strong>Connected</strong> and the controller should show <strong>KVM-Go firmware</strong>.
                </li>
              </ol>
              <p class="text-muted">
                With v0.0.6-beta.1 the host side also exposes a USB network interface named <strong>Openterface Host</strong>.
                Windows has no driver for it and marks it with an error; the serial port works without it.
              </p>
            </section>

            <section aria-labelledby="trouble-title" class="flex flex-col gap-3">
              <h2 id="trouble-title" class="text-xl font-semibold text-highlighted">Troubleshooting</h2>
              <dl class="flex flex-col gap-4">
                <div>
                  <dt class="font-medium text-highlighted"><code>No WCH ISP USB device found</code></dt>
                  <dd class="text-muted">The chip is not in ISP mode. Unplug everything and repeat step 2 with the target-side cable.</dd>
                </div>
                <div>
                  <dt class="font-medium text-highlighted"><code>It's likely no WinUSB/LibUSB drivers installed</code></dt>
                  <dd class="text-muted">You are running wchisp v0.3.0. Use the nightly build, which works with the WCH driver.</dd>
                </div>
                <div>
                  <dt class="font-medium text-highlighted"><code>Error: Verify failed, mismatch</code></dt>
                  <dd class="text-muted">Read protection is still on. Follow step 5.</dd>
                </div>
                <div>
                  <dt class="font-medium text-highlighted">Input works but the viewer shows <q>Connected, no status</q></dt>
                  <dd class="text-muted">The controller accepts commands but never replies. A KVM-Go on v0.0.5 did this; flashing v0.0.6-beta.1 fixed it.</dd>
                </div>
              </dl>
            </section>
          </article>

          <nav aria-label="On this page" class="hidden lg:block">
            <div class="sticky top-20 flex flex-col gap-1 text-sm">
              <p class="mb-1 font-semibold text-highlighted">On this page</p>
              <ULink v-for="(step, i) in guideSteps" :key="step.id" :to="`#${step.id}`" class="text-muted hover:text-highlighted">
                {{ i + 1 }}. {{ step.title }}
              </ULink>
            </div>
          </nav>
        </div>
      </UContainer>
    </UMain>
  </div>
</template>
