import { initPhysics, simulate } from './physics.ts'

export async function compute({ seed, count, strength }: { seed: number; count: number; strength: number }) {
  await initPhysics()
  return simulate(seed, count, strength)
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
