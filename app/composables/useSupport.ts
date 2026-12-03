export function useSupport() {
  const client = import.meta.client
  const serial = client && 'serial' in navigator
  const hid = client && 'hid' in navigator
  const media = client && !!navigator.mediaDevices?.getUserMedia
  const secure = client && window.isSecureContext
  const keyboardLock = client && 'keyboard' in navigator && typeof (navigator as any).keyboard?.lock === 'function'
  const recorder = client && 'MediaRecorder' in window
  const firefox = client && navigator.userAgent.includes('Firefox/')
  return {
    serial,
    hid,
    media,
    secure,
    keyboardLock,
    recorder,
    firefox,
    control: serial && secure,
    viewOnly: media && !serial,
  }
}
