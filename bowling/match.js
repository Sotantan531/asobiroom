import { Scorecard, isSplit } from './score.js?v=20261220';
import { ChallengeRun } from './challenges.js?v=20261119real';

export function rankedRules(options) {
  if (options.mode === 'ranked')
    Object.assign(options, { weight: 13, oil: 'house', assist: false, bumpers: false });
  return options;
}

// Keep each player's run independent, including the bonus balls in
// frame ten. Commit once, after the physics world has come to rest.
export class Match {
  constructor(options) {
    this.mode = options.mode;
    this.usedBumpers = false;
    this.turn = 0;
    this.cards = Array.from({ length: options.mode === 'local' ? 2 : 1 }, () => new Scorecard());
    this.stats = this.cards.map(() => ({ strikes: 0, spares: 0, run: 0, longest: 0 }));
    this.challenge = this.mode === 'challenge' ? new ChallengeRun(options.challengeKind) : null;
    this.practiceRolls = 0;
    this.round = 0;
    this.fresh = true;
    this.done = false;
    this.last = null;
  }
  get card() {
    return this.cards[this.turn];
  }
  get practice() {
    return this.mode === 'practice';
  }
  lane(options) {
    if (options.laneMethod !== 'american') return 0;
    return this.challenge || this.practice ? this.round % 2 : (this.card.frame + this.turn) % 2;
  }
  count(down, up) {
    if (this.done) throw Error('Game already complete');
    const result = {
      player: this.turn,
      frame: this.card.frame,
      roll: this.card.current.length,
      pins: down.length,
      remaining: up.length,
      fresh: false,
    };
    if (this.challenge) {
      const title = this.challenge.current.title;
      const outcome = this.challenge.resolve(down);
      this.done = outcome.done;
      result.kind = outcome.success ? (down.length === 10 ? 'strike' : 'cover') : 'miss';
      result.title = title;
      result.run = this.challenge.streak;
      result.fresh = true;
      this.round++;
    } else {
      const card = this.card,
        stats = this.stats[this.turn];
      const first = this.practice ? this.fresh : card.needsFreshRack;
      result.split = first && isSplit(up);
      if (result.split && !this.practice) {
        card.splits[card.frame] ??= {};
        card.splits[card.frame][result.roll] = true;
      }
      if (first && result.pins === 10) {
        result.kind = 'strike';
        stats.strikes++;
        stats.run++;
        stats.longest = Math.max(stats.longest, stats.run);
      } else {
        stats.run = 0;
        if (!first && !up.length) {
          result.kind = 'spare';
          stats.spares++;
        } else result.kind = result.split ? 'split' : 'pins';
      }
      result.run = stats.run;
      if (this.practice) {
        this.practiceRolls++;
        this.fresh = result.fresh = !up.length;
        if (this.fresh) this.round++;
      } else {
        card.add(result.pins);
        this.done = this.cards.every((c) => c.done);
        if (card.done || card.frame !== result.frame) {
          if (this.cards.length === 2 && !this.cards[1 - this.turn].done) this.turn = 1 - this.turn;
          result.fresh = true;
        } else result.fresh = card.needsFreshRack;
      }
    }
    this.last = result;
    return result;
  }
}

export function symbols(frame) {
  return frame.map((pins, i) => {
    const spare = i > 0 && frame[i - 1] !== 10 && frame[i - 1] + pins === 10 && (i !== 2 || frame[0] === 10);
    return spare ? '/' : pins === 10 ? 'X' : pins === 0 ? '–' : String(pins);
  });
}
