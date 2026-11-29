import { createSharedComposable, useLocalStorage } from '@vueuse/core'
import type { ControlChip } from '~/utils/devices'

export interface ViewerSettings {
  product: 'mini-kvm' | 'kvm-go' | null
  controlChip: ControlChip | null
  videoDeviceId: string
  audioDeviceId: string
  audioEnabled: boolean
  resolution: string
  frameRate: number
  mouseMode: 'absolute' | 'relative'
  pasteDelay: number
  showAllCameras: boolean
  autoReconnect: boolean
}

const defaults: ViewerSettings = {
  product: null,
  controlChip: null,
  videoDeviceId: '',
  audioDeviceId: '',
  audioEnabled: true,
  resolution: '1920x1080',
  frameRate: 30,
  mouseMode: 'absolute',
  pasteDelay: 15,
  showAllCameras: false,
  autoReconnect: true,
}

export const useSettings = createSharedComposable(() => useLocalStorage<ViewerSettings>('openterface-viewer:settings', defaults, {
  mergeDefaults: true,
  onError: () => {},
}))
