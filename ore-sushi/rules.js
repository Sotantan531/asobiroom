// The browser and the isolated DEV scorer run the same metre / second simulation.
export const dishes = [
  ['サーモン', 'スピード型', 1.09, 1, 1, 0.212],
  ['マグロ', 'バランス型', 1, 1.06, 1.06, 0.21],
  ['たまご', '安定型', 0.94, 0.96, 1, 0.24],
  ['えび', 'ジャンプ型', 0.98, 1, 1.24, 0.205],
  ['いくら', '小回り型', 1, 1.35, 1, 0.224],
  ['大トロ', '狙われやすい上級者向け', 1.06, 1, 1, 0.218],
]
export const LENGTH = 12 + 4 * Math.PI,
  STEP = 1 / 120,
  LIMIT = 0.15,
  R = 0.085
export const seats = Array.from({ length: 60 }, (_, index) => ({
  index,
  side: index >= 30 ? 1 : -1,
  d: (((index % 30) + 0.5) * LENGTH) / 30,
}))
export const clamp = (v, l = 0, h = 1) => Math.min(h, Math.max(l, v))
export const mod = (a, b) => ((a % b) + b) % b
export const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export function track(distance, offset = 0) {
  const d = mod(distance, LENGTH),
    half = LENGTH / 2
  let x, z, yaw
  if (d < 6) {
    x = 0
    z = -d
    yaw = 0
  } else if (d < half) {
    yaw = -(d - 6) / 2
    x = 2 - 2 * Math.cos(yaw)
    z = -6 + 2 * Math.sin(yaw)
  } else if (d < half + 6) {
    x = 4
    z = d - half - 6
    yaw = -Math.PI
  } else {
    yaw = -Math.PI - (d - half - 6) / 2
    x = 2 - 2 * Math.cos(yaw)
    z = 2 * Math.sin(yaw)
  }
  return { x: x + offset * Math.cos(yaw), z: z - offset * Math.sin(yaw), yaw }
}
export function epithet({ distance, avoids, laps }) {
  return laps >= 10
    ? '回転寿司界の生きる伝説'
    : laps >= 6
      ? '伝説の売れ残り'
      : laps >= 4
        ? '売れ残りのプロ'
        : laps >= 2
          ? '常連客の宿敵'
          : avoids >= 5
            ? '逃げる一皿'
            : distance >= 5
              ? '新鮮すぎる寿司'
              : '即完売'
}
export const types = ['普通の客', '腹ペコ大学生', '子ども', '寿司マニア', '大食い選手', 'グループ客', '店員']
// The prompt covers a 450 ms reaction and display quantisation down to
// 20 Hz. A jump on the first frame still clears both hands.
export const JUMP_NOW = 0.56
export const HAND_HEIGHT = 0.048
export const awards = { avoid: 50, close: 150, perfect: 300, pair: 200 }
// The opening lap shares a narrow range of belt speeds across all six dishes.
// Later laps ramp up to a speed bounded by the time needed to cross the lane.
export function speed(lap, fish) {
  const pace = dishes[fish][2]
  if (!lap) return 0.997 + (pace - 1) * 0.51
  return Math.min(1.45, (1.06 + 0.047 * Math.min(7, lap - 1) + 0.01 * Math.max(0, lap - 8)) * pace)
}
const personFor = {
  hand: 0,
  quick: 0,
  student: 1,
  kid: 2,
  fan: 3,
  eater: 4,
  pair: 5,
  gang: 5,
  staff: 6,
  feint: 0,
  chase: 0,
  steal: 5,
  choice: 0,
  family: 0,
  cat: 7,
  dog: 8,
  alien: 9,
}
const guests = {
  feint: 'フェイント客',
  chase: '欲張り客',
  steal: '横取り客',
  choice: '優柔不断な客',
  family: '親子連れ',
  cat: '茶トラ猫',
  dog: '柴犬',
  alien: '宇宙人',
}
export const guestName = (e) => guests[e.move] ?? types[e.person]
export const isPet = (e) => e?.move === 'cat' || e?.move === 'dog'
export const validSeed = (x) => Number.isInteger(x) && x > 0 && x <= 0xffffffff

// Pick the whole route at start, including offline games. The low three bits
// select the first four directions. A retry always gets a different phrase.
export function nextSeed(previous = 0, draw = crypto.getRandomValues(new Uint32Array(1))[0]) {
  let seed = draw || 1
  if (previous && (seed & 7) === (previous & 7)) {
    // Redistribute a repeat among all seven alternatives, even offline.
    const change = 1 + ((seed >>> 3) % 7)
    seed = (seed ^ change) >>> 0 || 8
  }
  // An early reversal can bring a side dish too close to the rail the
  // player just reached. Allow 450 ms to react to the *main* banner, a
  // 20 Hz frame and the full steering arc from the rail (0.776 m at most).
  // Select before issuing a ticket so previously issued routes still replay.
  for (let i = 0; i < 8; i++) {
    const events = plan(0, 0, seed)
    const first = events.find((e) => !e.plate)
    const dish = events.find((e) => e.plate && e.d > first.contact)
    if (!dish || dish.x * first.side > 0 || dish.d - first.contact >= 0.81) return seed
    // Change timing without re-weighting the eight initial directions.
    seed = (seed + 0x9e3779b8) >>> 0 || 8
  }
  // Seeds 1..8 are tested clear for all six dishes, one per direction set.
  return seed & 7 || 8
}
// Per-lap deterministic stream. Rendering, audio, and branching on a hit
// must never consume randomness that the scorer or highlights would need.
function stream(seed, lap) {
  let state = (seed ^ Math.imul(lap + 1, 0x85ebca6b)) >>> 0
  return () => {
    state = (state + 0x9e3779b9) >>> 0
    let x = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97)
    return ((x ^ (x >>> 15)) >>> 0) / 0x100000000
  }
}
const pick = (random, list) => list[Math.floor(random() * list.length)]

// Zero is reserved for the pre-shuffle game. This keeps outstanding scores
// from an already-open tab reproducible across a DEV rollout.
// Seat number, side of the aisle, action. Leave two seats between a jump
// prompt and a different gesture. A chain of two singles teaches the preview.
const opening = [
  [3, 1, 'hand'],
  [6, -1, 'quick'],
  [8, 1, 'hand'],
  [9, -1, 'quick'],
  [11, 1, 'pair'],
  [14, -1, 'student'],
  [16, 1, 'kid'],
  [18, -1, 'hand'],
  [20, 1, 'quick'],
  [22, -1, 'hand'],
  [24, 1, 'quick'],
  [25, -1, 'hand'],
  [27, -1, 'pair'],
  [29, 1, 'hand'],
]
const starts = [
  [1, -1, 1, -1],
  [1, -1, -1, 1],
  [1, 1, -1, 1],
  [1, -1, 1, 1],
]
function firstLap(seed, random) {
  const line = opening.map((row) => row.slice())
  const mirror = seed & 1 ? 1 : -1
  const sides = starts[(seed >>> 1) & 3]
  // Every phrase has a quick reversal. Move it earlier only where that
  // still leaves a free seat on each side of the dog's second tap.
  const early = sides[1] !== sides[2] && (sides[2] === sides[3] || random() < 0.4)
  line[1][0] = random() < 0.5 ? 5 : 6
  if (early) line[2][0] = line[1][0] + 1
  for (let j = 0; j < 4; j++) line[j][1] = mirror * sides[j]
  const catFirst = random() < 0.5
  const firstPet = catFirst && random() < 0.29 ? 0 : early ? 3 : 1
  line[firstPet][2] = catFirst ? 'cat' : 'dog'
  // Keep the hungry student, the platter and the final one-seat switch.
  // The later cameo has room for the full reach and recovery on both sides.
  const secondPet = pick(random, [6, 7, 8, 9])
  line[secondPet][2] = catFirst ? 'dog' : 'cat'
  const start = random() < 0.5 ? -1 : 1
  const hold = pick(random, [1, 2, 3, 4])
  for (let j = 0; j < 6; j++) {
    line[5 + j][1] = start * ((j - Number(j >= hold)) % 2 ? -1 : 1)
  }
  line[11][1] = -line[10][1]
  line[13][1] = random() < 0.5 ? 1 : -1
  return line
}
// Swap an existing single reach, never insert an extra grab. Use a separate
// draw so the pet seats, hand offsets and adjacent plates stay reproducible.
function visitor(events, lap, seed) {
  const draw = stream(seed ^ 0x48af62bd, lap)
  if (lap && draw() > 0.54) return
  const pets = events.filter(isPet)
  const open = events.filter(
    (e) =>
      (e.move === 'hand' || e.move === 'quick' || e.move === 'gang') &&
      e.seat.index % 30 >= 5 &&
      e.seat.index % 30 <= 22 &&
      pets.every((pet) => Math.abs(e.d - pet.d) > 1.5),
  )
  if (!open.length) return
  const early = open.filter((e) => e.seat.index % 30 < 11)
  const e = pick(draw, !lap && early.length && draw() < 0.64 ? early : open)
  e.move = 'alien'
  e.person = personFor.alien
  e.warning += 0.12
}
// Five columns per ten seats. A '+' adds a second diner in the intervening
// seat. No jump, moving double reach or family signal shares that seat.
const courses = [
  [
    ['feint', 'chase', 'pair', 'kid', 'fan'],
    ['student', 'hand+', 'quick', 'pair', 'choice'],
    ['student', 'pair', 'hand+', 'kid', 'chase'],
  ],
  [
    ['hand+', 'fan', 'pair', 'family', 'choice'],
    ['feint', 'gang+', 'gang', 'pair', 'student'],
    ['family', 'pair', 'chase', 'hand+', 'quick'],
  ],
  [
    ['staff', 'eater', 'pair', 'choice', 'kid'],
    ['feint', 'pair', 'hand+', 'gang', 'student'],
    ['pair', 'family', 'chase', 'pair', 'fan'],
  ],
  [
    ['feint', 'pair', 'gang+', 'hand', 'eater'],
    ['pair', 'family', 'chase', 'pair', 'student'],
    ['choice', 'gang+', 'quick', 'pair', 'staff'],
  ],
  [
    ['hand+', 'gang', 'pair', 'family', 'eater'],
    ['pair', 'feint', 'staff', 'pair', 'fan'],
    ['choice', 'pair', 'gang+', 'quick', 'chase'],
  ],
  [
    ['pair', 'staff', 'gang+', 'hand', 'pair'],
    ['choice', 'gang+', 'quick', 'pair', 'family'],
    ['student', 'pair', 'eater', 'feint', 'pair'],
  ],
  [
    ['pair', 'feint', 'gang+', 'quick', 'pair'],
    ['family', 'pair', 'eater', 'hand+', 'fan'],
    ['staff', 'pair', 'student', 'chase', 'pair'],
  ],
  [
    ['gang+', 'quick', 'pair', 'student', 'pair'],
    ['family', 'pair', 'feint', 'hand+', 'staff'],
    ['pair', 'choice', 'pair', 'eater', 'pair'],
  ],
]
const champions = [
  ['pair', 'eater', 'pair', 'hand+', 'quick'],
  ['gang+', 'quick', 'pair', 'family', 'pair'],
  ['choice', 'pair', 'chase', 'pair', 'student'],
  ['pair', 'feint', 'pair', 'gang+', 'staff'],
  ['pair', 'student', 'pair', 'eater', 'fan'],
  ['hand+', 'quick', 'pair', 'eater', 'pair'],
]
export function plan(lap, fish, seed = 0, legacyJump = false) {
  const events = []
  const random = stream(seed, lap)
  const seatAt = (i, side) => seats[i + (side > 0 ? 30 : 0)]
  const at = (i) => lap * LENGTH + seats[i].d
  function plate(d, x, r, fish, big = false, stalled = false) {
    events.push({ plate: true, d, x, r, fish, big, stalled })
  }
  function attack(i, side, move, offset) {
    const seat = seatAt(i, side)
    const person = personFor[move]
    const pair = move === 'pair'
    const retry = move === 'student' || move === 'chase' || move === 'dog'
    const d = at(i)
    const level = Math.min(lap, 9)
    const threshold = pair
      ? -0.006
      : -(0.038 + 0.0025 * level + (fish === 5 ? 0.021 : 0) + (person === 3 ? 0.017 : 0))
    const warning =
      (!lap ? (i <= 6 ? 1.47 : 1.38) : Math.max(1.04, 1.29 - level * 0.028)) +
      (pair ? 0.08 : ['feint', 'choice', 'family', 'cat', 'dog'].includes(move) ? 0.15 : 0)
    const alternative = move === 'choice' ? (seed ? 0.158 : 0.235) : 0
    events.push({
      d,
      offset,
      alternative,
      seat,
      side,
      person,
      move,
      pair,
      retry,
      threshold,
      warning,
      contact: d + offset - (retry ? 0.098 : 0),
      signal: move === 'family' ? seatAt(i - 1, side) : null,
      // A greedy customer follows the moving lip farther towards the other
      // rail. The entire sweep is announced, and reversing is never required.
      follow: move === 'chase' ? Math.max(-0.108, threshold - 0.038) : threshold,
    })
    // The decoy needs to pass before a fast, opposite-side response reaches
    // its rail. Keep a full plate diameter of longitudinal separation.
    if (alternative)
      plate(d + offset + alternative, side * (seed ? 0.17 : 0.165), 0.064, (fish + 3) % 6, false, true)
  }
  let priorSeat = -2,
    offset = 0
  function set(i, side, move) {
    // Shift the reach along the moving rim, never the seat. A one-seat
    // combination and simultaneous hands share a shift, preserving the gap.
    if (seed && i > priorSeat + 1)
      offset = (2 * random() - 1) * (lap ? 0.075 : move === 'pair' ? 0.12 : 0.135)
    priorSeat = i
    attack(i, side, move, offset)
    if (move === 'pair') attack(i, -side, move, offset)
  }
  if (!lap) {
    for (const slot of seed ? firstLap(seed, random) : opening) set(...slot)
    if (seed) {
      const one = events[0],
        two = events[1]
      plate(0.73, -one.side * 0.166, 0.062, 4)
      plate(1.71, one.side * 0.166, 0.062, 2)
      plate(2.035, one.side * 0.166, 0.062, 1)
      // Put each dish on the warned side, after the lane-change window.
      plate(two.contact - 0.68, two.side * 0.166, 0.062, 1)
      plate(two.contact - 0.4, two.side * 0.166, 0.062, 4)
      for (const [seat, x, r, kind] of [
        [14, 0.166, 0.062, 1],
        [18, 0.12, R, 4],
        [20, 0.119, 0.112, 0],
        [22, 0.122, R, 3],
        [24, 0.165, 0.064, 5],
      ]) {
        const e = events.find((a) => a.seat?.index % 30 === seat)
        plate(e.contact - 0.395, x * e.side, r, kind, seat === 20, seat === 20)
      }
    } else {
      // Side dishes keep a centred route clear through the tutorial. The first
      // large platter is on the same side as the hand which follows it.
      for (const [d, x, kind] of [
        [0.73, -0.166, 4],
        [1.71, 0.166, 2],
        [2.035, 0.166, 1],
        [3.37, 0.166, 1],
        [3.94, 0.166, 4],
        [at(13), -0.166, 1],
      ])
        plate(d, x, 0.062, kind)
      plate(at(18) - 0.395, -0.12, R, 4)
      plate(at(20) - 0.395, 0.119, 0.112, 0, true, true)
      plate(at(22) - 0.395, -0.122, R, 3)
      plate(at(24) - 0.415, 0.165, 0.064, 5)
    }
  } else {
    const slots = []
    for (let block = 0; block < 3; block++) {
      const mirror = seed && random() < 0.5 ? -1 : 1
      const group =
        lap < 9
          ? courses[lap - 1][block]
          : champions[(block * 2 + lap + Math.floor(lap / 6)) % champions.length]
      for (let j = 0; j < 5; j++) {
        const n = block * 5 + j
        const i = 1 + n * 2
        const extra = group[j].endsWith('+')
        let move = group[j].replace('+', '')
        if (move === 'hand' && (i + lap) % 6 === fish) move = 'fan'
        const side = (lap + n + Math.floor((lap * 3 + n) / 4)) % 2 ? -1 : 1
        slots.push([i, mirror * side, move])
        if (extra) slots.push([i + 1, -mirror * side, lap < 2 ? 'quick' : 'steal'])
      }
    }
    if (seed) {
      const free = slots.filter(
        ([i, , move], j) =>
          i >= 5 &&
          i <= 25 &&
          ['hand', 'kid', 'fan', 'quick', 'gang', 'student'].includes(move) &&
          slots[j - 1][0] <= i - 2 &&
          slots[j + 1][0] >= i + 2,
      )
      if (free.length) pick(random, free)[2] = random() < 0.5 ? 'cat' : 'dog'
    }
    for (const slot of slots) set(...slot)
    // One free column between hands. Leave an exit from every jump. Only
    // singles get a full-size obstruction and it never blocks the safe rail.
    for (let i = 2; i < 30; i += 2) {
      const d = at(i)
      if (events.some((e) => !e.plate && Math.abs(e.d - d) < 0.5)) continue
      const next = events.find((e) => !e.plate && e.d > d)
      const prior = events.find((e) => !e.plate && Math.abs(e.d - at(i - 1)) < 0.01)
      const bend = (i >= 7 && i <= 14) || i >= 22
      if (!bend && (i / 2 + lap) % 3 === 0 && lap < 4) continue
      if (prior?.pair && (next.pair || lap < 3)) continue
      const big = !next.pair && (lap >= 2 ? (i / 2 + lap) % 4 === 0 : i === 16)
      const mini = !big && (next.pair || prior?.pair || (!bend && lap < 3))
      const side = next.pair ? prior.side : next.side
      // Keep a plate on the threatening side, close enough to that guest
      // that a switch on the warning clears both. Allow extra room at a
      // student's first pinch and keep the landing zone after a jump free.
      const lead = big ? 0.32 : mini ? 0.36 : 0.34
      const position = next.pair ? d : next.contact - lead
      if (!mini) next.warning += big ? 0.105 : 0.07
      plate(
        position,
        side * (mini ? 0.166 : 0.12),
        mini ? 0.064 : big ? 0.112 : R,
        (5 * i + lap + 3) % 6,
        big,
        bend && i % 4 === 0,
      )
    }
  }
  if (seed && !legacyJump) visitor(events, lap, seed)
  return events.sort((a, b) => a.d - b.d)
}

export class Run {
  constructor(fish = 0, emit = () => {}, seed = 0, legacyJump = false) {
    this.fish = fish
    this.seed = seed
    // Only the scorer restoring an already issued, pre-update ticket
    // uses the previous rule. No input or start option selects this.
    this.legacyJump = legacyJump
    this.emit = emit
    this.distance =
      this.ticks =
      this.laps =
      this.vx =
      this.x =
      this.y =
      this.vy =
      this.combo =
      this.maxCombo =
      this.avoids =
      this.perfects =
      this.closes =
      this.doubles =
      this.clock =
      this.focus =
      this.points =
      this.score =
      this.hits =
      this.buffer =
      this.slow =
      this.bounce =
        0
    this.cursor = 0
    this.impact = -Infinity
    this.lapStart = 0
    this.perfectAt = -Infinity
    this.perfectSide = 1
    this.accel = 1 - Math.exp((-(fish === 2 ? 32 : 21) * STEP * 0.21) / dishes[fish][5])
    this.v = speed(0, fish)
    this.events = plan(0, fish, seed, legacyJump).concat(plan(1, fish, seed, legacyJump))
    this.caught = null
  }
  // Use the normal belt speed throughout a wind-up. A plate bump can
  // extend the warning, but never pushes the hand back or shortens it.
  eta(e) {
    const seam = (this.laps + 1) * LENGTH
    if (e.contact > seam)
      return (
        (seam - this.distance) / speed(this.laps, this.fish) +
        (e.contact - seam) / speed(this.laps + 1, this.fish)
      )
    return (e.contact - this.distance) / speed(this.laps, this.fish)
  }
  step(input) {
    // bit 0 left, 1 right, 2 jump edge
    if (this.caught) return
    // A narrow escape slows the belt and the animated world by about 100 ms.
    // Steering, input sampling and score verification still use every tick.
    const dt = STEP * (1 - 0.62 * smooth(this.focus / 0.17)),
      fish = this.fish,
      stats = dishes[fish]
    this.ticks++
    this.clock += dt
    this.focus = Math.max(0, this.focus - STEP)
    const dir = ((input >> 1) & 1) - (input & 1)
    // A turn back from the rail gets a little extra thrust. Ease out
    // towards the centre so a fine adjustment still has the usual speed.
    const steering = 0.67 + 0.28 * smooth((-dir * this.x) / 0.09)
    this.vx += (dir * steering * stats[3] - this.vx) * this.accel
    this.x = clamp(this.x + this.vx * STEP, -LIMIT, LIMIT)
    if (Math.abs(this.x) >= LIMIT) this.vx = 0
    this.buffer = input & 4 ? 0.115 : Math.max(0, this.buffer - dt)
    this.bounce = Math.max(0, this.bounce - dt)
    if (this.buffer && this.y === 0) {
      this.buffer = 0
      this.vy = 1.235 * stats[4]
      this.emit('jump')
    }
    if (this.vy || this.y) {
      this.vy -= 3.9 * dt
      this.y += this.vy * dt
      if (this.y <= 0) {
        this.y = this.vy = 0
        this.bounce = 0.16
        this.emit('land')
      }
    }
    this.slow = Math.max(0, this.slow - dt)
    this.v += (speed(this.laps, fish) * (1 - (0.4 * this.slow) / 0.38) - this.v) * dt * 13
    this.distance += this.v * dt
    if (this.distance >= (this.laps + 1) * LENGTH) {
      this.laps++
      this.lapStart = this.ticks
      this.points += 500
      this.cursor = 0
      this.events = this.events
        .filter((e) => e.d > this.distance - 1)
        .concat(plan(this.laps + 1, fish, this.seed, this.legacyJump))
      this.emit('lap', this.laps)
    }
    while (this.events[this.cursor]?.done) this.cursor++
    for (let i = this.cursor; i < this.events.length; i++) {
      const e = this.events[i]
      if (e.done) continue
      const delta = e.d - this.distance
      if (delta > 2.5) break
      if (e.plate) {
        const dx = this.x - e.x
        if (delta < 0) {
          e.done = true
          continue
        }
        if (this.y < 0.049 && dx * dx + (delta * (e.stalled ? 1 : 0.91)) ** 2 < (R + e.r) ** 2) {
          this.vx = -Math.sign(e.x) * 0.65
          e.hitAt = this.distance
          e.hitTick = this.impact = this.ticks
          this.slow = fish === 2 ? 0.19 : 0.38
          this.combo = 0
          this.hits++
          e.done = e.hit = true
          this.emit('bump', e)
        }
        continue
      }
      if (!e.warned && this.eta(e) <= e.warning) {
        e.warned = true
        this.emit('warning', e)
      }
      if (e.pair && e.side > 0 && !e.sounded && this.eta(e) < JUMP_NOW) {
        e.sounded = true
        this.emit('leap')
      }
      if (this.distance < e.contact) continue
      const gap = e.side * this.x - (e.missed ? e.follow : e.threshold)
      if (e.pair && this.y <= HAND_HEIGHT && gap < 0) continue // other hand catches in this same step
      // A single hand follows the rim even in midair. Two diners reach low
      // together, leaving a single escape over their fingers.
      const lateral = !e.pair && !this.legacyJump
      if (gap >= 0 && (lateral || this.y <= HAND_HEIGHT)) {
        this.caught = e
        this.distance = e.contact
        this.emit('caught', e)
        break
      }
      if (e.retry && !e.missed) {
        e.missed = true
        e.contact = e.d + e.offset + 0.098
        continue
      }
      e.done = true
      e.cleared = this.ticks
      // A jump neither earns nor cancels a lateral near-miss bonus.
      const margin = lateral ? -gap : Math.max(-gap, this.y - HAND_HEIGHT)
      const lastMoment = (gap < 0 && this.vx * e.side < -0.12) || (!lateral && this.y > HAND_HEIGHT)
      const kind = e.pair
        ? 'pair'
        : margin <= 0.013 && lastMoment
          ? 'perfect'
          : margin <= 0.036
            ? 'close'
            : 'avoid'
      if (kind === 'perfect') {
        this.perfects++
        this.focus = 0.26
        this.perfectAt = this.ticks
        this.perfectSide = e.side
        e.perfect = true
      } else if (kind === 'close') this.closes++
      this.avoids++
      this.combo++
      this.maxCombo = Math.max(this.maxCombo, this.combo)
      // Two hands, one bonus and one sound. A failed jump earns neither.
      if (e.pair && this.events[i + 1]?.d === e.d) continue
      if (e.pair) this.doubles++
      const reward = awards[kind] + Math.min(10, this.combo - (e.pair ? 2 : 1)) * 5
      this.points += reward
      this.emit(kind, reward)
    }
    this.score = Math.floor(this.distance * 10) + this.points
  }
}
