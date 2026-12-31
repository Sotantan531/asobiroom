import R from '@dimforge/rapier3d-compat'
import {
  currentPhysics,
  isPhysicsVersion,
  SPEC,
  tuning,
  upward,
  type PhysicsVersion,
  type Tuning,
} from './dimensions.ts'
export { SPEC, upward }

export type Vector = { x: number; y: number; z: number }
export type Rotation = Vector & { w: number }
export type Pose = { position: Vector; rotation: Rotation }
export type Frame = {
  time: number
  dice: Pose[]
  cup: Pose
  /** Intermediate felt contacts before the next 120 Hz sample, by free die. */
  landings?: Record<number, Pose & { time: number }>
}
export type Impact = {
  time: number
  kind: 'die' | 'felt' | 'wood' | 'cup'
  speed: number
  x: number
  muffled?: boolean
  soft?: boolean
}
export type Fault = 'escape' | 'tilt' | 'stack' | 'wall' | 'timeout'
export type Recovery = { time: number; index: number; reason: Fault }
export type ThrowInput = { seed: number; count: number; strength: number; version?: PhysicsVersion }
export type Throw = {
  version: PhysicsVersion
  faces: number[]
  frames: Frame[]
  impacts: Impact[]
  retries: number
  corrections: Recovery[]
  duration: number
  /** Captured throws only. Earliest safe visual retreat in simulation seconds. */
  release?: number
}

let ready: Promise<void> | undefined
export function initPhysics(): Promise<void> {
  return (ready ??= R.init())
}

const { half, bevel, width, depth, mass, hz } = SPEC
// Rapier narrow phase is more robust near unit-sized dice. Everything
// outside these conversions (including the entire renderer) remains SI.
const scale = 1 / (2 * half)
const internal = ({ x, y, z }: Vector) => ({ x: x * scale, y: y * scale, z: z * scale })
const metric = ({ x, y, z }: Vector) => ({ x: x / scale, y: y / scale, z: z / scale })
const panel = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  R.ColliderDesc.cuboid(w * scale, h * scale, d * scale).setTranslation(x * scale, y * scale, z * scale)
const zero = { x: 0, y: 0, z: 0 },
  identity = { ...zero, w: 1 }
const magnitude2 = ({ x, y, z }: Vector) => x * x + y * y + z * z
const clamp = (x: number) => Math.max(0, Math.min(1, x))
function smooth(t: number) {
  const s = clamp(t)
  return s * s * (3 - 2 * s)
}

// All randomness comes from one per-throw seed. Avoid transcendental Math APIs in
// the replay path: even 1 ulp of input variation can change a chaotic trajectory.
function generator(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PI = Math.PI
function sin(t: number) {
  let x = t - 2 * PI * Math.round(t / (2 * PI))
  if (x > PI / 2) x = PI - x
  if (x < -PI / 2) x = -PI - x
  const y = x * x
  return (
    x *
    (1 -
      y * (1 / 6 - y * (1 / 120 - y * (1 / 5040 - y * (1 / 362880 - y * (1 / 39916800 - y / 6227020800))))))
  )
}
const cos = (x: number) => sin(x + PI / 2)

// Uniform on S³, including arbitrary yaw. A uniform Euler-angle triple biases
// individual faces and is particularly problematic on very short pours.
function randomRotation(r: () => number): Rotation {
  const u = r(),
    a = r() * 2 * PI,
    b = r() * 2 * PI
  const s = Math.sqrt(1 - u),
    t = Math.sqrt(u)
  return { x: s * sin(a), y: s * cos(a), z: t * sin(b), w: t * cos(b) }
}

// Sample a uniform axis on S² separately from the initial orientation.
// A uniform vertical component and uniform azimuth give equal solid angles.
// Speed is independent of the axis and has the specified RMS value.
function randomSpin(r: () => number, rms: number): Vector {
  const y = 2 * r() - 1,
    angle = 2 * PI * r(),
    speed = rms * Math.sqrt(2 * r()),
    radial = speed * Math.sqrt(1 - y * y)
  return { x: radial * cos(angle), y: speed * y, z: radial * sin(angle) }
}

function tray(world: R.World, settings: Tuning) {
  const { rail, flare, radius } = SPEC
  const felt = world.createCollider(
    panel(width / 2 + 0.008, 0.006, depth / 2 + 0.008, 0, -0.006, 0)
      .setFriction(0.31)
      .setRestitution(settings.feltBounce),
  )
  function wall(x: number, z: number, ang: number, span: number) {
    const s = sin(ang / 2),
      t = cos(ang / 2)
    const slope = flare / rail,
      tilt = -slope / 2
    const offset = 0.005 + flare / 2
    world.createCollider(
      panel(0.005, rail / 2 + 0.00008, span / 2, x + offset * cos(ang), rail / 2, z - offset * sin(ang))
        .setRotation({ x: s * sin(tilt), y: s * cos(tilt), z: t * sin(tilt), w: t * cos(tilt) })
        .setFriction(0.045)
        .setRestitution(0.37),
    )
  }
  for (const sign of [-1, 1]) {
    wall((sign * width) / 2, 0, sign > 0 ? 0 : PI, depth)
    wall(0, (-sign * depth) / 2, (sign * PI) / 2, width)
    for (const other of [-1, 1]) {
      // A tangent across each corner closely follows the 12 mm inner fillet.
      const d = radius * (1 - Math.SQRT1_2)
      wall(
        sign * (width / 2 - d),
        -other * (depth / 2 - d),
        ((sign > 0 ? 1 : 3) * other * PI) / 4,
        2 * radius,
      )
    }
  }
  // Catch missed pours on the walnut below the tray rather than letting a
  // lost die accelerate indefinitely while the other dice come to rest.
  world.createCollider(panel(0.5, 0.015, 0.375, 0, -0.024, 0).setFriction(0.31).setRestitution(0.22))
  return felt.handle
}

function cup(world: R.World) {
  const { cupHeight: h, cupRadius: radius, cupFlare: f, leather, cupBase } = SPEC
  const b = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.002 * scale, 0),
  )
  // Tangential staves and a floor form a hollow, open kinematic vessel.
  const add = (shape: R.ColliderDesc) => world.createCollider(shape.setFriction(0.52).setRestitution(0.24), b)
  add(
    R.ColliderDesc.cylinder((cupBase * scale) / 2, (radius + leather) * scale).setTranslation(
      0,
      (cupBase * scale) / 2,
      0,
    ),
  )
  const count = 12,
    slope = -f / (2 * h),
    d = radius + (leather + f) / 2
  const span = ((radius + leather + f) * sin(PI / count)) / cos(PI / count)
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * PI) / count,
      s = sin(a / 2),
      t = cos(a / 2)
    add(
      panel(leather / 2, h / 2, span, d * cos(a), h / 2, -d * sin(a)).setRotation({
        x: s * sin(slope),
        y: s * cos(slope),
        z: t * sin(slope),
        w: t * cos(slope),
      }),
    )
  }
  return b
}

// Turn about a point inside the cup instead of sweeping its mouth across the
// table. Lift the inverted cup clear first, then move it aside. The open
// mouth releases the dice under gravity without any release impulse.
function motion(r: () => number, strength: number, settings: Tuning) {
  const phase = 2 * PI * r(),
    amp = 0.82 + strength * 0.36,
    sideways = (r() - 0.5) * 0.036
  return (seconds: number): Pose => {
    const time = seconds * settings.cupRate
    const lift = smooth(time / 0.54),
      turn = smooth((time - 0.29) / 0.31)
    const back = smooth((time - 0.655) / 0.18),
      shake = smooth(time / 0.1) * (1 - smooth((time - settings.shakeFade) / 0.18)) * amp
    // Clear the felt before using the full upstroke. The vertical shake
    // fades into the tip so the lip doesn't bat a trailing die sideways.
    const clearance = settings === tuning[1] ? 1 : smooth((time - 0.045) / 0.095)
    const wobble = time * 10 * PI + phase
    const x = -0.027 * sin(PI * turn) - 0.018 * lift - 0.22 * back + 0.004 * shake * sin(wobble)
    const y =
      0.002 +
      0.136 * lift +
      0.023 * (1 - cos(PI * turn)) +
      0.052 * smooth((time - 0.604) / 0.115) +
      settings.stroke * shake * clearance * sin(wobble + 0.55)
    const z = 0.009 * shake * cos(wobble) + sideways * 0.45 * turn
    const a = (-PI * turn + settings.roll * shake * sin(wobble - 0.8) + 0.12 * back) * 0.5
    const b = (settings.pitch * shake * cos(wobble) - sideways * turn * 4) * 0.5
    return {
      position: { x, y, z },
      rotation: { x: sin(b) * cos(a), y: -sin(b) * sin(a), z: sin(a) * cos(b), w: cos(a) * cos(b) },
    }
  }
}

const resinBounce = 0.4
function load(world: R.World, r: () => number, count: number, strength: number, settings: Tuning) {
  // Rapier derives round-cuboid inertia from its small *core*. Give every
  // die the same centred, isotropic approximation of the full resin body.
  const inertia = (mass * ((2 * half - 0.0005) * scale) ** 2) / 6
  const k = (half - bevel) * scale
  const shape = R.ColliderDesc.roundCuboid(k, k, k, bevel * scale)
    .setMassProperties(mass, zero, { x: inertia, y: inertia, z: inertia }, identity)
    // A thin contact margin and additional impact substeps reduce overlap
    // while low friction on polished side faces discourages wedged dice.
    .setContactSkin(0.00018 * scale)
    .setRestitution(resinBounce)
    .setFriction(0.085)
    .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
    .setContactForceEventThreshold(0.26 * scale)
  const phase = r() * 2 * PI
  return Array.from({ length: count }, (_, i) => {
    const a = phase + (2 * PI * i) / 3 + (i > 2 ? PI / 3 : 0),
      radius = count === 1 ? 0.014 * r() : 0.0193
    const b = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(
          radius * cos(a) * scale,
          (0.024 + 0.033 * (i > 2 ? 1 : 0)) * scale,
          radius * sin(a) * scale,
        )
        .setRotation(randomRotation(r))
        .setLinvel((r() - 0.5) * 0.25 * scale, r() * 0.15 * scale, (r() - 0.5) * 0.25 * scale)
        .setAngvel(randomSpin(r, 17 + strength * 15))
        .setAngularDamping(settings.angularDrag)
        .setLinearDamping(0.12)
        .setCcdEnabled(true)
        .setSoftCcdPrediction(0.005 * scale),
    )
    world.createCollider(shape, b)
    return b
  })
}

function pose(body: R.RigidBody): Pose {
  return { position: metric(body.translation()), rotation: body.rotation() }
}

// Project onto rotated local +Y to measure distance from the base.
function cupAxis(q: Rotation, x: number, y: number, z: number) {
  return (
    2 * (q.x * q.y - q.w * q.z) * x + (1 - 2 * (q.x * q.x + q.z * q.z)) * y + 2 * (q.y * q.z + q.w * q.x) * z
  )
}

// Presentation marker only. Never move the simulated vessel or influence
// any die. A trailing corner can still hit the rim after its centre exits.
function releaseTime(frames: Frame[], impacts: Impact[]) {
  let lastCup = 0
  for (let i = impacts.length - 1; i >= 0; i--) {
    if (impacts[i].kind === 'cup') {
      lastCup = impacts[i].time
      break
    }
  }
  for (let i = Math.ceil(0.49 * hz); i < frames.length; i++) {
    const { dice, cup, time } = frames[i]
    const p = cup.position
    if (
      dice.every(
        ({ position: d }) => cupAxis(cup.rotation, d.x - p.x, d.y - p.y, d.z - p.z) >= SPEC.cupHeight,
      )
    )
      return Math.max(time, lastCup)
  }
  return frames[frames.length - 1].time
}

// Audio only. Test the midpoint of two contacting dice against the moving
// cup's inner volume, including its taper. All coordinates here are Rapier's.
function insideCup(a: Vector, b: Vector, vessel: R.RigidBody) {
  const p = vessel.translation(),
    q = vessel.rotation()
  const x = (a.x + b.x) / 2 - p.x,
    y = (a.y + b.y) / 2 - p.y,
    z = (a.z + b.z) / 2 - p.z
  const h = cupAxis(q, x, y, z)
  if (h < SPEC.cupBase * scale || h > SPEC.cupHeight * scale) return false
  const radius = SPEC.cupRadius * scale + (h * SPEC.cupFlare) / SPEC.cupHeight
  return x * x + y * y + z * z - h * h <= radius * radius
}

// The dwell interval guards against a valid-looking apex, edge and spinning
// dice. Being flat alone is insufficient: a die may rest on a rail or another die.
export function rest(pose: Pose, quiet: number, elapsed: number): number | Fault | null {
  const { position: p, rotation } = pose
  if (p.y < -0.005 || Math.abs(p.x) > width / 2 + 0.013 || Math.abs(p.z) > depth / 2 + 0.013) return 'escape'
  if (quiet < SPEC.settleTicks) return elapsed >= 2.4 ? 'timeout' : null
  if (Math.abs(p.x) > width / 2 - half + 0.002 || Math.abs(p.z) > depth / 2 - half + 0.002) return 'wall'
  if (p.y > 2 * half) return 'stack'
  const top = upward(rotation)
  if (!(top.dot >= SPEC.minUp && Math.abs(p.y - half) < 0.0008)) return 'tilt'
  return top.face
}

const pickupTicks = 10
function relaunch(b: R.RigidBody, r: () => number, reason: Fault, settings: Tuning) {
  // Give a cocked die a small upward toss with a lateral component away from
  // the nearest rail. Only a die already outside the box is collected and
  // reintroduced above the adjacent edge. Never select or correct its face.
  let p = metric(b.translation())
  if (reason === 'escape' && (p.y < -0.005 || Math.abs(p.x) > 0.2 || Math.abs(p.z) > 0.16)) {
    p = { x: Math.max(-0.06, Math.min(0.06, p.x)), y: 0.051, z: Math.max(-0.06, Math.min(0.06, p.z)) }
    b.setTranslation(internal(p), true)
  }
  const { gravity } = settings
  // A die on the table can be almost flush with the outside of the rail.
  // Lift it first and build up the sideways velocity during the pickup.
  // An immediate diagonal toss can hit the outside wall several times.
  const pickup = settings.rebound && reason === 'escape' && p.y < SPEC.rail
  const vy = pickup ? 1.3 : reason === 'escape' ? 0.94 : 0.64 + 0.12 * r()
  const flight = (vy + Math.sqrt(vy * vy + 2 * gravity * Math.max(0, p.y - half))) / gravity
  const lift = pickup ? pickupTicks / hz : 0
  const toward = (start: number, span: number) =>
    Math.max(-0.75, Math.min(0.75, ((r() - 0.5) * span - start) / (flight - lift / 2)))
  const x = toward(p.x, 0.097),
    z = toward(p.z, 0.06),
    spin = randomSpin(r, 30)
  if (pickup) {
    b.setLinvel(internal({ x: 0, y: vy, z: 0 }), true)
    b.setAngvel(zero, true)
    b.addForce(internal({ x: (mass * x) / lift, y: 0, z: (mass * z) / lift }), true)
    return spin
  }
  b.setLinvel(internal({ x, y: vy, z }), true)
  b.setAngvel(spin, true)
}

export function simulate(
  seed: number,
  count: number,
  strength = 0.5,
  capture = true,
  version: PhysicsVersion = currentPhysics,
): Throw {
  if (
    !Number.isSafeInteger(seed) ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 5 ||
    !Number.isFinite(strength) ||
    !isPhysicsVersion(version)
  )
    throw new RangeError('Invalid throw')
  strength = clamp(strength)
  const r = generator(seed)
  const settings = tuning[version]
  const world = new R.World({ x: 0, y: -settings.gravity * scale, z: 0 })
  const events = capture ? new R.EventQueue(true) : undefined
  world.timestep = 1 / hz
  world.lengthUnit = 2 * half * scale
  world.maxCcdSubsteps = 2
  world.numSolverIterations = 4
  world.integrationParameters.contact_natural_frequency = 52
  const frames: Frame[] = [],
    impacts: Impact[] = [],
    corrections: Recovery[] = []
  try {
    const felt = tray(world, settings),
      vessel = cup(world),
      path = motion(r, strength, settings)
    const bodies = load(world, r, count, strength, settings)
    const map = new Map(bodies.map((b) => [b.collider(0).handle, b]))
    const cupParts = new Set(
      Array.from({ length: vessel.numColliders() }, (_, i) => vessel.collider(i).handle),
    )
    const soft = bodies.map(() => false),
      stable = bodies.map(() => 0),
      since = bodies.map(() => 0),
      faces = bodies.map(() => 0)
    const { rimTick, rebound } = settings
    const pickups = new Map<number, Vector>()
    let recovery = -100
    if (capture) frames.push({ time: 0, cup: pose(vessel), dice: bodies.map(pose) })
    for (let tick = 1; tick <= hz * 10; tick++) {
      const time = tick / hz
      // Sample at 120 Hz. On the first descent, resolve the ~1.5 m/s
      // arrival at 960 Hz instead of braking early on speculative contacts.
      // Restore the wider margin before going back to coarser steps.
      const landing = rebound && tick >= rimTick && tick < rebound.endTick
      if (tick === rimTick || tick === rebound?.endTick) {
        const prediction = landing ? rebound.prediction : 0.0033
        for (const b of bodies) b.setSoftCcdPrediction(prediction * scale)
      }
      const firstImpact = time > settings.impactStart && time < settings.impactEnd
      const age = tick - recovery
      if (age === pickupTicks + 1) {
        for (const [i, spin] of pickups) {
          bodies[i].resetForces(true)
          bodies[i].setAngvel(spin, true)
        }
      }
      const recoveryImpact = age >= 12 && age <= (pickups.size ? 45 : 26)
      const parts = landing ? 8 : firstImpact ? 4 : time < settings.fineUntil || recoveryImpact ? 2 : 1
      world.timestep = 1 / (hz * parts)
      for (let j = 1; j <= parts; j++) {
        if (time <= 1.16) {
          const next = path(time - (parts - j) / (hz * parts))
          vessel.setNextKinematicTranslation(internal(next.position))
          vessel.setNextKinematicRotation(next.rotation)
        }
        world.step(events)
        events?.drainContactForceEvents((e) => {
          const a = e.collider1(),
            b = e.collider2()
          const da = map.get(a),
            db = map.get(b)
          const die = da ?? db
          if (!die) return
          const other = da ? b : a
          const kind = da && db ? 'die' : other === felt ? 'felt' : cupParts.has(other) ? 'cup' : 'wood'
          const p = die.translation(),
            q = da && db ? db.translation() : undefined
          const x = (q ? (p.x + q.x) / 2 : p.x) / scale
          // Integrate force over the substep, then divide by nominal die
          // mass to give the mixer an impulse-equivalent speed in m/s.
          const speed = e.totalForceMagnitude() / (mass * hz * parts * scale)
          // Use the actual substep endpoint, not the next 120 Hz pose.
          const hit: Impact = { time: ((tick - 1) * parts + j) / (hz * parts), kind, x, speed }
          // Linear interpolation across a rapid change of direction can
          // leave an air gap at the sound cue. Keep just the struck die's
          // actual pose at that instant. The server never captures poses.
          if (landing && j < parts && kind === 'felt' && speed >= 0.23) {
            const anchors = (frames[tick - 1].landings ??= {})
            anchors[bodies.indexOf(die)] ??= { time: hit.time, ...pose(die) }
          }
          if (q && insideCup(p, q, vessel)) hit.muffled = true
          impacts.push(hit)
        })
      }
      if (capture) frames.push({ time, cup: pose(vessel), dice: bodies.map(pose) })
      if (time < settings.checkFrom) continue
      const results = bodies.map((b, i) => {
        if (faces[i]) return faces[i]
        // Let an auto-toss clear the rim before checking bounds again. A die
        // outside the box must not receive a fresh impulse on every tick.
        if (since[i] > 0 && tick - since[i] < (pickups.has(i) ? 36 : hz / 5)) return null
        const speed2 = magnitude2(b.linvel()),
          spin2 = magnitude2(b.angvel())
        // The felt absorbs gentle taps. Low-energy contacts should die
        // away instead of bouncing a flat die until the timeout. A new
        // collision can wake it up again. Keep the full rest test below.
        const gentle = version !== 1 && speed2 < (0.155 * scale) ** 2 && spin2 < 9 ** 2
        if (gentle !== soft[i]) {
          b.collider(0).setRestitution(gentle ? 0.045 : resinBounce)
          soft[i] = gentle
        }
        const slow = speed2 < (SPEC.maxSlide * scale) ** 2 && spin2 < SPEC.maxSpin ** 2
        stable[i] = slow ? stable[i] + 1 : 0
        return rest(pose(b), stable[i], (tick - since[i]) / hz)
      })
      if (results.includes(null)) continue
      // Wait for the whole set before recovery so early contacts remain real.
      // Accepted dice stay as passive obstacles and cannot be scored twice.
      pickups.clear()
      for (const [i, result] of results.entries()) {
        if (faces[i] || result === null) continue
        if (typeof result === 'number') {
          faces[i] = result
          bodies[i].sleep()
        } else {
          corrections.push({ time, index: i, reason: result })
          stable[i] = 0
          since[i] = tick
          if (soft[i]) {
            soft[i] = false
            bodies[i].collider(0).setRestitution(resinBounce)
          }
          const spin = relaunch(bodies[i], r, result, settings)
          if (spin) pickups.set(i, spin)
        }
      }
      if (faces.every(Boolean)) {
        const result: Throw = {
          version,
          faces,
          frames,
          impacts,
          retries: corrections.length,
          corrections,
          duration: time,
        }
        if (capture) result.release = releaseTime(frames, impacts)
        return result
      }
      for (const [i, b] of bodies.entries()) if (faces[i]) b.setBodyType(R.RigidBodyType.Fixed, false)
      recovery = tick
    }
    throw new Error('Unstable throw')
  } finally {
    events?.free()
    world.free()
  }
}
