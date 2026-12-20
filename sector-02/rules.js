// One source of truth for visible timing windows and difficulty-dependent pressure.
// These are the released pressure, dial and battery values. The obtained
// percentage is retained (including after a miss). Mechanical effects never
// alter needle speed, consume a random draw, or suspend an approach.
export const LEVELS = {
  easy: {
    interval: [2.5, 4.0],
    window: 0.115,
    pressure: [1, 0.88, 0.77],
    missRush: 0.1,
    capacity: 5,
    charge: 2,
    gain: 6,
    perfect: 10,
  },
  normal: {
    interval: [1.25, 2.1],
    window: 0.085,
    pressure: [1, 0.75, 0.58],
    missRush: 0.25,
    capacity: 3,
    charge: 3,
    gain: 4,
    perfect: 8,
  },
  hard: {
    interval: [1, 1.8],
    window: 0.065,
    pressure: [1, 0.72, 0.55],
    missRush: 0.35,
    capacity: 2,
    charge: 4,
    gain: 3,
    perfect: 6,
  },
};
export const validLevel = (level) => (Object.hasOwn(LEVELS, level) ? level : 'normal');
export const getLockWindow = (level) => LEVELS[validLevel(level)].window;
export const getApproachScale = (level, peakProgress) =>
  LEVELS[validLevel(level)].pressure[peakProgress >= 80 ? 2 : peakProgress >= 50 ? 1 : 0];
export const LOCK = {
  window: 0.095,
  turnsPerSecond: 0.62,
  gain: 6,
  perfectGain: 8,
  missLoss: 0,
  missCooldown: 1.05,
  decay: 0,
  recharge: 0.65,
  cooldown: 0.42,
};
export const STAGE_DISTANCES = [16, 10, 5, 1.8];
export const RETREAT = { stare: 0.45, turn: 0.35, duration: 1.65 };
export const POINT_OF_NO_RETURN = STAGE_DISTANCES.length;
export const FLASH_TIME = 0.55,
  ESCAPE_TIME = 5.6,
  ATTACK_TIME = 1.2;
export function circleDistance(a, b) {
  const d = Math.abs(a - b) % 1;
  return Math.min(d, 1 - d);
}
export function createGame(emit = () => {}, random = Math.random) {
  const EPS = 1e-10;
  const s = {
    phase: 'menu',
    cause: '',
    level: 'normal',
    time: 0,
    progress: 0,
    peakProgress: 0,
    successes: 0,
    misses: 0,
    needle: 0.02,
    target: 0.5,
    look: 0,
    lockCooldown: 0,
    flashCooldown: 0,
    energy: 3,
    charging: false,
    flashTime: 0,
    flashSide: 0,
    scare: 0,
    escape: 0,
    enemies: [],
    success: false,
  };
  const rand = (a, b) => a + random() * (b - a),
    interval = () => rand(...LEVELS[s.level].interval) * getApproachScale(s.level, s.peakProgress);
  function caught(cause) {
    if (s.phase !== 'play') return;
    s.cause = cause;
    s.phase = 'scare';
    s.scare = 0.0001;
    s.flashTime = 0;
    emit('caught');
  }
  function start(level = 'normal') {
    Object.assign(s, {
      phase: 'play',
      cause: '',
      level: validLevel(level),
      time: 0,
      progress: 0,
      peakProgress: 0,
      successes: 0,
      misses: 0,
      needle: 0.02,
      target: random(),
      look: 0,
      lockCooldown: 0,
      flashCooldown: 0,
      energy: LEVELS[validLevel(level)].capacity,
      charging: false,
      flashTime: 0,
      flashSide: 0,
      scare: 0,
      escape: 0,
      success: false,
    });
    s.enemies = [
      {
        side: random() < 0.5 ? -1 : 1,
        stage: 1,
        distance: STAGE_DISTANCES[0],
        remaining: interval(),
        reveal: 0,
        retreat: null,
        cadence: rand(0.5, 1.6),
      },
    ];
    emit('start');
    return s;
  }
  function look(side) {
    if (s.phase === 'play' && [-1, 0, 1].includes(side)) s.look = side;
  }
  // Use the needle the player actually saw. The controller also settles
  // elapsed time to the input event, so a slow frame never rewinds the game.
  function action(visibleNeedle = s.needle) {
    if (s.phase !== 'play' || s.charging) return false;
    if (s.look === 0) {
      if (s.lockCooldown > 0) return false;
      s.lockCooldown = LOCK.cooldown;
      const error = circleDistance(Number.isFinite(visibleNeedle) ? visibleNeedle : s.needle, s.target),
        window = getLockWindow(s.level);
      if (error <= window / 2) {
        const gain = error <= window * 0.18 ? LEVELS[s.level].perfect : LEVELS[s.level].gain;
        const oldScale = getApproachScale(s.level, s.peakProgress);
        s.progress = Math.min(100, s.progress + gain);
        s.peakProgress = Math.max(s.peakProgress, s.progress);
        const nextScale = getApproachScale(s.level, s.peakProgress);
        if (nextScale < oldScale) {
          s.enemies[0].remaining *= nextScale / oldScale;
          emit('pressure', s.peakProgress >= 80 ? 80 : 50);
        }
        s.successes++;
        s.target = random();
        emit('unlock', gain);
        if (s.progress >= 100) {
          s.phase = 'escape';
          s.escape = 0;
          s.success = true;
          emit('escape');
        }
      } else {
        s.lockCooldown = LOCK.missCooldown;
        s.misses++;
        const e = s.enemies[0];
        if (!e.retreat) {
          e.remaining = Math.max(
            Math.min(0.25, e.remaining),
            e.remaining - LEVELS[s.level].missRush * LEVELS[s.level].interval[1],
          );
          emit('step', { side: e.side, nearness: (e.stage - 1) / 3, stage: e.stage });
        }
        emit('miss', { noticed: !e.retreat });
      }
      return true;
    }
    if (s.flashCooldown > 0 || s.energy < 1) return false;
    s.energy -= 1;
    s.flashCooldown = LOCK.recharge;
    if (s.energy < 1) emit('empty');
    s.flashSide = s.look;
    const e = s.enemies[0];
    if (e.side === s.look && e.stage === POINT_OF_NO_RETURN) {
      caught('flash');
      return true;
    }
    s.flashTime = FLASH_TIME;
    if (e.side === s.look) {
      e.reveal = STAGE_DISTANCES[e.stage - 1];
      e.retreat = { age: 0, from: e.distance, to: 0 };
      e.stage = Math.max(1, e.stage - 1);
      e.distance = STAGE_DISTANCES[e.stage - 1];
      e.retreat.to = Math.max(e.reveal + 4, e.distance);
      e.remaining = interval();
      emit('repel', s.look);
    } else emit('flash', s.look);
    return true;
  }
  function update(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return;
    const dt = Math.min(0.05, seconds);
    if (s.phase === 'scare') {
      s.scare += dt;
      if (s.scare >= ATTACK_TIME) {
        s.phase = 'end';
        emit('lose');
      }
      return;
    }
    if (s.phase === 'escape') {
      s.escape += dt;
      if (s.escape >= ESCAPE_TIME - EPS) {
        s.phase = 'end';
        emit('win');
      }
      return;
    }
    if (s.phase !== 'play') return;
    s.time += dt;
    s.progress = Math.max(0, s.progress - LOCK.decay * dt);
    s.flashTime = s.flashTime <= dt + EPS ? 0 : s.flashTime - dt;
    s.flashCooldown = s.flashCooldown <= dt + EPS ? 0 : s.flashCooldown - dt;
    s.lockCooldown = s.lockCooldown <= dt + EPS ? 0 : s.lockCooldown - dt;
    if (s.charging) {
      const l = LEVELS[s.level];
      s.energy = Math.min(l.capacity, s.energy + (dt * l.capacity) / l.charge);
      const whole = Math.round(s.energy);
      if (Math.abs(s.energy - whole) < EPS) s.energy = whole;
      if (s.energy >= l.capacity) s.charging = false;
    }
    s.needle =
      (s.needle + dt * LOCK.turnsPerSecond * (1 + ((s.level === 'easy' ? 0.2 : 0.65) * s.peakProgress) / 100)) % 1;
    const e = s.enemies[0];
    if (e.retreat) {
      e.retreat.age += dt;
      if (e.retreat.age < RETREAT.duration - EPS) return;
      e.retreat = null;
      e.side = random() < 0.5 ? -1 : 1;
      e.stage = 1;
      e.distance = STAGE_DISTANCES[0];
      e.remaining = interval();
    }
    e.remaining -= dt;
    e.cadence -= dt;
    if (e.cadence <= EPS) {
      emit('step', { side: e.side, nearness: (e.stage - 1) / 3, stage: e.stage });
      e.cadence = rand(0.9, 2.4);
    }
    if (e.remaining <= EPS) {
      e.stage++;
      if (e.stage > POINT_OF_NO_RETURN) {
        caught('approach');
        return;
      }
      e.distance = STAGE_DISTANCES[e.stage - 1];
      e.remaining = interval();
      emit('step', { side: e.side, nearness: (e.stage - 1) / 3, stage: e.stage });
    }
  }
  function charge(active) {
    s.charging = !!active && s.phase === 'play' && s.energy < LEVELS[s.level].capacity;
  }
  function pause() {
    s.charging = false;
    if (s.phase === 'play') {
      s.phase = 'paused';
      emit('paused');
    } else if (s.phase === 'paused') {
      s.phase = 'play';
      emit('resumed');
    }
  }
  return {
    state: s,
    start,
    look,
    action,
    update,
    pause,
    charge,
    home() {
      s.charging = false;
      s.phase = 'menu';
      s.look = 0;
      s.flashTime = 0;
      s.scare = 0;
      emit('home');
    },
  };
}
