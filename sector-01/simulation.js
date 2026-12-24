// One simulation tick = one original 60 Hz movement / search budget. Lock
// events to ticks, so a slow renderer can't lengthen a dash or skip a plate.
import {
  levels,
  spawn,
  gate,
  detectorSites,
  shardSites,
  distance,
  fitsAt,
  free,
  clearLine,
  dashDuration,
  dashCooldown,
  dashSpeed,
  walkSpeed,
} from './layout.js?v=20261223garden';
import { plates, tickTraps } from './traps.js?v=20261223garden';
import { newHunters, createHunt } from './hunt.js?v=20261223garden';
import { playCamera } from './vision.js?v=20261223garden';

export const HZ = 60,
  DT = 1 / HZ,
  SCAN_SECONDS = 30;
export function switchesFor(level) {
  const indices = level === 'easy' ? [0, 1, 3, 5] : Array.from({ length: levels[level].count }, (_, i) => i);
  return indices.map((i) => ({ x: shardSites[i][0], z: shardSites[i][1], on: false }));
}
function scanner(switches) {
  const sites = detectorSites.filter(
    ([x, z]) =>
      free(x, z) && !switches.some((s) => s.x === x && s.z === z) && !plates.some((s) => s.x === x && s.z === z),
  );
  const [x, z] = sites[Math.floor(Math.random() * sites.length)];
  return { x, z, status: 'ground', expires: 0 };
}

export function expedition(prefs, signal = () => {}) {
  const level = prefs.level,
    switches = switchesFor(level),
    hunters = newHunters();
  const g = {
    level,
    p: { ...spawn },
    switches,
    hunters,
    detector: scanner(switches),
    tick: 0,
    clock: 0,
    angle: 0,
    pitch: 0,
    stepWeight: 0,
    phase: 0,
    travelHeading: { x: 0, z: 1 },
    dashEnds: 0,
    dashReady: 0,
    warned: false,
    near: false,
    found: 0,
    outcome: null,
    unlockedAt: -Infinity,
    get unlocked() {
      return this.found === switches.length;
    },
    get fast() {
      return this.tick < this.dashEnds;
    },
    get camera() {
      return playCamera(this.p, this.angle, this.pitch, this.stepWeight, this.phase, prefs.bob);
    },
  };
  let nextLaugh = 18 + Math.random() * 20,
    foot = 0;
  const emit = (kind, data) => signal(kind, data, g);
  const caught = createHunt({
    hunters,
    level,
    onFoot: (h) => emit('stoneFoot', h),
    onFreeze: (h) => emit('freeze', h),
  });
  function finish(outcome) {
    g.outcome = outcome;
    emit('finish', outcome);
  }
  function act(action) {
    if (g.outcome) return;
    if (action === 'run' && g.tick >= g.dashReady) {
      g.dashEnds = g.tick + dashDuration * HZ;
      g.dashReady = g.dashEnds + dashCooldown * HZ;
      emit('dash');
    }
    if (action === 'detect' && g.detector.status === 'ready') {
      g.detector.status = 'active';
      g.detector.expires = g.tick + SCAN_SECONDS * HZ;
      emit('scan');
    }
    if (action === 'use' && nearGate()) {
      if (g.unlocked) finish('escape');
      else emit('locked');
    }
  }
  function nearGate() {
    return distance(gate, g.p) < 0.55 && clearLine(g.p, gate);
  }
  function look(x, y) {
    if (g.outcome) return;
    const gain = prefs.sensitivity / 100;
    g.angle += x * 0.004 * gain;
    g.pitch = Math.max(-0.3, Math.min(0.3, g.pitch - y * 0.002 * gain * (prefs.invert ? -1 : 1)));
  }
  function move(input, fast) {
    const { keys, x, y } = input,
      turn = prefs.solo ? x : 0;
    g.angle +=
      (((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + turn) * DT * 1.9 * prefs.sensitivity) / 100;
    const f = y + (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0),
      s = (prefs.solo ? 0 : x) + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    const v = (DT * (fast ? dashSpeed : walkSpeed)) / Math.max(1, Math.hypot(f, s)),
      sn = Math.sin(g.angle),
      cs = Math.cos(g.angle),
      dx = (f * sn + s * cs) * v,
      dz = (f * cs - s * sn) * v;
    const { p } = g,
      oldX = p.x,
      oldZ = p.z;
    if (fitsAt(p.x + dx, p.z, 0.18)) p.x += dx;
    if (fitsAt(p.x, p.z + dz, 0.18)) p.z += dz;
    const moved = Math.hypot(p.x - oldX, p.z - oldZ);
    g.stepWeight += (Number(moved > 0.00001) - g.stepWeight) * Math.min(1, DT * 10);
    if (moved <= 0.00001) return;
    g.travelHeading.x = (p.x - oldX) / moved;
    g.travelHeading.z = (p.z - oldZ) / moved;
    g.phase += DT * (fast ? 15 : 10);
    foot -= moved;
    if (foot < 0) {
      foot = 0.83;
      emit('step', fast);
    }
  }
  function update(input, aspect) {
    if (g.outcome) return;
    const fast = g.fast;
    g.tick++;
    g.clock = g.tick / HZ;
    if (g.clock >= nextLaugh) {
      nextLaugh = g.clock + 29 + Math.random() * 28;
      emit('laugh');
    }
    move(input, fast);
    if (g.tick === g.dashReady) emit('recharged');
    for (const s of switches) {
      if (s.on || distance(s, g.p) > 0.4 || !clearLine(g.p, s)) continue;
      s.on = true;
      g.found++;
      if (g.unlocked) g.unlockedAt = g.clock;
      emit('seal', s);
    }
    g.near = nearGate();
    if (g.near && g.unlocked) return finish('escape');
    const trap = tickTraps(g.p, g.clock);
    if (trap === 'hit') return finish('spikes');
    if (trap === 'warning' && !g.warned) emit('warning');
    g.warned = trap === 'warning';
    if (caught(g, DT, aspect)) return finish('caught');
    const d = g.detector;
    if (d.status === 'ground' && distance(g.p, d) < 0.78 && clearLine(g.p, d)) {
      d.status = 'ready';
      emit('picked');
    }
    if (d.status === 'active' && g.tick >= d.expires) {
      d.status = 'spent';
      emit('spent');
    }
  }
  return { g, act, update, look };
}

// Settle elapsed time with the OLD input before changing a held control.
// Stop on a large interruption: the controller opens the pause panel.
export function ticker(step, interrupted) {
  let last = 0,
    balance = 0;
  return {
    start(now) {
      last = now;
      balance = 0;
    },
    advance(now) {
      const delta = now - last;
      if (delta <= 0) return;
      last = now;
      if (delta > 6000) {
        balance = 0;
        interrupted();
        return;
      }
      balance += delta * HZ;
      while (balance >= 1000 - 1e-7) {
        balance -= 1000;
        if (step() === false) {
          balance = 0;
          break;
        }
      }
    },
  };
}
