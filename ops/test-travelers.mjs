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
  for (const c of q.text) assert(fonts[q.level - 1][c], c)
  for (const s of [q.reading, ...q.alternatives]) {
    let input = ''
    for (const k of s.normalize('NFD')) {
      if (rows.join('').includes(k)) input += k
      else input = mark(input, k === '\u3099' ? '゛' : '゜')
    }
    assert.equal(input, s)
    assert(input.length <= 16)
  }
}
let history = []
for (let i = 0; i < 50; i++) {
  const draw = deck(history).map((q) => q.id)
  assert.equal(new Set(draw).size, 10)
  assert(draw.every((k) => !history.slice(-10).includes(k)))
  history.push(...draw)
}
console.log(
  'PASS timing, keyboard, glyphs and readings',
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
