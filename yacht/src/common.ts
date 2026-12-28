export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const button = (id: string) => el<HTMLButtonElement>(id)
export const esc = (v: string) =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const room = (window as any).AsobiRoom as {
  clock: typeof window & { paused: boolean }
  resume(): void
  pause(): boolean
  connect(options: object): void
  levels: Record<string, number>
  setVolume(k: string, v: number | boolean): void
  output(c: AudioContext, b: string): AudioNode
}
export const clock = room.clock
export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
let timer = 0
export function toast(message: string, duration = 2100) {
  el('toast').textContent = message
  el('toast').hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => (el('toast').hidden = true), duration)
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    toast('ブラウザの保存領域を確認してください')
  }
}
export const key = 'asobiroom.dev.yacht.v1.'
export const profile = () =>
  String(
    read('asobiroom.dev.profile.v2', { name: '' }).name ||
      read('asobiroom-player-v1', { name: '' }).name ||
      'プレイヤー',
  )
    .trim()
    .slice(0, 14) || 'プレイヤー'
export const prefs = {
  quality: 'auto' as 'auto' | 'ultra' | 'high' | 'standard' | 'low',
  speed: 1,
  haptic: true,
  share: false,
  reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
  ...read(key + 'settings', {}),
}
export const update = () => save(key + 'settings', prefs)
export function track(action: 'start' | 'clear') {
  ;(window as any).devArcade?.record('yacht', action)
  if (action === 'start') {
    const k = 'asobiroom.library.dev.recent.v1'
    save(k, { ...read(k, {}), yacht: Date.now() })
  }
}
