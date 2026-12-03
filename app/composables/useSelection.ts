import { createSharedComposable, useSessionStorage } from '@vueuse/core'

export interface DeviceSelection {
  videoDeviceId: string
  audioDeviceId: string
}

/**
 * Per tab, so each tab can drive a different Openterface. localStorage would sync the choice
 * across tabs and make every tab follow the last one changed.
 */
export const useSelection = createSharedComposable(() => useSessionStorage<DeviceSelection>('openterface-viewer:selection', {
  videoDeviceId: '',
  audioDeviceId: '',
}, { mergeDefaults: true, onError: () => {} }))
