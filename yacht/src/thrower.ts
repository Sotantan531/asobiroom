import { initPhysics, simulate, type ThrowInput } from './physics.ts'

export async function compute({ seed, count, strength, version }: ThrowInput) {
  await initPhysics()
  // A cached public page may fetch this module after the Pages update.
  // Before versioned throws, every public ticket used solver 1.
  return simulate(seed, count, strength, true, __YACHT_PUBLIC__ && version === undefined ? 1 : version)
}

if (typeof document === 'undefined') {
  // Warm up in the worker. A failed initialization is reported by compute
  // on the first request and cannot leave a rejected promise unobserved.
  void initPhysics().catch(() => {})
  self.onmessage = async ({ data }) => {
    const { id } = data
    try {
      self.postMessage({ id, result: await compute(data) })
    } catch {
      self.postMessage({ id, error: true })
    }
  }
}
