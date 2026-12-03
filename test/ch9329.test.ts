import { describe, expect, test } from 'bun:test'
import { FrameParser, Frames, buildFrame, mediaFrames, MEDIA_KEYS, parseHex, parseInfo, parseParaConfig, toHex } from '../app/utils/ch9329'
import { charToStroke } from '../app/utils/hid-keys'
import { isOpenterfaceMedia, productForCameraLabel } from '../app/utils/devices'

// Expected frames are the worked examples from the CH9329 serial protocol datasheet.
describe('frames', () => {
  test('get info', () => expect(toHex(Frames.getInfo())).toBe('57 AB 00 01 00 03'))
  test('press A', () => expect(toHex(Frames.keyboard(0, [0x04]))).toBe('57 AB 00 02 08 00 00 04 00 00 00 00 00 10'))
  test('release all', () => expect(toHex(Frames.keyboard(0, []))).toBe('57 AB 00 02 08 00 00 00 00 00 00 00 00 0C'))
  test('shift + A', () => expect(toHex(Frames.keyboard(0x02, [0x04]))).toBe('57 AB 00 02 08 02 00 04 00 00 00 00 00 12'))
  test('mute press / release', () => {
    const [down, up] = mediaFrames(MEDIA_KEYS.find(k => k.id === 'mute')!)
    expect(toHex(down)).toBe('57 AB 00 03 04 02 04 00 00 0F')
    expect(toHex(up)).toBe('57 AB 00 03 04 02 00 00 00 0B')
  })
  test('absolute left click', () => expect(toHex(Frames.mouseAbsolute(1, 0, 0))).toBe('57 AB 00 04 07 02 01 00 00 00 00 00 10'))
  test('absolute move to (100,100) on 1280x768', () => {
    const x = Math.floor(100 * 4096 / 1280)
    const y = Math.floor(100 * 4096 / 768)
    expect(toHex(Frames.mouseAbsolute(0, x, y))).toBe('57 AB 00 04 07 02 00 40 01 15 02 00 67')
  })
  test('relative left 3 px', () => expect(toHex(Frames.mouseRelative(0, -3, 0))).toBe('57 AB 00 05 05 01 00 FD 00 00 0A'))
  test('relative down 5 px', () => expect(toHex(Frames.mouseRelative(0, 0, 5))).toBe('57 AB 00 05 05 01 00 00 05 00 12'))
  test('usb switch query matches the official app', () => expect(toHex(Frames.usbSwitch(3)).startsWith('57 AB 00 17 05 00 00 00 00 03')).toBe(true))
})

describe('parser', () => {
  const info = buildFrame(0x81, [0x31, 0x01, 0x03, 0, 0, 0, 0, 0])

  test('reassembles split chunks and skips noise', () => {
    const p = new FrameParser()
    expect(p.push(new Uint8Array([0xFF, 0x00, ...info.slice(0, 4)]))).toHaveLength(0)
    const out = p.push(info.slice(4))
    expect(out).toHaveLength(1)
    expect(out[0]!.cmd).toBe(0x81)
    expect(parseInfo(out[0]!.data)).toEqual({ version: 'V1.1', targetConnected: true, numLock: true, capsLock: true, scrollLock: false })
  })

  test('two frames in one chunk, bad checksum dropped', () => {
    const p = new FrameParser()
    const bad = info.slice()
    bad[bad.length - 1] ^= 0xFF
    const ack = buildFrame(0x82, [0x00])
    const out = p.push(new Uint8Array([...bad, ...ack, ...info]))
    expect(out.map(x => x.cmd)).toEqual([0x82, 0x81])
  })

  test('para config', () => {
    // Shape of CMD_SET_PARA_CFG used by the official app at 115200 baud.
    const data = [0x00, 0x80, 0x00, 0x00, 0x01, 0xC2, 0x00, 0x08, 0x00, 0x00, 0x03, 0x86, 0x1A, 0x29, 0xE1, ...new Array(35).fill(0)]
    expect(parseParaConfig(new Uint8Array(data))).toEqual({ mode: 0, serialMode: 0x80, baudRate: 115200, vid: 0x1A86, pid: 0xE129 })
  })
})

describe('typing', () => {
  test('US layout strokes', () => {
    expect(charToStroke('a')).toEqual({ modifiers: 0, key: 0x04 })
    expect(charToStroke('Z')).toEqual({ modifiers: 0x02, key: 0x1D })
    expect(charToStroke('0')).toEqual({ modifiers: 0, key: 0x27 })
    expect(charToStroke('!')).toEqual({ modifiers: 0x02, key: 0x1E })
    expect(charToStroke('?')).toEqual({ modifiers: 0x02, key: 0x38 })
    expect(charToStroke('\n')).toEqual({ modifiers: 0, key: 0x28 })
    expect(charToStroke('é')).toBeNull()
  })
})

describe('product inference', () => {
  test('capture chip labels', () => {
    expect(productForCameraLabel('Openterface (345f:2132)')?.id).toBe('kvm-go')
    expect(productForCameraLabel('USB3 Video (534d:2109)')?.id).toBe('mini-kvm')
    expect(productForCameraLabel('Openterface (345f:2109)')).toBeUndefined()
  })
})

describe('capture device labels', () => {
  const media = (label: string) => isOpenterfaceMedia({ label } as MediaDeviceInfo)
  test('Chrome and Firefox spellings', () => {
    expect(media('USB2 Video (345f:2132)')).toBe(true)
    expect(media('USB2 Video')).toBe(true)
    expect(media('USB2 Digital Audio')).toBe(true)
    expect(media('Digital Audio Interface (USB3 Digital Audio)')).toBe(true)
    expect(media('Realtek Digital Output (Realtek USB Audio)')).toBe(false)
    expect(media('Integrated Webcam')).toBe(false)
    expect(media('Logitech USB Video Camera')).toBe(false)
  })
})

describe('Openterface_KM GET_INFO', () => {
  test('board ID in the version byte (reply captured from a KVM-Go on v0.0.6-beta.1)', () => {
    const packets = new FrameParser().push(parseHex('57 AB 00 81 08 01 00 00 06 00 00 00 00 92')!)
    expect(packets).toHaveLength(1)
    const info = parseInfo(packets[0]!.data)
    expect(info?.version).toBe('KVM-Go firmware')
    expect(info?.targetConnected).toBe(false)
  })
})
