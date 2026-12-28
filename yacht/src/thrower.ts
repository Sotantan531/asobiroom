import { initPhysics, simulate } from './physics.ts'
const ready = initPhysics()
self.onmessage = async ({ data: { seed, count, strength, id } }) => {
  try {
    await ready
    self.postMessage({ id, result: simulate(seed, count, strength) })
  } catch {
    self.postMessage({ id, error: true })
  }
}
