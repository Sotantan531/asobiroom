// Drive normal, unmodified matches. Count a mechanic once per game and
// seat, including moves that only appear briefly before the next round.
import assert from 'node:assert/strict';
import { createVolcano } from '../../src/mini/volcano/sim';
import { Auction } from '../../src/mini/volcano/sim/auction';
import { Fuse } from '../../src/mini/volcano/sim/bomb';
import { seats, type Volcano } from '../../src/mini/volcano/sim/base';

const count = Number(process.argv[2] || 24);
assert(Number.isSafeInteger(count) && count > 0);
const moves = {
  35: 'stomps',
  37: 'boosts',
  38: 'recoveries',
  39: 'counter',
  40: 'pairs',
  41: 'ignition',
  42: 'banks',
  43: 'stars',
  44: 'bold',
  45: 'twice',
  46: 'hint',
  47: 'switches',
  48: 'keys',
  49: 'carry',
  50: 'wings',
  65: 'heavy',
  66: 'salvaged',
  67: 'doubles',
  68: 'gold',
  69: 'pairs',
  70: 'doubles',
};

for (const [id, move] of Object.entries(moves)) {
  let games = 0,
    players = 0,
    winners = 0;
  for (let n = 0; n < count; n++) {
    const sim = createVolcano(+id, 4 + Math.imul(n, 0x5f761b)) as Volcano & {
      people: Record<string, unknown>[];
    };
    const seen = new Set<number>();
    if (!(sim instanceof Fuse || sim instanceof Auction)) {
      for (const i of seats) assert(move in sim.people[i], 'Unknown counter ' + move + ' in game ' + id);
    }
    while (!sim.done) {
      sim.tick([], 1 + (n & 1));
      if (sim instanceof Fuse) {
        if (sim.detonator >= 0) seen.add(sim.detonator);
      } else if (sim instanceof Auction) {
        if (sim.bundle.length && sim.winner >= 0) seen.add(sim.winner);
      } else {
        for (const i of seats) if (sim.people[i][move]) seen.add(i);
      }
    }
    games += Number(seen.size > 0);
    players += seen.size;
    winners += Number(seen.has(sim.order[0]));
  }
  console.log(JSON.stringify({ id: +id, move, count, games, players, winners }));
}
