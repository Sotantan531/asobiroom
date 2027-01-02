import * as T from '../billiards/vendor/three.module.min.js'
import {
  cast,
  visitorStyle,
  bodyMaterial,
  bodyModel,
  thumbRest,
  fingers,
  upper,
  fore,
  shoulderX,
  shoulderY,
  pivotY,
  smooth,
  Surface,
} from './guest-skin.js'
import { faceModel, faceMaterial } from './guest-faces.js'

const centre = new T.Vector3(0.085, 0.017, 0),
  forward = new T.Vector3(0, 0, 1),
  identity = new T.Quaternion()
const { lerp, clamp } = T.MathUtils
const { sin, cos, PI, sqrt } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)

function appearance(index, kind) {
  switch (kind) {
    case '宇宙人':
      return visitorStyle
    case '腹ペコ大学生':
      return 0
    case '子ども':
      return 3
    case '寿司マニア':
      return 4
    case '大食い選手':
      return 5
    case 'グループ客':
      return [7, 0, 1, 2][index % 4]
    case '店員':
      return 6
    default:
      return [0, 1, 2, 7, 4, 1, 0, 2, 1, 4, 1, 2, 7, 4, 1, 7, 2, 2, 0, 0][index % 20]
  }
}

// Rest pose: shoulders and hands extended along +Z. The smooth transitions
// across elbow, wrist and all 15 finger joints are baked into the skin weights.
export function tailor(style, extras, geometry = bodyModel(style, false, true)) {
  const bones = []
  function add(parent, name, x, y, z) {
    const b = new T.Bone()
    b.name = name
    b.position.set(0.001 * x, 0.001 * y, 0.001 * z)
    bones.push(b)
    parent.add(b)
    return b
  }
  const body = new T.SkinnedMesh(geometry, bodyMaterial())
  body.name = '客'
  const hips = add(body, '腰', 0, 0, 0)
  const spine = add(hips, '背骨', 0, pivotY, 0)
  for (const s of [-1, 1]) {
    const name = s === -1 ? '右' : '左'
    const arm = add(spine, name + '肩', s * shoulderX, shoulderY - pivotY, 0)
    const elbow = add(arm, name + '肘', 0, 0, upper)
    const palm = add(elbow, name + '手首', 0, 0, fore)
    fingers.forEach(([x, y, z, l, b], i) => {
      const id = name + ['人差し指', '中指', '薬指', '小指', '親指'][i]
      const base = add(palm, id + '1', -s * x, y, z)
      if (i === 4) base.quaternion.copy(thumbRest(s))
      const pip = add(base, id + '2', 0, 0, l)
      add(pip, id + '3', 0, 0, b)
    })
  }
  extras?.(add, spine)
  body.bind(new T.Skeleton(bones))
  body.boundingSphere = new T.Sphere(vec(0, 0.04, 0.21), 0.74)
  return { body, bones, spine }
}

// Absolute flexion of proximal, middle and distal phalanges in the guest's
// sagittal plane. Ring and little fingers follow the index with a slight delay.
const folds = [
  [1.003, 1.509, 1.622],
  [0.87, 1.63, 1.79],
  [0.97, 1.29, 1.66],
  [1.12, 1.46, 1.73],
  [0.594, 0.664, 0.85],
]
const gripSticks = [
  [1.163, 1.799, 2.573],
  [1.422, 2.018, 2.59],
  [1.247, 2.461, 2.913],
  [1.311, 2.223, 2.815],
  [0.57, 1.293, 2.343],
]
const thumbYaw = [0.428, 0.235, -0.161]
const eatingThumbYaw = [0.649, 0.418, 0.159]
const wristScale = 1.15
const eatingGrip = new T.Quaternion().setFromEuler(new T.Euler(0.35, 0.41, -0.085, 'YXZ'))
const shaft = vec(-0.92, 0.18, -0.32).normalize().applyQuaternion(eatingGrip)
const separation = vec(0, 0.46, 1).projectOnPlane(shaft).normalize()
const inHand = vec(0.01, -0.046, 0.084).multiplyScalar(wristScale).applyQuaternion(eatingGrip)
// Idle poses are indexed by seat so that adjacent diners can chat, watch
// the belt, rest a hand on the counter or bring one up beside their chin.
const attitudes = [
  [0.26, 0.29, 0.08],
  [0.04, 0.87, 0.18],
  [0.12, 0.45, 0.12],
  [0.17, -0.28, 0.1],
  [0.09, 0.7, 0.23],
  [0.2, 0.83, 0.14],
  [0.05, 0.22, 0.08],
  [0.19, 0.53, 0.19],
]

function guardAngle(x, y) {
  return 0.64 * smooth(0.17, 0.235, x) * (1 - smooth(0.24, 0.41, x)) * (1 - smooth(0.02, 0.12, y))
}

export function armController(bones, side) {
  const start = side < 0 ? 2 : 20
  const shoulder = bones[start],
    elbow = bones[start + 1],
    wrist = bones[start + 2]
  wrist.scale.setScalar(wristScale)
  const origin = vec(),
    dest = vec(),
    axis = vec(),
    up = vec(),
    out = vec(),
    bend = vec(),
    along = vec()
  const q1 = new T.Quaternion(),
    q2 = new T.Quaternion(),
    q3 = new T.Quaternion(),
    q4 = new T.Quaternion()
  const rot = new T.Euler(0, 0, 0, 'YXZ')
  const inv = new T.Quaternion(),
    wristRotation = new T.Quaternion()
  const a = upper * 0.001,
    b = fore * 0.001
  // Analytic two-link reach in the local seating frame. Select the outward
  // solution and raise the elbow clear of the table and guard as it extends.
  function solve(w, clearance, lap) {
    origin.copy(shoulder.position).applyQuaternion(bones[1].quaternion).add(bones[1].position)
    axis.subVectors(w, origin)
    const d = clamp(axis.length(), a - b + 0.001, a + b - 0.0001)
    axis.normalize()
    const centre = (d * d + a * a - b * b) / (2 * d),
      r = sqrt(Math.max(0, a * a - centre * centre))
    bend.copy(origin).addScaledVector(axis, centre)
    up.set(0, 1, 0).addScaledVector(axis, -axis.y).normalize()
    out.crossVectors(up, axis).multiplyScalar(side)
    const height = clamp((clearance - bend.y) / Math.max(0.0001, r * up.y), -0.987, 0.987)
    along
      .copy(up)
      .multiplyScalar(height)
      .addScaledVector(out, sqrt(1 - height * height))
    if (lap) {
      // Unfold behind the table before bringing the wrist down to the lap.
      out.set(side * 0.72, -0.24, -0.73)
      out.addScaledVector(axis, -out.dot(axis)).normalize()
      along.lerp(out, smooth(0.01, 0.4, lap)).normalize()
    }
    bend.addScaledVector(along, r)
    dest.copy(origin).addScaledVector(axis, d)
    q1.setFromUnitVectors(forward, along.subVectors(bend, origin).normalize())
    q2.setFromUnitVectors(forward, along.subVectors(dest, bend).normalize())
    shoulder.quaternion.copy(bones[1].quaternion).invert().multiply(q1)
    elbow.quaternion.copy(q1).invert().multiply(q2)
  }
  const goal = vec(),
    p = vec()
  return function pose(
    rim,
    reach,
    grip,
    stretch,
    stick,
    hold,
    time,
    idle,
    mode,
    child,
    edge,
    radius,
    rollSticks,
    pointing = 0,
    rally = 0,
    guard = null,
  ) {
    const arch = 4 * reach * (1 - reach)
    const raise = 0.095 * arch
    const open = reach * (1 - grip)
    const cheek = (mode === 1 && side < 0) || (mode === 5 && side > 0) ? idle : 0
    const lap =
      mode === 3 || (mode === 0 && side > 0) || (mode === 4 && side < 0) || (mode === 6 && side > 0)
        ? idle
        : 0
    const folded = mode === 2 || mode === 7 ? idle : 0
    shoulder.position.set(
      side * shoulderX * 0.001,
      (shoulderY - pivotY) * 0.001 + 0.021 * arch,
      0.046 * reach * stretch,
    )
    p.set(
      side * (0.145 + 0.028 * idle * sin(mode + side)),
      0.052 + 0.003 * sin(time * 1.95),
      0.242 + 0.028 * idle * cos(mode),
    )
    if (cheek)
      p.lerp(
        goal.set(
          side * (0.125 + 0.023 * sin(1.9 * time)),
          0.22 + 0.03 * sin(2 * time),
          0.218 + 0.018 * cos(1.85 * time),
        ),
        cheek,
      )
    const lower = smooth(0.47, 1, lap),
      withdraw = smooth(0, 0.5, lap)
    if (lap) {
      p.x = lerp(p.x, side * 0.203, withdraw)
      p.z = lerp(p.z, -0.022, withdraw)
      p.y += 0.052 * withdraw - 0.266 * lower
    }
    if (folded) p.lerp(goal.set(side * 0.117, 0.062, 0.212 + side * 0.035), folded)
    if (child) p.y += 0.04
    // A child points from above the counter, outside the rail. Spectators
    // raise their free hand in the air; only a real reach can enter the lane.
    if (pointing) {
      p.lerp(goal.set(-0.071, 0.186 + 0.011 * cos(8 * time), 0.435), pointing)
      // Lift off the lap before extending the index over the tabletop.
      p.y += 0.25 * pointing * (1 - pointing)
    }
    if (rally)
      p.lerp(goal.set(side * (0.226 + 0.027 * sin(10 * time)), 0.44 + 0.022 * cos(12 * time), 0.206), rally)
    if (guard) p.copy(guard.wrist)
    goal.copy(rim)
    goal.x += side * (0.045 + 0.018 * open) * wristScale
    goal.y += (0.0855 + 0.012 * open) * wristScale
    goal.z -= (0.103 - 0.022 * open) * wristScale
    if (guard) goal.z -= 0.024 * open
    // At the raised steel guard, approach around the circumference instead
    // of sinking the fingertips into the guard under the rim.
    const angle = -side * edge * reach
    if (angle) {
      const dx = goal.x - rim.x,
        dz = goal.z - rim.z - radius
      goal.x = rim.x + dx * cos(angle) + dz * sin(angle)
      goal.z = rim.z + radius + dz * cos(angle) - dx * sin(angle)
    }
    p.lerp(goal, reach)
    p.y += raise
    if (hold) p.lerp(stick, hold)
    solve(
      p,
      (guard ? guard.clearance : child ? 0.074 : 0.034) +
        0.073 * reach +
        0.068 * arch +
        0.081 * hold +
        0.031 * cheek -
        0.108 * lower,
      lap,
    )

    const tilt =
      lerp(guard ? guard.tilt : 0.08, 0.28, reach) +
      arch * 0.046 -
      1.04 * cheek +
      1.04 * lower +
      0.24 * pointing -
      1.46 * rally
    const yaw =
      angle -
      side *
        ((guard ? guard.yaw : 0.25) * (1 - reach) +
          0.16 * hold +
          0.57 * open +
          0.27 * folded -
          0.14 * cheek +
          1.06 * withdraw) +
      0.29 * pointing
    const roll = side * (0.085 * (1 - reach) + 0.22 * open + 0.36 * cheek)
    wristRotation.setFromEuler(rot.set(lerp(tilt, 0.35, hold), yaw, roll))
    if (hold) wristRotation.premultiply(rollSticks)
    wrist.quaternion.copy(q2).invert().multiply(wristRotation)
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4
      q4.copy(wristRotation)
      const opening = open
      for (let j = 0; j < 3; j++) {
        const neutral =
          (thumb ? 0.32 + 0.12 * j : 0.22 + 0.36 * j + 0.046 * i) -
          cheek * (1.12 - 0.2 * j) +
          0.86 * lower +
          (guard ? guard.tilt - 0.08 : 0)
        const pinch = folds[i][j] - (thumb ? 0.06 : 0.24) * opening
        let x = lerp(lerp(neutral, pinch, reach), gripSticks[i][j], hold)
        if (pointing) x = lerp(x, thumb ? 0.62 : i === 0 ? 0.34 + 0.025 * j : 1.04 + 0.62 * j, pointing)
        if (rally) x = lerp(x, -1.34 + (thumb ? 0.32 : 0.074 * j), rally)
        const spread = thumb
          ? lerp(thumbYaw[j] + opening * 0.46, eatingThumbYaw[j], hold)
          : (1.35 - i) * (0.045 + 0.2 * opening) - 0.34 * opening
        const y = yaw - side * (spread + (thumb ? 0 : 0.11 * (1.35 - i) * rally))
        const z = thumb ? side * (0.69 + j * 0.23) : roll + 0.05 * side * (i - 1)
        q3.setFromEuler(rot.set(x, y, z))
        if (hold) q3.premultiply(rollSticks)
        inv.copy(q4).invert()
        bones[start + 3 + 3 * i + j].quaternion.copy(inv).multiply(q3)
        q4.copy(q3)
      }
    }
  }
}

let utensils
function chopsticks() {
  if (!utensils) {
    const m = new Surface()
    for (const side of [-1, 1]) {
      m.tube(
        [
          [side * 12, 0, 0, 1.3],
          [side * 10, 0, 37, 2],
          [side * 5, 0, 146, 3],
          [side * 6, 0, 210, 3.5],
        ],
        7,
        0xb6763e,
      )
      m.tube(
        [
          [side * 6, 0, 158, 3.2],
          [side * 6, 0, 208, 3.7],
          [side * 6, 0, 211, 1],
        ],
        7,
        0x471f16,
      )
      m.tube(
        [
          [side * 6, 0, 163, 3.5],
          [side * 6, 0, 166, 3.5],
        ],
        7,
        0xd1a85f,
      )
    }
    utensils = new T.Mesh(m.geometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }))
  }
  return utensils.clone()
}

// Shared by seated guests and the moving festival boat. The plate and the
// mouth are expressed in the same frame as the wrists.
export function meal() {
  const tips = chopsticks()
  const stick = vec(),
    bite = vec(),
    toLips = vec(),
    handle = vec(),
    rest = vec()
  const rollSticks = new T.Quaternion(),
    pivot = vec(),
    across = vec(),
    up = vec(),
    basis = new T.Matrix4()
  function take(plate, mouth, head, size, eat, restY = -0.018) {
    const hold = smooth(0, 0.17, eat)
    const biteIn = smooth(0.2, 0.7, eat),
      release = smooth(0.84, 1, eat)
    // Only bring utensils to the food after the plate is safely on the table.
    tips.visible = eat > 0
    if (hold) {
      toLips
        .copy(mouth.position)
        .multiplyScalar(head.scale.x)
        .applyQuaternion(head.quaternion)
        .add(head.position)
      rest.set(-0.078, restY, 0.347)
      bite.copy(plate)
      bite.y += 0.023 / size
      tips.position.copy(rest).lerp(bite, hold).lerp(toLips, biteIn)
      tips.position.z += 0.076 * 4 * biteIn * (1 - biteIn) + 0.115 * release
      tips.position.y += 0.072 * 4 * biteIn * (1 - biteIn) - 0.112 * release
      handle
        .set(
          -0.6 - 0.36 * hold,
          0.04 + 0.54 * hold - 0.85 * biteIn + 0.33 * release,
          -0.8 + 0.49 * hold + 0.66 * biteIn,
        )
        .normalize()
      // Rotate the gap between the sticks with the wrist so they stay
      // against the index and thumb as the hand rises to the mouth.
      rollSticks.setFromUnitVectors(shaft, handle)
      across.copy(separation).applyQuaternion(rollSticks)
      up.crossVectors(handle, across)
      tips.quaternion.setFromRotationMatrix(basis.makeBasis(across, up, handle))
      pivot.copy(inHand).applyQuaternion(rollSticks)
      stick.copy(tips.position).addScaledVector(handle, 0.129).sub(pivot)
      if (hold < 1) rollSticks.slerp(identity, 1 - hold)
    }
  }
  return { tips, stick, rollSticks, take }
}

// The second hand of a competitive eater picks up a separate plate and
// clears the lane before the player reaches it. Times are relative to grab.
export function secondServing(sec) {
  const t = smooth(0, 0.43, 0.66 - sec)
  return {
    x: lerp(0.118, 0.423, t),
    y: 0.121 * sin(t * PI) - 0.03 * t,
    z: 0.247,
    reach: smooth(0, 0.35, 1.02 - sec) * smooth(-0.06, 0.18, sec),
    grip: smooth(0, 0.12, 0.78 - sec) * smooth(0.15, 0.23, sec),
  }
}
// The usual sphere has to enclose every possible reach. On phones it
// includes two or three guests either side of the camera whose hands
// have already gone by. Bound each joint once in bind space instead.
const jointBounds = new WeakMap()
const box = new T.Box3(),
  part = new T.Box3(),
  point = vec()
function boundsFor(body) {
  const g = body.geometry
  if (jointBounds.has(g)) return jointBounds.get(g)
  const { skinIndex, skinWeight, position } = g.attributes
  const boxes = body.skeleton.bones.map(() => new T.Box3())
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    for (let j = 0; j < 2; j++) {
      if (skinWeight.getComponent(i, j) > 0) boxes[skinIndex.getComponent(i, j)].expandByPoint(point)
    }
  }
  for (const [i, b] of boxes.entries()) b.applyMatrix4(body.skeleton.boneInverses[i])
  jointBounds.set(g, boxes)
  return boxes
}

export function createPerson(index) {
  const root = new T.Group(),
    seat = new T.Group()
  root.add(seat)
  seat.rotation.y = -PI / 2
  let style = appearance(index)
  const { body, bones, spine } = tailor(style)
  const right = armController(bones, -1),
    left = armController(bones, 1)
  const head = new T.Mesh(faceModel(style, false), faceMaterial())
  const mouth = new T.Object3D()
  const { tips, stick, rollSticks, take } = meal()
  head.add(mouth)
  seat.add(body, head, tips)
  const rim = vec(),
    other = vec(),
    bite = vec()
  const phase = 1.73 * index
  function pose({
    reach = 0,
    grip = 0,
    look = 0,
    eat = 0,
    time = 0,
    target = centre,
    kind,
    second = null,
    far = false,
    economical = false,
    pointing = 0,
    rally = 0,
    surprise = 0,
    watch = 0,
    bearing = 0,
  } = {}) {
    style = appearance(index, kind)
    const close = !far || reach > 0 || eat > 0
    body.castShadow = reach > 0 || eat > 0
    body.receiveShadow = body.castShadow
    tips.castShadow = eat > 0
    // Keep full fingertip geometry on the active arm and on a second
    // serving. Only the resting hand can use the ordinary seated mesh.
    const active = close && (look > 0.35 || reach > 0 || eat > 0 || pointing > 0)
    body.geometry = bodyModel(style, active, !close, economical && !second && !eat)
    const face = faceModel(style, close)
    if (head.geometry !== face) {
      head.geometry = face
      head.updateMorphTargets()
    }
    const size = cast[style][5],
      child = style === 3,
      visitor = style === visitorStyle
    // A short diner rises off the bench to follow a high dish. Keep the
    // forearm length fixed and ease back to the seat during the handoff.
    const stand = child ? 0.152 * smooth(0.09, 0.31, target.y) * reach : 0
    seat.position.set(child ? 0.714 : style === 5 ? 0.765 : 0.735, child ? stand - 0.005 : 0, 0)
    seat.scale.setScalar(size)
    rim.set(target.z, target.y - seat.position.y, seat.position.x - target.x).divideScalar(size)
    const clock = time + phase
    const stretch = smooth(0.28, 0.71, rim.z)
    const biteIn = smooth(0.2, 0.7, eat),
      release = smooth(0.84, 1, eat),
      hold = smooth(0, 0.17, eat)
    const anticipation = look * (1 - hold)
    const idle = 1 - Math.max(look, reach, hold, pointing, rally)
    const mode = index % 8,
      attitude = attitudes[mode]
    const lean =
      lerp(0.055, attitude[0], idle) +
      0.014 * sin(clock * 2) +
      (visitor ? 0.355 : 0.095) * anticipation +
      (child ? 0.52 : style === 5 ? 0.38 : 0.33) * reach * stretch +
      0.095 * hold +
      0.12 * pointing +
      0.049 * watch -
      0.086 * surprise
    // When the rim passes across the chest, lead with the reaching
    // shoulder. The fixed-length forearm alone cannot span the diagonal.
    const cross = smooth(0, 0.25, rim.x) * stretch * reach
    const turn =
      0.032 * sin(clock) +
      0.064 * anticipation +
      0.092 * reach +
      0.05 * hold +
      0.34 * idle * attitude[1] +
      0.2 * cross
    spine.rotation.set(lean, turn, -0.016 * sin(clock * 1.3) - 0.046 * reach, 'YXZ')
    head.position
      .set(0.012 * idle * sin(phase), 0.495 + 0.003 * sin(1.76 * clock), 0.04)
      .applyQuaternion(spine.quaternion)
      .add(spine.position)
    head.scale.setScalar(child ? 1.06 : 0.987)
    const gaze = lerp(attitude[2] + 0.082 * sin(clock * 0.79), 0.28, watch) - 0.145 * surprise
    const follow = Math.atan2(head.position.y - rim.y, Math.max(0.18, rim.z - head.position.z))
    const tilt = lerp(gaze, clamp(follow - 0.11, 0.26, 0.78), anticipation)
    const attention = visitor ? 0.86 * (1 - reach) + 0.12 : 0.33 * (1 - reach) + 0.05
    const observing = visitor ? 0.36 * tilt + 0.11 : tilt
    // Let the last chew settle into a smile, with a small satisfied nod.
    const pleasure = smooth(0.8, 0.972, eat)
    const chewing = release * (1 - smooth(0.96, 1, eat)) * (0.5 + 0.5 * sin(54 * eat))
    const savor = 0.5 * (1 + cos(PI * (biteIn - release)))
    head.rotation.set(
      lerp(observing, (visitor ? 0.23 : 0.45) * savor + 0.1 + 0.045 * chewing - 0.19 * pleasure, hold),
      lerp(lerp(attitude[1] + 0.21 * sin(clock * 0.81), bearing, watch), attention, anticipation) *
        (1 - hold) +
        0.16 * hold,
      0.049 * sin(clock * 1.1) - 0.057 * reach + 0.074 * release + (visitor ? 0.125 * anticipation : 0),
      'YXZ',
    )
    const open = smooth(0.46, 0.68, eat) * (1 - smooth(0.78, 0.89, eat))
    const jaw = clamp(
      open +
        0.29 * chewing +
        0.28 * reach * (1 - grip) +
        0.07 * (1 + sin(6 * clock)) * (1 - look) +
        0.73 * surprise +
        (0.24 + 0.14 * sin(20 * clock)) * Math.max(pointing, rally),
      0,
      1,
    )
    if (close) {
      head.morphTargetInfluences[0] = jaw
      const blink = 1 - smooth(0.026, 0.106, Math.abs(((clock + 0.9) % 3.77) - 0.96))
      head.morphTargetInfluences[1] = Math.max(blink, 0.97 * pleasure)
      head.morphTargetInfluences[2] = Math.max(
        pleasure,
        0.29 * reach * (1 - grip) * (1 - hold),
        0.7 * rally,
        0.54 * pointing,
      )
    }
    mouth.position.set(0, -0.064 - 0.005 * jaw, 0.096)
    bite.copy(rim)
    bite.z += 0.085 / size
    take(bite, mouth, head, size, eat)
    const edge = guardAngle(target.x, target.y)
    right(
      rim,
      reach,
      grip,
      stretch,
      stick,
      hold,
      clock,
      idle,
      mode,
      child,
      edge,
      0.085 / size,
      rollSticks,
      pointing,
    )
    if (second) {
      other
        .set(second.z, second.y + 0.017 - seat.position.y, seat.position.x - second.x - 0.085)
        .divideScalar(size)
    } else other.copy(rim)
    left(
      other,
      second?.reach || 0,
      second?.grip || 0,
      stretch,
      stick,
      0,
      clock + 2,
      idle,
      mode,
      child,
      second ? guardAngle(second.x + 0.085, second.y + 0.017) : 0,
      0.085 / size,
      identity,
      0,
      rally,
    )
  }
  pose({ far: true })
  function cull(view) {
    body.visible = true
    if (!view) return
    // Don't hide the independently animated face or the plate shadows.
    // When the guest's torso is in frame, no further work is needed.
    point.set(0.69, 0.17, 0)
    root.localToWorld(point)
    if (view.containsPoint(point)) return
    body.updateWorldMatrix(true, true)
    const bounds = boundsFor(body)
    box.makeEmpty()
    // The weighted vertices are convex combinations of points inside
    // this union, even while the wrist and fingers are fully extended.
    for (let i = 0; i < bones.length; i++) {
      box.union(part.copy(bounds[i]).applyMatrix4(bones[i].matrixWorld))
      if ((i === 1 || i === 19) && view.intersectsBox(box)) return
    }
    body.visible = view.intersectsBox(box.expandByScalar(0.001))
  }
  return { root, pose, mouth, tips, cull }
}
