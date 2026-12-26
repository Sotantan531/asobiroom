/** Simulation randomness is independent of rendering, sound and clock speed. */
export interface Stream {
  seed: number;
}
export function sample(s: Stream): number {
  let word = (s.seed = (s.seed + 0x6d2b79f5) >>> 0);
  word = Math.imul(word ^ (word >>> 15), word | 1);
  word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
  return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
}
export function integer(s: Stream, n: number) {
  return Math.floor(sample(s) * n);
}
export function pick<T>(s: Stream, values: readonly T[]): T {
  if (!values.length) throw Error('Empty pool');
  return values[integer(s, values.length)];
}
export function shuffle<T>(s: Stream, src: readonly T[]): T[] {
  const copy = [...src];
  for (let i = copy.length - 1; i > 0; i--) {
    const k = integer(s, i + 1);
    [copy[i], copy[k]] = [copy[k], copy[i]];
  }
  return copy;
}
export const seats = [0, 1, 2, 3] as const;
export const cap = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
