import { clock } from './common.ts'
import type { Throw } from './physics.ts'
import type { Game } from './rules.ts'
import type { Decision } from './cpu.ts'

type Waiter<T> = { resolve: (v: T) => void; reject: (e: Error) => void }
class Task<I, T> {
  private worker?: Worker
  private id = 0
  private waiting = new Map<number, Waiter<T>>()
  private url: string
  private local = false
  private disposed = false
  constructor(name: string) {
    // Both the worker and the on-demand fallback are the same ES module,
    // adjacent to main.js in either the DEV or the Pages build.
    this.url = new URL(name + (__YACHT_PUBLIC__ ? '?v=' + __REV__ : ''), import.meta.url).href
  }

  init() {
    if (this.worker || this.local || this.disposed) return
    try {
      const worker = (this.worker = new Worker(this.url, { type: 'module' }))
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker) return
        if (!data || typeof data !== 'object' || data.error || !(data.result || 'category' in data))
          return this.unavailable()
        this.waiting.get(data.id)?.resolve(data.result ?? data)
        this.waiting.delete(data.id)
      }
      worker.onerror = (e) => {
        e.preventDefault()
        if (worker === this.worker) this.unavailable()
      }
      worker.onmessageerror = () => {
        if (worker === this.worker) this.unavailable()
      }
    } catch {
      this.unavailable()
    }
  }

  private unavailable() {
    this.local = true
    this.worker?.terminate()
    this.worker = undefined
    for (const { reject } of this.waiting.values()) reject(new Error('Worker unavailable'))
    this.waiting.clear()
  }

  async run(input: I): Promise<T> {
    this.init()
    const worker = this.worker
    if (worker) {
      const id = ++this.id
      const limit = clock.setTimeout(() => {
        if (this.waiting.has(id)) this.unavailable()
      }, 3000)
      try {
        return await new Promise<T>((resolve, reject) => {
          this.waiting.set(id, { resolve, reject })
          worker.postMessage({ ...input, id })
        })
      } catch {
        if (this.worker === worker) this.unavailable()
      } finally {
        clock.clearTimeout(limit)
        this.waiting.delete(id)
      }
    }

    // A mobile browser can evict or suspend a worker without an error
    // event. Reuse the original input, never choose another seed or power.
    if (this.disposed) throw Error('Disposed')
    let timer = 0
    try {
      return await Promise.race([
        import(this.url).then((module) => module.compute(input) as Promise<T> | T),
        new Promise<never>((_, reject) => {
          timer = clock.setTimeout(() => reject(new Error('Module unavailable')), 8000)
        }),
      ])
    } catch (error) {
      // Failed imports/initializations are cached by the module loader.
      // Explicit retry should be able to recover once connectivity returns.
      const url = new URL(this.url)
      url.searchParams.set('retry', String(++this.id))
      this.url = url.href
      this.local = false
      throw error
    } finally {
      clock.clearTimeout(timer)
    }
  }

  dispose() {
    this.disposed = true
    this.unavailable()
  }
}

export const physics = new Task<{ seed: number; strength: number; count: number }, Throw>('./thrower.js')
export const cpu = new Task<{ game: Game; level: number }, Decision>('./brain.js')
