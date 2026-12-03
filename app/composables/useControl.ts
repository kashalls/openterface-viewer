/// <reference types="w3c-web-serial" />
import { computed, ref, shallowRef } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import {
  CMD_NAMES, Cmd, ERROR_BIT, FrameParser, Frames, RESPONSE_BIT, STATUS_MESSAGES,
  parseInfo, parseParaConfig, toHex,
} from '~/utils/ch9329'
import type { ChipInfo, Packet, ParaConfig } from '~/utils/ch9329'
import { BAUD_CANDIDATES, SERIAL_IDS, controlChipFor } from '~/utils/devices'
import type { ControlChip } from '~/utils/devices'
import { defineSingleton } from '~/utils/singleton'

export type ControlStatus = 'idle' | 'connecting' | 'connected' | 'unresponsive'

export type LogKind = 'keyboard' | 'media' | 'mouse-abs' | 'mouse-rel' | 'info' | 'usb' | 'config' | 'other'

export interface LogEntry {
  id: number
  time: number
  dir: 'tx' | 'rx'
  kind: LogKind
  label: string
  hex: string
  error?: string
}

const LOG_LIMIT = 800
const RESPONSE_TIMEOUT = 400

function kindOf(cmd: number): LogKind {
  switch (cmd & 0x3F) {
    case Cmd.KeyboardGeneral: return 'keyboard'
    case Cmd.KeyboardMedia: return 'media'
    case Cmd.MouseAbsolute: return 'mouse-abs'
    case Cmd.MouseRelative: return 'mouse-rel'
    case Cmd.GetInfo: return 'info'
    case Cmd.UsbSwitch: return 'usb'
    case Cmd.GetParaCfg:
    case Cmd.SetParaCfg:
    case Cmd.SetDefaultCfg:
    case Cmd.Reset: return 'config'
    default: return 'other'
  }
}

/** The Firefox WebSerial add-on may not report USB IDs, so a port without them could still be the controller. */
function isCandidate(port: SerialPort) {
  const info = port.getInfo()
  return info.usbVendorId === undefined || !!controlChipFor(info)
}

export const useControl = defineSingleton(() => {
  const settings = useSettings()
  const port = shallowRef<SerialPort | null>(null)
  const status = ref<ControlStatus>('idle')
  const chip = ref<ControlChip | null>(null)
  const baudRate = ref<number | null>(null)
  const info = ref<ChipInfo | null>(null)
  const config = ref<ParaConfig | null>(null)
  const usbToTarget = ref<boolean | null>(null)
  const lastError = ref<string | null>(null)
  const stats = ref({ tx: 0, rx: 0, errors: 0 })
  const grantedCount = ref(0)
  /** The port this tab lost to an unplug; only that one is reclaimed automatically when it returns. */
  let lostPort: SerialPort | null = null

  const log = shallowRef<LogEntry[]>([])
  const logEnabled = ref(false)
  let logId = 0

  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  let writer: WritableStreamDefaultWriter<Uint8Array> | null = null
  let readLoop: Promise<void> | null = null
  const parser = new FrameParser()
  const waiters = new Map<number, Array<(p: Packet) => void>>()

  // Outgoing frames are drained one at a time; pointer moves are coalesced so a slow
  // 9600 baud link never builds up a backlog of stale positions.
  const queue: Uint8Array[] = []
  let pendingMove: Uint8Array | null = null
  let pumping = false

  const connected = computed(() => status.value === 'connected')

  function record(dir: LogEntry['dir'], frame: Uint8Array, error?: string) {
    if (!logEnabled.value) return
    const cmd = frame[3] ?? 0
    const base = cmd & 0x3F
    const entry: LogEntry = {
      id: ++logId,
      time: performance.timeOrigin + performance.now(),
      dir,
      kind: kindOf(cmd),
      label: CMD_NAMES[base] ?? `0x${cmd.toString(16).padStart(2, '0')}`,
      hex: toHex(frame),
      error,
    }
    const next = log.value.length >= LOG_LIMIT ? log.value.slice(-LOG_LIMIT + 1) : log.value.slice()
    next.push(entry)
    log.value = next
  }

  function clearLog() {
    log.value = []
  }

  function handlePacket(packet: Packet) {
    stats.value.rx++
    const isError = (packet.cmd & 0xC0) === (RESPONSE_BIT | ERROR_BIT)
    const statusByte = packet.data[0] ?? 0
    const error = isError ? STATUS_MESSAGES[statusByte] ?? `Error 0x${statusByte.toString(16)}` : undefined
    if (isError) stats.value.errors++
    record('rx', packet.raw, error)

    switch (packet.cmd) {
      case Cmd.GetInfo | RESPONSE_BIT:
        info.value = parseInfo(packet.data)
        break
      case Cmd.GetParaCfg | RESPONSE_BIT:
        config.value = parseParaConfig(packet.data)
        break
      case Cmd.UsbSwitch | RESPONSE_BIT:
        if (packet.data.length === 1 && statusByte <= 1) usbToTarget.value = statusByte === 1
        break
    }

    const pending = waiters.get(packet.cmd & ~ERROR_BIT)
    if (pending?.length) {
      waiters.delete(packet.cmd & ~ERROR_BIT)
      pending.forEach(resolve => resolve(packet))
    }
  }

  async function startReading(target: SerialPort) {
    while (target.readable && port.value === target) {
      reader = target.readable.getReader()
      try {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          if (value) parser.push(value).forEach(handlePacket)
        }
      }
      catch {
        // Framing/parity errors are recoverable: the outer loop re-acquires a reader.
      }
      finally {
        reader.releaseLock()
        reader = null
      }
    }
  }

  async function pump() {
    if (pumping) return
    pumping = true
    try {
      while (writer && (queue.length || pendingMove)) {
        const frame = queue.shift() ?? pendingMove!
        if (frame === pendingMove) pendingMove = null
        await writer.write(frame)
        stats.value.tx++
        record('tx', frame)
      }
    }
    catch (error) {
      lastError.value = error instanceof Error ? error.message : String(error)
    }
    finally {
      pumping = false
    }
  }

  function send(frame: Uint8Array) {
    if (!writer) return
    if (pendingMove) {
      queue.push(pendingMove)
      pendingMove = null
    }
    queue.push(frame)
    void pump()
  }

  function sendMove(frame: Uint8Array) {
    if (!writer) return
    pendingMove = frame
    void pump()
  }

  function request(frame: Uint8Array, timeout = RESPONSE_TIMEOUT): Promise<Packet | null> {
    const expect = (frame[3]! | RESPONSE_BIT)
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const list = waiters.get(expect)
        if (list) waiters.set(expect, list.filter(fn => fn !== done))
        resolve(null)
      }, timeout)
      const done = (packet: Packet) => {
        clearTimeout(timer)
        resolve(packet)
      }
      waiters.set(expect, [...(waiters.get(expect) ?? []), done])
      send(frame)
    })
  }

  async function closePort() {
    const target = port.value
    port.value = null
    queue.length = 0
    pendingMove = null
    try { await reader?.cancel() } catch {}
    try { await readLoop } catch {}
    try { writer?.releaseLock() } catch {}
    writer = null
    readLoop = null
    parser.reset()
    try { await target?.close() } catch {}
  }

  async function openAt(target: SerialPort, baud: number) {
    await target.open({ baudRate: baud, bufferSize: 4096 })
    // Matches Openterface_QT: DTR restarts the switchable USB port and asserted RTS holds the chip in
    // reset. The initial line state is up to the browser or polyfill, so set both explicitly.
    try {
      await target.setSignals({ dataTerminalReady: false, requestToSend: false })
    }
    catch {}
    port.value = target
    writer = target.writable!.getWriter()
    readLoop = startReading(target)
  }

  async function connect(target: SerialPort) {
    if (status.value === 'connecting') return
    await disconnect()
    lostPort = null
    status.value = 'connecting'
    lastError.value = null
    chip.value = controlChipFor(target.getInfo()) ?? 'CH9329'
    const candidates = BAUD_CANDIDATES[chip.value]
    try {
      for (const baud of candidates) {
        await openAt(target, baud)
        const reply = await request(Frames.getInfo(), 600)
        if (reply) {
          baudRate.value = baud
          status.value = 'connected'
          await afterConnect()
          return true
        }
        await closePort()
      }
      // Nothing answered: stay open at the default rate so input still flows if the chip is merely silent.
      await openAt(target, candidates[0]!)
      baudRate.value = candidates[0]!
      status.value = 'unresponsive'
      lastError.value = 'The controller is not answering status queries. Keyboard and mouse input is still sent and may work; lock key lights, target detection and the USB switch state are unavailable. Updating the controller firmware can fix this.'
      return true
    }
    catch (error) {
      await closePort()
      status.value = 'idle'
      lastError.value = error instanceof Error ? error.message : String(error)
      return false
    }
  }

  async function afterConnect() {
    await request(Frames.getParaCfg())
    if (chip.value === 'CH32V208') await request(Frames.usbSwitch(3))
  }

  async function disconnect() {
    if (!port.value) {
      status.value = 'idle'
      return
    }
    releaseAll()
    await closePort()
    status.value = 'idle'
    info.value = null
    config.value = null
    usbToTarget.value = null
    baudRate.value = null
  }

  /** Never leave keys held down on the target. */
  function releaseAll() {
    if (!writer) return
    send(Frames.keyboard(0, []))
  }

  async function requestPort(preferred?: ControlChip | null) {
    const filters = preferred
      ? [SERIAL_IDS[preferred]]
      : Object.values(SERIAL_IDS)
    const target = await navigator.serial.requestPort({ filters })
    grantedCount.value = (await grantedPorts()).length
    return connect(target)
  }

  async function grantedPorts() {
    if (!('serial' in navigator)) return []
    const ports = await navigator.serial.getPorts()
    return ports.filter(isCandidate)
  }

  /**
   * Web Serial exposes only VID:PID, so two identical units cannot be told apart. Connect on
   * its own only when the choice is unambiguous; otherwise the user picks in the browser's chooser.
   */
  async function autoConnect(preferred?: ControlChip | null) {
    const all = await grantedPorts()
    const matching = preferred ? all.filter(p => [preferred, null].includes(controlChipFor(p.getInfo()))) : all
    grantedCount.value = all.length
    if (matching.length !== 1) return false
    return connect(matching[0]!)
  }

  async function forget() {
    const target = port.value
    await disconnect()
    const ports = target ? [target] : await grantedPorts()
    for (const p of ports) await p.forget?.()
  }

  async function setUsbTarget(toTarget: boolean) {
    const reply = await request(Frames.usbSwitch(toTarget ? 1 : 0))
    if (reply) await request(Frames.usbSwitch(3))
    return reply !== null
  }

  async function resetChip() {
    return (await request(Frames.reset(), 1000)) !== null
  }

  async function factoryReset() {
    const reply = await request(Frames.factoryReset(), 1000)
    if (reply && port.value) {
      // Factory defaults return the CH9329 to 9600 baud, so detection must run again.
      const target = port.value
      await connect(target)
    }
    return reply !== null
  }

  useIntervalFn(() => {
    if (!writer) return
    if (status.value === 'unresponsive') {
      void request(Frames.getInfo()).then((reply) => {
        if (reply) status.value = 'connected'
      })
      return
    }
    send(Frames.getInfo())
  }, 1000)

  useIntervalFn(() => {
    if (writer && chip.value === 'CH32V208' && connected.value) send(Frames.usbSwitch(3))
  }, 2000)

  if (import.meta.client && 'serial' in navigator) {
    navigator.serial.addEventListener('disconnect', (event) => {
      if (event.target === port.value) {
        lostPort = port.value
        void closePort().then(() => {
          status.value = 'idle'
          info.value = null
          lastError.value = 'The control cable was unplugged. It will reconnect when it comes back.'
        })
      }
    })
    navigator.serial.addEventListener('connect', async (event) => {
      const target = event.target as SerialPort
      if (port.value || !settings.value.autoReconnect || !isCandidate(target)) return
      const ports = await grantedPorts()
      grantedCount.value = ports.length
      if (target === lostPort || (ports.length === 1 && !lostPort)) void connect(target)
    })
  }

  return {
    port,
    status,
    connected,
    chip,
    baudRate,
    info,
    config,
    usbToTarget,
    lastError,
    stats,
    log,
    logEnabled,
    clearLog,
    send,
    sendMove,
    request,
    connect,
    disconnect,
    requestPort,
    autoConnect,
    grantedPorts,
    grantedCount,
    forget,
    releaseAll,
    setUsbTarget,
    resetChip,
    factoryReset,
  }
})
