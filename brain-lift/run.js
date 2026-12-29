// Game clock uses elapsed milliseconds. The committed score and the position
// of the cab have separate lifetimes, especially on the last tick of a run.
export const LIMIT = 60000;
export const STEP = 4.5;
export const ROOF = 11;
export const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => x * x * x * (10 + x * (6 * x - 15));
// All times relative to answer confirmation. The cab stops before the doors
// open, so camera recoil and the arrival chime must use stop, not duration.
const normal = { motion: 'rise', depart: 0.18, enter: 1, stop: 1.2, open: 2.02, duration: 2.2 };
const fast = { motion: 'rise', depart: 0.076, enter: 0.355, stop: 0.62, open: 0.623, duration: 0.79 };
export function travel(from, correct, roof, quick = false) {
  if (correct) {
    if (roof) return { motion: 'roof', depart: 0.076, duration: 1.42, stop: 1.23 };
    return { ...(quick ? fast : normal), quick };
  }
  const duration =
    from === 1 ? 0.44 : 0.7 + 0.2 * Math.min(8, from - 2) + 0.29 * Math.sqrt(Math.max(0, from - 10));
  return { motion: 'fall', duration, stop: duration - 0.145 };
}
// Integral of a triangular velocity profile with a hard terminal brake.
// Height and speed are continuous at the transition and both ends.
function drop(x) {
  const k = 0.8;
  return x < k ? (x * x) / k : 1 - (1 - x) ** 2 / (1 - k);
}
export function path(m, t) {
  const { motion, from, to, stop, duration } = m;
  if (t <= 0) return from;
  if (t >= duration) return to;
  const down = motion === 'fall';
  if (from === to) return from - 0.042 * Math.sin((Math.PI * t) / duration) ** 2;
  if (t > stop) {
    const u = clamp((t - stop) / Math.min(0.17, duration - stop));
    return to + (down ? -0.037 : 0.016) * Math.sin(2 * Math.PI * u) * (1 - u) ** 2;
  }
  const delay = down ? 0.2 : m.depart;
  const x = clamp((t - delay) / (stop - delay));
  return from + (to - from) * (down ? drop(x) : smooth(x));
}

export function tier(floor, endless = false) {
  if (endless && floor > 10)
    return Math.min(6, 3 + Number(floor >= 20) + Number(floor >= 50) + Number(floor >= 100));
  return floor <= 8 ? Math.ceil(floor / 2) : floor - 4;
}
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Deck {
  constructor(bank, options, recent = []) {
    const practice = options.mode === 'practice';
    this.fixed = practice && options.difficulty;
    this.endless = options.mode === 'endless';
    this.pool = shuffle(
      bank.filter(
        (q) =>
          !practice ||
          ((!options.genre || q.genre === options.genre) && (!this.fixed || q.difficulty === this.fixed)),
      ),
    );
    this.recent = new Set(recent);
    this.positions = [];
  }
  next(floor) {
    if (!this.pool.length) return null;
    const first = this.previous === undefined;
    let target = tier(floor, this.endless);
    if (!this.fixed && target > 2 && (floor !== 10 || this.endless) && Math.random() < 0.23) target--;
    let best = Infinity,
      index = 0;
    for (const [i, q] of this.pool.entries()) {
      const penalty =
        (this.fixed ? 0 : Math.abs(q.difficulty - target) * 10) +
        Number(this.recent.has(q.id)) * 4 +
        Number(this.previous === q.genre) * 2 +
        Number(first && !q.image) * 5;
      if (penalty < best) {
        index = i;
        best = penalty;
      }
      if (best === 0) break;
    }
    const [q] = this.pool.splice(index, 1);
    this.previous = q.genre;
    if (!this.positions.length) this.positions = shuffle([0, 1, 2, 3]);
    const choices = shuffle([...q.wrong]);
    choices.splice(this.positions.pop(), 0, q.answer);
    return { q, choices };
  }
}

export class Run {
  constructor(opts, deck) {
    this.opts = opts;
    this.deck = deck;
    this.state = 'READY';
    this.at = 0;
    this.final = this.best = 1;
    this.turn =
      this.correct =
      this.wrong =
      this.streak =
      this.longest =
      this.drops =
      this.biggest =
      this.totalMs =
        0;
    this.clearMs = null;
    this.history = [];
    this.errors = [];
    this.endless = opts.mode === 'endless';
    this.practice = opts.mode === 'practice';
    this.limit = this.endless || this.practice ? Infinity : LIMIT;
    this.questionMs = opts.seconds * 1000;
    this.started = null;
    this.move = null;
  }
  set(state, now) {
    this.state = state;
    this.at = now;
  }
  countdown(now) {
    this.set('COUNTDOWN', now);
  }
  elapsed(now) {
    return this.started === null ? 0 : Math.max(0, Math.min(this.limit, now - this.started));
  }
  left(now) {
    return this.limit - this.elapsed(now);
  }
  deal(now) {
    if (this.left(now) <= 0) return this.finish(now);
    this.card = this.upcoming ?? this.deck.next(this.final);
    this.upcoming = null;
    this.move = null;
    if (!this.card) return this.finish(now);
    // Unarmed until the browser has laid out the decoded image and answers.
    this.set('QUESTION', now);
    this.opened = null;
  }
  // Reveal the decoded clue through the opening doors. Keep the active card
  // and inputs locked until deal() and arm(), including after a pause.
  preview() {
    const m = this.move;
    if (this.practice || m?.motion !== 'rise' || this.left(m.start) <= m.duration * 1000) return null;
    if (this.upcoming === undefined) this.upcoming = this.deck.next(this.final);
    return this.upcoming;
  }
  arm(now) {
    if (this.state !== 'QUESTION' || this.opened !== null) return;
    this.started ??= now;
    this.opened = now;
  }
  submit(correct, stamp, expired = false) {
    if (
      !Number.isFinite(stamp) ||
      this.state !== 'QUESTION' ||
      this.opened === null ||
      stamp < this.opened ||
      stamp > this.started + this.limit ||
      stamp > this.opened + this.questionMs
    )
      return false;
    this.set('ANSWER_CHECK', stamp);
    this.totalMs += stamp - this.opened;
    const from = this.final;
    this.history.push(+correct);
    this.expired = expired;
    this.final = correct ? from + 1 : 1;
    this.best = Math.max(this.best, this.final);
    const roof = correct && !this.endless && !this.practice && this.final === ROOF;
    if (correct) {
      this.correct++;
      this.longest = Math.max(this.longest, ++this.streak);
      if (roof) this.clearMs = Math.round(this.elapsed(stamp));
      if (this.opts.mode === 'coop') this.turn = (this.turn + 1) % this.opts.players.length;
    } else {
      this.wrong++;
      this.errors.push(this.card.q);
      this.streak = 0;
      if (from > 1) this.drops++;
      this.biggest = Math.max(this.biggest, from - 1);
    }
    this.upcoming = undefined;
    this.move = { ...travel(from, correct, roof, this.opts.fast), from, to: this.final, start: stamp };
    this.set(correct ? 'CORRECT' : 'WRONG', stamp);
    return true;
  }
  finish(now) {
    this.durationMs = this.clearMs ?? Math.round(this.elapsed(now));
    this.move = null;
    this.set(this.limit === Infinity ? 'RESULT' : 'TIME_UP', now);
  }
  // A short dispatch allowance lets an already queued input use its native
  // timestamp. It never extends the accepted timestamp range.
  tick(now) {
    const age = now - this.at;
    if (this.state === 'COUNTDOWN' && age >= 1950) return this.deal(now);
    if ((this.state === 'ROOFTOP' && age >= 4850) || (this.state === 'TIME_UP' && age >= 950))
      return this.set('RESULT', now);
    if (this.state === 'QUESTION' && this.opened !== null) {
      const deadline = this.opened + this.questionMs;
      const end = this.started + this.limit;
      if (now > Math.min(end, deadline) + 42) {
        if (deadline <= end) this.submit(false, deadline, true);
        else this.finish(now);
      }
      return;
    }
    const m = this.move;
    if (!m) return;
    const t = (now - m.start) / 1000;
    const fall = m.motion === 'fall';
    if (t >= m.duration) {
      this.move = null;
      if (m.motion === 'roof') {
        this.durationMs = this.clearMs;
        this.set('ROOFTOP', now);
      } else if (this.practice) this.set('REVIEW', now);
      else this.deal(now);
    } else if (fall && t >= m.stop && this.state !== 'LANDING') this.set('LANDING', now);
    else if (fall && t >= 0.2 && this.state === 'WRONG') this.set('FALLING', now);
    else if (!fall && t >= m.depart && this.state === 'CORRECT') this.set('ASCENDING', now);
  }
  frame(now) {
    const m = this.move,
      t = m ? (now - m.start) / 1000 : 0;
    return {
      time: now / 1000,
      state: this.state,
      remaining: (this.clearMs === null ? this.left(now) : this.limit - this.clearMs) / 1000,
      endless: this.endless || this.practice,
      motion: m?.motion || 'idle',
      elapsed: t,
      depart: m?.depart ?? 0,
      stop: m?.stop ?? 0,
      floor: m ? path(m, t) : this.final,
      speed: m ? ((path(m, t + 0.001) - path(m, t - 0.001)) * STEP) / 0.002 : 0,
      duration: m?.duration || 0,
      progress: m ? clamp(t / m.duration) : 0,
      roofTime: this.state === 'ROOFTOP' ? (now - this.at) / 1000 : -1,
    };
  }
}
export function order(a, b) {
  return b.final - a.final || (a.clearMs ?? Infinity) - (b.clearMs ?? Infinity) || 0;
}
