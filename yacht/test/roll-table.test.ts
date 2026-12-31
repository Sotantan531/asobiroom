import { test } from 'node:test'
import assert from 'node:assert/strict'
import { faces as v1 } from '../../ops/yacht-faces.mjs'
import { faces as v2 } from '../server/faces-v2.ts'
import { faces as v3 } from '../../ops/yacht-faces-v3.mjs'
import { issueRolls, verifyRolls } from '../../ops/yacht-replay.mjs'
import { play, start } from './roll-fixture.mjs'
import { initPhysics, simulate } from '../src/physics.ts'
import { levels, slots, seedAt, strengthAt, pack } from '../src/roll-input.ts'

const tables = { 1: v1, 2: v2, 3: v3 }

test('all server tables cover all dice counts and powers and agree with captured Rapier rolls', async () => {
  await initPhysics()
  for (const version of [1, 2, 3] as const) {
    const table = tables[version]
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

test('only authenticated replays load their matching enabled solver table', async () => {
  const secret = crypto.randomUUID()
  const owner = crypto.randomUUID()
  for (const v of [2, 3] as const) {
    const request = start(owner)
    const ticket = await issueRolls(secret, owner, request.id, v)
    const game = await play(ticket, request, 1)
    const loaded: number[] = []
    const load = async (version: 2 | 3) => {
      loaded.push(version)
      return { faces: tables[version] }
    }
    const preview = { 2: () => load(2), 3: () => load(3) }
    await assert.rejects(verifyRolls(secret, owner, game), /roll_history/)
    await assert.rejects(verifyRolls(secret, crypto.randomUUID(), game, preview), /roll_history/)
    assert.deepEqual(loaded, [])
    await verifyRolls(secret, owner, game, preview)
    assert.deepEqual(loaded, [v])
  }
})
