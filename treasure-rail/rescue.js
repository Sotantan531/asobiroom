import * as T from '../billiards/vendor/three.module.min.js'
import { station, pit } from './course.js'
import { smooth, tuning } from './ride.mjs'
import { Batch, seed } from './surface.js'

const { sin, cos, max, PI } = Math
const both = [-1, 1]
const v = (x, y, z) => new T.Vector3(x, y, z)
const stone = 8,
  iron = 3,
  rail = 2,
  timber = 1

// Strata are cut at an angle to the mass. Use the exact same surfaces and
// atmospheric settings as the ruins and rails, with no extra render pass.
function boulder(b, random, x, y, z, w, h, d, detail = 9) {
  let last
  const turn = random() * PI
  for (const [e, r, light] of [
    [-1, 0.37, 0.33],
    [-0.67, 0.937, 0.51],
    [0.16, 1, 0.67],
    [0.75, 0.81, 0.79],
    [1, 0.29, 0.98],
  ]) {
    const loop = []
    for (let i = 0; i < detail; i++) {
      const a = turn + (2 * PI * i) / detail
      const radius = r * (0.82 + random() * 0.324)
      loop.push(
        v(
          x + w * (radius * cos(a) + 0.18 * e),
          y + h * (e + 0.12 * sin(a) + 0.138 * random()),
          z + d * radius * sin(a),
        ),
      )
    }
    for (let i = 0; i < detail; i++) {
      const j = (i + 1) % detail
      if (last) b.face(last[i], loop[i], loop[j], last[j], stone, light, 0, w * 0.54, h * 0.41)
      if (Math.abs(e) === 1 && i > 0 && i < detail - 1) {
        const a = b.vertex(loop[0], 0, 0, stone, light, 0)
        b.vertex(loop[i], i / detail, 1, stone, light, 0)
        b.vertex(loop[j], j / detail, 1, stone, light, 0)
        b.index.push(a, a + 1, a + 2)
      }
    }
    last = loop
  }
}

// Lipped masonry deck centred on the same pivot as the landing rails. The
// curved portions are sampled from the course, not approximated by a box.
function landing() {
  const b = new Batch()
  const pivot = station(pit + 20).origin
  for (let i = 0; i < 14; i++) {
    const slice = station(pit + 20 + 1.5 * (i + 0.5))
    const pt = (x, y, z) => slice.at(x, y, z).sub(pivot)
    b.beam(pt(-1.98, -0.694, 0), pt(1.98, -0.694, 0), 1.476, 0.79, stone, 0.872, 0, slice.u)
    b.beam(pt(-1.65, -1.25, 0), pt(1.65, -1.25, 0), 1.514, 0.38, stone, 0.462, 0, slice.u)
    for (const s of both) {
      const x = s * 1.71
      b.beam(pt(x, -0.203, -0.744), pt(x, -0.203, 0.744), 0.464, 0.204, stone, 0.751, 0, slice.u)
      b.beam(pt(x, -0.098, -0.746), pt(x, -0.098, 0.746), 0.084, 0.027, rail, 0.813, 0.41, slice.u)
      if (i % 2 === 0) {
        b.beam(pt(x, 0.013, -0.147), pt(x, 0.013, 0.147), 0.351, 0.228, iron, 0.839, 0.453, slice.u)
        b.beam(pt(x, 0.136, -0.201), pt(x, 0.136, 0.201), 0.428, 0.092, stone, 1.173, 0, slice.u)
      }
    }
  }
  b.beam(v(0, -1.71, 0), v(0, -35.23, 0), 1.749, 1.749, stone, 0.573, 0)
  for (let i = 0; i < 12; i++) {
    const a = (PI * i) / 6
    const spoke = (radius, height) => v(radius * cos(a), height, radius * sin(a))
    b.beam(spoke(0.52, -1.528), spoke(2.531, -1.528), 0.23, 0.29, stone, 0.871, 0)
    b.beam(spoke(2.243, -1.67), spoke(0.73, -3.167), 0.221, 0.289, iron, 0.691, 0.241)
    b.beam(spoke(2.436, -1.489), spoke(2.795, -1.489), 0.341, 0.319, stone, 0.97, 0)
  }
  for (const r of [1.8, 2.58]) {
    for (let j = 0; j < 24; j++) {
      const point = (k, h) => v(r * cos((PI * k) / 12), h, r * sin((PI * k) / 12))
      b.beam(point(j, -1.47), point(j + 1, -1.47), 0.235, 0.39, iron, 0.913, 0.327)
      if (j % 2 === 0) b.beam(point(j, -1.24), point(j, -1.78), 0.237, 0.211, stone, 1.06, 0)
    }
  }
  return b
}

function fragment(s) {
  const b = new Batch()
  b.beam(v(0, -0.582, 1.098), v(0, -0.582, -1.098), 1.838, 0.561, stone, 0.773, 0)
  b.beam(v(s * 0.822, -0.326, 0.996), v(s * 0.822, -0.326, -0.996), 0.173, 0.388, stone, 0.896, 0)
  b.beam(v(s * 0.162, -1.864, 0.918), v(s * 0.746, -0.856, -0.964), 0.242, 0.283, timber)
  b.beam(v(s * 0.326, -0.968, 1.113), v(s * 0.326, -0.968, -1.113), 0.451, 0.241, stone, 0.639, 0)
  const x = s * (tuning.gauge / 2 - 0.92)
  for (const z of [-0.746, 0, 0.746])
    b.beam(v(-s * 0.91, -0.225, z), v(s * 0.303, -0.225, z), 0.277, 0.144, timber, 0.891, 0)
  b.beam(v(x, -0.102, 1.124), v(x, -0.102, -1.124), 0.094, 0.102, iron, 0.831, 0)
  b.beam(v(x, -0.036, 1.124), v(x, -0.036, -1.124), 0.137, 0.067, rail, 1.06, 0)
  return b
}

function lift() {
  const b = new Batch()
  for (let i = -3; i <= 3; ++i) {
    b.beam(
      v(-1.941, -0.627, i * 0.745),
      v(1.941, -0.627, i * 0.745),
      0.725,
      0.657,
      stone,
      0.804 + 0.07 * sin(i),
      0,
    )
    b.beam(v(-1.156, -0.227, i * 0.745), v(1.156, -0.227, i * 0.745), 0.285, 0.146, timber, 0.91, 0)
  }
  for (const s of both) {
    const x = (s * tuning.gauge) / 2
    b.beam(v(x, -0.091, 2.6), v(x, -0.091, -2.6), 0.092, 0.116, iron, 0.863, 0)
    b.beam(v(x, -0.021, 2.6), v(x, -0.021, -2.6), 0.133, 0.043, rail, 1.13, 0)
    for (const z of [-2.113, 2.113]) {
      const u = s * 1.722
      b.beam(v(u, -0.21, z), v(u, 1.127, z), 0.317, 0.311, iron, 0.93, 0.327)
      b.beam(v(u, 0.911, z), v(u, 1.26, z), 0.414, 0.409, stone, 1.23, 0)
      b.beam(v(u, -0.216, z), v(u, 0.203, z), 0.464, 0.486, stone, 0.99, 0)
    }
    b.beam(v(s * 1.722, 0.83, -2.13), v(s * 1.722, 0.83, 2.13), 0.122, 0.123, rail, 0.911, 0.43)
    b.beam(v(s * 1.722, 0.37, -2.13), v(s * 1.722, 0.37, 2.13), 0.106, 0.082, iron, 0.93, 0.271)
  }
  return b
}

export function createRescue(material) {
  const group = new T.Group()
  const origin = station(pit).origin
  group.position.copy(origin)
  group.name = '崖下の復帰橋'
  const random = seed(7916)
  const add = (b) => {
    const o = b.build(material)
    group.add(o)
    return o
  }
  const landingBridge = add(landing())
  const dock = station(pit + 20).origin.sub(origin)
  const platform = add(lift())
  const rubble = new Batch()
  const shaft = new Batch()
  for (const side of both) {
    const x = 4.72 * side
    shaft.beam(v(x, -36, -16.43), v(x, -4.01, -16.43), 3.84, 3.61, stone, 0.622, 0)
    for (let i = 0; i < 5; i++) {
      const y = -4.43 - i * 2.283
      shaft.beam(v(x, y, -16.43), v(x, y + 0.285, -16.43), 4.136, 4.092, stone, 0.946, 0)
    }
    for (const z of [-15.061, -17.92]) {
      shaft.beam(v(2.83 * side, -10.231, z), v(2.83 * side, -0.831, z), 0.284, 0.21, iron, 0.873, 0.139)
      for (let j = 0; j < 13; j++) {
        const y = -1.763 - j * 0.645
        shaft.beam(v(2.704 * side, y, z), v(2.704 * side, y + 0.245, z), 0.252, 0.193, rail, 0.822, 0.089)
      }
    }
  }
  shaft.beam(v(-5.73, -1.436, -16.4), v(5.73, -1.436, -16.4), 4.214, 0.867, stone, 0.737, 0)
  for (const z of [-14.39, -18.42]) {
    shaft.beam(v(-5.79, -1.738, z), v(5.79, -1.738, z), 0.262, 0.329, iron, 0.773, 0.194)
  }
  // The sides of the gorge carry the lift guides. Only the keystone and
  // smaller fragments detach from the ridge above the car.
  for (const x of [-4.89, 4.95]) {
    boulder(shaft, random, x, -1.51, -16, 2.413, 6.352, 2.541)
    boulder(shaft, random, x * 0.86, 2.716, -17.76, 1.682, 3.919, 2.381)
    boulder(shaft, random, x * 1.29, 5 + 0.419 * x, -17.86, 2.949, 8.216, 3.251)
  }
  boulder(shaft, random, 0, 10.63, -18.14, 5.899, 2.939, 3.581)
  const liftShaft = add(shaft)
  boulder(rubble, random, 0.18, 2.99, -17.72, 4.017, 3.718, 3.166, 13)
  boulder(rubble, random, -0.99, 1.435, -15.7, 1.686, 1.577, 1.659)
  for (let i = 0; i < 16; i++) {
    const size = 0.52 + random() * 0.831
    boulder(
      rubble,
      random,
      8 * random() - 4,
      -1.185 + size * 0.71,
      -15.986 + random() * 1.526,
      size,
      size,
      1.024,
      7,
    )
  }
  const rockfall = add(rubble)
  const halves = both.map((s) => fragment(s).build(material).geometry)
  const pieces = []
  for (let i = 0; i < 8; ++i)
    for (const side of both) {
      const o = new T.Mesh(halves[+(side > 0)], material)
      group.add(o)
      pieces.push({
        o,
        side,
        z: -3.125 - 2.25 * i,
        delay: i * 0.036 + random() * 0.041,
        twist: random() * 2 - 1,
      })
    }
  // Debris is shared by all three sequences, with independently seeded release
  // times, angular velocities and horizontal kick. Only active near the gap.
  const chips = []
  for (let i = 0; i < 4; i++) {
    const b = new Batch()
    boulder(b, random, 0, 0, 0, 0.214, 0.147, 0.188, 5)
    chips.push(b.build(material).geometry)
  }
  const shards = Array.from({ length: 24 }, (_, j) => {
    const o = new T.Mesh(chips[j % 4], material)
    group.add(o)
    o.scale.setScalar(0.33 + random() * 1.45)
    return {
      o,
      dir: both[j % 2],
      delay: random() * 0.558,
      vx: random() * 3.422,
      vy: 1.16 + 4.68 * random(),
      z: random(),
    }
  })

  function update({ phase, age, d, stage, pattern, rescue }) {
    const fake = phase === 'FAKE_OUT',
      wrong = phase === 'WRONG'
    group.visible = stage === 3 && d > pit - 30 && d <= pit + 47
    if (!group.visible) return
    const done = phase === 'CORRECT' || phase === 'TRANSITION'
    const t = fake ? age : done || wrong ? 2 + age : 0
    const k = fake ? 1 - smooth((age - 0.98) / 0.92) : 0
    landingBridge.visible = done || (fake && rescue && age >= 0.98)
    landingBridge.position.copy(dock)
    landingBridge.position.y -= k * (pattern === 2 ? 5 : 1.9)
    landingBridge.rotation.y = pattern === 1 ? k * 1.65 : 0
    liftShaft.visible = pattern === 2
    platform.visible =
      pattern === 2 && ((fake && age < 1.94) || phase === 'ANSWER_LOCKED' || phase === 'SUSPENSE')
    if (platform.visible) {
      const progress = fake ? age : 0
      // The 5.2 m cradle docks precisely between the rail ends at +2 and +20.
      const offset = T.MathUtils.clamp(10 * progress, 4.6, 17.4)
      platform.position.set(0, -9.8 * smooth(progress / 2), -offset)
      platform.rotation.z = 0.014 * sin(15 * progress) * sin(progress * PI * 0.5)
    }
    const advance = phase === 'SUSPENSE' ? age - tuning.suspense : age
    rockfall.visible = pattern === 2 && (fake || phase === 'SUSPENSE' || done)
    if (rockfall.visible) {
      const k = T.MathUtils.clamp((advance + 0.728) / 0.751, 0, 1)
      rockfall.position.y = 8.7 * (1 - k * k)
      rockfall.rotation.z = -0.22 * (1 - k)
    }
    for (const { o, z, side, delay, twist } of pieces) {
      const dt = max(0, t - delay)
      o.visible = pattern === 1 && dt < 1.72
      if (!o.visible) continue
      o.position.set(side * (0.92 + 3.13 * dt * dt), -8.367 * dt * dt, z + 0.721 * dt * twist)
      o.rotation.set(dt * twist, dt * twist * 0.71, -side * dt * 1.331)
    }
    for (const { o, dir, delay, vx, vy, z } of shards) {
      const dt = t - delay
      o.visible = dt > 0 && dt < 1.755
      if (!o.visible) continue
      const start = pattern === 2 ? -14.96 : -1.84
      o.position.set(
        dir * (0.82 + vx * dt),
        vy * dt - 8.67 * dt * dt,
        start + z * (pattern === 1 ? -12 : 3),
      )
      o.rotation.set(dt * vy, dt * vx, dir * dt * 3.9)
    }
  }
  group.visible = false
  return { group, update }
}
