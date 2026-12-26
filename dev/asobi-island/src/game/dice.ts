import { integer, type Stream } from './random';
export const faces = {
  white: [1, 2, 3, 4, 5, 6],
  gold: [1, 2, 3, 4, 5, 6],
  silver: [1, 1, 2, 2, 3, 3],
  bronze: [0, 0, 1, 1, 2, 2],
} as const;
export type Metal = keyof typeof faces;
export const metalName = { white: '通常', gold: '金', silver: '銀', bronze: '銅' };
export interface Die {
  metal: Metal;
  value: number;
  extra?: boolean;
}
export interface Toss {
  dice: Die[];
  total: number;
  match: number;
  extra: number;
  seed: number;
  exact?: number;
  slow?: boolean;
  boost?: number;
}
export function reward(place: number, special: boolean): Metal[] {
  const order: Metal[][] = special
    ? [['gold', 'gold'], ['gold'], ['silver'], ['bronze']]
    : [['gold'], ['silver'], ['bronze'], []];
  return ['white', ...order[place]];
}
export function diceFor(place: number, round: number, item: number | null, slow: boolean): Metal[] {
  if (slow || item === 2) return ['white'];
  const group = reward(place, round % 5 === 0);
  // Extra white dice never supplant earned metal dice, but are not eligible for matches.
  if (item === 0 || item === 1) group.push(...Array<Metal>(Math.min(4 - group.length, item + 1)).fill('white'));
  return group;
}
export function matchBonus(dice: Die[]) {
  const first = dice[0];
  return dice.some((x) => x.metal !== 'white' && x.value === first.value) ? (first.value === 6 ? 2 : 1) : 0;
}
export interface RollMods {
  item?: number | null;
  exact?: number;
  slow?: boolean;
  boost?: number;
  forced?: number[];
}
export function roll(rng: Stream, place: number, round: number, mods: RollMods = {}): Toss {
  const { item = null, slow = false, exact, boost = 0 } = mods;
  const metals = diceFor(place, round, item, slow);
  const next = (metal: Metal, index: number, extra = false): Die => {
    const values: readonly number[] = faces[metal];
    const raw = values[integer(rng, 6)];
    const forced = mods.forced?.[index];
    return { metal, value: forced != null && values.includes(forced) ? forced : raw, extra };
  };
  const dice = metals.map((metal, i) => next(metal, i));
  if (slow) dice[0].value = Math.ceil(dice[0].value / 2);
  if (item === 2 && exact !== undefined && exact >= 1 && exact <= 6) dice[0].value = exact;
  const extra = matchBonus(dice);
  const match = extra ? dice[0].value : 0;
  for (let j = 0; j < extra; j++) dice.push(next('white', dice.length, true));
  return {
    dice,
    extra,
    match,
    exact,
    slow,
    boost,
    total: dice.reduce((sum, d) => sum + d.value, 0) + boost,
    seed: integer(rng, 0x100000000),
  };
}
