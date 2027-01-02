import * as T from '../billiards/vendor/three.module.min.js'
import { tailor } from './people.js'
import { upper, fore, cast } from './guest-skin.js'
import { smooth, clamp, mod, roundFor } from './rules.js'
import { cameraLight, hipHeight, leg, sole, souvenir, spectatorModel } from './souvenirs.js'

const { sin, cos, PI, atan2, sqrt } = Math
const sides = [-1, 1]
const { lerp } = T.MathUtils
const forward = new T.Vector3(0, 0, 1)
const v = () => new T.Vector3()
const q = () => new T.Quaternion()
const rot = new T.Euler(0, 0, 0, 'YXZ')
const a = upper * 0.001,
  b = fore * 0.001
const origin = v(),
  wrist = v(),
  axis = v(),
  bend = v(),
  pole = v(),
  target = v(),
  goal = v()
const up = new T.Vector3(0, 1, 0)
const elbowQ = q(),
  armQ = q(),
  wristQ = q(),
  propQ = q(),
  baseQ = q()

// Wrists follow the phone and fan in the actor's chest space. The elbows
// hinge outwards and down, including when someone turns to follow the dish.
function solve(bones, side, grip, raise) {
  const i = side < 0 ? 2 : 20
  const shoulder = bones[i],
    elbow = bones[i + 1],
    hand = bones[i + 2]
  const spine = bones[1]
  origin.copy(shoulder.position).applyQuaternion(spine.quaternion).add(spine.position)
  axis.subVectors(wrist, origin)
  const length = clamp(axis.length(), a - b + 0.001, a + b - 0.001)
  axis.normalize()
  if (grip === 'shock') pole.set(0.42 * side, -1, 0.39)
  else pole.set(0.68 * side, -1, -0.58)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const along = (a * a + length * length - b * b) / (2 * length)
  const radius = sqrt(a * a - along * along)
  bend.copy(origin).addScaledVector(axis, along)
  if (bend.y + radius * pole.y < 0.063) {
    // Keep the sleeve clear of the worktop when filming down the curve.
    const lift = goal.copy(up).addScaledVector(axis, -axis.y).normalize()
    const h = clamp((0.063 - bend.y) / (radius * lift.y), -0.999, 0.999)
    pole
      .addScaledVector(lift, -pole.dot(lift))
      .normalize()
      .multiplyScalar(sqrt(1 - h * h))
      .addScaledVector(lift, h)
  }
  bend.addScaledVector(pole, radius)
  armQ.setFromUnitVectors(forward, goal.subVectors(bend, origin).normalize())
  elbowQ.setFromUnitVectors(forward, goal.copy(origin).addScaledVector(axis, length).sub(bend).normalize())
  shoulder.quaternion.copy(spine.quaternion).invert().multiply(armQ)
  elbow.quaternion.copy(armQ).invert().multiply(elbowQ)
  hand.quaternion.copy(elbowQ).invert().multiply(wristQ)
  const phone = grip === 'phone'
  const flat = grip === 'clap' || grip === 'shock'
  const flex = phone ? 0.16 : flat ? 0.1 : grip === 'sale' ? 1.1 : 0.21 + 0.11 * sin(raise)
  for (let n = 0; n < 5; n++) {
    const finger = i + 3 + 3 * n
    const thumb = n === 4
    // The fingers lie against the case with the opposing thumb bracing
    // the screen. A fan uses a relaxed cylindrical grasp instead.
    const curl = thumb ? (phone ? 0.3 : flat ? 0.17 : 0.36) : flex
    const spread = thumb ? (phone ? -0.22 : -0.58) : (n - 1.4) * ((phone && n !== 3) || flat ? 0.046 : 0.1)
    bones[finger].rotation.set(curl, spread * side, thumb ? (phone ? 0.42 : 0.61) * side : 0, 'YXZ')
    bones[finger + 1].rotation.x = phone ? (thumb ? 0.39 : 0.82) : thumb ? 0.16 : curl * 0.79
    bones[finger + 2].rotation.x = phone ? (thumb ? 0.32 : 0.23) : thumb ? 0.25 : curl * 0.59
  }
}

const phoneHand = sides.map((s) =>
  q()
    .setFromRotationMatrix(new T.Matrix4().makeBasis(v().set(0, -s, 0), v().set(0, 0, 1), v().set(-s, 0, 0)))
    .multiply(q().setFromAxisAngle(v().set(1, 0, 0), -0.98)),
)
const inward = sides.map((s) =>
  q().setFromRotationMatrix(new T.Matrix4().makeBasis(v().set(0, 0, s), v().set(s, 0, 0), up)),
)
function actor() {
  const { body, bones, spine } = tailor(
    0,
    (add, spine) => {
      const hips = spine.parent
      add(hips, '顔', 0, 0, 0)
      for (const side of sides) {
        const id = side < 0 ? '右' : '左'
        const thigh = add(hips, id + '股関節', side * 78, -hipHeight, 0)
        const knee = add(thigh, id + '膝', 0, -leg, 0)
        add(knee, id + '足首', 0, -leg, 0)
      }
    },
    spectatorModel(0),
  )
  // Face vertices are attached in their own coordinates at bind time.
  const head = bones[38]
  body.frustumCulled = false
  const position = v()
  function pose(person, hero, t, lap, event, reduced, boss, surprise) {
    const { point, number, front, style, staff, phase } = person
    const dx = hero.x - point.x,
      dz = hero.z - point.z
    const yaw = point.yaw
    const angle = atan2(dx * cos(yaw) - dz * sin(yaw), dx * sin(yaw) + dz * cos(yaw))
    const distance = Math.hypot(dx, dz)
    const behind = smooth((distance - 1.3) / 3)
    const attentive = smooth((6 - distance) / 2.8)
    const wave = (reduced ? 0.15 : 1) * (1 - boss * 0.76)
    const clock = t + phase
    const lean = attentive * (1 - 0.44 * behind)
    const party = lap >= 10
    const call = staff || (lap >= 20 && number % 3 === 0)
    const filming = front || (!call && lap >= 7 && number % 4 === 0)
    const kind = filming ? 'phone' : staff || !event || event === 'closing' ? '' : event
    const fan = kind === 'sale'
    const astonished = !fan && !call && !filming && lap >= 15 && number % 4 === 1
    const applaud = !fan && !call && !filming && lap >= 6 && number % 4 === 2
    const look = clamp(angle, -1.19, 1.19) * (0.67 + 0.33 * lean)
    const lift = smooth((4.6 - distance) / 2.35)
    const rise = filming && front && person.canStand ? 0.19 * lift : 0
    const excitement = clamp(0.08 * lap + surprise * 0.6)
    const cheer = wave * excitement * (0.6 + 0.4 * sin(clock * 5.7 + number)) * attentive
    const march = 0.84 * wave * sin(clock * 2.3)
    const tilt = 0.053 * march
    const z = cast[style][5]
    body.name = filming ? '撮影' : staff ? '応援の店員' : '応援'
    body.scale.setScalar(z)
    body.position.set(point.x, (front ? rise : person.y) + 0.01 * march + 0.029 * cheer, point.z)
    body.rotation.y = yaw
    // As someone springs up the knees straighten. Both soles stay anchored
    // on the restaurant floor, including in the wider boss camera.
    const high = ((body.position.y + 0.7295) * 1000) / z - hipHeight - sole
    const knee = front ? 0.9 - (0.64 * rise) / 0.19 : 0.16 + 0.062 * march
    const stretch = high / (2 * leg * cos(knee))
    for (let i = 39; i <= 42; i += 3) {
      bones[i].scale.set(1, stretch, stretch)
      bones[i + 2].scale.set(1, 1 / stretch, 1 / stretch)
      bones[i].rotation.x = -knee
      bones[i + 1].rotation.x = 2 * knee
      bones[i + 2].rotation.x = -knee
    }
    spine.rotation.set(
      0.08 + 0.13 * lean + 0.13 * (rise ? sin(PI * lift) : 0) + tilt - 0.08 * surprise,
      0.37 * look,
      -0.045 * march + 0.037 * cheer,
      'YXZ',
    )
    head.position
      .set(0, 0.495 + 0.003 * march, 0.04)
      .applyQuaternion(spine.quaternion)
      .add(spine.position)
    const follow = clamp(atan2(head.position.y + body.position.y - 0.1, distance), 0.09, 0.56)
    const sight = follow + 0.045 * march - 0.1 * surprise - (astonished ? 0.09 + 0.051 * cheer : 0)
    head.rotation.set(sight, look, 0.076 * march + (call ? -0.13 : 0), 'YXZ')
    propQ.copy(head.quaternion)
    position.copy(head.position)

    if (filming) {
      const down = front ? smooth((4.8 - distance) / 1.88) : 0.88
      const y0 = front ? 0.115 : 0.26
      const targetY = lerp(y0, 0.213, down)
      const turn = clamp(look * 0.83, -0.89, 0.89)
      propQ.setFromEuler(rot.set(sight * 0.92, turn, 0.08 * march))
      position.set(0, targetY + 0.009 * march, 0.262 + 0.02 * lean).applyAxisAngle(up, turn)
      position.addScaledVector(head.position, 0.19)
      for (const s of sides) {
        wrist
          .set(s * 0.164, -0.009, -0.078)
          .applyQuaternion(propQ)
          .add(position)
        wristQ.copy(propQ).multiply(phoneHand[s > 0 ? 1 : 0])
        solve(bones, s, 'phone', clock)
      }
    } else if (applaud || astonished) {
      // Mirror the palms about the chest. One group claps as the dish
      // rolls past, others hold their temples in disbelief in later rounds.
      const beat = smooth(0.65 + 0.65 * sin(clock * 10.4))
      const gap = 0.029 + 0.079 * wave * beat
      const clapTurn = baseQ.setFromAxisAngle(up, 0.57 * look)
      for (const s of sides) {
        if (astonished) {
          wrist
            .set(s * (0.151 + 0.006 * march), -0.124, 0.085)
            .applyQuaternion(head.quaternion)
            .add(head.position)
          wristQ.copy(head.quaternion)
        } else {
          wrist
            .set(s * gap, 0.143 + 0.023 * cheer, 0.247)
            .applyQuaternion(clapTurn)
            .addScaledVector(head.position, 0.12)
          wristQ.copy(clapTurn)
        }
        wristQ
          .multiply(inward[s > 0 ? 1 : 0])
          .multiply(armQ.setFromAxisAngle(up, s * (astonished ? 0.04 : 0.47)))
        solve(bones, s, astonished ? 'shock' : 'clap', clock)
      }
    } else {
      if (fan) {
        propQ.setFromEuler(rot.set(0.04, look * 0.68, 0.12 + 0.24 * march))
        position.set(-0.222, 0.425 + 0.068 * cheer, 0.226)
      }
      for (const s of sides) {
        const hold = fan && s < 0
        const cup = !hold && call && (!staff || s < 0)
        const active = party || s === (number % 2 ? -1 : 1)
        const amount = active
          ? lerp(
              0.05,
              0.52 + excitement * 0.34 + 0.14 * wave * sin(clock * 4.3 + s * 1.6),
              smooth((lap - 1) / 4) * 0.76 + 0.24 * attentive,
            )
          : 0.08
        wrist.set(s * (0.177 + 0.046 * amount + 0.016 * march), 0.11 + amount * 0.335 + 0.037 * cheer, 0.202)
        wristQ.setFromEuler(rot.set(-0.26 - 1.17 * amount, -0.24 * s, -s * (0.46 - 0.22 * cheer)))
        if (cup) {
          wrist
            .set(s * 0.122, -0.166, 0.142)
            .applyQuaternion(head.quaternion)
            .add(head.position)
          wristQ.copy(head.quaternion).multiply(baseQ.setFromEuler(rot.set(-1.18, -0.7 * s, s * 1.23)))
        } else if (hold) {
          wrist.set(0.018, -0.113, -0.027).applyQuaternion(propQ).add(position)
          wristQ.copy(propQ).multiply(baseQ.setFromEuler(rot.set(-0.83, 0.18, -1.38)))
        } else if (!active || staff) {
          target.set(s * 0.154, 0.096, 0.196)
          wrist.lerp(target, 0.6)
        }
        solve(bones, s, hold ? 'sale' : '', clock)
      }
    }
    if (kind) {
      accessory.compose(position, propQ, one)
      body.updateMatrix()
      accessory.premultiply(body.matrix)
    }
    return kind
  }
  const accessory = new T.Matrix4()
  return { body, pose, accessory }
}

// The openings in the kitchen hatch and the gaps in the outside booths
// are permanent. Place the gallery in these positions on every replay.
const gallery = [
  // nearest seat boundary, lateral offset, first lap
  [1, 1.4, 5],
  [2, 1.36, 12],
  [3, 1.33, 7],
  [4, 1.35, 18],
  [5, 1.38, 3],
  [6, 1.46, 11],
  [7, 1.4, 5],
  [8, 1.33, 7],
  [9, 1.42, 2],
  [13, 1.41, 4],
  [14, 1.32, 10],
  [15, 1.39, 3],
  [16, 1.35, 10],
  [17, 1.33, 5],
  [18, 1.35, 20],
  [19, 1.46, 7],
  [20, 1.3, 15],
  [21, 1.35, 5],
  [22, 1.36, 9],
  [23, 1.26, 3],
  [24, 1.31, 10],
  [25, 1.33, 5],
  [26, 1.24, 3],
  [27, 1.27, 7],
  [28, 1.33, 2],
  [29, 1.3, 10],
]
const kitchen = [
  // Across the service hatch, joining the chef already posting orders.
  [-0.93, -9.05, 8],
  [0.72, -9.07, 8],
  [1.3, -9.08, 12],
  [2.64, -9.08, 10],
  [3.39, -9.04, 8],
  [4.26, -9.08, 14],
]
const viewers = [0, 1, 2, 4, 7, 2, 4, 1, 0, 7, 1, 2, 0, 7, 4, 0, 2]
function spectator(point, number, front, from, staff = false) {
  const style = staff ? 6 : viewers[(number + (front ? 5 : 0)) % viewers.length]
  const phase = number * 7.89
  const y = staff ? 0.16 + 0.018 * sin(phase) : 0.217 + 0.033 * sin(phase)
  const focus = v().set(point.x, front ? 0.42 : y + 0.4, point.z)
  return { number, point, from, front, staff, style, phase, y, bounds: new T.Sphere(focus, 0.56) }
}

const one = v().setScalar(1)
const glow = new T.Matrix4(),
  bulb = v()
const facing = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.57, envMapIntensity: 0.7 })
export function createAudience(root, track, length, seats) {
  const span = (2 * length) / seats.length
  const outer = gallery.map(([i, x, from]) => {
    const p = track(i * span, -x)
    p.yaw += PI / 2
    const g = spectator(p, i, false, from)
    g.d = i * span
    return g
  })
  for (const [x, z, from] of kitchen) {
    const g = spectator({ x, z, yaw: 0 }, outer.length + 30, false, from, true)
    g.d = 6 - 2 * atan2(z + 6, 2 - x)
    outer.push(g)
  }
  const chairs = seats.map((seat) => {
    const { side, d, index } = seat
    const p = track(d, 0.733 * side)
    p.yaw -= (PI / 2) * side
    const g = spectator(p, index, true, 7)
    const n = index % 30
    g.d = d
    g.canStand = n < 7 || (n >= 15 && n < 22)
    return g
  })
  const pool = [],
    props = new Map(),
    queue = []
  const material = facing()
  function place(kind, transform) {
    let mesh = props.get(kind)
    if (!mesh) {
      const light = kind === 'LED'
      const geometry = light ? cameraLight() : souvenir(kind)
      if (!geometry) return
      const paint = light
        ? new T.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            blending: T.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
            fog: false,
            opacity: 0.64,
          })
        : material
      mesh = new T.InstancedMesh(geometry, paint, outer.length + chairs.length)
      mesh.name = kind
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(mesh)
      props.set(kind, mesh)
    }
    mesh.setMatrixAt(mesh.count++, transform)
  }
  function spectate(seat, run, ahead) {
    // Called only on idle seats after the game has reserved every hand
    // and pointing gesture. Use the next lap for seats past the seam.
    if (run.classic || run.distance + ahead < 6 * length || seat.index % 3 !== (seat.side > 0 ? 2 : 1))
      return false
    queue.push(chairs[seat.index])
    return true
  }
  function update(run, time, view, low, reduced, boss = 0, priming = false) {
    let count = 0
    for (const p of props.values()) p.count = 0
    if (priming && !run) {
      // Warm the two instancing programs offscreen before the first lap.
      // The audience shares the seated characters' skinning program.
      glow.makeTranslation(0, -20, 0)
      place('phone', glow)
      if (!low && !reduced) place('LED', glow)
    }
    if (run && !run.classic && run.laps) {
      const hero = track(run.distance, run.x)
      const lap = run.laps + 1
      const course = mod(run.distance, length)
      const since = (run.ticks || 0) - (run.perfectAt ?? -Infinity)
      const surprise = run.caught ? 0.6 : smooth(since / 10) * smooth((94 - since) / 74)
      for (const g of outer) {
        // Track space culls across the divider. A spectator keeps the same
        // role/hat on both sides of the seam, including the capture pan.
        const ahead = mod(g.d - course + 2, length) - 2
        if (ahead > 10.4) continue
        queue.push(g)
      }
      for (const g of queue) {
        if (view && !view.intersectsSphere(g.bounds)) continue
        const delta = g.d - course
        const round = delta < -2 ? run.nextRound : delta > length - 2 ? previousRound(run) : run.round
        const n = round?.number || (delta < -2 ? lap + 1 : lap)
        if (n < g.from && !(g.staff && round?.event === 'closing')) continue
        if (!pool[count]) {
          const p = actor()
          pool.push(p)
          root.add(p.body)
        }
        const person = pool[count++]
        person.body.visible = true
        // Only hold distant poses. A replacement at the same pool index,
        // a change of festival or a reaction always receives a fresh IK pass.
        const far = (hero.x - g.point.x) ** 2 + (hero.z - g.point.z) ** 2 > (low ? 10 : 23)
        person.body.geometry = spectatorModel(g.style, far)
        const beat = Math.floor(time * (low ? 5 : 9) + g.phase)
        if (
          !far ||
          surprise ||
          person.last !== g ||
          person.round !== round ||
          person.beat !== beat ||
          person.reduced !== reduced
        ) {
          person.kind = person.pose(g, hero, time, n, round?.event, reduced, boss, surprise)
          person.beat = beat
          person.last = g
          person.round = round
          person.reduced = reduced
        }
        const { kind, accessory } = person
        if (kind) place(kind, accessory)
        if (kind === 'phone' && !far && !low && !reduced) {
          const pulse = smooth((sin(2 * time + g.phase) - 0.31) / 0.69)
          const size = (0.44 + 0.56 * pulse) * (1 - boss * 0.54)
          bulb.set(0.009, 0.023, 0.0135).applyMatrix4(accessory)
          glow.copy(accessory).scale(target.setScalar(size)).setPosition(bulb)
          place('LED', glow)
        }
      }
    }
    queue.length = 0
    for (let i = count; i < pool.length; i++) {
      pool[i].body.visible = false
      pool[i].last = null
    }
    for (const p of props.values()) {
      p.visible = !!p.count
      if (p.count) p.instanceMatrix.needsUpdate = true
    }
  }
  let prior, seed
  function previousRound(run) {
    if (!prior || prior.number !== run.laps || seed !== run.seed) {
      seed = run.seed
      prior = roundFor(run.laps - 1, seed)
    }
    return prior
  }
  return { update, spectate }
}
