import { letters, cueLevels } from './catalog.js';
import { schedule } from './spins.js';

import { clamp01, cueFrame, reelOffset } from './rules.js';
import { showFX } from './cinema.js';
const mod = (n, d) => ((n % d) + d) % d;
const $ = (id) => document.getElementById(id);
const crossed = (from, v, dir, goal = 0) => {
  const left = mod((v - 1 - from) * dir, 20);
  return from + dir * (left + 20 * Math.max(0, Math.round((goal - left) / 20)));
};

// A manual stop re-plans from the exact currently visible drum position.
// Each press advances ONE remaining detent. Automatic play remains the default.
export function playRoll({
  clock,
  reels,
  draw,
  rate,
  fast,
  reduced,
  positions,
  locked,
  audio,
  fx,
  onLand,
  focus,
  onFever,
  frost,
  onThaw,
  onEncore,
  festival,
  onCue,
  onFinish,
  report,
}) {
  const { feverDrums, setFeverSlot, paintFever } = reels;
  const { pending, carried, feverHits, globalFreeze, revivalCounts, styles, feverActive, cuePlan } = draw;
  const { reach, fTimes, feverEnd, mainStart, special, order, times, holdAt, holdMs, end } = schedule(draw, fast);
  const cabinet = $('machine'),
    rail = $('feverstrip');
  const origin = positions.slice();
  reels.engage(origin);
  const dir = styles.map((s) => (s === 'reverse' ? -1 : 1));
  const targets = pending.map((v, i) =>
    crossed(origin[i], v, dir[i], Math.max(15, ((times[i] - mainStart) * 0.017) / rate)),
  );
  const fStart = feverDrums.slice(),
    fTargets = feverHits.map((v, i) => Math.ceil(fStart[i] / 2) * 2 + (fast ? 2 : 6) + i * 2 + (v ? 1 : 0));
  const lettersDone = letters.map(() => false),
    reviving = Array(6).fill(null);
  let announced = false,
    freeze = false,
    thawed = false,
    spot = -1,
    lastSound = -1,
    lastTick = -1,
    landed = 0,
    reachOn = false;
  let frame = 0,
    all = false,
    manual = null,
    brakes = [],
    lag = 0,
    elapsedSpin = 0,
    lastStop = -Infinity;
  const birth = clock.performance.now();
  letters.forEach((l, i) => setFeverSlot(i, l, true));
  audio.pull();
  function focusSlot(i) {
    if (spot === i) return;
    spot = i;
    focus(i);
    if (i >= 0) {
      audio.tone(93, 0.54, 0.056, 0, 'sine', 53);
      [196, 247, 294].forEach((f, j) => audio.tone(f, 0.35, 0.017, 0.061 + j * 0.097, 'triangle'));
    }
  }
  function announce() {
    if (announced) return;
    announced = true;
    onFever(feverActive, carried);
    if (feverActive && !carried && !all) {
      audio.chord('fever', festival && !manual ? festival.gap((mainStart - feverEnd) / rate) : 0.047);
      fx.burst(rail, { level: 2, color: '#ffe869' });
    }
  }
  function setFreeze(on) {
    if (freeze === on) return;
    freeze = on;
    cabinet.dataset.globalfreeze = String(on);
    if (on) {
      audio.silence();
      audio.freeze(true);
      audio.tone(82, 0.84, 0.095, 0, 'sine', 31);
      if (!frost) showFX('globalFreeze', 'freeze', 0.5);
      report('フリーズ', '全能力 +10 以上が確定');
    } else {
      thawed = true;
      frost?.reset();
      onThaw?.();
      audio.freeze(false);
      if (!all) fx.burst(cabinet, { level: 3, all: true });
    }
  }
  function land(i, now) {
    if (locked[i]) return;
    const v = pending[i];
    locked[i] = true;
    positions[i] = v - 1;
    lastStop = now;
    const keyed = claimed.get(i) === true;
    onLand(i, v, all, keyed);
    if (!all) {
      audio.detent(i, v, landed, keyed);
      reels.stop(i);
      if (v >= 10 && !manual && !fast) lag += v >= 15 ? 76 : 40;
    }
    landed++;
  }
  // The stop button uses the original order. A named stop can move just
  // that unclaimed drum forward, never change the target or award it twice.
  const claimed = new Map();
  function brake(target = -1) {
    if (all) return false;
    if (landed === 6) {
      if (target === -1) all = true;
      return false;
    }
    const i = target === -1 ? order.find((j) => !locked[j] && !claimed.has(j)) : target;
    if (!Number.isInteger(i) || i < 0 || i >= 6 || locked[i] || claimed.has(i)) return false;
    claimed.set(i, target !== -1);
    brakes.push({ i, direct: target !== -1 });
    return true;
  }
  function makeManual(now) {
    const intervals = [...order].filter((i) => !locked[i]);
    const stops = intervals.map((i, j) => ({
      i,
      from: positions[i],
      start: now,
      duration: Math.max(136, 194 + j * 294),
      to: crossed(positions[i], pending[i], dir[i], j * 5 + 6),
      cut: false,
    }));
    // Keep rare outcomes visible even on a single-finger launch. The
    // short overlay borrows the manual animation's clock, with no hold
    // and no change to requests, deadlines, draw order or total values.
    const flash = fast
      ? null
      : globalFreeze && !thawed
        ? frost?.cut(freeze)
        : !announced && feverActive && !carried
          ? onEncore
          : null;
    manual = { stops, flash, at: now };
    focusSlot(-1);
    showFX(null);
    setFreeze(false);
    delete cabinet.dataset.cue;
    rail.dataset.reach = 'false';
    letters.forEach((_, i) => {
      if (!lettersDone[i]) {
        setFeverSlot(i, feverHits[i]);
        lettersDone[i] = true;
      }
    });
    announce();
  }
  function manualTick(now) {
    const { stops } = manual;
    if (manual.flash) {
      const p = clamp01((now - manual.at) / 622);
      if (p >= 1) {
        manual.flash = null;
        showFX(null);
      } else showFX('manualBonus', globalFreeze ? 'shards' : 'fever', p, false, manual.flash);
    }
    if (brakes.length) {
      // Keep a committed prefix even if six fingers' worth of input arrives
      // between frames. The rest continue from their actual visible angle.
      let next = stops.findIndex((s) => !s.cut && !locked[s.i]);
      let deadline = now,
        directed = false;
      for (let j = 0; j < next; j++) deadline = Math.max(deadline, stops[j].start + stops[j].duration);
      for (const { i, direct } of brakes) {
        const at = stops.findIndex((s) => s.i === i);
        if (at < next || next < 0) continue;
        const s = stops[at];
        if (at !== next) {
          stops.splice(at, 1);
          stops.splice(next, 0, s);
        }
        next++;
        directed ||= direct;
        deadline = Math.max(deadline + 82, Math.min(s.start + s.duration, now + (direct ? 134 : 158)));
        s.cut = true;
        s.from = positions[i];
        s.start = now;
        s.duration = deadline - now;
        s.to = crossed(s.from, pending[i], dir[i], 3);
      }
      brakes.length = 0;
      // Leave a short window to pick the next lane. A partial sweep
      // completes on its own even after losing pointer capture.
      if (directed)
        for (let j = next; j < stops.length; j++) {
          const s = stops[j],
            i = s.i;
          if (locked[i]) continue;
          const due = deadline + 640 + 248 * (j - next);
          if (s.start + s.duration >= due) continue;
          s.from = positions[i];
          s.start = now;
          s.duration = due - now;
          s.to = crossed(s.from, pending[i], dir[i], Math.max(8, s.duration * 0.016));
        }
    }
    for (const s of stops) {
      if (locked[s.i]) continue;
      const p = clamp01((now - s.start) / s.duration);
      if (!reduced) positions[s.i] = s.from + (s.to - s.from) * (p * (2 - p));
      if (p >= 1) land(s.i, now);
    }
  }
  function automatic(now) {
    // Adding a stop to the delay must HOLD the other reels at their last position.
    // A wall-clock subtraction alone would rewind them for 40–76 ms after a hit.
    elapsedSpin = Math.max(elapsedSpin, (now - birth - lag) * rate);
    const real = elapsedSpin;
    const holding = holdMs > 0 && real >= holdAt && real < holdAt + holdMs;
    const t = real - Math.max(0, Math.min(holdMs, real - holdAt));
    // Keep long running reels rolling immediately while FEVER resolves.
    if (t < mainStart && !reduced) {
      for (let i = 0; i < 6; i++) {
        const run = (mainStart / rate) * 0.011;
        positions[i] = origin[i] + dir[i] * run * (t / mainStart) ** 1.3;
      }
      reels.draw();
    }
    for (let i = 0; i < 5; i++) {
      if (lettersDone[i]) continue;
      const u = clamp01(t / fTimes[i]);
      if (u === 1) {
        lettersDone[i] = true;
        setFeverSlot(i, feverHits[i]);
        audio.detent(i);
      } else if (!reduced) {
        feverDrums[i] = fStart[i] + (fTargets[i] - fStart[i]) * (1 - (1 - u) ** 1.7);
        paintFever(i);
      }
    }
    const showReach = !fast && reach && lettersDone[3] && !lettersDone[4];
    if (showReach !== reachOn) {
      reachOn = showReach;
      rail.dataset.reach = String(reachOn);
      if (showReach) {
        $('feverstatus').textContent = 'リーチ！　あと 1 文字';
        audio.tone(460, 0.32, 0.044, 0, 'sine', 860);
      }
    }
    if (t >= feverEnd) announce();
    if (t < mainStart) {
      if (!fast && feverActive && !carried && t >= feverEnd)
        showFX('fever', 'fever', (t - feverEnd) / (mainStart - feverEnd), false, festival?.paint);
      return false;
    }
    setFreeze(holding);
    if (holding) {
      if (frost) showFX('globalFreeze', 'freeze', (real - holdAt) / holdMs, false, frost.paint);
      return false;
    }
    const cue =
      !fast && (!globalFreeze || thawed) ? cueFrame(cuePlan, t - (globalFreeze ? holdAt : mainStart)) : null;
    if (cue) {
      const signal = cueLevels[cue.level];
      showFX('roundCue' + cue.level, signal.name, cue.p, cue.upgraded);
      if (lastSound !== cue.level) {
        lastSound = cue.level;
        onCue(cue.level, cue.upgraded);
        cabinet.dataset.cue = signal.name;
      }
    } else {
      showFX(null);
      if (cabinet.dataset.cue) delete cabinet.dataset.cue;
    }
    const current =
      fast || globalFreeze
        ? -1
        : (special.find(
            (i) =>
              t >=
                times[i] -
                  (styles[i] === 'cutin'
                    ? 2000
                    : 2700 + (styles[i] === 'revival' ? (revivalCounts[i] - 1) * 280 : 0)) &&
              t < times[i] + (pending[i] >= 15 ? 1500 : 1050),
          ) ?? -1);
    focusSlot(current);
    for (let i = 0; i < 6; i++) {
      if (locked[i]) continue;
      const duration = times[i] - mainStart,
        elapsed = t - mainStart;
      const start = origin[i] + ((dir[i] * mainStart) / rate) * 0.011;
      if (!reduced) {
        const style = styles[i];
        const target = dir[i] * (targets[i] - start) < 5 ? targets[i] + 20 * dir[i] : targets[i];
        positions[i] = reelOffset(start, target, elapsed, duration, style, fast, revivalCounts[i]);
        if (
          !fast &&
          style === 'revival' &&
          elapsed < duration &&
          positions[i] >= target - revivalCounts[i] - 0.00001
        ) {
          const n = Math.floor(positions[i] + 0.00001);
          if (reviving[i] !== null && n > reviving[i]) audio.tone(158, 0.11, 0.064, 0, 'triangle', 75);
          reviving[i] = n;
        }
      }
      if (elapsed >= duration) land(i, now);
    }
    const bucket = Math.floor(real / (98 * rate));
    if (bucket !== lastTick && landed < 6) {
      audio.tone(166, 0.054, 0.015, 0, 'triangle', 69);
      lastTick = bucket;
    }
    return t >= end;
  }
  function reset() {
    clock.cancelAnimationFrame(frame);
    setFreeze(false);
    showFX(null);
    focusSlot(-1);
    rail.dataset.reach = 'false';
    delete cabinet.dataset.cue;
  }
  function tick(now) {
    const before = landed;
    let end = false;
    if (all) {
      reset();
      audio.silence();
      letters.forEach((_, i) => setFeverSlot(i, feverHits[i]));
      announce();
      for (const i of order) land(i, now);
      end = true;
    } else {
      if (!manual && brakes.length) makeManual(now);
      if (manual) {
        manualTick(now);
        end = landed === 6 && now - lastStop > 145;
      } else end = automatic(now);
    }
    if (end) {
      reset();
      reels.draw();
      onFinish(all);
    } else {
      // Reduced motion keeps the symbols still. Once the last spring settles there
      // is nothing to repaint until the outcome is revealed.
      const animate = !reduced && (landed < 6 || now - lastStop <= 480);
      if (!freeze && (landed !== before || (animate && (manual || elapsedSpin >= mainStart)))) reels.draw();
      frame = clock.requestAnimationFrame(tick);
    }
  }
  frame = clock.requestAnimationFrame(tick);
  return {
    brake,
    skip() {
      all = true;
    },
    reset,
  };
}
