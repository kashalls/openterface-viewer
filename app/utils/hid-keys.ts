// KeyboardEvent.code -> USB HID usage (Keyboard/Keypad page 0x07).
// Using `code` (physical key) instead of `key` means the target's own layout decides the character.
export const HID_USAGE: Record<string, number> = {
  KeyA: 0x04, KeyB: 0x05, KeyC: 0x06, KeyD: 0x07, KeyE: 0x08, KeyF: 0x09, KeyG: 0x0A,
  KeyH: 0x0B, KeyI: 0x0C, KeyJ: 0x0D, KeyK: 0x0E, KeyL: 0x0F, KeyM: 0x10, KeyN: 0x11,
  KeyO: 0x12, KeyP: 0x13, KeyQ: 0x14, KeyR: 0x15, KeyS: 0x16, KeyT: 0x17, KeyU: 0x18,
  KeyV: 0x19, KeyW: 0x1A, KeyX: 0x1B, KeyY: 0x1C, KeyZ: 0x1D,
  Digit1: 0x1E, Digit2: 0x1F, Digit3: 0x20, Digit4: 0x21, Digit5: 0x22,
  Digit6: 0x23, Digit7: 0x24, Digit8: 0x25, Digit9: 0x26, Digit0: 0x27,
  Enter: 0x28, Escape: 0x29, Backspace: 0x2A, Tab: 0x2B, Space: 0x2C,
  Minus: 0x2D, Equal: 0x2E, BracketLeft: 0x2F, BracketRight: 0x30, Backslash: 0x31,
  IntlHash: 0x32, Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36,
  Period: 0x37, Slash: 0x38, CapsLock: 0x39,
  F1: 0x3A, F2: 0x3B, F3: 0x3C, F4: 0x3D, F5: 0x3E, F6: 0x3F,
  F7: 0x40, F8: 0x41, F9: 0x42, F10: 0x43, F11: 0x44, F12: 0x45,
  PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48, Insert: 0x49, Home: 0x4A,
  PageUp: 0x4B, Delete: 0x4C, End: 0x4D, PageDown: 0x4E,
  ArrowRight: 0x4F, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
  NumLock: 0x53, NumpadDivide: 0x54, NumpadMultiply: 0x55, NumpadSubtract: 0x56,
  NumpadAdd: 0x57, NumpadEnter: 0x58,
  Numpad1: 0x59, Numpad2: 0x5A, Numpad3: 0x5B, Numpad4: 0x5C, Numpad5: 0x5D,
  Numpad6: 0x5E, Numpad7: 0x5F, Numpad8: 0x60, Numpad9: 0x61, Numpad0: 0x62,
  NumpadDecimal: 0x63, IntlBackslash: 0x64, ContextMenu: 0x65, NumpadEqual: 0x67,
  F13: 0x68, F14: 0x69, F15: 0x6A, F16: 0x6B, F17: 0x6C, F18: 0x6D,
  F19: 0x6E, F20: 0x6F, F21: 0x70, F22: 0x71, F23: 0x72, F24: 0x73,
  NumpadComma: 0x85, IntlRo: 0x87, KanaMode: 0x88, IntlYen: 0x89, Convert: 0x8A,
  NonConvert: 0x8B, Lang1: 0x90, Lang2: 0x91,
}

export const MODIFIER_BITS: Record<string, number> = {
  ControlLeft: 0x01,
  ShiftLeft: 0x02,
  AltLeft: 0x04,
  MetaLeft: 0x08,
  OSLeft: 0x08,
  ControlRight: 0x10,
  ShiftRight: 0x20,
  AltRight: 0x40,
  MetaRight: 0x80,
  OSRight: 0x80,
}

export const Mod = {
  Ctrl: 0x01,
  Shift: 0x02,
  Alt: 0x04,
  Meta: 0x08,
  AltGr: 0x40,
} as const

export interface KeyStroke {
  modifiers: number
  key: number
}

// US layout: what the target must receive to produce each printable character.
const SHIFTED: Record<string, string> = {
  '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0',
  '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': '\'', '~': '`', '<': ',', '>': '.', '?': '/',
}

const PLAIN: Record<string, number> = {
  '-': 0x2D, '=': 0x2E, '[': 0x2F, ']': 0x30, '\\': 0x31, ';': 0x33, '\'': 0x34,
  '`': 0x35, ',': 0x36, '.': 0x37, '/': 0x38, ' ': 0x2C, '\n': 0x28, '\t': 0x2B,
}

export function charToStroke(char: string): KeyStroke | null {
  if (char >= 'a' && char <= 'z') return { modifiers: 0, key: 0x04 + char.charCodeAt(0) - 97 }
  if (char >= 'A' && char <= 'Z') return { modifiers: Mod.Shift, key: 0x04 + char.charCodeAt(0) - 65 }
  if (char >= '1' && char <= '9') return { modifiers: 0, key: 0x1E + char.charCodeAt(0) - 49 }
  if (char === '0') return { modifiers: 0, key: 0x27 }
  if (char in PLAIN) return { modifiers: 0, key: PLAIN[char]! }
  const base = SHIFTED[char]
  if (base) {
    const stroke = charToStroke(base)
    return stroke ? { modifiers: Mod.Shift, key: stroke.key } : null
  }
  return null
}

export interface Shortcut {
  id: string
  label: string
  kbds: string[]
  strokes: KeyStroke[]
  group: string
}

const k = (name: keyof typeof HID_USAGE) => HID_USAGE[name]!

export const SHORTCUTS: Shortcut[] = [
  { id: 'cad', group: 'System', label: 'Ctrl + Alt + Delete', kbds: ['ctrl', 'alt', 'delete'], strokes: [{ modifiers: Mod.Ctrl | Mod.Alt, key: k('Delete') }] },
  { id: 'cse', group: 'System', label: 'Task manager', kbds: ['ctrl', 'shift', 'escape'], strokes: [{ modifiers: Mod.Ctrl | Mod.Shift, key: k('Escape') }] },
  { id: 'win', group: 'System', label: 'Windows / Super', kbds: ['meta'], strokes: [{ modifiers: Mod.Meta, key: 0 }] },
  { id: 'winl', group: 'System', label: 'Lock screen', kbds: ['meta', 'L'], strokes: [{ modifiers: Mod.Meta, key: k('KeyL') }] },
  { id: 'alttab', group: 'System', label: 'Switch window', kbds: ['alt', 'tab'], strokes: [{ modifiers: Mod.Alt, key: k('Tab') }] },
  { id: 'altf4', group: 'System', label: 'Close window', kbds: ['alt', 'F4'], strokes: [{ modifiers: Mod.Alt, key: k('F4') }] },
  { id: 'prtsc', group: 'System', label: 'Print screen', kbds: ['PrtSc'], strokes: [{ modifiers: 0, key: k('PrintScreen') }] },
  { id: 'esc', group: 'System', label: 'Escape', kbds: ['escape'], strokes: [{ modifiers: 0, key: k('Escape') }] },
  ...Array.from({ length: 7 }, (_, i) => ({
    id: `tty${i + 1}`,
    group: 'Linux console',
    label: `Switch to TTY ${i + 1}`,
    kbds: ['ctrl', 'alt', `F${i + 1}`],
    strokes: [{ modifiers: Mod.Ctrl | Mod.Alt, key: k(`F${i + 1}`) }],
  })),
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `f${i + 1}`,
    group: 'Function keys',
    label: `F${i + 1}`,
    kbds: [`F${i + 1}`],
    strokes: [{ modifiers: 0, key: k(`F${i + 1}`) }],
  })),
  { id: 'bios-del', group: 'BIOS / boot', label: 'Delete (BIOS setup)', kbds: ['delete'], strokes: [{ modifiers: 0, key: k('Delete') }] },
  { id: 'bios-f2', group: 'BIOS / boot', label: 'F2 (BIOS setup)', kbds: ['F2'], strokes: [{ modifiers: 0, key: k('F2') }] },
  { id: 'bios-f12', group: 'BIOS / boot', label: 'F12 (boot menu)', kbds: ['F12'], strokes: [{ modifiers: 0, key: k('F12') }] },
]
