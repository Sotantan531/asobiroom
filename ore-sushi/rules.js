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
export const speed = (lap, fish) =>
  Math.min(1.38, (0.81 + 0.065 * Math.min(8, lap) + 0.012 * Math.max(0, lap - 8)) * dishes[fish][2])
// Every forced jump has a full takeoff + landing interval before the next threat.
// Adjacent attacks are single-sided, so lateral evasion always stays available.
export function plan(lap, fish) {
  const events = []
  const advanced = lap >= 5,
    rush = lap >= 9
  const stride = lap === 0 ? 3 : 2
  let side = lap % 2 ? -1 : 1
  function attack(i, side, person, pair = false) {
    const seat = seats[i + (side === 1 ? 30 : 0)]
    const threshold = pair
      ? -0.006
      : -(0.038 + 0.003 * Math.min(lap, 8) + (fish === 5 ? 0.024 : 0) + (person === 3 ? 0.018 : 0))
    const d = lap * LENGTH + seat.d
    // A student can make a second pinch along the same reach. The whole
    // sequence has one score event and fits inside one ordinary jump.
    const retry = person === 1 && !pair
    events.push({
      d,
      contact: d - (retry ? 0.098 : 0),
      retry,
      seat,
      side,
      person,
      pair,
      threshold,
      warning: Math.max(1.02, 1.47 - lap * 0.06),
    })
  }
  for (let i = lap === 0 ? 3 : 1, j = 0; i < 30; i += stride, j++) {
    side = (j + lap) % 5 === 3 ? side : -side
    if (!lap && !j) side = 1
    const pair = lap >= 3 && (j + lap) % (rush ? 3 : 5) === 0
    const fan = (i + lap) % 6 === fish
    const person =
      rush && j % 4 === 1
        ? 4
        : pair
          ? 5
          : advanced && j % 5 === 1
            ? 6
            : lap && fan
              ? 3
              : lap >= 2 && j % 4 === 2
                ? 2
                : lap && j % 3 === 1
                  ? 1
                  : 0
    attack(i, side, person, pair)
    if (pair) attack(i, -side, 5, true)
    if (i + 1 >= 30) continue
    if (advanced && !pair && j % 5 === 2 && (j + 1 + lap) % (rush ? 3 : 5) !== 0) {
      attack(i + 1, -side, 5)
    }
  }
  for (let i = 1; i < 30; i++) {
    const d = lap * LENGTH + seats[i].d
    if (events.some((e) => Math.abs(e.d - d) < 0.5)) continue
    const bend = (i >= 7 && i <= 14) || i >= 22
    if (lap === 0 && ![1, 5, 10, 16, 20, 25, 28].includes(i)) continue
    if (lap > 0 && !bend && i % 4 && lap < 4) continue
    const big = lap >= 1 && i % (lap < 3 ? 16 : 8) === 0
    const snack = !lap && i === 1
    events.push({
      plate: true,
      d,
      fish: (i * 5 + lap + 3) % 6,
      x: snack ? -0.169 : (i + lap) % 3 === 1 ? -0.121 : 0.121,
      r: snack ? 0.064 : big ? 0.112 : R,
      big,
      stalled: bend && i % 4 === 0,
    })
  }
  // Narrow side dishes pass a centred plate with enough clearance. Leave
  // a clear landing after paired hands and a gap before the next attack.
  for (let i = 0; i < 30; i++) {
    const d = lap * LENGTH + seats[i].d
    if (!lap && i >= 5) continue
    if (events.some((e) => Math.abs(e.d - d) < 0.3)) continue
    const side = (lap + i) % 2 === 0 ? 1 : -1
    events.push({ plate: true, d, x: side * 0.168, r: 0.064, fish: (lap * 3 + i + 2) % 6 })
  }
  if (!lap) {
    for (const [d, x, fish] of [
      [0.73, -0.166, 4],
      [1.71, 0.166, 2],
      [3.37, -0.166, 1],
      [3.85, 0.166, 2],
      [4.1, -0.166, 4],
    ]) {
      events.push({ plate: true, d, x, r: 0.062, fish })
    }
  }
  return events.sort((a, b) => a.d - b.d)
}
export class Run {
  constructor(fish = 0, emit = () => {}) {
    this.fish = fish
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
      this.points =
      this.score =
      this.hits =
      this.buffer =
      this.slow =
      this.bounce =
        0
    this.cursor = 0
    this.impact = -Infinity
    this.accel = 1 - Math.exp((-(fish === 2 ? 32 : 18) * STEP * 0.21) / dishes[fish][5])
    this.v = speed(0, fish)
    this.events = plan(0, fish).concat(plan(1, fish))
    this.caught = null
  }
  // Use the normal belt speed throughout a wind-up. A plate bump can
  // extend the warning, but never pushes the hand back or shortens it.
  eta(e) {
    return (e.contact - this.distance) / speed(this.laps, this.fish)
  }
  step(input) {
    // bit 0 left, 1 right, 2 jump edge
    if (this.caught) return
    const dt = STEP,
      fish = this.fish,
      stats = dishes[fish]
    this.ticks++
    const dir = ((input >> 1) & 1) - (input & 1)
    this.vx += (dir * 0.59 * stats[3] - this.vx) * this.accel
    this.x = clamp(this.x + this.vx * dt, -LIMIT, LIMIT)
    if (Math.abs(this.x) >= LIMIT) this.vx = 0
    this.buffer = input & 4 ? 0.105 : Math.max(0, this.buffer - dt)
    this.bounce = Math.max(0, this.bounce - dt)
    if (this.buffer && this.y === 0) {
      this.buffer = 0
      this.vy = 1.2 * stats[4]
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
      this.points += 500
      this.cursor = 0
      this.events = this.events.filter((e) => e.d > this.distance - 1).concat(plan(this.laps + 1, fish))
      this.emit('lap', this.laps)
    }
    while (this.events[this.cursor]?.done) this.cursor++
    for (let i = this.cursor; i < this.events.length; i++) {
      const e = this.events[i]
      if (e.done) continue
      const delta = e.d - this.distance
      if (delta > 2.25) break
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
      if (this.distance < e.contact) continue
      const gap = e.side * this.x - e.threshold
      if (e.pair && this.y <= 0.048 && gap < 0) continue // other hand catches in this same step
      if (gap >= 0 && this.y <= 0.048) {
        this.caught = e
        this.distance = e.contact
        this.emit('caught', e)
        break
      }
      if (e.retry && !e.missed) {
        e.missed = true
        e.contact = e.d + 0.098
        continue
      }
      e.done = true
      const close = gap > -0.032 && this.y < 0.095
      this.avoids++
      this.combo++
      this.maxCombo = Math.max(this.maxCombo, this.combo)
      const reward = (close ? 100 : 50) + Math.min(10, this.combo - 1) * 5
      this.points += reward
      this.emit(close ? 'close' : 'avoid', reward)
    }
    this.score = Math.floor(this.distance * 10) + this.points
  }
}
