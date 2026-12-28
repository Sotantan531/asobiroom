// The same transitions run in the room and in the local game. No clock, random
// number generator, physics engine, storage or DOM dependency belongs here.
export type Card = (number | null)[]
export type Player = { name: string; card: Card; yachts: number }
export type Game = {
  players: Player[]
  turn: number
  round: number
  rolls: number
  dice: number[]
  held: boolean[]
  over: boolean
}

function check(condition: boolean, field: string): asserts condition {
  if (!condition) throw new RangeError('Invalid Yacht ' + field)
}

function integer(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
}

function facesOK(faces: unknown, count: number): faces is number[] {
  if (!Array.isArray(faces) || faces.length !== count) return false
  for (const face of faces) if (!integer(face, 1, 6)) return false
  return true
}

/** 0–5 Aces..Sixes, 6 Choice, 7 Four Dice, 8 Full House,
 * 9 Small Straight, 10 Big Straight, 11 Yacht. */
export function scores(dice: number[]): number[] {
  check(facesOK(dice, 5), 'dice')
  const n = [0, 0, 0, 0, 0, 0]
  let sum = 0
  for (const face of dice) {
    n[face - 1]++
    sum += face
  }
  const same = Math.max(...n)
  let straight = 0
  let run = 0
  for (const count of n) {
    run = count ? run + 1 : 0
    straight = Math.max(straight, run)
  }
  const yacht = same === 5
  const house = yacht || (same === 3 && n.includes(2))
  return [
    ...n.map((count, i) => count * (i + 1)),
    sum,
    same >= 4 ? sum : 0,
    house ? sum : 0,
    straight >= 4 ? 15 : 0,
    straight >= 5 ? 30 : 0,
    yacht ? 50 : 0,
  ]
}

// Check achievable points, including the gaps in Full House.
function cardOK(card: unknown): card is Card {
  if (!Array.isArray(card) || card.length !== 12) return false
  for (let i = 0; i < 12; i++) {
    const value = card[i]
    if (value === null) continue
    if (!integer(value, 0, 50)) return false
    if (i === 6) {
      if (value < 5 || value > 30) return false
    } else if (value) {
      if (i < 6 && (value % (i + 1) !== 0 || value > 5 * (i + 1))) return false
      if (i === 7 && (value < 5 || value > 30)) return false
      if (i === 8 && (value < 5 || value > 30 || value === 6 || value === 29)) return false
      if (i >= 9 && value !== [15, 30, 50][i - 9]) return false
    }
  }
  return true
}

// Derive the bonus from the card on every read. It is never added to a row
// or carried separately across turns, reloads or network retries.
export function totals(card: Card) {
  check(cardOK(card), 'card')
  let upper = 0
  let lower = 0
  for (let i = 0; i < 6; i++) {
    upper += card[i] ?? 0
    lower += card[i + 6] ?? 0
  }
  const bonus = upper >= 63 ? 35 : 0
  return { upper, bonus, lower, total: upper + bonus + lower }
}

function nameOK(name: unknown): name is string {
  return typeof name === 'string' && name.length <= 80 && !!name.trim()
}

export function validate(value: unknown): value is Game {
  if (!value || typeof value !== 'object') return false
  const { players, round, turn, rolls, held, dice, over } = value as Game
  if (
    !Array.isArray(players) ||
    !integer(players.length, 1, 4) ||
    !integer(turn, 0, players.length - 1) ||
    !integer(round, 1, 12) ||
    !integer(rolls, 0, 3) ||
    typeof over !== 'boolean' ||
    (over && (round !== 12 || turn !== players.length - 1 || rolls !== 0)) ||
    !facesOK(dice, rolls ? 5 : 0) ||
    !Array.isArray(held) ||
    held.length !== 5
  )
    return false
  for (const keep of held) if (typeof keep !== 'boolean' || (!rolls && keep)) return false
  for (let i = 0; i < players.length; i++) {
    const p = players[i]
    if (!p || !nameOK(p.name) || !cardOK(p.card)) return false
    const used = over || i < turn ? round : round - 1
    if (p.card.filter((v) => v !== null).length !== used) return false
    const current = i === turn ? rolls : 0
    const isYacht = current > 0 && dice.every((face) => face === dice[0])
    const minimum = Number(p.card[11] === 50) + Number(isYacht)
    if (!integer(p.yachts, minimum, used * 3 + current)) return false
  }
  return true
}

function clearHolds(): boolean[] {
  return [false, false, false, false, false]
}

export function create(names: string[]): Game {
  check(Array.isArray(names) && integer(names.length, 1, 4), 'player count')
  const players: Player[] = []
  for (const name of names) {
    check(nameOK(name), 'name')
    players.push({ name, card: Array(12).fill(null), yachts: 0 })
  }
  return { players, turn: 0, round: 1, rolls: 0, dice: [], held: clearHolds(), over: false }
}

/** Faces are supplied by the physical roll, in ascending order of free slots. */
export function roll(game: Game, faces: number[]): Game {
  check(validate(game) && !game.over && game.rolls < 3, 'roll')
  const count = game.held.filter((held) => !held).length
  check(count > 0 && facesOK(faces, count), 'throw')
  let next = 0
  const dice = game.held.map((held, i) => (held ? game.dice[i] : faces[next++]))
  // Record each distinct settled throw, even if a different category is chosen.
  const yacht = dice.every((face) => face === dice[0])
  const players = game.players.map((p, i) => (i === game.turn && yacht ? { ...p, yachts: p.yachts + 1 } : p))
  return { ...game, players, dice, rolls: game.rolls + 1 }
}

export function toggle(game: Game, index: number): Game {
  check(validate(game) && !game.over && game.rolls > 0 && game.rolls < 3, 'keep')
  check(integer(index, 0, 4), 'slot')
  return { ...game, held: game.held.map((held, i) => (i === index ? !held : held)) }
}

export function commit(game: Game, index: number): Game {
  check(validate(game) && !game.over && game.rolls > 0, 'commit')
  check(integer(index, 0, 11) && game.players[game.turn].card[index] === null, 'category')
  const card = game.players[game.turn].card.slice()
  card[index] = scores(game.dice)[index]
  const players = game.players.map((p, i) => (i === game.turn ? { ...p, card } : p))
  const last = game.turn === players.length - 1
  const over = last && game.round === 12
  return {
    players,
    over,
    round: last && !over ? game.round + 1 : game.round,
    turn: over ? game.turn : (game.turn + 1) % players.length,
    rolls: 0,
    dice: [],
    held: clearHolds(),
  }
}

export function winners(game: Game): number[] {
  check(validate(game), 'game')
  if (!game.over) return []
  const points = game.players.map((p) => totals(p.card).total)
  const high = Math.max(...points)
  return points.flatMap((score, i) => (score === high ? [i] : []))
}
