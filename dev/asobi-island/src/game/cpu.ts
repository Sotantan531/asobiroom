import { itemReason, rivals } from './interactions';
import { items } from './items';
import { cap, pick, sample } from './random';
import { current, standings, type Match, type Decision } from './state';

// Decision noise is separate from the deck. Looking at a suggested action never
// changes a die, a door or the next mini-game.
export function decide(s: Match, level = s.config.level): Decision {
  const st = s.stage,
    p = current(s);
  const rng = { seed: (s.seed ^ Math.imul(s.seq + 1, 178870453) ^ s.active) >>> 0 };
  const chance = (v: number) => sample(rng) < v;
  const rank = standings(s).indexOf(p.id);
  const skill = level / 3;
  const advantage = rank * 1.3;
  const distance = 80 - p.pos;
  const gate = [25, 55, 80].find((n) => n > p.pos && !p.gate.includes(n)) ?? 80;
  const exact = () => {
    const bonuses = [8, 32, 48, 61, 25, 55, 80];
    const spot = bonuses.find((n) => n > p.pos && n <= p.pos + 6 && (n !== 8 || p.coins >= 8));
    return spot ? spot - p.pos : 6;
  };
  const itemValue = (id: number) => {
    let score =
      [4, 8, gate - p.pos <= 6 || exact() < 6 ? 8 : 2, 6, 2, 4, 2, 3, 3, 3, 3, 1, 3, 3, 9, 2, 4, 4][id] +
      sample(rng) * (6 - 5 * skill);
    const target = rivals(s, id)[0];
    if (id === 11 && target != null) score = Math.min(25, s.players[target].pos - p.pos);
    if (id === 5 && target != null && s.players[target].pos > 70) score += 7;
    if (id <= 3 || id === 14) score += advantage;
    if ((id === 4 || id === 15) && rank === 3) score -= 5;
    if (id === 7 || id === 8) score += rank === 0 ? 3 : -1;
    if (id === 2 && distance <= 6) score += 20;
    if (id === 11 && target == null) score = -20;
    return score;
  };
  const best = (ids: number[]) =>
    ids.map((id) => ({ id, value: itemValue(id) })).sort((a, b) => b.value - a.value)[0];
  const choose = (index: number): Decision => ({ kind: 'choose', index });
  switch (st.type) {
    case 'turn': {
      const valid = p.bag.filter((id) => !itemReason(s, id));
      if (valid.length && chance(0.65 + skill * 0.35)) {
        const { id, value } = best(valid);
        if (value > 0) {
          const candidates = rivals(s, id);
          const target =
            items[id].target === 'number'
              ? exact()
              : items[id].target === 'rival'
                ? chance(0.45 + skill * 0.55)
                  ? candidates[0]
                  : pick(rng, candidates)
                : undefined;
          return { kind: 'use', slot: p.bag.indexOf(id), target };
        }
      }
      return { kind: 'roll' };
    }
    case 'shop': {
      const valid = st.offers.filter((id) => items[id].price <= p.coins);
      if (p.bag.length >= 3 || !valid.length || !chance(0.7 + skill * 0.3)) return { kind: 'pass' };
      return { kind: 'buy', item: best(valid).id };
    }
    case 'branch': {
      const costOK = st.n !== 8 || p.coins >= 8;
      const saved = ({ 8: 9, 32: 4, 48: 5, 61: 7 } as Record<number, number>)[st.n] - s.remaining;
      const take = 0.35 + 0.12 * rank + 0.04 * saved + 0.11 * skill - (st.n === 32 && rank === 0 ? 0.14 : 0);
      return costOK && chance(cap(take, 0.09, 0.97)) ? choose(0) : { kind: 'pass' };
    }
    case 'pick':
      return choose(
        st.n === 43 && skill > 0.33 ? (p.bag.length < 2 && chance(0.3) ? 0 : 2) : pick(rng, [0, 1, 2]),
      );
    case 'lock':
      return choose(
        pick(
          rng,
          [0, 1, 2].filter((n) => !p.misses.includes(n)),
        ),
      );
    default:
      return { kind: 'next' };
  }
}
