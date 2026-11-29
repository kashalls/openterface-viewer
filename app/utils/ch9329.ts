// Frame layout shared by the CH9329 (Mini-KVM) and the CH32V208 KeyMod firmware (KVM-Go):
// HEAD(0x57 0xAB) ADDR CMD LEN DATA[LEN] SUM, where SUM is the low byte of the sum of every prior byte.

export const FRAME_HEAD = [0x57, 0xAB] as const
export const DEFAULT_ADDR = 0x00
export const RESPONSE_BIT = 0x80
export const ERROR_BIT = 0x40

export const Cmd = {
  GetInfo: 0x01,
  KeyboardGeneral: 0x02,
  KeyboardMedia: 0x03,
  MouseAbsolute: 0x04,
  MouseRelative: 0x05,
  CustomHid: 0x06,
  ReadCustomHid: 0x87,
  GetParaCfg: 0x08,
  SetParaCfg: 0x09,
  GetUsbString: 0x0A,
  SetUsbString: 0x0B,
  SetDefaultCfg: 0x0C,
  Reset: 0x0F,
  UsbSwitch: 0x17,
} as const

export type CmdCode = typeof Cmd[keyof typeof Cmd]

export const STATUS_MESSAGES: Record<number, string> = {
  0x00: 'Success',
  0xE1: 'Serial byte timeout',
  0xE2: 'Bad packet header',
  0xE3: 'Unknown command',
  0xE4: 'Checksum mismatch',
  0xE5: 'Parameter error',
  0xE6: 'Execution failed',
}

export const CMD_NAMES: Record<number, string> = {
  [Cmd.GetInfo]: 'Get info',
  [Cmd.KeyboardGeneral]: 'Keyboard',
  [Cmd.KeyboardMedia]: 'Media key',
  [Cmd.MouseAbsolute]: 'Mouse (abs)',
  [Cmd.MouseRelative]: 'Mouse (rel)',
  [Cmd.CustomHid]: 'Custom HID',
  [Cmd.GetParaCfg]: 'Get config',
  [Cmd.SetParaCfg]: 'Set config',
  [Cmd.GetUsbString]: 'Get USB string',
  [Cmd.SetUsbString]: 'Set USB string',
  [Cmd.SetDefaultCfg]: 'Factory reset',
  [Cmd.Reset]: 'Reset',
  [Cmd.UsbSwitch]: 'USB switch',
}

export function checksum(bytes: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < bytes.length; i++) sum += bytes[i]!
  return sum & 0xFF
}

export function buildFrame(cmd: number, data: ArrayLike<number> = []): Uint8Array {
  const frame = new Uint8Array(6 + data.length)
  frame.set(FRAME_HEAD, 0)
  frame[2] = DEFAULT_ADDR
  frame[3] = cmd
  frame[4] = data.length
  frame.set(Array.from(data), 5)
  frame[frame.length - 1] = checksum(frame.subarray(0, frame.length - 1))
  return frame
}

export function toHex(bytes: ArrayLike<number>): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(' ').toUpperCase()
}

export function parseHex(input: string): Uint8Array | null {
  const clean = input.replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '')
  if (clean.length === 0 || clean.length % 2 !== 0) return null
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}

export interface Packet {
  cmd: number
  data: Uint8Array
  raw: Uint8Array
}

/** Incremental parser: serial reads arrive in arbitrary chunks, so frames are reassembled here. */
export class FrameParser {
  private buffer = new Uint8Array(0)

  push(chunk: Uint8Array): Packet[] {
    const merged = new Uint8Array(this.buffer.length + chunk.length)
    merged.set(this.buffer, 0)
    merged.set(chunk, this.buffer.length)
    this.buffer = merged

    const packets: Packet[] = []
    let offset = 0
    while (offset + 6 <= this.buffer.length) {
      if (this.buffer[offset] !== 0x57 || this.buffer[offset + 1] !== 0xAB) {
        offset++
        continue
      }
      const len = this.buffer[offset + 4]!
      const end = offset + 6 + len
      if (end > this.buffer.length) break
      const raw = this.buffer.slice(offset, end)
      if (checksum(raw.subarray(0, raw.length - 1)) === raw[raw.length - 1]) {
        packets.push({ cmd: raw[3]!, data: raw.slice(5, 5 + len), raw })
        offset = end
      } else {
        offset++
      }
    }
    this.buffer = this.buffer.slice(offset)
    // Garbage without a header can never complete a frame; keep memory bounded.
    if (this.buffer.length > 512) this.buffer = this.buffer.slice(-64)
    return packets
  }

  reset() {
    this.buffer = new Uint8Array(0)
  }
}

export interface ChipInfo {
  version: string
  targetConnected: boolean
  numLock: boolean
  capsLock: boolean
  scrollLock: boolean
}

/** Openterface_KM firmware (CH32V208) reports a board ID in the version byte instead of a CH9329 version. */
const KM_BOARDS: Record<number, string> = { 1: 'KVM-Go firmware', 2: 'Mini-KVM firmware', 3: 'KeyMod firmware' }

export function parseInfo(data: Uint8Array): ChipInfo | null {
  if (data.length < 3) return null
  const v = data[0]!
  const leds = data[2]!
  return {
    version: v >= 0x30 ? `V${(v >> 4) - 2}.${v & 0x0F}` : KM_BOARDS[v] ?? `0x${v.toString(16)}`,
    targetConnected: data[1] === 0x01,
    numLock: Boolean(leds & 0x01),
    capsLock: Boolean(leds & 0x02),
    scrollLock: Boolean(leds & 0x04),
  }
}

export interface ParaConfig {
  mode: number
  serialMode: number
  baudRate: number
  vid: number
  pid: number
}

export function parseParaConfig(data: Uint8Array): ParaConfig | null {
  if (data.length < 15) return null
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  return {
    mode: data[0]!,
    serialMode: data[1]!,
    baudRate: view.getUint32(3, false),
    vid: view.getUint16(11, true),
    pid: view.getUint16(13, true),
  }
}

export const WORK_MODES: Record<number, string> = {
  0x00: 'Keyboard + media + mouse (software)',
  0x01: 'Keyboard only (software)',
  0x02: 'Mouse only (software)',
  0x03: 'Custom HID (software)',
  0x80: 'Keyboard + media + mouse',
  0x81: 'Keyboard only',
  0x82: 'Mouse only',
  0x83: 'Custom HID',
}

export const Frames = {
  getInfo: () => buildFrame(Cmd.GetInfo),
  getParaCfg: () => buildFrame(Cmd.GetParaCfg),
  reset: () => buildFrame(Cmd.Reset),
  factoryReset: () => buildFrame(Cmd.SetDefaultCfg),

  /** modifiers: HID modifier bitmask; keys: up to 6 HID usage IDs. */
  keyboard(modifiers: number, keys: number[]) {
    const data = [modifiers & 0xFF, 0x00, 0, 0, 0, 0, 0, 0]
    keys.slice(0, 6).forEach((k, i) => { data[2 + i] = k })
    return buildFrame(Cmd.KeyboardGeneral, data)
  },

  /** x/y in the chip's 0-4095 absolute space; buttons bit0 left, bit1 right, bit2 middle. */
  mouseAbsolute(buttons: number, x: number, y: number, wheel = 0) {
    const cx = Math.max(0, Math.min(4095, Math.round(x)))
    const cy = Math.max(0, Math.min(4095, Math.round(y)))
    return buildFrame(Cmd.MouseAbsolute, [0x02, buttons & 0x07, cx & 0xFF, cx >> 8, cy & 0xFF, cy >> 8, toInt8(wheel)])
  },

  mouseRelative(buttons: number, dx: number, dy: number, wheel = 0) {
    return buildFrame(Cmd.MouseRelative, [0x01, buttons & 0x07, toInt8(dx), toInt8(dy), toInt8(wheel)])
  },

  /** ACPI keys use report ID 1 with a 1-byte bitmask. */
  acpi(bits: number) {
    return buildFrame(Cmd.KeyboardMedia, [0x01, bits & 0x07])
  },

  /** Consumer keys use report ID 2 with a 3-byte bitmask. */
  media(bytes: [number, number, number]) {
    return buildFrame(Cmd.KeyboardMedia, [0x02, ...bytes])
  },

  /** CH32V208 only: 0 = host, 1 = target, 3 = query. */
  usbSwitch(param: 0 | 1 | 3) {
    return buildFrame(Cmd.UsbSwitch, [0x00, 0x00, 0x00, 0x00, param])
  },
}

function toInt8(value: number): number {
  const v = Math.max(-127, Math.min(127, Math.round(value)))
  return v & 0xFF
}

export interface MediaKey {
  id: string
  label: string
  icon: string
  kind: 'acpi' | 'media'
  press: number | [number, number, number]
}

export const MEDIA_KEYS: MediaKey[] = [
  { id: 'power', label: 'Power', icon: 'i-lucide-power', kind: 'acpi', press: 0x01 },
  { id: 'sleep', label: 'Sleep', icon: 'i-lucide-moon', kind: 'acpi', press: 0x02 },
  { id: 'wake', label: 'Wake', icon: 'i-lucide-sun', kind: 'acpi', press: 0x04 },
  { id: 'prev', label: 'Previous track', icon: 'i-lucide-skip-back', kind: 'media', press: [0x20, 0, 0] },
  { id: 'play', label: 'Play / pause', icon: 'i-lucide-circle-play', kind: 'media', press: [0x08, 0, 0] },
  { id: 'next', label: 'Next track', icon: 'i-lucide-skip-forward', kind: 'media', press: [0x10, 0, 0] },
  { id: 'stop', label: 'Stop', icon: 'i-lucide-circle-stop', kind: 'media', press: [0x40, 0, 0] },
  { id: 'mute', label: 'Mute', icon: 'i-lucide-volume-x', kind: 'media', press: [0x04, 0, 0] },
  { id: 'voldown', label: 'Volume down', icon: 'i-lucide-volume-1', kind: 'media', press: [0x02, 0, 0] },
  { id: 'volup', label: 'Volume up', icon: 'i-lucide-volume-2', kind: 'media', press: [0x01, 0, 0] },
  { id: 'calc', label: 'Calculator', icon: 'i-lucide-calculator', kind: 'media', press: [0, 0, 0x04] },
  { id: 'explorer', label: 'File explorer', icon: 'i-lucide-folder', kind: 'media', press: [0, 0, 0x02] },
  { id: 'browser', label: 'Browser home', icon: 'i-lucide-globe', kind: 'media', press: [0, 0x08, 0] },
]

export function mediaFrames(key: MediaKey): [Uint8Array, Uint8Array] {
  if (key.kind === 'acpi') return [Frames.acpi(key.press as number), Frames.acpi(0)]
  return [Frames.media(key.press as [number, number, number]), Frames.media([0, 0, 0])]
}
