import type { Game, Card } from './rules.ts'
import { totals, validate } from './rules.ts'
import {
  averageRolls,
  bestKeeps,
  fullTurn,
  handIndex,
  hands,
  start,
  stride,
  targets,
  values,
} from './odds.ts'
import { encoded } from './policy.ts'

export type Decision = { category: number | null; held: boolean[] }
type Future = (mask: number, need: number) => number

// These are opportunity costs for unfilled rows, not scores. Saving a
// flexible Choice for later is usually better than spending it for 16.
const reserve = [1.8, 4.4, 7.6, 11, 14.4, 17.8, 22, 10, 15, 13, 15, 3]
const rows = reserve.map((_, i) => i)
const bit = (i: number) => 1 << i
const openRows = (mask: number) => rows.filter((i) => mask & bit(i))

function describe(card: Card) {
  const { upper, lower } = totals(card)
  const mask = rows.reduce((v, i) => (card[i] === null ? v | bit(i) : v), 0)
  return { mask, need: Math.max(0, 63 - upper), base: upper + lower }
}

function remaining(need: number, i: number, points: number) {
  return i < 6 ? Math.max(0, need - points) : need
}

// Read the generated monotonic threshold deltas once, only on Master.
// The table never depends on the dice, player identity or animation speed.
let policy: Uint16Array | undefined
export function optimalFuture(mask: number, need: number) {
  if (!policy) {
    const data = atob(encoded)
    let offset = 0
    policy = new Uint16Array(4096 * stride)
    for (let m = 0; m < 4096; m++) {
      const levels = targets[m & 63]
      let score = 0
      for (let t = 0; t < levels.length; t++) {
        const hi = data.charCodeAt(offset++)
        const delta = hi < 128 ? hi : (hi - 128) * 256 + data.charCodeAt(offset++)
        score = t ? score - delta : delta
        policy.fill(score, m * stride + levels[t], m * stride + (levels[t + 1] ?? stride))
      }
    }
    if (offset !== data.length) throw new Error('Invalid Yacht policy')
  }
  return policy[mask * stride + need] / 100
}

// Human-scale estimate used by Normal and as the horizon for Hard.
function estimate(mask: number, need: number) {
  let upper = 0,
    capacity = 0,
    points = 0
  for (const i of rows)
    if (mask & bit(i)) {
      points += reserve[i]
      if (i < 6) {
        upper += reserve[i]
        capacity += (i + 1) * 5
      }
    }
  if (need === 0) return points + 35
  if (need > capacity) return points
  return points + 35 / (1 + Math.exp((need - upper) / (1 + Math.sqrt(upper) * 0.64)))
}

// Hard looks through a whole second turn before using the heuristic.
// Memoization avoids repeating that turn for equal successor cards.
function lookAhead(): Future {
  const memo = new Map<number, number>()
  const ev = new Float64Array(hands.length)
  return (mask, need) => {
    if (!mask) return need ? 0 : 35
    const k = mask * stride + need
    const cached = memo.get(k)
    if (cached !== undefined) return cached
    const open = openRows(mask)
    const after = open.map((i) =>
      Array.from({ length: 6 }, (_, count) => estimate(mask ^ bit(i), remaining(need, i, (i + 1) * count))),
    )
    for (let j = 0; j < values.length; j++) {
      let best = -1
      for (let r = 0; r < open.length; r++) {
        const i = open[r]
        const points = values[j][i]
        const reward = points + after[r][i < 6 ? points / (i + 1) : 0]
        if (reward > best) best = reward
      }
      ev[start + j] = best
    }
    const result = fullTurn(ev)
    memo.set(k, result)
    return result
  }
}

type Position = ReturnType<typeof describe>

// For a fixed last-round score compute the opponent's best chance of
// beating it with their last row. A shared win counts half. With >2 seats
// we approximate independent opponent responses to the same target.
function survive(total: number, opponents: Position[]) {
  let probability = 1
  for (const { mask, need, base } of opponents) {
    if (!mask) {
      const final = base + (need === 0 ? 35 : 0)
      if (final > total) return 0
      if (final === total) probability = 0.5
      continue
    }
    const i = openRows(mask)[0]
    const threat = new Float64Array(hands.length)
    for (let j = 0; j < values.length; j++) {
      const points = values[j][i]
      const final = base + points + (remaining(need, i, points) === 0 ? 35 : 0)
      threat[start + j] = final > total ? 1 : final === total ? 0.5 : 0
    }
    probability *= 1 - fullTurn(threat)
  }
  return probability
}

function payoffs(game: Game, level: number, own: Position) {
  const future = level === 3 ? optimalFuture : level === 2 ? lookAhead() : estimate
  const others = game.players.filter((_, i) => i !== game.turn).map((p) => describe(p.card))
  const close = game.round >= 9 && others.length > 0
  const target = close ? Math.max(...others.map((p) => p.base + future(p.mask, p.need))) : 0
  const finals = new Map<number, number>()
  function utility(total: number) {
    if (!close) return total
    if (level >= 2 && game.round === 12) {
      let p = finals.get(total)
      if (p === undefined) {
        p = survive(total, others)
        finals.set(total, p)
      }
      return total + (level === 3 ? 500 : 100) * p
    }
    const width = 6 * Math.sqrt(13 - game.round)
    return total + 28 / (1 + Math.exp((target - total) / width))
  }
  // Evaluate only distinct combinations of category and score.
  const table = rows.map(() => new Float64Array(51).fill(NaN))
  return (i: number, points: number) => {
    const cached = table[i][points]
    if (!Number.isNaN(cached)) return cached
    const next = future(own.mask ^ bit(i), remaining(own.need, i, points))
    return (table[i][points] = utility(own.base + points + next))
  }
}

function simple(game: Game, own: Position, random: () => number): Decision {
  const { dice, rolls } = game
  const points = values[handIndex(dice) - start]
  const open = openRows(own.mask)
  const score = (i: number) => points[i] - 0.45 * reserve[i]
  open.sort((a, b) => score(b) - score(a))
  const top = open[0]
  const settle = rolls === 3 || points[top] >= 21 || (points[top] > 9 && random() < 0.32)
  if (settle) {
    const second = open.length > 1 && points[top] < 30 && random() < 0.18
    return { category: second ? open[1] : top, held: game.held.slice() }
  }
  const faces = [1, 2, 3, 4, 5, 6]
  const priority = (v: number) => points[v - 1] / v + (own.mask & bit(v - 1) ? 0.75 : 0) + v / 10
  faces.sort((a, b) => priority(b) - priority(a))
  const goal = random() < 0.22 ? dice[Math.floor(random() * 5)] : faces[0]
  const held = dice.map((face) => goal === face)
  if (held.every(Boolean)) return { category: top, held }
  return { category: null, held }
}

/** A decision only requests holds or a scoring action. It never rolls dice. */
export function decide(game: Game, level: number, random = Math.random): Decision {
  if (!validate(game) || game.over || !Number.isInteger(level) || level < 0 || level > 3)
    throw new RangeError('Invalid Yacht CPU request')
  if (game.rolls === 0) return { category: null, held: game.held.slice() }
  const own = describe(game.players[game.turn].card)
  if (level === 0) return simple(game, own, random)
  const utility = payoffs(game, level, own)
  const open = openRows(own.mask).sort((a, b) => reserve[a] - reserve[b])
  const ev = new Float64Array(hands.length)
  const current = handIndex(game.dice)
  let category: number | null = open[0]
  for (let j = 0; j < values.length; j++) {
    let best = -Infinity
    for (const i of open) {
      const v = utility(i, values[j][i])
      if (v > best) {
        best = v
        if (j + start === current) category = i
      }
    }
    ev[j + start] = best
  }
  let best = ev[current]
  let held = game.held.slice()
  // Normal banks a solid three of a kind or a full house instead of risking
  // it for a marginal improvement. Longer searches can justify that gamble.
  const now = values[current - start]
  const secure =
    level === 1 && ((category === 8 && now[8] > 0) || (category < 6 && now[category] === 3 * (category + 1)))
  if (game.rolls < 3 && !secure) {
    if (game.rolls === 1 && level >= 2) {
      averageRolls(ev)
      bestKeeps(ev)
    }
    averageRolls(ev)
    // Map back to original slot order. A five-die keep means score now.
    for (let mask = 0; mask < 31; mask++) {
      const keep = game.dice.filter((_, i) => mask & bit(i))
      const value = ev[handIndex(keep)]
      if (value > best + 1e-8) {
        best = value
        category = null
        held = game.dice.map((_, i) => !!(mask & bit(i)))
      }
    }
  }
  return { category, held }
}
