import { decide } from './cpu.ts'
import type { Game } from './rules.ts'

export function compute({ game, level }: { game: Game; level: number }) {
  return decide(game, level)
}

if (typeof document === 'undefined') {
  self.onmessage = ({ data }) => {
    self.postMessage({ id: data.id, ...compute(data) })
  }
}
