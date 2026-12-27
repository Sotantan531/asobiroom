// Time values are monotonic milliseconds on the same pause-adjusted clock.
export class Round {
  constructor(start, answers) {
    this.start = start
    this.acceptFrom = start
    this.end = start + 16000
    this.answers = answers
    this.shot = null
    this.done = false
  }
  fire(at, word) {
    if (this.done || !word || at < this.acceptFrom || at >= this.end || this.shot) return false
    this.shot = { word, at, impact: at + 500 }
    return true
  }
  advance(now) {
    if (this.done) return []
    let events = []
    if (this.shot) {
      if (now < this.shot.impact) return events
      const { word, impact, at } = this.shot
      this.shot = null
      if (this.answers.includes(word)) {
        this.done = true
        return [{ type: 'right', at: impact, late: this.end - at <= 1000 }]
      }
      this.acceptFrom = impact
      events.push({ type: 'wrong', at: impact, word })
    }
    if (now >= this.end) {
      this.done = true
      events.push({ type: 'hit', at: Math.max(this.end, events[0]?.at || 0) })
    }
    return events
  }
}
export const rows = [
  'ゃぁわらやまはなたさかあ',
  'ゅぃ り みひにちしきい',
  'ょぅをるゆむふぬつすくう',
  'っぇ れ めへねてせけえ',
  ' ぉんろよもほのとそこお',
]
export function mark(s, k) {
  const c = (s.slice(-1) + (k === '゛' ? '\u3099' : '\u309a')).normalize('NFC')
  return s && c.length === 1 ? s.slice(0, -1) + c : s
}
const table = {
  shi: 'し',
  chi: 'ち',
  tsu: 'つ',
  fu: 'ふ',
  ji: 'じ',
  nn: 'ん',
  xtsu: 'っ',
  ltsu: 'っ',
  vu: 'ゔ',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  wa: 'わ',
  wo: 'を',
  wi: 'うぃ',
  we: 'うぇ',
}
for (const [key, row] of Object.entries({
  '': 'あいうえお',
  k: 'かきくけこ',
  s: 'さしすせそ',
  t: 'たちつてと',
  n: 'なにぬねの',
  h: 'はひふへほ',
  m: 'まみむめも',
  r: 'らりるれろ',
  g: 'がぎぐげご',
  z: 'ざじずぜぞ',
  d: 'だぢづでど',
  b: 'ばびぶべぼ',
  p: 'ぱぴぷぺぽ',
  x: 'ぁぃぅぇぉ',
  l: 'ぁぃぅぇぉ',
})) {
  Array.from(row).forEach((v, i) => (table[key + 'aiueo'[i]] = v))
  if (key)
    Array.from('ゃゅょ').forEach(
      (v, i) => (table[key + 'y' + 'auo'[i]] = (key === 'x' || key === 'l' ? '' : row[1]) + v),
    )
}
for (const [prefix, c] of Object.entries({ sh: 'し', ch: 'ち', j: 'じ', f: 'ふ' }))
  Array.from(prefix === 'f' ? 'ぁぃぅぇぉ' : 'ゃぃゅぇょ').forEach(
    (v, i) => (table[prefix + 'aiueo'[i]] ??= c + v),
  )
table.jyu = 'じゅ'
table.jya = 'じゃ'
table.jyo = 'じょ'
table.xtu = table.ltu = 'っ'
export function roman(s) {
  let out = ''
  while (s) {
    if (/^n'|^n[bcdfghjklmpqrstvwxyz]/.test(s)) {
      out += 'ん'
      s = s.slice(s[1] === "'" ? 2 : 1)
      continue
    }
    if (/^nn[aiueoy]/.test(s)) {
      out += 'ん'
      s = s.slice(1)
      continue
    }
    if (/^([bcdfghjkmprstz])\1|^tch/.test(s)) {
      out += 'っ'
      s = s.slice(1)
      continue
    }
    let k = [4, 3, 2, 1].map((i) => s.slice(0, i)).find((v) => table[v])
    if (!k) break
    out += table[k]
    s = s.slice(k.length)
  }
  return [out, s]
}
