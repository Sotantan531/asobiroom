import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faces as original } from '../../ops/yacht-faces.mjs'
import { faces as lighter } from '../server/faces-v2.ts'
import { initPhysics, simulate } from '../src/physics.ts'
import { levels, slots, seedAt, strengthAt, pack } from '../src/roll-input.ts'

test('both server tables cover all dice counts and powers and agree with captured Rapier rolls', async () => {
  await initPhysics()
  for (const version of [1, 2] as const) {
    const table = version === 1 ? original : lighter
    assert.equal(table.length, 5 * levels * slots * 2)
    for (let i = 0; i < table.length / 2; i++) {
      const count = 1 + Math.floor(i / (levels * slots))
      const level = Math.floor(i / slots) % levels
      const packed = table.charCodeAt(2 * i) | (table.charCodeAt(2 * i + 1) << 8)
      let bits = packed
      for (let d = 0; d < count; d++, bits >>>= 3) assert((bits & 7) >= 1 && (bits & 7) <= 6)
      assert.equal(bits, 0)
      // Check a different trajectory per block against the renderer's
      // full capture path, without shipping the tables to the browser.
      if (i % slots !== ((level + 1) * 157 + count * 661) % slots) continue
      const shot = simulate(seedAt(i), count, strengthAt(level), true, version)
      assert.equal(shot.version, version)
      assert.equal(pack(shot.faces), packed, 'v' + version + ' row ' + i)
    }
  }
})
