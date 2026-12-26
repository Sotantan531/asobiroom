// Compare bidding plans over the same seed, seat and opponent levels as
// tools/playtest.ts. Every offer goes through discrete keypad presses.
import assert from 'node:assert/strict';
import type { Input } from '../../src/contracts';
import { Auction, lots } from '../../src/mini/volcano/sim/auction';
import { axis, action, idle } from '../../src/mini/volcano/sim/base';

const count = Number(process.argv[2] || 256);
assert(Number.isSafeInteger(count) && count > 0 && count % 8 === 0);
const choices = ['burst', 'last', 'largest', 'reserve'] as const;
type Choice = (typeof choices)[number];

function plan(s: Auction, i: number, strategy: Choice) {
  const me = s.people[i],
    value = s.value;
  if (strategy === 'last') return s.round === lots.length - 1 ? me.wallet : 0;
  if (strategy === 'largest') return s.jewel.value === 568 ? me.wallet : 0;
  // Only public information. Save for larger stones and pay at most
  // one more than the richest opponent has left.
  const rival = Math.max(...s.people.map((p, j) => (j === i ? 0 : p.wallet)));
  const cap = Math.min(me.wallet, 1 + rival);
  const future = s.orderOfSale.slice(s.round + 1).reduce((n, j) => n + lots[j].value, 0);
  if (value > future) return cap;
  return value < 366 ? 0 : Math.min(cap, Math.round(value / 83));
}

for (const strategy of choices) {
  let wins = 0,
    score = 0,
    rank = 0;
  for (let k = 0; k < count; k++) {
    const seat = k % 4;
    const seed = (Math.imul(0x9e3779b1, k + 1) ^ Math.imul(0x21a54b37, 49) ^ 0x69736c64) >>> 0;
    const sim = new Auction(seed);
    let desired = 0;
    const keys: (Input | null)[] = [null, null, null, null];
    while (!sim.done) {
      if (!sim.age) desired = plan(sim, seat, strategy);
      const frame = sim.frame;
      if (strategy === 'burst') {
        keys[seat] = axis(frame % 118 < 59 ? 1 : -1, 0, frame % 54 < 27);
      } else {
        const n = Math.floor(sim.age / 8);
        keys[seat] = sim.age % 8 ? idle : n < desired ? axis(1) : n === desired ? action() : idle;
      }
      sim.tick(keys, 1 + ((k >> 2) & 1));
    }
    wins += Number(sim.order[0] === seat);
    score += sim.people[seat].score;
    rank += sim.order.indexOf(seat) + 1;
  }
  console.log({ strategy, count, wins, score: score / count, rank: rank / count });
}
