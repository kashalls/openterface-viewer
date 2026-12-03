import { effectScope } from 'vue'

/**
 * Hardware sessions (open serial ports, camera streams) must outlive the component that started
 * them, so unlike createSharedComposable this never disposes when subscribers unmount.
 */
export function defineSingleton<T>(factory: () => T): () => T {
  let instance: T | undefined
  return () => {
    if (instance === undefined) instance = effectScope(true).run(factory)!
    return instance
  }
}
