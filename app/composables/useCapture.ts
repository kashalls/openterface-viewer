import { computed, ref, shallowRef } from 'vue'
import { isOpenterfaceMedia } from '~/utils/devices'
import { defineSingleton } from '~/utils/singleton'

export const RESOLUTIONS = [
  '3840x2160', '2560x1440', '1920x1080', '1600x1200', '1360x768', '1280x1024',
  '1280x960', '1280x720', '1024x768', '800x600', '720x576', '720x480', '640x480',
]

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
}

function describeMediaError(error: unknown): string {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError': return 'Camera access was blocked. Allow it from the address bar and try again.'
      case 'NotFoundError': return 'No capture device was found. Check that the Openterface is plugged in.'
      case 'NotReadableError': return 'The capture device is busy. Close other apps (including the official app) that use it.'
      case 'OverconstrainedError': return 'The capture device does not support the requested resolution.'
    }
    return error.message
  }
  return String(error)
}

export const useCapture = defineSingleton(() => {
  const settings = useSettings()

  const stream = shallowRef<MediaStream | null>(null)
  const videoDevices = ref<MediaDeviceInfo[]>([])
  const audioDevices = ref<MediaDeviceInfo[]>([])
  const permission = ref<'unknown' | 'granted' | 'denied'>('unknown')
  const error = ref<string | null>(null)
  const starting = ref(false)
  const trackSettings = ref<MediaTrackSettings | null>(null)
  const maxResolution = ref<{ width: number, height: number } | null>(null)
  const recorder = shallowRef<MediaRecorder | null>(null)
  const recordingSince = ref<number | null>(null)

  const active = computed(() => !!stream.value?.getVideoTracks().some(t => t.readyState === 'live'))
  const hasAudio = computed(() => !!stream.value?.getAudioTracks().length)

  const cameras = computed(() => settings.value.showAllCameras
    ? videoDevices.value
    : videoDevices.value.filter(isOpenterfaceMedia))

  const resolutions = computed(() => {
    const max = maxResolution.value
    if (!max) return RESOLUTIONS
    return RESOLUTIONS.filter((r) => {
      const [w, h] = r.split('x').map(Number) as [number, number]
      return w <= max.width && h <= max.height
    })
  })

  async function refreshDevices() {
    const all = await navigator.mediaDevices.enumerateDevices()
    videoDevices.value = all.filter(d => d.kind === 'videoinput' && d.deviceId)
    audioDevices.value = all.filter(d => d.kind === 'audioinput' && d.deviceId)
    if (videoDevices.value.some(d => d.label)) permission.value = 'granted'

    const known = cameras.value.find(d => d.deviceId === settings.value.videoDeviceId)
    if (!known) settings.value.videoDeviceId = cameras.value[0]?.deviceId ?? ''
    const knownAudio = audioDevices.value.find(d => d.deviceId === settings.value.audioDeviceId)
    if (!knownAudio) settings.value.audioDeviceId = audioDevices.value.find(isOpenterfaceMedia)?.deviceId ?? ''
  }

  /** Device labels stay hidden until the page has been granted camera access once. */
  async function requestAccess() {
    error.value = null
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ video: true })
      probe.getTracks().forEach(t => t.stop())
      permission.value = 'granted'
      await refreshDevices()
      return true
    }
    catch (e) {
      permission.value = e instanceof DOMException && e.name === 'NotAllowedError' ? 'denied' : permission.value
      error.value = describeMediaError(e)
      return false
    }
  }

  function videoConstraints(): MediaTrackConstraints {
    const [width, height] = settings.value.resolution.split('x').map(Number)
    return {
      deviceId: settings.value.videoDeviceId ? { exact: settings.value.videoDeviceId } : undefined,
      width: { ideal: width },
      height: { ideal: height },
      frameRate: { ideal: settings.value.frameRate },
    }
  }

  async function start() {
    if (starting.value) return false
    starting.value = true
    error.value = null
    stop()
    try {
      const video = await navigator.mediaDevices.getUserMedia({ video: videoConstraints() })
      const next = new MediaStream(video.getVideoTracks())
      if (settings.value.audioEnabled && settings.value.audioDeviceId) {
        try {
          const audio = await navigator.mediaDevices.getUserMedia({
            audio: {
              deviceId: { exact: settings.value.audioDeviceId },
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          })
          audio.getAudioTracks().forEach(t => next.addTrack(t))
        }
        catch {
          // Audio is optional; a missing or busy microphone must not block the picture.
        }
      }
      const track = next.getVideoTracks()[0]!
      track.addEventListener('ended', () => {
        if (stream.value === next) {
          error.value = 'The capture device stopped. It may have been unplugged.'
          stop()
        }
      })
      stream.value = next
      readTrack(track)
      permission.value = 'granted'
      await refreshDevices()
      return true
    }
    catch (e) {
      error.value = describeMediaError(e)
      return false
    }
    finally {
      starting.value = false
    }
  }

  function readTrack(track: MediaStreamTrack) {
    trackSettings.value = track.getSettings()
    const caps = track.getCapabilities?.()
    maxResolution.value = caps?.width?.max && caps?.height?.max
      ? { width: caps.width.max, height: caps.height.max }
      : null
  }

  async function applyFormat() {
    const track = stream.value?.getVideoTracks()[0]
    if (!track) return
    const { deviceId: _, ...format } = videoConstraints()
    try {
      await track.applyConstraints(format)
      readTrack(track)
    }
    catch (e) {
      error.value = describeMediaError(e)
    }
  }

  function stop() {
    stopRecording()
    stream.value?.getTracks().forEach(t => t.stop())
    stream.value = null
    trackSettings.value = null
  }

  async function screenshot(video: HTMLVideoElement) {
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Could not encode the screenshot')
    download(blob, `openterface-${stamp()}.png`)
  }

  function startRecording() {
    if (!stream.value || recorder.value) return
    const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
      .find(t => MediaRecorder.isTypeSupported(t))
    const rec = new MediaRecorder(stream.value, type ? { mimeType: type } : undefined)
    const chunks: Blob[] = []
    rec.addEventListener('dataavailable', e => e.data.size && chunks.push(e.data))
    rec.addEventListener('stop', () => {
      const mime = rec.mimeType || 'video/webm'
      download(new Blob(chunks, { type: mime }), `openterface-${stamp()}.${mime.includes('mp4') ? 'mp4' : 'webm'}`)
      recorder.value = null
      recordingSince.value = null
    })
    rec.start(1000)
    recorder.value = rec
    recordingSince.value = Date.now()
  }

  function stopRecording() {
    if (recorder.value?.state === 'recording') recorder.value.stop()
  }

  if (import.meta.client && navigator.mediaDevices) {
    navigator.mediaDevices.addEventListener('devicechange', () => void refreshDevices())
  }

  return {
    stream,
    active,
    hasAudio,
    starting,
    error,
    permission,
    cameras,
    videoDevices,
    audioDevices,
    resolutions,
    trackSettings,
    recorder,
    recordingSince,
    refreshDevices,
    requestAccess,
    start,
    stop,
    applyFormat,
    screenshot,
    startRecording,
    stopRecording,
  }
})
