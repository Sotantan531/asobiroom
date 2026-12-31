import * as T from '../billiards/vendor/three.module.min.js'
import { station, forest, shrine, mine, pit, junctionAt, routeKey } from './course.js'
import { Batch, seed } from './surface.js'
import { boulder, garden, landmark, bores, blade, passage, canopy, overhang } from './landmarks.js'
import { entrance } from './entrance.js'
import { legs, tuning, smooth, mix, mouth, crest, valley, lavaPits, cliffLip } from './ride.mjs'
const { sin, cos, PI } = Math
const [, quarry, falls] = legs.map((l) => l.takeoff)
// Cut into the cave beyond the last supporting sleepers only on a fall.
// The near walls keep their ordinary shape right through the verdict.
function ravine(s) {
  const i = s < mine ? 0 : 1
  const z = s - legs[i].takeoff
  const { lip, far, floor } = lavaPits[i]
  if (z < lip - 1.2 || z > far + 6) return
  const cut = smooth((z - lip + 1.2) / 10) * smooth((far - z + 6) / 13)
  return { cut, floor, deep: z >= lip - 0.8 && z <= far + 2.6 }
}
function envelope(d) {
  const tunnel = d < forest,
    tropical = !tunnel
  const narrow = smooth((d - mouth - 3) / 8)
  const base = tunnel ? mix(3.95, 3.26 + sin(d * 0.14) * 0.28, narrow) : 6.8
  const turn = junctionAt(d, 12, 17)
  const widen =
    turn && d < forest
      ? 9 * smooth((d - turn.fork + 6) / 14) * (1 - smooth((d - turn.fork - tuning.forkMouth) / 12))
      : 0
  const height = tunnel ? mix(4.95, 4.72 + sin(d * 0.21) * 0.3, narrow) : 12
  const level = tropical
    ? -1.28
    : -2.95 - 8.05 * smooth((d - mine) / 32) * (1 - smooth((d - quarry - 32) / 24))
  return { tunnel, tropical, cliff: false, base: base + widen, height, level }
}
// Keep the ordinary jungle behind the far bank, out of sight from the
// river. The fourth dive travels further before it goes underwater.
const overRiver = (s) =>
  (s >= falls + cliffLip(2) && s <= falls + 79) || (s >= pit + cliffLip(3) && s <= pit + 102)
function terrain(batch, s0, s1, rand, falling) {
  // Adjacent chunks share the same rings. A second scattering of fractured
  // buttresses hides repetition of the continuous tunnel lining.
  let prev, prevBed, prevLower
  for (let s = s0; s <= s1; s++) {
    const lower = falling && overRiver(s)
    const { at, origin, r } = station(s)
    const pit = falling && ravine(s)
    const section = lower
      ? { tunnel: false, tropical: true, cliff: true, base: 17, height: 15, level: -33 }
      : envelope(s)
    if (pit) {
      section.base += 8.6 * pit.cut
      section.height += 7.8 * pit.cut
      if (pit.deep) section.level = pit.floor
    }
    const { tunnel, tropical, cliff, base, height, level } = section
    // Follow both outer banks across a jungle switch. A wall following
    // just the ridden rail would run across the other track in plain sight.
    const fork = tropical && junctionAt(s)
    const split = fork && s - fork.fork
    const other = fork && split < tuning.forkMouth + 20 && station(s, -1)
    const towardOther = other && other.origin.clone().sub(origin).dot(r)
    const dark = s < crest + 7 || (s > quarry + 36 && s < forest - 4)
    const count = 30
    const row = []
    for (let i = 0; i <= count; i++) {
      const a = PI * ((i / count) * 1.88 - 0.94)
      const noise =
        sin(s * 0.49 + cos(i * 1.52 + sin(s * 0.83))) +
        0.42 * cos(i * 37 + s * 32) +
        0.3 * sin(s * 3.71 + i * 0.716)
      const radius = base * (1 + 0.087 * noise)
      const x =
          radius *
          (Math.abs(a) > PI * 0.5
            ? Math.sign(a) * (1 + Math.max(0, -cos(a)) * (tunnel ? 4 * Math.min(1, 4 / base) : 0.2))
            : sin(a)),
        y = Math.max(0, cos(a)) * (height + noise * 0.41) + Math.min(0, cos(a)) * (-level * 2.3 + 6)
      const p = at(x, y)
      if (other && towardOther * x > 0) p.lerp(other.at(x, y), smooth((tuning.forkMouth + 20 - split) / 12))
      // Break up the skyline above each bank without moving the walls
      // inward or changing the position of the path beneath the canopy.
      if (cliff && cos(a) > 0) {
        // Seen from the lip, tuck the continuous wall below the rounded
        // outcrops and their leaves. Keep the skyline level across seams.
        p.y = origin.y + cos(a) * (5.4 + 2.3 * sin(s * 0.28 + i) + noise)
      } else if (tropical && Math.abs(i - 15) === 6) p.y += 0.92 * noise + 1.18 * sin(s * 0.42 + i)
      // The drop crosses a shaft. Its floor is level and its lower
      // walls are plumb, while the upper arch bends with the tracks.
      if (s < valley && cos(a) < 0) {
        p.z = origin.z
        p.y = origin.y + cos(a) * (origin.y + 13)
      }
      const warm = pit?.deep
        ? 0.32 + 0.86 * smooth((2 - y) / 16)
        : dark
          ? 0.075
          : Math.max(0.06, 1.16 - 0.24 * y)
      row.push(
        batch.vertex(
          p,
          i * (cliff ? 0.95 : 0.193) + (tunnel ? Math.sign(a) * Math.max(0, -cos(a)) * 2.8 : 0),
          s * 0.23,
          tropical ? 7 : 0,
          (dark ? 0.47 : 1) * (0.82 + 0.19 * noise),
          warm,
        ),
      )
      if (prev && i && (tunnel || !tropical || Math.abs(i - 15) > 6))
        batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
    }
    prev = row
    // The cliff faces replace the vertical joins between the two levels.
    // A strip of water or lava must never stretch over the precipice.
    if (prevLower !== lower) prevBed = null
    prevLower = lower
    const bed = pit?.deep ? null : []
    for (let j = 0; bed && j <= 14; j++) {
      const x = (j - 7) * (cliff ? 4 : Math.max(base / 5.2, tunnel ? 1.52 : 2.14))
      const y = level + 0.11 * sin(1.83 * s + x * 0.8) + 0.046 * cos(4 * x - s * 0.38)
      const i = batch.vertex(
        origin.y ? new T.Vector3(x, y, origin.z) : at(x, y),
        x * 0.14,
        s * 0.122,
        tropical ? 6 : 5,
      )
      bed.push(i)
      if (j && prevBed) batch.quad(prevBed[j - 1], prevBed[j], i, bed[j - 1])
    }
    prevBed = bed
    if (s === s1) break
    if (pit?.deep) continue
    if (lower) {
      if (s % 3 === 0)
        for (const k of [-1, 1]) {
          const x = k * (11.3 + rand() * 4)
          const h = 24.4 + rand() * 6
          boulder(batch, at(x, -22), 3.6 + 2 * rand(), h, 7, rand)
          const crown = at(x, -22 + h * 0.88)
          for (let j = 0; j < 7; j++)
            blade(
              batch,
              crown,
              j * 0.899,
              2 + rand() * 4,
              rand() * 3 - 1.7,
              0.43 + rand() * 0.87,
              rand(),
              rand,
            )
          boulder(batch, at(k * (6.8 + rand() * 6), -33.65), 1.2 + rand(), 2 + rand() * 2, 7, rand)
        }
      continue
    }
    for (let k of [-1, 1]) {
      if (tunnel) {
        if (s < mouth + 5) continue
        const r = 0.48 + rand() * 0.88
        boulder(
          batch,
          at(k * (base * 0.98 + r * 0.42), 0.65 + rand() * 3.1),
          r,
          1 + rand() * 2.1,
          tropical ? 7 : 0,
          rand,
          dark ? 0.08 : 0.96,
        )
        if (s > crest + 9 && !junctionAt(s, 0, 17)) {
          const tip = at(k * rand() * 2.7, height - 0.61 + rand() * 0.67)
          boulder(batch, tip, 0.32 + rand() * 0.91, rand() * 1.4 + 1, 0, rand, dark ? 0.08 : 0.52)
          if (rand() > 0.54) boulder(batch, tip, 0.264, -0.65 - rand() * 0.62, 0, rand, 0.33)
        }
      } else if (!junctionAt(s, 0, 17)) {
        boulder(batch, at(k * (4.6 + rand() * 2), rand() * 2), 1.15 + rand() * 1.6, 3 + rand() * 5, 7, rand)
        boulder(
          batch,
          at(k * (1.74 + rand() * 3.7), -1.7),
          0.44 + rand() * 0.45,
          0.55 + rand() * 0.95,
          7,
          rand,
        )
      }
    }
  }
}
function curtain(batch, s) {
  const { at } = station(s)
  const { height, base, level, tropical, tunnel } = envelope(s)
  const sign = s % 2 === 0 ? 1 : -1,
    w = tunnel ? 0.44 : tropical ? 4 : 2.8
  let prev
  for (let j = 0; j <= 15; j++) {
    const k = j / 15
    const row = []
    for (let i = 0; i <= 10; i++) {
      const x = (i * 0.2 - 1) * w
      const y = mix(level - 0.62, tunnel ? height - 0.44 : height, k)
      const wind = sin(5 * x + k * 8) * 0.29 + 0.18 * sin(x * 7.27 + k * 6)
      const p = at(sign * ((tropical ? 4.65 : base * 0.71) + wind + 1.42 * k * k), y, x)
      row.push(batch.vertex(p, x * 0.38, y * 0.094, tropical ? 10 : 9))
      if (prev && i) batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
    }
    prev = row
  }
}
function chunk(a, b, material, falling) {
  const group = new T.Group(),
    rand = seed(79 + a),
    batch = new Batch()
  a = Math.max(a, Math.floor(mouth))
  // Keep the first props at the mouth identical when the bank beyond
  // them changes. Filling the river consumes a different number of seeds.
  terrain(batch, a, b, seed(79 + a), falling)
  for (let s = a; s < b; s++) {
    if (s < crest + 3 || (falling && (overRiver(s) || ravine(s)))) continue
    if (s < valley) {
      // Spaced vertical trestles give the incline a gravity reference.
      const { at, origin } = station(s)
      for (const k of [-1, 1]) {
        const post = at(k * 1.85)
        const foot = post.clone()
        foot.y = -3
        if (s % 5 === 0) {
          batch.beam(foot, post.clone().setY(origin.y + 1.25), 0.23, 0.25, 1, 0.84)
          for (const h of [0.05, 1.1])
            batch.beam(post.clone().setY(origin.y + h), post.clone().setY(origin.y + h + 0.12), 0.31, 0.31, 3)
          batch.beam(post.clone().setY(origin.y + 1.25), post.clone().setY(origin.y + 1.48), 0.16, 0.16, 11)
        }
        const end = station(s + 1).at(k * 1.85)
        for (const h of [0.34, 0.92])
          batch.beam(post.clone().setY(origin.y + h), end.clone().setY(end.y + h), 0.051, 0.051, 3, 1.35)
      }
      if (s % 13 === 0) landmark(batch, s, rand)
      continue
    }
    const turn = junctionAt(s, 9, 18)
    if (turn) {
      if (s === Math.ceil(turn.fork + 10)) {
        bores(batch, turn, seed(581 + s))
        group.userData.lastRing = turn.straight + 13
      }
      if (s > forest && s % 3 === 0 && (s < turn.fork + 3 || s > turn.straight + 6))
        garden(batch, s, rand, 0.3)
      continue
    }
    const jungle = s > forest - 2
    // Hanging vines over the last ties stay put as the ravine opens up.
    const bank = s === Math.floor(falls + 8) || s === Math.floor(pit + 8)
    if (bank) overhang(batch, s, seed(127 + s))
    if (bank || (s > forest + 6 && s < pit - 8 && s % 13 === 0)) canopy(batch, s, seed(983 + s))
    if (s % 12 === 0 && !jungle && s < forest - 5) landmark(batch, s, rand)
    if (jungle && s % 3 === 0) garden(batch, s, rand)
    if (s % 19 === 0 && s < pit) curtain(batch, s)
  }
  const feature = Math.floor(legs[2].ask + 17) | 1
  if (a <= feature && feature < b) curtain(batch, feature)
  if (a <= forest && forest < b) passage(batch, forest, seed(Math.round(forest * 711)))
  group.add(batch.build(material))
  return group
}
export function createWorld(group, material) {
  const chunks = new Map()
  const portal = new Batch()
  entrance(portal, station(mouth).at)
  const cliff = portal.build(material)
  group.add(cliff)
  return (frame, range) => {
    const { d, stage, skippedDistance = 0 } = frame
    cliff.visible = d < crest + 9
    const stop = Math.min(shrine, d + range + 18)
    for (const [s, g] of chunks) g.visible = g.userData.lastRing >= d && s < stop
    function place(s, b, offset) {
      // During the entire approach and all normal passes, keep the
      // ordinary corridor in the cache. A fall replaces only the pieces
      // past the lip. Replay must evict those pieces even on the same route.
      const falling = frame.cliff && stage < 4 && b >= legs[stage].verdict + cliffLip(stage) - 1.2
      const key = routeKey(s + 30) * 2 + Number(!!falling)
      const old = chunks.get(s)
      if (old && old.userData.path !== key) {
        group.remove(old)
        old.traverse((x) => x.geometry?.dispose())
        chunks.delete(s)
      }
      if (!chunks.has(s)) {
        const g = chunk(s, b, material, falling)
        g.userData.falling = !!falling
        g.userData.path = key
        group.add(g)
        chunks.set(s, g)
      }
      const part = chunks.get(s)
      part.visible = true
      if (offset) part.position.copy(offset)
      else part.position.set(0, 0, 0)
    }
    // An early answer removes unused straight track *beyond* the rider.
    // Carry the existing trees, pillars and rock faces into the approach
    // unchanged, joining the new section at a ring beyond the lit track.
    const grid = (s) => Math.floor(s / 18) * 18
    const { lock, fork } = legs[stage]
    let start = Math.max(grid(mouth), grid(d - 12))
    if (stage < 4 && skippedDistance > 0 && d < fork + 5) {
      const cut = grid(lock - skippedDistance + tuning.sight + 19)
      const offset = station(lock).f.multiplyScalar(skippedDistance)
      for (let s = grid(d - skippedDistance - 12); s < cut; s += 18) place(s, s + 18, offset)
      const seam = Math.floor(cut + skippedDistance)
      if (start < seam) {
        start = grid(seam - 1) + 18
        if (seam !== start) place(seam, start)
      }
    }
    for (let s = start; s < stop; s += 18) {
      place(s, Math.min(s + 18, Math.ceil(shrine)))
    }
    // Bounded cache; retain the opening for retries.
    for (const [s, g] of chunks)
      if (s > 56 && Math.abs(d - s) > 154) {
        group.remove(g)
        g.traverse((x) => x.geometry?.dispose())
        chunks.delete(s)
      }
  }
}
