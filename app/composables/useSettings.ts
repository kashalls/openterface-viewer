import { createSharedComposable, useLocalStorage } from '@vueuse/core'

export interface ViewerSettings {
  /** Default camera for a fresh tab; each tab tracks its own choice in useSelection. */
  lastVideoDeviceId: string
  audioEnabled: boolean
  resolution: string
  frameRate: number
  mouseMode: 'absolute' | 'relative'
  pasteDelay: number
  showAllCameras: boolean
  autoReconnect: boolean
  autoOpenViewer: boolean
  /** Firefox users who chose view only over installing the WebSerial add-on. */
  serialAddonDeclined: boolean
}

const defaults: ViewerSettings = {
  lastVideoDeviceId: '',
  audioEnabled: true,
  resolution: '1920x1080',
  frameRate: 30,
  mouseMode: 'absolute',
  pasteDelay: 15,
  showAllCameras: false,
  autoReconnect: true,
  autoOpenViewer: true,
  serialAddonDeclined: false,
}

export const useSettings = createSharedComposable(() => useLocalStorage<ViewerSettings>('openterface-viewer:settings', defaults, {
  mergeDefaults: true,
  onError: () => {},
}))
