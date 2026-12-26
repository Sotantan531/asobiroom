/** Use fixed results to isolate the draw, independent of CPU skill.
 * node --import tsx tools/playlist.ts 10000 test-results/draw.json
 * SIM_ROOT points at another game checkout. Similarity uses the same rubric on both.
 */
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { similar } from '../src/mini/variety';
const trials = Number(process.argv[2] || 10000),
  output = process.argv[3];
assert.ok(Number.isSafeInteger(trials) && trials > 0);
const folder = process.env.SIM_ROOT || '.';
const load = (name: string) => import(pathToFileURL(resolve(folder, 'src', name + '.ts')).href);
const { gameInfo }: typeof import('../src/mini/catalog') = await load('mini/catalog');
const { createMatch, apply }: typeof import('../src/game/engine') = await load('game/engine');
const results = [];
for (const mode of ['five', 'ten', 'king', 'survival'] as const) {
  const stats = {
    mode,
    trials,
    draws: 0,
    adjacent: 0,
    repeats: 0,
    similar: 0,
    sameGenre: 0,
    missingRegion: 0,
    regions: [0, 0, 0],
    seen: 0,
  };
  const ids = new Set<number>();
  for (let i = 0; i < trials; i++) {
    const s = createMatch({ mode, humans: 1, level: 1, game: 9, heroes: [0, 1, 2, 3] }, i + 111);
    for (let j = 0; s.stage.type !== 'finish'; j++) {
      assert(j < 100);
      const order = [0, 1, 2, 3].sort((a, b) => s.players[b].lives - s.players[a].lives || a - b);
      assert(
        apply(
          s,
          s.stage.type === 'play'
            ? { kind: 'played', result: { order, scores: order.map((a) => 4 - a) } }
            : { kind: 'next' },
        ),
      );
    }
    const games = s.gameHistory.map(gameInfo),
      freq = [0, 0, 0];
    for (const [j, g] of games.entries()) {
      stats.draws++;
      stats.regions[g.area]++;
      freq[g.area]++;
      ids.add(g.id);
      if (!j) continue;
      const prev = games[j - 1];
      stats.adjacent++;
      stats.similar += Number(similar(g.id, prev.id));
      stats.sameGenre += Number(g.genre === prev.genre);
      stats.repeats += Number(games.slice(0, j).some((b) => b.id === g.id));
    }
    stats.missingRegion += Number(Math.min(...freq) === 0);
  }
  stats.seen = ids.size;
  results.push(stats);
}
const doc = JSON.stringify(results, null, 2) + '\n';
if (output) writeFileSync(output, doc);
else console.log(doc);
