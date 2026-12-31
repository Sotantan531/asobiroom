// Optional distribution check for the full question bank, including near
// exhaustion, mixed practice and players who rarely reach the final leg.
import assert from 'node:assert/strict'
import { bank, choose, deal, remember } from '../treasure-rail/quiz.mjs'
import { seed } from '../treasure-rail/surface.js'

const ids = new Set(bank.flat().map((q) => q.id))
const counts = new Map()
const newHit = (q) => q.id.startsWith('encore-')
const songCount = (q) => newHit(q) || /^(?:refrain-00[12]|song-0(?:0[1-5]|15))$/.test(q.id)
function draw(recent, random) {
  const cards = deal(recent, random)
  const labels = cards.flatMap((q) => q.options)
  const pictures = cards.flatMap((q) => [...new Set(q.images || [])])
  const photos = cards.filter((q) => q.images?.[0]?.endsWith('.webp')).length
  const detail = cards.map((q) => q.id).join(', ')
  assert.equal(cards.length, bank.length, detail)
  assert(cards.filter(songCount).length <= 1, detail)
  assert.equal(labels.length, new Set(labels).size, detail)
  assert.equal(pictures.length, new Set(pictures).size, detail)
  assert(photos === 3 || photos === 4, detail)
  counts.set(photos, (counts.get(photos) || 0) + 1)
  return cards
}

for (let i = 1; i <= 40; i++) {
  const random = seed(i)
  let recent = []
  for (let run = 0; run < bank[0].length; run++) {
    for (const q of draw(recent, random)) recent = remember(recent, q.id)
  }
  // Remembering moves an existing ID instead of appending another instance.
  // Reaching this length in precisely one cycle rules out early repeats.
  assert.equal(recent.length, ids.size, 'full cycle with seed ' + i)
}

for (let i = 1; i <= 16; i++) {
  const random = seed(i)
  const fraction = ((i - 1) % 5) / 4
  let recent = ['puzzle-001', 'orbit-009', ...[...ids].filter(() => random() < fraction)]
  for (let run = 0; run < 375; run++) {
    for (const q of draw(recent, random)) {
      recent = remember(recent, q.id)
      if (random() < 0.4) break
    }
    if (!run) assert(recent.every((id) => ids.has(id)))
    if (random() < 0.2) {
      const leg = bank[Math.floor(random() * bank.length)]
      recent = remember(recent, choose(leg, recent, random).id)
    }
  }
}
// Some players have already seen the whole previous bank. Mix in familiar
// trivia even then, while offering all 75 new songs before repeating one.
const oldIds = bank.flat().filter((q) => !newHit(q)).map((q) => q.id)
for (let i = 1; i <= 8; i++) {
  const random = seed(100 + i)
  let recent = oldIds
  const seen = new Set()
  for (let run = 0; run < bank[0].length && seen.size < 75; run++) {
    for (const q of draw(recent, random)) {
      if (newHit(q)) {
        assert(!seen.has(q.id), q.id)
        seen.add(q.id)
      }
      recent = remember(recent, q.id)
    }
  }
  assert.equal(seen.size, 75)
  assert.equal(recent.length, ids.size)
}
assert.equal(counts.size, 2)
console.log('PASS · adventures by photo count', Object.fromEntries(counts))
