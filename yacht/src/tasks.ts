import type { Throw } from './physics.ts'
import type { Game } from './rules.ts'
import type { Decision } from './cpu.ts'
class Task<T> {
  worker?: Worker
  private id = 0
  private waiting = new Map<number, (v: T) => void>()
  private url: string
  constructor(url: string) {
    this.url = url
  }
  init() {
    if (this.worker) return
    this.worker = new Worker(this.url, { type: 'module' })
    this.worker.onmessage = ({ data }) => {
      if (data.error) return this.fail()
      this.waiting.get(data.id)?.(data.result ?? data)
      this.waiting.delete(data.id)
    }
    this.worker.onerror = () => this.fail()
  }
  fail() {
    this.dispose()
    document.dispatchEvent(new Event('yacht:failed'))
  }
  run(input: object) {
    this.init()
    return new Promise<T>((resolve) => {
      const id = ++this.id
      this.waiting.set(id, resolve)
      this.worker!.postMessage({ ...input, id })
    })
  }
  dispose() {
    this.worker?.terminate()
    this.worker = undefined
    this.waiting.clear()
  }
}
export const physics = new Task<Throw>(
  __YACHT_PUBLIC__ ? './compiled/thrower.js?v=' + __REV__ : './thrower.js',
)
export const cpu = new Task<Decision>(__YACHT_PUBLIC__ ? './compiled/brain.js?v=' + __REV__ : './brain.js')
