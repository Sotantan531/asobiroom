import { Round, mark, rows, roman } from '../kanji-travelers/rules.mjs'
import assert from 'node:assert/strict'
for (const [left, ok, expected] of [
  [3000, true, 'right'],
  [3000, false, 'wrong'],
  [100, true, 'right'],
  [100, false, 'wrong,hit'],
  [1, true, 'right'],
  [0, true, 'hit'],
  [500, true, 'right'],
  [500, false, 'wrong,hit'],
]) {
  const r = new Round(5, ['あ']),
    t = r.end - left
  assert.equal(r.fire(t, ok ? 'あ' : 'い'), left > 0)
  assert(!r.fire(t, 'あ'))
  if (left) assert.deepEqual(r.advance(t + 499.999), [])
  assert.equal(
    r
      .advance(t + 500)
      .map((e) => e.type)
      .join(),
    expected,
  )
  if (expected === 'wrong') {
    assert(!r.fire(t + 499, 'あ'))
    assert(r.fire(t + 500, 'あ'))
    assert.equal(r.advance(t + 20000)[0].type, 'right')
  }
  assert.deepEqual(r.advance(t + 30000), [])
}
assert.equal(new Set(rows.join('').replaceAll(' ', '')).size, 55)
for (const [keys, answer] of Object.entries({
  gakkou: 'がっこう',
  junbi: 'じゅんび',
  happyou: 'はっぴょう',
  gekirinn: 'げきりん',
  sakura: 'さくら',
  murasakishikibu: 'むらさきしきぶ',
  hokkaidou: 'ほっかいどう',
  aiduwakamatsushi: 'あいづわかまつし',
  toushuusaisharaku: 'とうしゅうさいしゃらく',
}))
  assert.equal(roman(keys)[0], answer)
assert.equal(mark('は', '゜'), 'ぱ')
assert.equal(mark('か', '゛'), 'が')
assert.equal(mark('あ', '゛'), 'あ')
import { bank, deck } from '../kanji-travelers/questions.mjs'
import fs from 'node:fs'
const fonts = bank.map((_, i) =>
  JSON.parse(fs.readFileSync(new URL('../kanji-travelers/glyphs' + (i + 1) + '.json', import.meta.url))),
)
const entries = bank.flat()
assert.equal(entries.length, new Set(entries.map((q) => q.id)).size)
for (const q of entries) {
  assert(q.text && q.reading && q.category && q.meaning && q.status)
  assert.equal(new Set([q.reading, ...q.alternatives]).size, 1 + q.alternatives.length)
  for (const c of q.text) assert(fonts[q.level - 1][c], c)
  for (const s of [q.reading, ...q.alternatives]) {
    assert.match(s, /^[ぁ-ゔ]+$/u)
    const round = new Round(0, [q.reading, ...q.alternatives])
    assert(round.fire(1000, s))
    assert.equal(round.advance(1500)[0].type, 'right')
    let input = ''
    for (const k of s.normalize('NFD')) {
      if (rows.join('').includes(k)) input += k
      else input = mark(input, k === '\u3099' ? '゛' : '゜')
    }
    assert.equal(input, s)
    assert(input.length <= 16)
  }
}
const names = ['人物名', '地名']
for (const pool of bank) {
  for (const type of names) assert(pool.some((q) => q.category === type))
}
const teika = entries.find((q) => q.text === '藤原定家')
assert([teika.reading, ...teika.alternatives].includes('ふじわらのていか'))
assert([teika.reading, ...teika.alternatives].includes('ふじわらのさだいえ'))
let history = []
for (let i = 0; i < 100; i++) {
  const run = deck(history)
  assert.deepEqual(
    run.map((q) => q.level),
    [1, 1, 1, 2, 2, 2, 3, 3, 3, 4],
  )
  for (const stage of [0, 3, 6]) {
    const group = run.slice(stage, stage + 3)
    assert.equal(group.filter((q) => names.includes(q.category)).length, 1)
  }
  for (const type of names) assert(run.slice(0, 6).some((q) => q.category === type))
  const draw = run.map((q) => q.id)
  assert.equal(new Set(draw).size, 10)
  assert(draw.every((k) => !history.includes(k)))
  history = history.concat(draw).slice(-120)
}
console.log(
  'PASS timing, keyboard, glyphs, readings and 100 decks',
  bank.map((pool) => pool.length),
)

import { registerTravelers, rotateTravelers } from './travelers-portal.mjs'
const stub = `if(!ok)return page(403);if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/')) {}
const portalOnly = [];return '<a class="tile" data-id="'`
const [one, two, three] = ['1', '2', '3'].map((c) => c.repeat(40))
const original = registerTravelers(stub, one)
const updated = rotateTravelers(original, one, two)
assert.throws(() => rotateTravelers(updated, one, three))
assert.throws(() => rotateTravelers(original.replace('!ok', 'false'), one, two))
assert(!rotateTravelers(updated, two, three).includes(one))
assert.equal(updated.split("id:'kanji-travelers'").length, 2)

import {
  approach,
  lowerEdge,
  castDepth,
  startsArea,
  levelName,
  travelCover,
} from '../kanji-travelers/flight.mjs'
const indexes = Array.from({ length: 10 }, (_, i) => i)
assert.deepEqual(indexes.filter((i) => startsArea(i, false)).map(levelName), [
  'LEVEL 1',
  'LEVEL 2',
  'LEVEL 3',
  'FINAL',
])
assert(!indexes.some((i) => startsArea(i, true)))
assert.equal(travelCover(0.46), 1)
// Projection envelopes include the front bevel and allow camera bob. Test
// the narrowest phones and side-by-side landscape layouts on the same clock.
for (const aspect of [0.73, 0.87, 1, 1.08, 1.5, 1.94])
  for (const boss of [true, false])
    for (let n = 1; n <= 5; n++) {
      const far = approach(16000, n, boss, aspect)
      assert(far.distance < castDepth * 0.77)
      assert(far.size / far.distance > 0.06)
      let prev = Infinity
      let previousBottom = 0
      for (let left = 16000; left >= 0; left -= 10) {
        const point = approach(left, n, boss, aspect)
        assert.equal(point.size, far.size)
        assert(point.distance < prev)
        const factor = point.size / (1.06342 * (point.distance - 0.089 * point.size))
        assert(factor * (n + 0.045) < aspect)
        assert(point.target - factor * 0.51 > 0.15)
        assert(point.target + factor * 0.51 < 0.68)
        const bottom = lowerEdge(point)
        assert(bottom > previousBottom)
        assert(bottom + 0.018 + 0.072 < 0.74)
        previousBottom = bottom
        prev = point.distance
      }
      assert(far.distance / prev > (n <= 2 ? 4.05 : 2.33))
      const mid = approach(8000, n, boss, aspect)
      // Real movement early on and a final surge even on a short screen.
      assert(far.distance / mid.distance > 1.5)
      assert(approach(2000, n, boss, aspect).distance / prev > 1.115)
      assert.deepEqual(approach(-499, n, boss, aspect), approach(0, n, boss, aspect))
    }
console.log('PASS approach, clipping margins and transition schedule')
