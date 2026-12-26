// Bake rigid-body trajectories for WebGL clients. The colliders are symmetric, so
// assigning the engraved faces before replaying a throw cannot change its physics.
import RAPIER from '@dimforge/rapier3d-compat';
import { writeFileSync } from 'node:fs';
import { integer, sample } from '../src/game/random';
import { recordCount, steps, sampling } from '../src/view/diceMotion';

await RAPIER.init();
const rng = { seed: 461125 },
  rate = 120;
const r = (a: number, b: number) => a + (b - a) * sample(rng);
const packed: number[] = [];
const acceleration = -9.81 / 0.21; // 1 edge unit = 21 cm in the close-up
function createThrow(count: number) {
  const world = new RAPIER.World({ x: 0, y: acceleration, z: 0 });
  world.timestep = 1 / rate;
  world.numSolverIterations = 8;
  world.maxCcdSubsteps = 4;
  const hw = count * 0.81 + 0.44,
    hd = 1.07;
  function wall(x: number, y: number, z: number, w: number, h: number, d: number) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setRestitution(0.4).setFriction(0.64),
    );
  }
  wall(0, -0.5, 0, hw, 0.5, hd);
  for (const s of [-1, 1]) {
    wall(s * (hw + 0.5), 2, 0, 0.5, 8, hd + 1);
    wall(0, 2, s * (hd + 0.5), hw, 8, 0.5);
  }
  const bodies = Array.from({ length: count }, (_, i) => {
    const t = i - (count - 1) / 2;
    const m = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(t * 1.57, 1.05 + r(0.06, 0.58), r(-0.22, 0.22))
      .setLinvel(r(-1.5, 1.5) - t * 1.5, r(8.4, 11.6), r(-2.2, 2.2))
      .setAngvel({ x: r(10, 23) * (integer(rng, 2) ? 1 : -1), y: r(-12, 12), z: r(-22, 22) })
      .setLinearDamping(0.38)
      .setAngularDamping(0.72)
      .setCcdEnabled(true);
    const b = world.createRigidBody(m);
    world.createCollider(
      RAPIER.ColliderDesc.roundCuboid(0.374, 0.374, 0.374, 0.126)
        .setFriction(0.55)
        .setDensity(0.37)
        .setRestitution(0.39),
      b,
    );
    return b;
  });
  const samples: number[] = [];
  let valid = true;
  for (let tick = 0; tick <= (steps - 1) * (rate / sampling); tick++) {
    const last = tick === (steps - 1) * (rate / sampling);
    if (tick % (rate / sampling) === 0)
      for (const b of bodies) {
        const p = b.translation(),
          q = b.rotation();
        if (p.y < 0.46 || p.y > 5.1) valid = false;
        samples.push(
          ...[p.x, p.y, p.z].map((v) => Math.round(v * 4600)),
          ...[q.x, q.y, q.z, q.w].map((v) => Math.round(v * 32766)),
        );
        if (last) {
          if (
            Math.abs(p.y - 0.5) > 0.009 ||
            Math.abs(p.z) > 0.5 ||
            Math.hypot(...Object.values(b.angvel())) > 0.12 ||
            Math.hypot(...Object.values(b.linvel())) > 0.05
          )
            valid = false;
          for (const c of bodies) if (c !== b && Math.abs(p.x - c.translation().x) < 1.085) valid = false;
        }
      }
    if (!last) world.step();
  }
  world.free();
  if (valid) packed.push(...samples);
  return valid;
}
for (let count = 1; count <= 4; count++) {
  let ok = 0,
    i = 0;
  while (ok < recordCount && i++ < 12000) if (createThrow(count)) ok++;
  if (ok < recordCount) throw Error('Too many unstable rolls');
  console.log(count + ' dice, settled & readable ' + ok + ' / ' + i);
}
const raw = new Int16Array(packed);
writeFileSync('public/physics/toss.bin', new Uint8Array(raw.buffer));
console.log(raw.byteLength + ' bytes');
