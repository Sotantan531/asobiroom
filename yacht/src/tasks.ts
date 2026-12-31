import { clock } from './common.ts'
import type { Throw, ThrowInput } from './physics.ts'
import type { Game } from './rules.ts'
import type { Decision } from './cpu.ts'

type Waiter<T> = { resolve: (v: T) => void; reject: (e: Error) => void }
class Task<I, T> {
  private worker?: Worker
  private id = 0
  private waiting = new Map<number, Waiter<T>>()
  private url: string
  private accepts?: (input: I, output: T) => boolean
  private local = false
  private disposed = false
  constructor(name: string, accepts?: (input: I, output: T) => boolean) {
    // Both the worker and the on-demand fallback are the same ES module,
    // adjacent to main.js in either the DEV or the Pages build.
    this.url = new URL(name + (__YACHT_PUBLIC__ ? '?v=' + __REV__ : ''), import.meta.url).href
    this.accepts = accepts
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

  private freshUrl() {
    const url = new URL(this.url)
    url.searchParams.set('retry', String(++this.id))
    this.url = url.href
    this.local = false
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
        const result = await new Promise<T>((resolve, reject) => {
          this.waiting.set(id, { resolve, reject })
          worker.postMessage({ ...input, id })
        })
        if (!this.accepts || this.accepts(input, result)) return result
        // During a Pages update a stale worker may still use the previous
        // physics. Never commit its result to a different ticket.
        this.unavailable()
        this.freshUrl()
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
      const result = await Promise.race([
        import(this.url).then((module) => module.compute(input) as Promise<T> | T),
        new Promise<never>((_, reject) => {
          timer = clock.setTimeout(() => reject(new Error('Module unavailable')), 8000)
        }),
      ])
      if (this.accepts && !this.accepts(input, result)) throw Error('Module version mismatch')
      return result
    } catch (error) {
      // Failed imports/initializations are cached by the module loader.
      // Explicit retry should be able to recover once connectivity returns.
      this.freshUrl()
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

export const physics = new Task<ThrowInput, Throw>(
  './thrower.js',
  (input, shot) => shot.version === input.version,
)
export const cpu = new Task<{ game: Game; level: number }, Decision>('./brain.js')
