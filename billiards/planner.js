import { R, TABLE, POCKETS } from './physics.js?v=20261220';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Return the first legal target in the order the rack was created.
export function targetCueAngle(physics, rules) {
  if (!physics || !rules) return 0;
  const target = physics.balls.find((b) => rules.targets(physics.balls).includes(b.id) && !b.pocketed);
  if (!target) return 0;
  const dx = target.x - physics.cue.x,
    dz = target.z - physics.cue.z;
  return Math.atan2(-dx, -dz);
}
export function choosePocketForBall(physics, id) {
  const b = physics?.find(id);
  if (!b) return 0;
  return POCKETS.slice().sort((a, c) => Math.hypot(b.x - a.x, b.z - a.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]
    .index;
}
// CPU shot planner: unobstructed direct shots, cushion banks/kicks and legal combinations.
const lineClear = (from, to, ignoreIds, all) => {
  const vx = to.x - from.x,
    vz = to.z - from.z,
    lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return true;
  for (const b of all) {
    if (b.pocketed || ignoreIds.includes(b.id)) continue;
    const t = ((b.x - from.x) * vx + (b.z - from.z) * vz) / lenSq;
    if (t <= 0.025 || t >= 0.975) continue;
    if (Math.hypot(b.x - (from.x + vx * t), b.z - (from.z + vz * t)) < R * 2.08) return false;
  }
  return true;
};
const ghostAt = (ball, destination) => {
  const dx = destination.x - ball.x,
    dz = destination.z - ball.z,
    d = Math.hypot(dx, dz);
  return d > 0.001 ? { x: ball.x - (dx / d) * 2.02 * R, z: ball.z - (dz / d) * 2.02 * R } : null;
};
const onTable = (p) => Math.abs(p.x) < TABLE.halfW - R * 0.75 && Math.abs(p.z) < TABLE.halfL - R * 0.75;
export function evaluateCpuShot(physics, rules) {
  const cue = physics.cue,
    valid = rules.targets(physics.balls),
    all = physics.balls,
    choices = [];
  const add = (ball, pocket, ghost, score, dist, type) => {
    if (!ghost || !onTable(ghost)) return;
    const cueDist = Math.hypot(ghost.x - cue.x, ghost.z - cue.z);
    if (cueDist < 0.02) return;
    choices.push({
      id: ball.id,
      pocket: pocket.index,
      ghost,
      score: score - cueDist * 0.33,
      dist: dist + cueDist,
      clean: type === 'direct',
      type,
    });
  };
  for (const id of valid) {
    const ball = physics.find(id);
    if (!ball || ball.pocketed) continue;
    for (const p of POCKETS) {
      const dist = Math.hypot(p.x - ball.x, p.z - ball.z),
        ghost = ghostAt(ball, p);
      if (ghost && lineClear(ball, p, [id, 0], all)) {
        if (lineClear(cue, ghost, [0, id], all)) {
          const vx = ball.x - cue.x,
            vz = ball.z - cue.z;
          const cut = (vx * (p.x - ball.x) + vz * (p.z - ball.z)) / (Math.hypot(vx, vz) * dist || 1);
          add(ball, p, ghost, 11 + cut * 3 - dist * 0.52, dist, 'direct');
        }
        // Kick: reflect the ghost position across one cushion.
        for (const axis of ['x', 'z'])
          for (const side of [-1, 1]) {
            const rail = side * (axis === 'x' ? TABLE.halfW - R : TABLE.halfL - R);
            const mirror = { ...ghost, [axis]: 2 * rail - ghost[axis] };
            const denom = mirror[axis] - cue[axis];
            if (Math.abs(denom) < 0.001) continue;
            const t = (rail - cue[axis]) / denom;
            if (t <= 0.05 || t >= 0.95) continue;
            const hit = { x: cue.x + (mirror.x - cue.x) * t, z: cue.z + (mirror.z - cue.z) * t };
            if (Math.abs(axis === 'x' ? hit.z : hit.x) > (axis === 'x' ? TABLE.halfL : TABLE.halfW) - 0.2)
              continue;
            if (lineClear(cue, hit, [0, id], all) && lineClear(hit, ghost, [0, id], all))
              add(ball, p, hit, 3.3 - dist * 0.4, dist + 2, 'kick');
          }
      }
      // Bank: reflect the pocket and use the reflected trajectory for the object ball.
      for (const axis of ['x', 'z'])
        for (const side of [-1, 1]) {
          const rail = side * (axis === 'x' ? TABLE.halfW - R : TABLE.halfL - R);
          const mirror = { ...p, [axis]: 2 * rail - p[axis] },
            denom = mirror[axis] - ball[axis];
          if (Math.abs(denom) < 0.001) continue;
          const t = (rail - ball[axis]) / denom;
          if (t <= 0.04 || t >= 0.95) continue;
          const hit = { x: ball.x + (mirror.x - ball.x) * t, z: ball.z + (mirror.z - ball.z) * t };
          if (Math.abs(axis === 'x' ? hit.z : hit.x) > (axis === 'x' ? TABLE.halfL : TABLE.halfW) - 0.2) continue;
          const bankGhost = ghostAt(ball, hit);
          if (
            bankGhost &&
            lineClear(ball, hit, [id, 0], all) &&
            lineClear(hit, p, [id, 0], all) &&
            lineClear(cue, bankGhost, [0, id], all)
          )
            add(ball, p, bankGhost, 5 - dist * 0.37, dist + 1.3, 'bank');
        }
      // 9-ball combinations retain legal first contact, including a 9-ball finish.
      if (rules.mode === '9')
        for (const second of all) {
          if (second.pocketed || second.id === 0 || second.id === id) continue;
          if (!lineClear(second, p, [0, id, second.id], all)) continue;
          const firstTarget = ghostAt(second, p),
            comboGhost = firstTarget && ghostAt(ball, firstTarget);
          if (
            comboGhost &&
            onTable(comboGhost) &&
            lineClear(ball, firstTarget, [0, id, second.id], all) &&
            lineClear(cue, comboGhost, [0, id, second.id], all)
          )
            add(ball, p, comboGhost, 4.7 - dist * 0.3, dist + 1.2, 'combo');
        }
    }
  }
  choices.sort((a, b) => b.score - a.score);
  if (choices.length) return choices[0];
  // Safety fallback: an unblocked legal contact, rather than a blocked pot.
  for (const id of valid) {
    const ball = physics.find(id);
    if (!ball || ball.pocketed) continue;
    for (let k = 0; k < 24; k++) {
      const angle = (k * Math.PI) / 12,
        ghost = { x: ball.x + Math.cos(angle) * 2.02 * R, z: ball.z + Math.sin(angle) * 2.02 * R };
      if (onTable(ghost) && lineClear(cue, ghost, [0, id], all))
        return {
          id,
          pocket: 0,
          ghost,
          dist: Math.hypot(cue.x - ghost.x, cue.z - ghost.z),
          clean: false,
          type: 'safety',
        };
    }
  }
  const fallback = physics.find(valid[0]) || all.find((b) => b.id > 0 && !b.pocketed);
  return {
    id: fallback?.id ?? 1,
    pocket: 0,
    ghost: { x: fallback?.x ?? 0, z: fallback?.z ?? -1 },
    dist: 3,
    clean: false,
    type: 'emergency',
  };
}

export function cpuPlan(physics, rules, difficulty) {
  if (rules.ballInHand) {
    const legal = physics.find(rules.targets(physics.balls)[0]);
    const baseZ = legal ? clamp(legal.z + 1.2, -TABLE.halfL + 0.2, TABLE.halfL - 0.2) : 1.4;
    const baseX = legal ? clamp(legal.x + 0.15 * (Math.random() - 0.5), -0.95, 0.95) : 0;
    physics.placeClosest(
      baseX,
      rules.ballInHand === 'kitchen' ? Math.max(TABLE.headString + 0.17, baseZ) : baseZ,
      rules.ballInHand === 'kitchen',
    );
  }
  let choice = evaluateCpuShot(physics, rules);
  if (rules.breaking) {
    const apex = physics.find(1) || physics.balls.find((b) => b.id !== 0);
    choice = { id: apex.id, pocket: 0, ghost: { x: apex.x, z: apex.z }, dist: 4, clean: true };
  }
  const cue = physics.cue;
  const dx = choice.ghost.x - cue.x,
    dz = choice.ghost.z - cue.z;
  const baseAngle = Math.atan2(-dx, -dz);
  const precision = { easy: 0.049, normal: 0.019, hard: 0.005 }[difficulty] || 0.019;
  const clutch = Math.random() < ({ easy: 0.24, normal: 0.47, hard: 0.72 }[difficulty] || 0.47);
  const noise = precision * (clutch ? 0.08 : 1) * (Math.random() + Math.random() + Math.random() - 1.5) * 1.5;
  const angle = baseAngle + noise;
  const strength = rules.breaking
    ? difficulty === 'easy'
      ? 0.93
      : 1.04
    : clamp(0.28 + choice.dist * 0.12, 0.33, 0.82);
  const poor = difficulty === 'easy' ? 0.065 : difficulty === 'normal' ? 0.025 : 0.008;
  const pull = clamp(strength + (Math.random() - 0.5) * poor, 0.19, 1);
  return {
    angle,
    power: pull,
    spinX: (Math.random() - 0.5) * 0.12,
    spinY: choice.clean ? 0.1 : 0,
    call: { ball: choice.id, pocket: choice.pocket },
    type: choice.type,
  };
}
