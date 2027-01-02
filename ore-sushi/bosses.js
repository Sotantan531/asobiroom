// One passenger and one moving serving boat for a whole encounter. All
// pose times are reconstructed from the run, including during video export.
import * as T from '../billiards/vendor/three.module.min.js'
import { R, HAND_HEIGHT, smooth, clamp, track } from './rules.js'
import { cast, riderModel } from './guest-skin.js'
import { faceMaterial, faceModel } from './guest-faces.js'
import { tailor, armController, meal } from './people.js'
import { barge, livery, regalia, decoration, squint } from './procession.js'
import { plateHeight } from './motion.js'

const { sin, cos, PI, max, min } = Math
const lerp = T.MathUtils.lerp
const vec = () => new T.Vector3()
const sides = [-1, 1]
const distance = 0.627,
  deck = 0.125,
  forward = 0.345
const berth = distance - forward
const scale = 1.05
function arc(reach) {
  const t = sin(PI * reach)
  return t + 0.28 * t ** 0.62
}

export function delivery(run, carry) {
  const h = plateHeight(run)
  return {
    d: run.distance,
    forward: berth * carry,
    x: run.x * (1 - carry),
    y: lerp(h, deck, carry) + (0.128 - 0.054 * smooth(h / 0.24)) * sin(PI * carry),
  }
}

function gesture(side, upper) {
  return {
    side,
    upper,
    target: vec(),
    wrist: vec(),
    tilt: 0,
    yaw: 0,
    clearance: upper ? 0.15 : 0.05,
    reach: 0,
    grip: 0,
    wind: 0,
    angle: 0,
  }
}

function begin(hand) {
  hand.reach = hand.grip = hand.wind = hand.angle = 0
  hand.target.set(hand.side * 0.15, 0.017, distance)
}

function extend(hand, run, e, end, carry, plate) {
  const side = e.side,
    seconds = run.eta(e)
  const caught = run.caught === e
  const release = caught ? smooth((end - 1.33) / 0.39) : smooth((max(0, -seconds) + end) / 0.31)
  const ready = smooth((e.warning - seconds) / 0.39)
  const wind = ready * (1 - release)
  const feint = e.move === 'feint' ? smooth((e.warning - seconds) / 0.3) * smooth((seconds - 0.47) / 0.4) : 0
  const span = e.pair ? 0.66 : e.boss === 'tiger' ? 0.4 : e.boss === 'sumo' ? 0.7 : 0.56
  const reach = max(0.65 * feint, smooth(1 - seconds / span)) * (1 - release)
  hand.wind = max(hand.wind, wind)
  if (reach <= hand.reach) return
  hand.reach = reach
  hand.grip =
    (0.4 * feint + smooth((0.105 - seconds) / 0.105)) *
    (caught ? 1 - smooth((end - 1.27) / 0.15) : 1 - release)
  // A single pinch follows an airborne plate. A double closes low, at or
  // below the height the two hands can reach in the jumping rule.
  const hold = caught || (e.pair && run.caught?.d === e.d)
  const jumped = e.pair && !hold ? max(0, run.y - HAND_HEIGHT) : 0
  const rise = plate.y - jumped
  const near = max(e.threshold, side * plate.x)
  const arch = arc(reach)
  hand.target.set(
    side * (near + 0.07 * arch),
    rise + 0.017 + 0.11 * arch,
    distance - (hold ? plate.forward : 0),
  )
  // Keep fingertips clear of the rail when the plate is against it.
  const outside = smooth((near - 0.034) / 0.116) * (1 - smooth(carry / 0.52))
  hand.angle = 1.16 - (e.boss === 'tiger' ? 1.27 : 1.52) * outside + (hold ? 0.16 * carry : 0)
  // A successful jump clears both sets of fingers. The thumb retracts
  // away from the plate as the opening passes over it.
  if (jumped) {
    const slide = min(0.014, Math.sqrt(jumped * 0.035))
    hand.target.x += side * slide * sin(hand.angle)
    hand.target.z -= slide * cos(hand.angle)
  }
}

function guest(kind) {
  const { style, cloth, trim, cut, fullness } = livery(kind)
  const chief = kind === 'chief'
  const uniform = [cloth, trim, cast[style][2], cut, fullness]
  const root = new T.Group()
  const head = new T.Mesh(faceModel(style, true), faceMaterial())
  const mouth = new T.Object3D()
  const { tips, stick, rollSticks, take } = meal()
  head.add(mouth, regalia(kind))
  const hands = []
  function arms(extra) {
    const { body, bones, spine } = tailor(style, null, riderModel(style, uniform, extra))
    const frame = new T.Group()
    frame.name = extra ? '下段' : '上段'
    frame.scale.setScalar(scale)
    frame.position.set(0, extra ? 0.037 : 0.113, extra ? 0.043 : 0)
    body.castShadow = body.receiveShadow = true
    frame.add(body)
    root.add(frame)
    if (!extra) {
      frame.add(head, tips)
      spine.add(decoration(kind))
    }
    for (const side of sides) {
      const h = gesture(side, chief && !extra)
      h.pose = armController(bones, side)
      h.frame = frame
      hands.push(h)
    }
    return spine
  }
  const spine = arms(false)
  const lower = chief ? arms(true) : null
  const rim = vec(),
    center = vec()
  const faceSize = { sumo: 1.15, fighter: 1.18, chief: 1.09, manager: 1.18 }[kind]
  const sway = { sumo: 0.13, fighter: 0.32, chief: 0.17, manager: 0.12 }[kind]
  function pose(run, time, end, carry, eat, leave, quiet) {
    const ref = hands[0].frame.position
    let drive = 0,
      turn = 0
    for (const h of hands) {
      drive = max(drive, h.reach)
      turn += h.side * (0.28 * h.wind + 0.72 * h.reach)
    }
    const hold = smooth(eat / 0.17)
    const wave = quiet ? 0 : sin(time * 5)
    const lean =
      0.22 + 0.23 * drive - 0.19 * leave + 0.026 * wave - 0.108 * hold - 0.3 * carry * (1 - hold) * drive
    spine.rotation.set(lean, -turn * sway * 0.4, -sway * turn * 0.28 + 0.027 * wave, 'YXZ')
    if (lower) lower.rotation.copy(spine.rotation)
    head.position
      .set(0, 0.488 + 0.004 * wave, 0.038)
      .applyQuaternion(spine.quaternion)
      .add(spine.position)
    head.scale.setScalar(faceSize)
    const mouthful = smooth((eat - 0.2) / 0.5)
    const happy = smooth((eat - 0.84) / 0.15)
    const chew = happy * (1 - smooth((eat - 0.96) / 0.04)) * (0.5 + 0.5 * sin(54 * eat))
    const nod = 1 - cos(PI * (mouthful - happy))
    const watch = 1 - hold
    head.rotation.set(
      0.32 + 0.085 * drive + 0.014 * wave - 0.22 * leave - 0.11 * nod - 0.175 * happy + 0.06 * chew,
      (0.94 * run.x + 0.055 * turn) * watch + 0.13 * hold,
      -0.042 * turn + 0.06 * wave - 0.17 * happy,
      'YXZ',
    )
    const jaw = clamp(
      smooth((eat - 0.46) / 0.22) * (1 - smooth((eat - 0.78) / 0.11)) +
        0.45 * chew +
        0.53 * drive * watch +
        leave,
    )
    const blink =
      (1 - smooth((Math.abs(((time + 0.45) % 3.1) - 1.17) - 0.023) / 0.069)) * (1 - smooth(end / 0.38))
    head.morphTargetInfluences[0] = jaw
    head.morphTargetInfluences[1] = max(blink, 0.96 * happy)
    head.morphTargetInfluences[2] = max(happy, 0.34 * drive)
    mouth.position.set(0, -0.064 - 0.005 * jaw, 0.096)
    center.set(0, deck, forward).sub(ref).divideScalar(scale)
    take(center, mouth, head, scale, eat, center.y + 0.055)
    for (const h of hands) {
      const { side, wind, reach, grip, angle, frame, upper } = h
      const lift = wind * (1 - reach)
      const lower = chief && !upper
      const pick = frame.position === ref && side < 0 ? hold : 0
      const recoil = 0.055 * leave
      h.wrist.set(
        side * ((lower ? 0.213 : 0.205) + 0.032 * lift + 0.033 * leave),
        (upper ? 0.302 : lower ? 0.15 : 0.124) +
          0.086 * lift +
          0.007 * side * wave +
          0.19 * leave +
          0.025 * hold,
        (lower ? 0.17 : 0.225) + 0.07 * lift - recoil - 0.047 * hold,
      )
      h.tilt = (upper ? -0.71 : lower ? 0.24 : 0.2) - 0.78 * lift - 0.94 * leave - 0.088 * wave * side
      h.yaw = 0.22 - lift * 0.29 + 0.14 * side * wave - 0.63 * leave
      rim.copy(h.target).sub(frame.position).divideScalar(scale)
      rim.z -= R / scale
      h.pose(rim, reach, grip, 1, stick, pick, time, 0, 0, false, angle, R / scale, rollSticks, 0, 0, h)
    }
  }
  return { root, mouth, tips, pose, hands }
}

function tiger(animal) {
  const { root, body, mouth, paw, other, stance } = animal
  const { head, ears, brush, neck, medal, lids, jaw, tongueTip, lead, brace } = stance
  const hands = sides.map((s) => gesture(s, false))
  const shoulder = vec(),
    s = 2.04
  const smile = squint()
  head.add(smile)
  root.scale.setScalar(s)
  const paws = [paw, other],
    limbs = [lead, brace]
  head.scale.setScalar(1.04)
  medal.scale.setScalar(2.12)
  function pose(run, time, end, carry, eat, leave, quiet) {
    const wave = quiet ? 0 : sin(time * 5.8)
    const lean = max(hands[0].reach, hands[1].reach) * (1 - 0.8 * carry)
    const grab = hands[1].reach - hands[0].reach
    const cozy = smooth((end - 1.72) / 0.61)
    body.position.set(0, 0.067, -0.038)
    body.rotation.set(-0.06 + 0.04 * wave + 0.052 * lean, 0, 0.025 * wave, 'YXZ')
    brush.position.set(0.087, 0.085, -0.123)
    brush.rotation.set(0.14, -0.85, -0.61 + (0.31 + 0.16 * cozy) * wave)
    neck.position.z = 0.023 * lean
    medal.position.set(0, 0.108, 0.148)
    medal.rotation.z = 0.16 * wave
    head.position.set(0.017 * grab, 0.246 + 0.012 * wave - 0.026 * lean, 0.062 + 0.025 * lean)
    head.rotation.set(
      0.15 + 0.11 * lean - 0.15 * cozy + 0.029 * wave * cozy,
      run.x * 0.79 * (1 - carry),
      0.07 * wave + 0.08 * grab + 0.14 * cozy,
      'YXZ',
    )
    const open = clamp(0.42 * lean + sin(PI * cozy) + 0.71 * sin(PI * clamp((end - 1.19) / 0.54)) + leave)
    jaw.position.y = -0.003 * open
    tongueTip.visible = open > 0.05
    tongueTip.scale.y = open
    tongueTip.position.set(0, -0.036 - 0.006 * open, 0.092)
    const blink = (1 - smooth((Math.abs((time % 2.84) - 0.54) - 0.017) / 0.076)) * (1 - smooth(end / 0.38))
    const shut = max(blink, smooth((cozy - 0.21) / 0.32))
    lids.scale.y = 1 - 0.97 * shut
    lids.visible = shut < 0.72
    smile.visible = !lids.visible
    for (let i = 0; i < 2; i++) {
      const { reach, wind, target, side, angle } = hands[i]
      ears[i].rotation.set(-0.12 + 0.13 * wind, 0, side * (-0.14 + 0.29 * reach + 0.072 * wave))
      const p = paws[i]
      const windup = wind * (1 - reach)
      const arch = arc(reach)
      p.position.set(
        side * (0.104 + 0.012 * windup + 0.025 * leave),
        0.137 + 0.006 * side * wave + 0.052 * windup + 0.12 * leave,
        0.154 + 0.021 * windup - 0.044 * leave,
      )
      const goal = shoulder.copy(target)
      goal.x += side * (R - 0.0028) * sin(angle)
      goal.z -= (R - 0.0028) * cos(angle)
      goal.y += 0.00115
      p.position.lerp(goal.divideScalar(s), reach)
      p.position.y += 0.043 * arch
      p.rotation.set(
        -0.09 - 1.35 * windup - 0.81 * leave + 0.36 * reach,
        -side * (0.21 * (1 - reach) + angle * reach),
        0.12 * side * (1 - reach),
        'YXZ',
      )
      limbs[i](shoulder.set(0.056 * side, 0.153, 0.033 + 0.044 * lean), side, true)
    }
  }
  return { root, mouth, pose, hands }
}

function encounter(kind, cat) {
  const actor = kind === 'tiger' ? tiger(cat) : guest(kind)
  function update(run, time, end, carry, eat, plate, leave, quiet) {
    const { hands } = actor
    for (const hand of hands) begin(hand)
    for (const e of run.events) {
      if (e.boss !== kind) continue
      const lower = kind === 'chief' && (e.beat === 1 || e.beat === 2)
      const hand = hands[Number(e.side > 0) + (lower ? 2 : 0)]
      extend(hand, run, e, end, carry, plate)
    }
    actor.pose(run, time, end, carry, eat, leave, quiet)
  }
  return { ...actor, update }
}

export function pursuit(scene, pets, shadow) {
  const fleet = new Map()
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  let rider, boat, shade
  function prepare(kind) {
    if (!boat) {
      boat = barge()
      shade = shadow(0.5, 0.91, 0.72)
      root.add(boat, shade)
    }
    if (!fleet.has(kind)) {
      fleet.set(kind, encounter(kind, kind === 'tiger' ? pets.cat.another() : null))
    }
    // Detach idle skeletons. Three still walks hidden objects during
    // matrix updates, even after the camera has left this straight.
    if (rider === fleet.get(kind)) return
    if (rider) boat.remove(rider.root)
    rider = fleet.get(kind)
    boat.add(rider.root)
  }
  function draw(run, time, title, end, carry, eat, quiet) {
    const kind = run.round?.boss
    const first = kind && !title && !run.classic && run.events.find((e) => e.boss === kind)
    const last = first && run.events.find((e) => e.boss === kind && e.beat === e.beats - 1)
    const eta = first ? run.eta(first) : Infinity
    const won = last ? -run.eta(last) : Infinity
    if (eta > 5 || won > 0.78) {
      root.visible = false
      if (rider) {
        boat.remove(rider.root)
        rider = null
      }
      return 0
    }
    prepare(kind)
    root.visible = true
    // Match the belt velocity smoothly before the first pinch, then
    // sail overhead. Gain clearance before the prow reaches the plate.
    const launch = smooth((won - 0.145) / 0.54)
    const recoil = smooth(won / 0.32)
    const at = Math.max(0, eta - 0.13)
    const waiting = (at - 0.46 * (1 - Math.exp(-at / 0.46))) * run.pace
    const p = track(run.distance + waiting)
    root.position.set(p.x, 0, p.z)
    root.rotation.y = p.yaw
    const height = 0.718 * smooth(max(0, won) / 0.44)
    boat.position.set(0, height, -distance + launch * 2.1)
    shade.position.set(0, 0.001, -distance + launch * 2.1 + 0.06)
    shade.material.opacity = 0.74 * (1 - smooth(height / 0.32))
    const caught = run.caught?.boss === kind
    const lift = caught ? carry : 0
    rider.update(run, time, caught ? end : 0, lift, caught ? eat : 0, delivery(run, lift), recoil, quiet)
    return smooth((1.51 - eta) / 0.94) * (1 - smooth((won - 0.1) / 0.49))
  }
  return {
    draw,
    get rider() {
      return rider
    },
  }
}
