import { tuning, clamp, smooth, mix, gameOverAt, contactTime, lavaPits, launchTime } from './ride.mjs'
const { sin, cos, exp, PI } = Math
const tau = 2 * PI

// One rail joint every nine sleepers. Front and rear wheel pairs are
// 1.44 m apart. The springs ring after each impulse, even at low frame rates.
function axle(turns) {
  const u = turns - Math.floor(turns)
  return sin(tau * 2.15 * u) * exp(-6.4 * u) * (1 - smooth((u - 0.65) / 0.35))
}

export function suspension({ d, speed, cut = 0, reduced, comfort }, lean) {
  if (reduced || comfort || !speed) return { heave: 0, pitch: 0, sway: 0 }
  const wheels = (d - cut) / tuning.tie
  const cycle = wheels / 9
  const front = axle(cycle),
    rear = axle(cycle - 1.44 / (9 * tuning.tie))
  const strength = clamp(speed / 20)
  // Short-period chatter over a longer, slightly irregular body oscillation.
  const roll = sin(tau * cycle * 0.51) + 0.48 * sin(tau * cycle * 0.84 + 1.3)
  const bump = front + 0.87 * rear + 0.42 * roll + 0.12 * sin(tau * wheels)
  return {
    heave: tuning.bounce * strength * bump,
    pitch: strength * (0.016 * (front - rear) + 0.004 * roll),
    sway: lean * strength * (0.042 * roll + 0.016 * sin(cycle * tau * 1.32)),
  }
}

// Integrate a short acceleration, a steady pitch rate and a longer
// deceleration. u is the fraction of airborne time after the nose dips.
function tipOver(u) {
  const rise = 0.18,
    coast = 0.425,
    end = 0.65
  const area = (coast + end - rise) / 2
  if (u <= 0) return 0
  if (u < rise) return (u * u) / (2 * rise * area)
  if (u < coast) return (u - rise / 2) / area
  if (u < end) return 1 - (end - u) ** 2 / (2 * (end - coast) * area)
  return 1
}

// View displacement is relative to the track, including after the fourth
// plunge. The verdict must never put the eye back at track height on a miss.
export function landing(frame) {
  const { stage, age, phase, reduced, comfort } = frame
  const bridge = stage === 4
  const dungeon = bridge && !frame.ice
  const river = stage === 2 || stage === 3
  const solid = bridge || (river && frame.ice)
  const flight = age + (stage === 3 && phase === 'WRONG' ? tuning.plunge : 0)
  const contact = contactTime(stage)
  const pit = lavaPits[stage]
  const t = flight - contact
  const u = Math.max(0, t)
  const motion = comfort || reduced ? 0 : 1
  const depth = -tuning.floors[stage]
  const height = dungeon ? 1.08 : solid ? 1.64 : 0.48
  const edge = launchTime(stage)
  const free = flight - edge
  const elapsed = clamp(free / (contact - edge))
  const drop = (depth + tuning.eye - height) * elapsed ** 2
  // Keep diving through the spray on both Q4 outcomes. Only a miss
  // resurfaces; a catch continues with the exact vertical rail tangent.
  const recovery =
    bridge && frame.ice
      ? smooth(t / 0.36)
      : dungeon
        ? smooth((t + 0.14) / 0.35)
        : stage === 3
          ? smooth((flight - tuning.plunge) / 0.52)
          : smooth((t + 0.02) / 0.52)
  // The last sleeper kicks the suspension up. Let it clear the bottom
  // of the frame before pitching down. The initial weightless beat gives
  // way to a faster pivot, then a long, steady view of the rising surface.
  const lift = smooth((free + 0.105) / 0.22) * (1 - smooth((free - 0.115) / 0.28))
  const spring = motion * (bridge ? 0 : 0.146 * lift)
  const tilt = bridge
    ? 0.16 * smooth(flight / edge) + 0.84 * smooth((flight - edge) * 1.27)
    : tipOver((free - 0.093) / (contact - edge))
  const maxPitch = comfort ? (pit ? 0.84 : 0.48) : pit ? 1.48 : river ? 1.56 : dungeon ? 1.22 : 1.43
  const divePitch =
    stage === 3 ? mix(maxPitch, PI / 2 + tuning.ridePitch, smooth(t / (tuning.plunge - contact))) : maxPitch
  const blow =
    phase === 'WRONG' ? age - (gameOverAt(stage) + 7 * tuning.letterStep + tuning.letterImpact) : -1
  const hit = blow > 0 ? motion * sin(blow * 54) * exp(-10 * blow) : 0
  let bounce, pitch
  if (solid) {
    bounce = -0.34 * sin(23 * u) * exp(-10 * u)
    pitch = 0.06 * sin(25 * u) * exp(-9 * u)
  } else {
    // Push into the swell, rebound and keep floating as the wave fades.
    const wave = river ? 1 : 0.72
    bounce = wave * (-0.26 * sin(14 * u) * exp(-4.8 * u) + 0.095 * sin(5.3 * u) + 0.038 * sin(8.7 * u))
    pitch = wave * (0.053 * sin(u * 9.7) * exp(-1.8 * u) + 0.021 * sin(5.3 * u + 0.45))
  }
  // Show the far rim first, spread the periphery with the downward
  // acceleration, then bring the pool in close just before contact.
  // Both Q4 branches share these cues right through the spray.
  const rush = motion * smooth((elapsed - 0.18) / 0.73) * (1 - smooth((t + 0.05) / 0.13))
  const reveal = smooth(flight / edge) * (1 - smooth(elapsed / 0.27))
  const drawIn = smooth((elapsed - 0.6) / 0.4)
  const settle = smooth(t / (stage === 3 ? tuning.plunge - contact : 0.48))
  const zoom =
    motion * (1 - settle) * ((bridge ? 0 : 5.7 * reveal) + 10.5 * smooth(elapsed / 0.53) - 16.2 * drawIn)
  return {
    spring,
    rush,
    zoom,
    drop: drop - (solid ? 0 : 0.19 * smooth(u / 0.52)) - motion * bounce + 0.075 * hit,
    pitch:
      mix(
        -tilt * divePitch,
        (dungeon ? 0.045 : solid ? -tuning.ridePitch : -0.135) + motion * pitch,
        recovery,
      ) -
      hit * 0.033,
    fall: tilt * (1 - recovery),
    recover: recovery,
    wheels: 1 - smooth((flight - edge + 0.13) / 0.13),
  }
}
