// The original ten-position reels and both eight-pocket wheels. All times
// advance on the fixed physics clock. Drawing and sounds cannot roll a prize.
export const TAU = 2 * Math.PI,
  STEP = TAU / 10;
export const mod = (x, n) => ((x % n) + n) % n;
export const satellite = [
  { name: '30', value: 30 },
  { name: 'JPC', jpc: true },
  { name: '15', value: 15 },
  { name: '50', value: 50 },
  { name: '30', value: 30 },
  { name: 'JPC', jpc: true },
  { name: '15', value: 15 },
  { name: '50', value: 50 },
];
export const jackpot = [
  { name: '50', value: 50 },
  { name: '100', value: 100 },
  { name: 'JP 300', value: 300 },
  { name: '50', value: 50 },
  { name: '150', value: 150 },
  { name: '100', value: 100 },
  { name: 'JP 300', value: 300 },
  { name: '75', value: 75 },
];
export function wheelIndex(d) {
  return Math.floor(mod(d.ball - d.wheel, TAU) / (TAU / 8));
}
export function prize([a, b, c], style) {
  if (a === b && b === c) return a === 7 ? 50 : 20;
  return style === 'double' && a === c && mod(b - 1, 10) === a ? 15 : 0;
}
export function roll(random = Math.random) {
  let slotStyle = 'normal';
  const rand = () => 1 + Math.floor(random() * 9);
  let n = rand(),
    a = rand(),
    b = rand(),
    c = rand();
  const u = random();
  if (u < 0.11) {
    n = 7;
    slotStyle = 'seven';
    a = c = 7;
    b = random() < 0.25 ? 7 : rand();
  } else if (u < 0.23) {
    slotStyle = 'double';
    a = c = n;
    b = random() < 0.3 ? mod(n + 1, 10) : rand();
  } else if (u < 0.3) {
    slotStyle = 'reverse';
    a = c = n;
    b = random() < 0.3 ? n : rand();
  } else if (u < 0.48) {
    a = c = n;
    b = random() < 0.2 ? n : rand();
  }
  return { digits: [a, b, c], style: slotStyle };
}
export function raffle(emit, award, random = Math.random) {
  const reels = [5, 8, 2].map((n) => ({
    a: -n * STEP,
    v: 0,
    target: n,
    stop: 0,
    done: true,
    braking: false,
    from: 0,
    to: 0,
    t: 0,
    dur: 0,
    dir: 1,
  }));
  let slotQueue = 0,
    slotHits = 0,
    slotTime = 0,
    slotRunning = false,
    slotStyle = 'normal',
    slotFinal = [5, 8, 2],
    reach = false,
    holdTime = 0;
  let drawQueue = [],
    lottery = null,
    outcome = null,
    turns = 0,
    wheels = 0,
    jp = 0;
  function checker(i) {
    slotHits++;
    slotQueue++;
    emit('checker', i);
  }
  function ball(kind) {
    drawQueue.push({ type: 'satellite', kind });
  }
  function beginSpin() {
    slotQueue--;
    turns++;
    slotRunning = true;
    slotTime = 0;
    reach = false;
    outcome = null;
    const { digits, style } = roll(random);
    slotStyle = style;
    slotFinal = digits;
    const outerMatch = digits[0] === digits[2];
    reels.forEach((r, i) =>
      Object.assign(r, {
        v: 13 + i * 1.2,
        target: slotFinal[i],
        stop: i === 0 ? 0.85 : i === 2 ? 1.38 : outerMatch ? 3.65 : 2.0,
        done: false,
        braking: false,
        dir: 1,
        t: 0,
      }),
    );
    emit('spin');
  }
  function brake(r) {
    if (r.braking || r.done) return;
    const direction = r.dir,
      target = -r.target * STEP;
    let delta = direction === 1 ? mod(target - r.a, TAU) : mod(r.a - target, TAU);
    if (delta < 1.4) delta += TAU;
    r.from = r.a;
    r.to = r.a + direction * delta;
    r.dur = Math.max(0.42, Math.min(1.12, (2 * delta) / Math.max(5, Math.abs(r.v))));
    r.t = 0;
    r.braking = true;
  }
  function finishSpin() {
    slotRunning = reach = false;
    outcome = prize(slotFinal, slotStyle);
    holdTime = outcome ? 1.7 : 0.4;
    if (outcome) award(outcome, 'reels');
    else emit('blank');
  }
  function step(dt) {
    holdTime = Math.max(0, holdTime - dt);
    if (!slotRunning && (lottery || drawQueue.length)) return updateLottery(dt);
    if (!slotRunning && slotQueue > 0 && holdTime <= 0) beginSpin();
    if (!slotRunning) return;
    slotTime += dt;
    for (const r of reels) {
      if (r.done) continue;
      if (!r.braking && slotTime >= r.stop) brake(r);
      if (r.braking) {
        r.t = Math.min(1, r.t + dt / r.dur);
        const p = 1 - (1 - r.t) * (1 - r.t);
        r.a = r.from + (r.to - r.from) * p;
        if (r.t === 1) {
          r.a = -r.target * STEP;
          r.done = true;
          r.braking = false;
          emit('stop', reels.indexOf(r));
        }
      } else {
        r.a += r.dir * r.v * dt;
        r.a = mod(r.a, TAU);
      }
    }
    if (!reach && !reels[1].done && reels[0].done && reels[2].done && slotFinal[0] === slotFinal[2]) {
      reach = true;
      if (slotStyle === 'reverse') reels[1].dir = -1;
      emit('reach', slotStyle);
    }
    if (reels.every((r) => r.done)) finishSpin();
  }
  function startLottery(type, kind) {
    lottery = {
      type,
      kind,
      t: 0,
      wheel: random() * TAU,
      ball: random() * TAU,
      radius: 1.05,
      speed: 5.7 + random() * 1.8,
      duration: 4.6 + random() * 1.0,
      result: null,
      wait: 0,
    };
    wheels++;
    emit('wheel', type);
  }
  function updateLottery(dt) {
    if (!lottery) {
      if (drawQueue.length) {
        const q = drawQueue.shift();
        startLottery(q.type, q.kind);
      }
      return;
    }
    const d = lottery;
    if (d.result) {
      d.wait += dt;
      if (d.wait >= 1.8) {
        const { result, kind } = d;
        lottery = null;
        if (result.jpc) startLottery('jackpot', kind);
        else holdTime = 0.6;
      }
      return;
    }
    const last = wheelIndex(d);
    d.t += dt;
    const p = Math.min(1, d.t / d.duration);
    d.wheel += dt * 0.67;
    d.ball -= dt * (d.speed * (1 - p) * (1 - p) + 0.55);
    d.radius = 1.05 - 0.36 * Math.pow(p, 2.2);
    const index = wheelIndex(d);
    if (p === 1) {
      d.index = index;
      d.result = (d.type === 'satellite' ? satellite : jackpot)[index];
      if (d.result.jpc) emit('jpc');
      else {
        if (d.result.value === 300) jp++;
        award(d.result.value, d.type);
      }
    } else if (last !== index) emit('tick', index, p);
  }
  return {
    step,
    checker,
    ball,
    reels,
    get hits() {
      return slotHits;
    },
    get queued() {
      return slotQueue;
    },
    get waiting() {
      return drawQueue.length;
    },
    get active() {
      return slotRunning;
    },
    get style() {
      return slotStyle;
    },
    get reach() {
      return reach;
    },
    get turns() {
      return turns;
    },
    get jp() {
      return jp;
    },
    get wheels() {
      return wheels;
    },
    get wheel() {
      return lottery;
    },
    get outcome() {
      return outcome;
    },
    get hold() {
      return holdTime;
    },
  };
}
