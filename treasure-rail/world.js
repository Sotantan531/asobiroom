import * as T from '../billiards/vendor/three.module.min.js'
import { station, forest, shrine, mine, pit, junctionAt, routeKey } from './course.js'
import { Batch, seed } from './surface.js'
import { boulder, garden, landmark, bores, blade, passage, canopy, overhang } from './landmarks.js'
import { entrance, gateRelief } from './entrance.js'
import { ledge, stem } from './timbering.js'
import { glacier, iceCliff } from './ice.js'
import {
  legs,
  tuning,
  smooth,
  mix,
  mouth,
  startCue,
  crest,
  valley,
  timberFrames,
  lavaPits,
  cliffLip,
  pose,
} from './ride.mjs'
const { sin, cos, PI } = Math
const [, quarry, falls] = legs.map((l) => l.takeoff)
// Flare out the ceiling into a shaft. From the crest the rider can see
// the river running across its floor, well below the rails.
const shaft = (s) => smooth((s - crest - 9) / 21) * smooth((valley - s - 2) / 31)
// The channel opens out into a pool under the last bend.
const basin = (s) => smooth((s - valley + 43) / 24) * smooth((valley + 6 - s) / 20)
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
  // The rock stays close to each outer rail through the switch. The
  // common ceiling dips a little where the two bores meet.
  const turn = tunnel && junctionAt(d, 10)
  const throat = turn ? smooth((d - turn.fork + 10) / 9) * smooth((turn.fork + 41 - d) / 13) : 0
  const height = tunnel ? mix(4.95, 4.72 + sin(d * 0.21) * 0.3, narrow) : 12
  const level = tropical
    ? -1.28
    : -2.95 - 8.05 * smooth((d - mine) / 32) * (1 - smooth((d - quarry - 32) / 24))
  const open = shaft(d)
  return {
    tunnel,
    tropical,
    cliff: false,
    base: mix(base, 2.86, throat) + open * 1.72 + 1.38 * basin(d),
    height: mix(height, 4.01, throat) + open * 5.9 + 2.36 * (1 - smooth((d - mouth - 6) / 4)),
    throat,
    level,
  }
}
// Keep the ordinary jungle behind the far bank, out of sight from the
// river. The fourth dive travels further before it goes underwater.
const overRiver = (s) =>
  (s >= falls + cliffLip(2) && s <= falls + 79) || (s >= pit + cliffLip(3) && s <= pit + 102)
const bottoms = [2, 3].map((stage) => pose(stage, 'WRONG', tuning.wrong).d)
// Cross sections are sampled in course coordinates, so both banks keep
// the same bends wherever the streaming mesh happens to be cut.
function cutBank(s, k, ice) {
  const stage = s < pit ? 2 : 3
  const z = s - bottoms[stage - 2]
  const a = stage === 3 ? -1 : 1
  const bend = a * (2.52 * sin(0.179 * z) + 1.31 * sin(0.343 * z + 1.41)) * smooth(Math.abs(z) / 5)
  const shelf = 1.63 * cos(0.26 * z + 2.1 * k) + 0.68 * sin(0.48 * z + stage * k)
  const gorge = ice ? 0.81 * shelf + 0.72 * sin(0.31 * z + 0.7 * k) : shelf
  return { bend, width: Math.max(7.2, 10.51 + gorge + 1.53 * cos(z * 0.31 + 0.42)), z }
}
function terrain(batch, s0, s1, rand, falling, ice) {
  // Adjacent chunks share the same rings. A second scattering of fractured
  // buttresses hides repetition of the continuous tunnel lining.
  let prev, prevBed, prevLower
  for (let s = s0; s <= s1; s++) {
    const lower = falling && overRiver(s)
    const here = station(s)
    const { at, origin } = here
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
    // Eroded rock shelves pass above the rider at regular height
    // intervals, making the gathering speed visible in the dark shaft.
    const ledge = s < valley ? shaft(s) * (0.5 + 0.5 * cos((origin.y - 3.4) * 0.76)) ** 3 : 0
    const roof = height - 3.6 * ledge
    // The outer walls follow the two bends, even if the cart takes
    // the middle track. Rejoin the ridden ring behind the dividers.
    const fork = junctionAt(s)
    const split = fork && s - fork.fork
    const share = fork && smooth((tuning.forkMouth + 20 - split) / 15)
    const leftBank = share && (fork.dir < 0 ? here : station(s, -fork.rightBranch))
    const rightBank = share && (fork.dir > 0 ? here : station(s, fork.rightBranch))
    const bankPoint = (x, y) => {
      const p = at(x, y)
      if (share) {
        const edge = x < 0 ? leftBank : rightBank
        if (edge === here && x !== 0) return p
        const target = edge.at(x, y)
        if (x === 0) target.lerp(leftBank.at(0, y), 0.5)
        p.lerp(target, share)
      }
      return p
    }
    const dark = s < crest + 7 || (s > quarry + 36 && s < forest - 4)
    // Sample the nearest lamp on each wall in metres along the rail.
    // Adjacent chunks share their end rings, including their illumination.
    const lit = tunnel && !pit && s > 0
    const along = lit && junctionAt(s, 10, 16)
    const offset = along ? s - along.fork + 0.32 : 0
    const reach = (dz) =>
      along ? Math.min(Math.abs(offset + 6), Math.abs(offset - 11)) : dz - 24 * Math.round(dz / 24)
    const left = reach(s + 12.32) ** 2
    const right = reach(s + 0.32) ** 2
    const count = 30
    const row = []
    for (let i = 0; i <= count; i++) {
      const a = PI * ((i / count) * 1.88 - 0.94)
      const noise =
        sin(s * 0.49 + cos(i * 1.52 + sin(s * 0.83))) +
        0.42 * cos(i * 37 + s * 32) +
        0.3 * sin(s * 3.71 + i * 0.716)
      const radius = (base - 1.12 * ledge) * (1 + (tunnel ? 0.064 : 0.087) * noise)
      const x =
          radius *
          (Math.abs(a) > PI * 0.5
            ? Math.sign(a) *
              (1 +
                Math.max(0, -cos(a)) * (tunnel ? (4 - 3.52 * section.throat) * Math.min(1, 4 / base) : 0.2))
            : sin(a)),
        y = Math.max(0, cos(a)) * (roof + noise * 0.41) + Math.min(0, cos(a)) * (-level * 2.3 + 6)
      const bank = cliff && cutBank(s, Math.sign(x), ice)
      const p = bankPoint(bank ? bank.bend + (x * (bank.width + 4.5)) / 17 : x, y)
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
        // Taper back into the channel before reaching the lava. The
        // normal tunnel's flared skirt would leave a gap from above.
        const toeRadius = Math.min(5.4 + basin(s), radius + 0.37 * noise)
        p.x = mix(x, Math.sign(x) * toeRadius, smooth((valley - s) / 16))
        p.z = origin.z
        p.y = origin.y + cos(a) * (origin.y + 13)
      }
      const warm = pit?.deep
        ? 0.32 + 0.86 * smooth((2 - y) / 16)
        : dark
          ? 0.075
          : Math.max(0.06, 1.16 - 0.24 * y)
      const spill = lit ? 1.22 / (1 + 0.26 * ((x < 0 ? left : right) + (y - 1.72) ** 2)) : 0
      row.push(
        batch.vertex(
          p,
          i * (cliff ? 0.95 : 0.193) + (tunnel ? Math.sign(a) * Math.max(0, -cos(a)) * 2.8 : 0),
          s * (tunnel ? 0.159 : 0.23),
          tropical ? 7 : 0,
          (dark ? 0.72 : 1) * (0.85 + 0.13 * noise + 0.8 * spill),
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
    // The river lies in the world XZ plane. Mapping the current by rail
    // distance would squeeze the texture by a factor of five on the drop.
    const fire = smooth((valley + 22 - s) / 15)
    const z = fire ? -origin.z : s
    const bedCount = tunnel ? 20 : 14
    for (let j = 0; bed && j <= bedCount; j++) {
      const x = (j - bedCount / 2) * (cliff ? 4 : Math.max(base / 5.2, tunnel ? 1.1 : 2.14))
      const y =
        ice && tropical
          ? level
          : level + 1.62 * fire + 0.11 * sin(1.83 * z + x * 0.8) + 0.046 * cos(4 * x - z * 0.38)
      const i = batch.vertex(
        origin.y ? new T.Vector3(x, y, origin.z) : bankPoint(x, y),
        x * 0.14,
        z * 0.122,
        tropical ? 6 : 5,
      )
      bed.push(i)
      if (j && prevBed) batch.quad(prevBed[j - 1], prevBed[j], i, bed[j - 1])
    }
    prevBed = bed
    if (s === s1) break
    if (pit?.deep) continue
    if (ice && tropical) {
      if (lower) iceCliff(batch, s, cutBank)
      else glacier(batch, s)
      continue
    }
    if (lower) {
      if (s % 3 === 0)
        for (const k of [-1, 1]) {
          const bank = cutBank(s, k, false)
          const x = bank.bend + k * (bank.width + 1.72 + rand() * 2.41)
          const h = 24.6 + rand() * 5.2 + 3.3 * sin(bank.z * 0.27 + k)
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
          const toe = bank.bend + k * (bank.width - 2.06 + rand() * 1.9)
          boulder(batch, at(toe, -33.65), 2.17 + rand(), 2 + rand() * 4, 7, rand)
          const spur = Math.max(0, cos(bank.z * 0.284 + 1.59 * k))
          boulder(batch, at(x - k * 2.1, -31), 2.81 + spur * 2.36, 3.2 + spur * 9.1, 7, rand)
          if (spur > 0.5) groveAtFoot(batch, at(toe, -29.91), rand)
        }
      continue
    }
    for (let k of [-1, 1]) {
      if (tunnel) {
        if (s < mouth + 7) continue
        const r = 0.71 + rand() * 0.71
        boulder(
          batch,
          bankPoint(k * (base * 0.99 + r * (0.53 + 0.49 * section.throat)), 0.19 + rand() * 2.7),
          r,
          1.24 + rand() * 1.88,
          0,
          rand,
          dark ? 0.08 : 0.96,
        )
        if (s < valley) {
          // Keep the rock embedded in the swept roof even on a
          // near-vertical cross section.
          const tip = at(k * rand() * 1.65, roof + 0.21)
          boulder(batch, tip, 0.79 + rand() * 0.72, 1.7 + rand(), 0, rand, 0.45)
        } else if (!junctionAt(s, 0, 17)) {
          const tip = at(k * rand() * 2.7, height - 0.31 + 0.56 * section.throat + rand() * 0.67)
          boulder(batch, tip, 0.73 + rand() * 1.06, rand() * 1.1 + 0.82, 0, rand, dark ? 0.08 : 0.52)
          if (rand() > 0.79) boulder(batch, tip, 0.264, -0.57 - rand() * 0.47, 0, rand, 0.33)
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
function groveAtFoot(batch, crown, rand) {
  for (let j = 0; j < 6; j++)
    blade(batch, crown, j * 1.047, 1.24 + rand() * 1.43, rand() * 1.49, 0.28 + rand() * 0.37, rand(), rand)
}
// Three rivulets well up in a cleft, creep down the basalt shelf and
// drop to the river in rounded strands. Keep the nearest edge outside
// the uprights, even in the narrowest sections of the bore.
function seep(batch, s, at, level, base, sign) {
  const rand = seed(438 + s)
  const lip = 0.66 + rand() * 1.32
  const reach = Math.max(2.58, base - 0.33)
  const bank = (x, y, z) => at(sign * x, y, z)
  for (const side of [-1, 1]) {
    boulder(batch, bank(reach + 0.45, lip - 0.33, side * 0.64), 0.78, 1.39, 0, rand, 0.66)
  }
  boulder(batch, bank(reach + 0.64, lip - 1.4, 0), 1.06, 1.36, 0, rand, 1.16)
  for (const k of [-1, 0, 1]) {
    const radius = k ? 0.047 + rand() * 0.058 : 0.147 + 0.065 * rand()
    const drift = rand() * 0.22
    const count = 8
    const rows = 21
    let prev
    for (let j = 0; j <= rows; j++) {
      const u = j / rows
      const y = mix(level - 0.48, lip + 0.04, u)
      const arc = 1 - smooth((lip - y) / 1.02)
      const fall = 1 - smooth((lip - y) / (lip - level))
      const w = radius * (0.73 + arc * 0.53 + 0.14 * sin(3 * y + k) + 1.25 * (1 - u) ** 9)
      const root = k * (0.37 - 0.21 * arc) + drift * (1 - arc) + 0.056 * cos(2 * y + k)
      const x = reach - 0.36 + 0.26 * fall + 1.27 * arc ** 4
      for (let i = 0; i <= count; i++) {
        const a = (2 * PI * i) / count
        const r = w * (1 + 0.06 * sin(y + 3 * a))
        const point = bank(x + cos(a) * r, y, root + sin(a) * r * (1.32 + arc))
        const id = batch.vertex(point, i / count, y * 0.294, 9, 1, drift)
        if (i && j) batch.quad(prev + i - 1, prev + i, id, id - 1)
      }
      prev = batch.positions.length / 3 - count - 1
    }
  }
}
function curtain(batch, s) {
  const { at } = station(s)
  const { height, base, level, tunnel } = envelope(s)
  const sign = s % 2 === 0 ? 1 : -1
  if (tunnel) return seep(batch, s, at, level, base, sign)
  const w = 4
  let prev
  for (let j = 0; j <= 15; j++) {
    const k = j / 15
    const row = []
    for (let i = 0; i <= 10; i++) {
      const x = (i * 0.2 - 1) * w
      const y = mix(level - 0.62, height, k)
      const wind = sin(5 * x + k * 8) * 0.29 + 0.18 * sin(x * 7.27 + k * 6)
      const p = at(sign * (4.65 + wind + 1.42 * k * k), y, x)
      row.push(batch.vertex(p, x * 0.38, y * 0.094, 10, x / w, (1 - k) ** 8))
      if (prev && i) batch.quad(prev[i - 1], prev[i], row[i], row[i - 1])
    }
    prev = row
  }
}
function chunk(a, b, material, falling, ice) {
  const group = new T.Group(),
    rand = seed(79 + a),
    batch = new Batch()
  const crowns = []
  a = Math.max(a, Math.floor(mouth))
  // Keep the first props at the mouth identical when the bank beyond
  // them changes. Filling the river consumes a different number of seeds.
  terrain(batch, a, b, seed(79 + a), falling, ice)
  for (let s = a; s < b; s++) {
    if (ice && s > forest - 2 && !junctionAt(s)) continue
    if (s < crest) continue
    if (falling && (overRiver(s) || ravine(s))) continue
    if (s < valley) {
      // In the steepest part, tie the rails into the rock with horizontal
      // braces. Hanging trestles all the way to the floor here would read
      // as a second set of parallel tracks when seen from above.
      const { at, origin } = station(s)
      const distance = s - Math.ceil(crest)
      if (timberFrames.includes(s)) landmark(batch, s, rand)
      if (distance % 10 === 6) {
        const room = shaft(s)
        ledge(batch, at, s, 2.55 + room * 1.38, 2.23 + room * 2.43, 2.15, 0.19)
      }
      // Vary the banks in world space. At 79 degrees, a metre of rail
      // advances just 19 cm along the river.
      if (origin.y < 39 && (origin.y < 8 || distance % 3 === 0)) {
        for (const k of [-1, 1]) {
          const toe = new T.Vector3(k * (3.68 + 1.38 * basin(s) + 0.61 * rand()), -1.47, origin.z)
          boulder(batch, toe, 0.82 + rand() * 0.58, 1.04 + rand() * 1.5, 0, rand, 1.28)
        }
      }
      if (distance >= 15 && distance < 75) {
        if (distance % 6 === 3) {
          const deck = at(0, -0.68)
          const width = envelope(s).base + 0.58
          const beam = (x, y) => new T.Vector3(x, deck.y + y, deck.z)
          batch.beam(beam(-width, 0), beam(width, 0), 0.32, 0.29, 1)
          for (const k of [-1, 1]) {
            batch.beam(beam(k * 1.49, 0), beam(k * width, -2.15), 0.22, 0.23, 1)
            batch.beam(beam(k * 1.58, -0.2), beam(k * 1.58, 0.2), 0.41, 0.39, 3)
          }
        }
        continue
      }
      for (const k of [-1, 1]) {
        const post = at(k * 1.85)
        const foot = post.clone()
        foot.y = -3
        if (distance % 5 === 0 || distance === 14) {
          batch.beam(foot, post.clone().setY(origin.y + 1.25), 0.23, 0.25, 1, 0.84)
          for (const h of [0.05, 1.1])
            batch.beam(post.clone().setY(origin.y + h), post.clone().setY(origin.y + h + 0.12), 0.31, 0.31, 3)
          const ring = [
            [1.24, 0.148],
            [1.32, 0.099],
            [1.39, 0.084],
            [1.44, 0.12],
            [1.53, 0.011],
          ]
          stem(
            batch,
            ring.map(([h]) => post.clone().setY(origin.y + h)),
            ring.map(([, r]) => r),
            8,
            3,
            1.33,
            0.43,
          )
        }
        const end = station(s + 1).at(k * 1.85)
        if (distance !== 14 && distance < 90)
          for (const h of [0.34, 0.92])
            batch.beam(post.clone().setY(origin.y + h), end.clone().setY(end.y + h), 0.051, 0.051, 3, 1.35)
      }
      continue
    }
    const turn = junctionAt(s, 9, 18)
    if (turn) {
      if (s === Math.ceil(turn.fork + 10)) {
        bores(batch, turn, seed(581 + s), ice, () => {
          const leaves = new Batch()
          crowns.push(leaves)
          return leaves
        })
        group.userData.lastRing = turn.straight + 13
      }
      if (!ice && s > forest && s % 3 === 0 && (s < turn.fork + 3 || s > turn.straight + 6))
        garden(batch, s, rand, 0.3)
      continue
    }
    const jungle = s > forest - 2
    // Hanging vines over the last ties stay put as the ravine opens up.
    const bank = s === Math.floor(falls + 8) || s === Math.floor(pit + 8)
    if (bank) overhang(batch, s, seed(127 + s))
    if (bank || (s > forest + 6 && s < pit - 8 && s % 13 === 0)) canopy(batch, s, seed(983 + s))
    if (s % 12 === 0 && !jungle && s < forest - 5) landmark(batch, s, rand)
    if (s % 12 === 6 && !jungle && s < forest - 8)
      ledge(batch, station(s).at, s, 2.43 + 0.3 * cos(s * 0.22), 2.15 + 0.24 * sin(s * 0.13), 1.82)
    if (jungle && s % 3 === 0) garden(batch, s, rand)
    if (s % 19 === 0 && s < pit) curtain(batch, s)
  }
  const feature = Math.floor(legs[2].ask + 17) | 1
  if (!ice && a <= feature && feature < b) curtain(batch, feature)
  if (!ice && a <= forest && forest < b) passage(batch, forest, seed(Math.round(forest * 711)))
  group.add(batch.build(material))
  for (const leaves of crowns) {
    const mesh = leaves.build(material)
    mesh.name = 'curved-canopy'
    mesh.geometry.computeBoundingBox()
    group.add(mesh)
  }
  return group
}
export function createWorld(group, material) {
  const chunks = new Map()
  const portal = new Batch()
  entrance(portal, station(mouth).at)
  const cliff = portal.build(material)
  const relief = new Batch()
  gateRelief(relief, station(mouth + 6.82).at)
  const gate = relief.build(material)
  gate.name = 'sandstone-gate'
  group.add(cliff, gate)
  return (frame, range) => {
    const { d, stage, skippedDistance = 0 } = frame
    cliff.visible = d < crest + 9
    gate.visible = d < crest + 1
    if (gate.visible) {
      const age = frame.phase === 'HOME' ? 0 : (frame.age ?? startCue.gate)
      const open = smooth((age - startCue.snap) / (startCue.gate - startCue.snap))
      gate.position.y = mix(-1.96, 0.45, open)
    }
    const stop = Math.min(shrine, d + range + 18)
    // Keep streaming in front of the rider. Only submit the nearby
    // pieces while every view ray ends in the fully opaque canopy or
    // spindrift. Restore full range before the cliff opens.
    const shaded = d > forest + 4 && !frame.cliff
    const eye = shaded && station(d).at(0, tuning.eye)
    const reach = tuning.jungleShade + 3
    for (const g of chunks.values()) g.visible = false
    function place(s, b, offset) {
      // During the entire approach and all normal passes, keep the
      // ordinary corridor in the cache. A fall replaces only the pieces
      // past the lip. Replay must evict those pieces even on the same route.
      const falling = frame.cliff && stage < 4 && b >= legs[stage].verdict + cliffLip(stage) - 1.2
      const ice = !!frame.ice && b >= forest - 2
      const key = routeKey(s + 30) * 4 + Number(!!falling) * 2 + Number(ice)
      const old = chunks.get(s)
      if (old && old.userData.path !== key) {
        group.remove(old)
        old.traverse((x) => x.geometry?.dispose())
        chunks.delete(s)
      }
      if (!chunks.has(s)) {
        const g = chunk(s, b, material, falling, ice)
        g.userData.falling = !!falling
        g.userData.ice = ice
        g.userData.path = key
        group.add(g)
        chunks.set(s, g)
      }
      const part = chunks.get(s)
      part.visible = !shaded || s + (offset ? skippedDistance : 0) < d + 2 * tuning.jungleShade
      if (offset) part.position.copy(offset)
      else part.position.set(0, 0, 0)
      if (part.children.length > 1) {
        const local = shaded && eye.clone().sub(part.position)
        for (const mesh of part.children) {
          if (mesh.name === 'curved-canopy')
            mesh.visible = !shaded || mesh.geometry.boundingBox.distanceToPoint(local) < reach
        }
      }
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
    // The galleries live in the chunk at the throat. A seek or a
    // renderer restart can land beyond it.
    const throat = grid(Math.ceil(fork + 10))
    if (stage < 4 && throat < start && d <= legs[stage].straight + 13 && junctionAt(fork)) {
      place(throat, throat + 18)
    }
    for (let s = start; s < stop; s += 18) {
      place(s, Math.min(s + 18, Math.ceil(shrine)))
    }
    // A fast answer moves the current section by up to 225 m without
    // changing its cache key. Let it pass behind the eye before evicting it.
    for (const [s, g] of chunks)
      if (!g.visible && s > 56 && Math.abs(d - s) > 154) {
        group.remove(g)
        g.traverse((x) => x.geometry?.dispose())
        chunks.delete(s)
      }
  }
}
