import { HZ, DT, WALK, DASH, PLAYER, LEVELS, clamp, angle } from './tuning.js';

export function controller(map, s, space, options, emit) {
  const spec = LEVELS[s.level];
  const duration = Math.round(spec.dash * HZ);
  const cooldown = Math.round(spec.recovery * HZ);
  const p = s.player = space.ground({ yaw: 0, pitch: 0, speed: 0, ...map.spawn }, PLAYER);
  p.dirX = Math.sin(p.yaw);
  p.dirZ = -Math.cos(p.yaw);
  let vx = 0, vz = 0, bob = 0, sensitivity = 1, invert = 1;
  let dashEnds = 0, dashReady = 0, stepLeft = 0, phase = 0, weight = 0, rush = 0;
  let eyeY = p.y + PLAYER.eye;
  function configure(settings) {
    sensitivity = clamp(settings.sensitivity ?? 100, 25, 300) / 100;
    invert = settings.invert ? -1 : 1;
    bob = settings.reduce ? 0 : clamp(settings.bob ?? 1);
  }
  configure(options);
  function look(dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    p.yaw = angle(p.yaw + dx * 0.004 * sensitivity);
    p.pitch = clamp(p.pitch - dy * 0.002 * sensitivity * invert, -1.34, 1.34);
  }
  function stamina() {
    s.fast = s.tick < dashEnds;
    s.dashWait = Math.max(0, dashReady - s.tick) / HZ;
    s.stamina = s.fast ? (dashEnds - s.tick) / duration : clamp(1 - (dashReady - s.tick) / cooldown);
  }
  function dash() {
    if (s.tick < dashReady) return;
    dashEnds = s.tick + duration;
    dashReady = dashEnds + cooldown;
    s.dashCount++;
    stamina();
    emit('dash', p);
  }
  function move(input) {
    const keys = input.keys || {};
    const forward = (input.y || 0) + Number(!!(keys.KeyW || keys.ArrowUp)) - Number(!!(keys.KeyS || keys.ArrowDown));
    const side = (input.x || 0) + Number(!!keys.KeyD) - Number(!!keys.KeyA);
    p.yaw = angle(p.yaw + (Number(!!keys.ArrowRight) - Number(!!keys.ArrowLeft)) * DT * 1.9 * sensitivity);
    const c = Math.cos(p.yaw), sn = Math.sin(p.yaw);
    const scale = 1 / Math.max(1, Math.hypot(forward, side));
    const x = (forward * sn + side * c) * scale, z = (side * sn - forward * c) * scale;
    // Full control in a few simulation ticks. Apply the dash multiplier
    // separately: its start, duration and cooldown stay exactly tick-bound.
    // The garden maps stick deflection directly to velocity. In particular
    // a mobile player must be able to brake at a pier or reverse in one tick.
    const ease = input.direct ? 1 : x || z ? 0.52 : 0.62;
    vx += (x - vx) * ease;
    vz += (z - vz) * ease;
    if (Math.abs(vx) < 0.0001) vx = 0;
    if (Math.abs(vz) < 0.0001) vz = 0;
    const speed = s.fast ? DASH : WALK;
    const x0 = p.x, y0 = p.y, z0 = p.z;
    if (vx || vz) space.move(p, vx * speed * DT, vz * speed * DT, PLAYER);
    const dx = p.x - x0, dz = p.z - z0;
    const ground = Math.hypot(dx, dz);
    const moved = Math.hypot(ground, p.y - y0);
    p.speed = moved / DT;
    if (ground > 0.0002) {
      p.dirX = dx / ground;
      p.dirZ = dz / ground;
      phase += DT * (s.fast ? 15 : 10);
      stepLeft -= moved;
      if (stepLeft < 0) {
        stepLeft += 0.83;
        emit('step', p);
      }
    }
    weight += (clamp(ground / (WALK * DT)) - weight) * DT * 10;
    rush += ((s.fast ? weight : 0) - rush) * DT * 9;
    eyeY += (p.y + PLAYER.eye - eyeY) * 0.5;
    stamina();
    if (s.tick === dashReady) emit('recharged', p);
  }
  function camera(aspect) {
    const wave = bob * weight, side = 0.014 * wave * Math.sin(phase / 2);
    const tremor = bob * Math.exp(-Math.min(s.time - s.altarAt, s.time - s.escapeAt) * 1.4);
    return {
      x: p.x + side * Math.cos(p.yaw), z: p.z + side * Math.sin(p.yaw),
      y: eyeY + 0.022 * wave * Math.sin(phase) + 0.012 * tremor * Math.sin(53 * s.time),
      yaw: p.yaw, pitch: p.pitch + 0.004 * wave * Math.sin(phase) + 0.003 * tremor * Math.sin(61 * s.time),
      fov: 68 + 15 * clamp((1.2 - aspect) / 0.68) + 3.2 * rush * bob,
      near: 0.035, far: 120,
    };
  }
  return { look, move, dash, camera, configure };
}
