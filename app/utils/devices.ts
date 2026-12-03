export type ControlChip = 'CH9329' | 'CH32V208'
export type VideoChip = 'MS2109' | 'MS2109S' | 'MS2130S'

export interface ProductProfile {
  id: 'mini-kvm' | 'kvm-go'
  name: string
  tagline: string
  controlChip: ControlChip
  videoChips: VideoChip[]
  usbSwitch: 'hid' | 'serial'
}

export const PRODUCTS: ProductProfile[] = [
  {
    id: 'mini-kvm',
    name: 'Mini-KVM',
    tagline: 'HDMI capture with a CH9329 HID bridge and switchable USB port.',
    controlChip: 'CH9329',
    videoChips: ['MS2109', 'MS2109S'],
    usbSwitch: 'hid',
  },
  {
    id: 'kvm-go',
    name: 'KVM-Go',
    tagline: 'Pocket KVM with a CH32V208 controller and USB 3 capture.',
    controlChip: 'CH32V208',
    videoChips: ['MS2130S', 'MS2109S'],
    usbSwitch: 'serial',
  },
]

export const SERIAL_IDS: Record<ControlChip, { usbVendorId: number, usbProductId: number }> = {
  CH9329: { usbVendorId: 0x1A86, usbProductId: 0x7523 },
  CH32V208: { usbVendorId: 0x1A86, usbProductId: 0xFE0C },
}

export const VIDEO_HID_IDS: Record<VideoChip, { vendorId: number, productId: number }> = {
  MS2109: { vendorId: 0x534D, productId: 0x2109 },
  MS2109S: { vendorId: 0x345F, productId: 0x2109 },
  MS2130S: { vendorId: 0x345F, productId: 0x2132 },
}

/** CH9329 supports both rates and is usually reconfigured to 115200 by the official app; CH32V208 is fixed. */
export const BAUD_CANDIDATES: Record<ControlChip, number[]> = {
  CH9329: [115200, 9600],
  CH32V208: [115200],
}

export function controlChipFor(info: SerialPortInfo): ControlChip | null {
  if (info.usbVendorId !== 0x1A86) return null
  if (info.usbProductId === 0x7523) return 'CH9329'
  if (info.usbProductId === 0xFE0C) return 'CH32V208'
  return null
}

export function videoChipFor(vendorId: number, productId: number): VideoChip | null {
  for (const [chip, ids] of Object.entries(VIDEO_HID_IDS)) {
    if (ids.vendorId === vendorId && ids.productId === productId) return chip as VideoChip
  }
  return null
}

export function productForChip(chip: ControlChip | null): ProductProfile | undefined {
  return PRODUCTS.find(p => p.controlChip === chip)
}

/** MS2109S ships in both products, so it identifies nothing. */
export function productForVideoChip(chip: VideoChip | null): ProductProfile | undefined {
  if (chip === 'MS2130S') return PRODUCTS.find(p => p.id === 'kvm-go')
  if (chip === 'MS2109') return PRODUCTS.find(p => p.id === 'mini-kvm')
  return undefined
}

export function productForCameraLabel(label: string): ProductProfile | undefined {
  if (/345f:2132|ms2130/i.test(label)) return productForVideoChip('MS2130S')
  if (/534d:2109/i.test(label)) return productForVideoChip('MS2109')
  return undefined
}

// Chrome on Windows appends "(vid:pid)" to labels; Firefox shows only the MacroSilicon product string,
// which Windows wraps for audio, e.g. "Digital Audio Interface (USB3 Digital Audio)".
const CAMERA_LABEL = /openterface|534d:2109|345f:2109|345f:2132|ms2109|ms2130|^usb[23]? video\b|\busb[23]? digital audio\b/i

export function isOpenterfaceMedia(device: MediaDeviceInfo): boolean {
  return CAMERA_LABEL.test(device.label)
}
