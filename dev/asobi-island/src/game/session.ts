import { Recorder, decode, type Tape } from './tape';
import type { Input, MiniSim } from '../contracts';
import { decide } from './cpu';
import { apply, createMatch } from './engine';
import { ScoreTrail } from './highlight';
import type { Action, Challenge, Decision, Match } from './state';
import { holdTime } from './timing';
import { TrialRun } from './trials';
import type { SimFactory } from '../contracts';

export const oneTick = 1 / 60;
export const startSignal = 3.25;
export const trialSignal = 2.4;
export const finishSignal = 1.4;
export function awaitsInput(s: Match) {
  return ['turn', 'shop', 'pick', 'branch', 'lock'].includes(s.stage.type);
}
export function autoDelay(s: Match, online: boolean, auto: (seat: number) => boolean) {
  const st = s.stage;
  if (['play', 'trial', 'finish'].includes(st.type)) return Infinity;
  const humans = s.players.filter((p) => !auto(p.id));
  const humanGame = s.challenge.players.some((id) => !auto(id));
  if (awaitsInput(s)) {
    if (!auto(s.active)) return online ? 28 : Infinity;
    return holdTime(st);
  }
  if ((st.type === 'brief' && humanGame) || (st.type === 'podium' && humans.length)) {
    return online ? (st.type === 'brief' ? 18 : 7) : Infinity;
  }
  if (st.type === 'notice' && st.item !== undefined && !auto(s.active) && !online) return Infinity;
  return holdTime(st);
}
export function canSkip(s: Match, elapsed: number) {
  switch (s.stage.type) {
    case 'tour':
      return elapsed > 0.26;
    case 'draw':
      return elapsed > 0.97;
    case 'podium':
      return elapsed > 0.4;
    case 'treasure':
      return elapsed > 3.5;
    case 'notice':
      return elapsed > 0.26;
    case 'brief':
      return true;
    case 'dice':
      return elapsed > (s.stage.toss.extra ? 3.63 : 1.58);
    default:
      return false;
  }
}
export function seedForDemo(c: Challenge) {
  return (c.seed ^ 0xa53b456d) >>> 0;
}
export const computerInputs = [null, null, null, null];
// One clock for offline matches and authoritative rooms. Rendering, browser
// margins, document visibility and sound never influence a score.
export class Session {
  ticks = 0;
  endAt = Infinity;
  recorder = new Recorder();
  replay?: Tape;
  private scores = new ScoreTrail();
  sampleScore = (frame: number) => {
    if (this.sim) this.scores.sample(frame, this.sim.scores);
  };
  /** Local, standalone events only. Let the existing transition close the
   * old match exactly once, then enter a fresh countdown with the same party. */
  rematch(seed: number) {
    const { s } = this;
    if (
      this.online ||
      this.playback ||
      s.stage.type !== 'podium' ||
      s.challenge.duel ||
      (s.config.mode !== 'free' && s.config.mode !== 'record')
    )
      return;
    if (!this.act({ kind: 'next' })) return;
    const next = createMatch(s.config, seed);
    apply(next, { kind: 'next' });
    return next;
  }
  // Viewing the last completed competition never mutates its match, save,
  // scores or awards. CPU decisions are recomputed from the same seed.
  watch(highlight = false) {
    if (this.online || !this.replay || this.s.stage.type !== 'podium') return;
    const source = this.replay,
      state = structuredClone(this.s);
    state.stage = { type: 'play' };
    const viewer = new Session(state);
    viewer.playback = true;
    if (this.simFactory) viewer.setupSim(this.simFactory);
    let i = 0;
    const inputs: (Input | null)[] = [null, null, null, null];
    viewer.poll = () => {
      const frame = viewer.recorder.data.frames;
      while (i < source.changes.length && source.changes[i][0] === frame) {
        const [, seat, code] = source.changes[i++];
        inputs[seat] = decode(code);
      }
      return inputs;
    };
    const moment = this.s.stage.comeback;
    if (highlight && moment && viewer.ready)
      viewer.update((Math.ceil(startSignal / oneTick) - 1 + moment.start) * oneTick);
    return viewer;
  }
  sim?: MiniSim;
  trial?: TrialRun;
  practice = false;
  ready = false;
  playback = false;
  private simFactory?: SimFactory;
  private forId = 0;
  private carry = 0;
  constructor(
    public s: Match,
    public readonly online = false,
  ) {
    this.init();
  }
  get elapsed() {
    return this.ticks * oneTick;
  }
  get inTrial() {
    return this.s.stage.type === 'trial';
  }
  get playing() {
    return this.s.stage.type === 'play' || this.practice;
  }
  get remaining() {
    return Math.max(0, Math.ceil(this.limit - this.elapsed));
  }
  get countdown() {
    return (this.inTrial ? trialSignal : startSignal) - this.elapsed;
  }
  get ended() {
    return this.ticks >= this.endAt;
  }
  get limit() {
    return autoDelay(this.s, this.online, this.auto);
  }
  auto = (id: number) => !this.s.players[id].human;
  poll = (): (Input | null)[] => computerInputs;
  changed = (_action?: Action) => {};
  beforeTick = (_inputs: (Input | null)[]) => {};
  effective(inputs: (Input | null)[]) {
    return inputs.map((x, i) => (this.auto(i) ? null : x));
  }
  init() {
    this.ticks = 0;
    this.endAt = Infinity;
    this.carry = 0;
    this.recorder = new Recorder();
    this.scores.reset();
    this.sim = undefined;
    this.trial = undefined;
    this.ready = false;
    const { stage, challenge: c } = this.s;
    if (stage.type === 'trial') {
      this.trial = new TrialRun(stage.trial);
      this.ready = true;
    } else if (this.playing || stage.type === 'brief') {
      if (this.simFactory && this.forId === c.id) this.setupSim(this.simFactory);
    } else this.ready = true;
  }
  setupSim(factory: SimFactory) {
    const c = this.s.challenge;
    this.simFactory = factory;
    this.forId = c.id;
    const demo = this.practice || this.s.stage.type === 'brief';
    this.sim = factory(c.id, demo ? seedForDemo(c) : c.seed, c.players);
    this.ready = true;
  }
  setPractice(on: boolean) {
    if (this.s.stage.type !== 'brief' || (on && this.online)) return false;
    this.practice = on;
    this.init();
    this.changed();
    return true;
  }
  /** Only validated decisions use the public interface. A simulator alone may submit an outcome. */
  act(action: Decision, seat = -1) {
    if (!this.ready || this.practice) return false;
    if (action.kind === 'next') {
      if (!canSkip(this.s, this.elapsed)) return false;
    } else if (!awaitsInput(this.s) || seat !== this.s.active || this.auto(seat)) return false;
    return this.perform(action);
  }
  private perform(action: Action) {
    if (!apply(this.s, action)) return false;
    if (action.kind === 'played' && this.s.stage.type === 'podium') {
      const comeback = this.scores.finish(this.s.challenge, action.result, this.recorder.data.frames);
      if (comeback) this.s.stage.comeback = comeback;
    }
    this.replay = action.kind === 'played' && !this.online ? this.recorder.data : undefined;
    this.init();
    this.changed(action);
    return true;
  }
  update(delta: number) {
    if (!this.ready || this.s.stage.type === 'finish') return;
    this.carry += delta;
    const seq = this.s.seq;
    while (this.carry + 1e-9 >= oneTick && this.s.seq === seq && this.ready) {
      this.carry -= oneTick;
      this.step();
    }
  }
  step() {
    if (!this.ready) return;
    this.ticks++;
    const { s, sim, trial } = this;
    if ((this.playing && sim) || trial) {
      if (this.countdown > 0) return;
      if (this.ended) {
        if (this.elapsed - this.endAt * oneTick + 1e-6 < finishSignal || this.playback) return;
        if (this.practice) {
          this.setPractice(false);
          return;
        }
        if (trial) this.perform({ kind: 'resolved', results: trial.results });
        else if (sim) this.perform({ kind: 'played', result: { scores: sim.scores, order: sim.order } });
        return;
      }
      const row = this.effective(this.poll());
      this.beforeTick(row);
      this.recorder.append(row);
      if (trial) trial.tick(row, s.config.level);
      else {
        sim!.tick(row, s.config.level);
        if (!this.practice && !this.playback) this.sampleScore(this.recorder.data.frames);
      }
      if (trial?.done || sim?.done) this.endAt = this.ticks;
      return;
    }
    if (s.stage.type === 'brief' && sim) {
      if (sim.done || sim.time > 10) this.setupSim(this.simFactory!);
      else sim.tick(computerInputs, 2);
    }
    if (this.elapsed >= this.limit && !this.playback) this.perform(decide(s));
  }
}
