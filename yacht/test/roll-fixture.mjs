// Produce real throws with the client simulator, independent of the Worker lookup table.
import { orient } from '../src/orient.ts'
import { plan, pack } from '../src/roll-input.ts'
import { create, toggle, roll, commit, totals } from '../src/rules.ts'
import { initPhysics, simulate } from '../src/physics.ts'

export const start = (playerId, id = crypto.randomUUID()) => ({
  board: 'yacht-solo-v1',
  mode: 'solo',
  playerId,
  id,
  action: 'start',
})

export async function play(ticket, request, n = 3) {
  await initPhysics()
  const proof = { ...ticket, turns: [] }
  const hands = []
  let g = create(['test'])
  for (let t = 0; t < 12; t++) {
    const rows = []
    for (let r = 0; r < (n || 1 + (t % 3)); r++) {
      const mask = [0, [15, 5, 2, 9, 0, 30][t % 6], [16, 26, 0, 3, 11, 21][t % 6]][r]
      for (let i = 0; i < 5; i++) if (g.held[i] !== !!(mask & (1 << i))) g = toggle(g, i)
      const power = [0.37, 0.5, 1, 0.79, 0.967][(t + r) % 5]
      const input = plan(ticket, t, r, g.held, power)
      const shot = simulate(input.seed, g.held.filter((h) => !h).length, input.strength, true, ticket.v)
      orient(shot, input.axes)
      g = roll(g, shot.faces)
      rows.push([input.hold, input.level, input.seed, pack(g.dice)])
    }
    proof.turns.push(rows)
    hands.push([11 - t, g.dice])
    g = commit(g, 11 - t)
  }
  const { action, ...rest } = request
  return { ...rest, hands, proof, score: totals(g.players[0].card).total }
}
