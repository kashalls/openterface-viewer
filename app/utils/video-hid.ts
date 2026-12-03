/// <reference types="w3c-web-hid" />
import type { VideoChip } from './devices'

// Register map from the MacroSilicon capture chips, as used by Openterface_QT (video/ms21*.h).
interface RegisterSet {
  width: [number, number]
  height: [number, number]
  fps: [number, number]
  pixelClock: [number, number]
  hdmiStatus: number
  firmware: [number, number, number, number]
  spdifout: number | null
  gpio0: number | null
}

const REGISTERS: Record<VideoChip, RegisterSet> = {
  MS2109: {
    width: [0xC6AF, 0xC6B0],
    height: [0xC6B1, 0xC6B2],
    fps: [0xC6B5, 0xC6B6],
    pixelClock: [0xC73C, 0xC73D],
    hdmiStatus: 0xFA8C,
    firmware: [0xCBDC, 0xCBDD, 0xCBDE, 0xCBDF],
    spdifout: 0xDF01,
    gpio0: 0xDF00,
  },
  MS2109S: {
    width: [0xC703, 0xC704],
    height: [0xC705, 0xC706],
    fps: [0xC617, 0xC618],
    pixelClock: [0xC8C5, 0xC8C6],
    hdmiStatus: 0xFD9C,
    firmware: [0xCBDC, 0xCBDD, 0xCBDE, 0xCBDF],
    spdifout: null,
    gpio0: null,
  },
  MS2130S: {
    width: [0x1CFC, 0x1CFD],
    height: [0x1CFE, 0x1CFF],
    fps: [0x1D02, 0x1D03],
    pixelClock: [0x1D00, 0x1D01],
    hdmiStatus: 0xFA8D,
    firmware: [0x1FDC, 0x1FDD, 0x1FDE, 0x1FDF],
    spdifout: 0xDF01,
    gpio0: 0xDF00,
  },
}

const CMD_XDATA_READ = 0xB5
const CMD_XDATA_WRITE = 0xB6
// The soft-switch bit moved from bit 4 to bit 0 in capture firmware 24081309.
const SPDIF_BIT_FIRMWARE = '24081309'

export interface InputStatus {
  hdmiConnected: boolean
  width: number
  height: number
  fps: number
  pixelClock: number
}

export class VideoHidChip {
  private reportId: number
  private reportSize: number
  private queue: Promise<unknown> = Promise.resolve()
  firmware = ''

  constructor(readonly device: HIDDevice, readonly chip: VideoChip) {
    const feature = device.collections.flatMap(c => c.featureReports ?? [])[0]
    this.reportId = feature?.reportId ?? 0
    const bits = (feature?.items ?? []).reduce((sum, item) => sum + (item.reportSize ?? 0) * (item.reportCount ?? 0), 0)
    this.reportSize = bits > 0 ? bits / 8 : chip === 'MS2109' ? 8 : 10
  }

  get registers() {
    return REGISTERS[this.chip]
  }

  get canSwitchUsb() {
    return this.registers.spdifout !== null
  }

  // Feature reports are a request/response pair on one endpoint, so calls must not interleave.
  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task)
    this.queue = run.catch(() => undefined)
    return run
  }

  read(address: number): Promise<number> {
    return this.exclusive(async () => {
      const payload = new Uint8Array(this.reportSize)
      payload.set([CMD_XDATA_READ, address >> 8, address & 0xFF])
      await this.device.sendFeatureReport(this.reportId, payload)
      const view = await this.device.receiveFeatureReport(this.reportId)
      // Some platforms prepend the report ID to the returned buffer, some don't.
      const offset = view.byteLength > this.reportSize ? 1 : 0
      return view.getUint8(offset + 3)
    })
  }

  write(address: number, value: number): Promise<void> {
    return this.exclusive(async () => {
      const payload = new Uint8Array(this.reportSize)
      payload.set([CMD_XDATA_WRITE, address >> 8, address & 0xFF, value & 0xFF])
      await this.device.sendFeatureReport(this.reportId, payload)
    })
  }

  private async read16([hi, lo]: [number, number]) {
    return (await this.read(hi)) << 8 | await this.read(lo)
  }

  async readFirmware(): Promise<string> {
    const bytes: number[] = []
    for (const addr of this.registers.firmware) bytes.push(await this.read(addr))
    this.firmware = bytes.map(b => b.toString(16).padStart(2, '0')).join('')
    return this.firmware
  }

  async readInputStatus(): Promise<InputStatus> {
    const hdmiConnected = Boolean((await this.read(this.registers.hdmiStatus)) & 0x01)
    if (!hdmiConnected) return { hdmiConnected, width: 0, height: 0, fps: 0, pixelClock: 0 }
    let width = await this.read16(this.registers.width)
    let height = await this.read16(this.registers.height)
    const fps = (await this.read16(this.registers.fps)) / 100
    const pixelClock = (await this.read16(this.registers.pixelClock)) / 100
    if (this.chip === 'MS2109' && pixelClock > 189) {
      if (width !== 4096) width *= 2
      if (height !== 2160) height *= 2
    }
    if (this.chip === 'MS2130S' && width === 3840 && height === 1080) height = 2160
    return { hdmiConnected, width, height, fps, pixelClock }
  }

  private spdifBit() {
    return this.firmware && this.firmware >= SPDIF_BIT_FIRMWARE ? 0x01 : 0x10
  }

  /** true when the switchable USB port is connected to the target. */
  async readUsbSwitch(): Promise<boolean | null> {
    if (this.registers.spdifout === null) return null
    if (!this.firmware) await this.readFirmware()
    return Boolean((await this.read(this.registers.spdifout)) & this.spdifBit())
  }

  async setUsbSwitch(toTarget: boolean): Promise<void> {
    const addr = this.registers.spdifout
    if (addr === null) throw new Error(`${this.chip} has no USB switch register`)
    if (!this.firmware) await this.readFirmware()
    let value = (await this.read(addr)) & 0xEE
    if (toTarget) value |= this.spdifBit()
    await this.write(addr, value)
  }
}
