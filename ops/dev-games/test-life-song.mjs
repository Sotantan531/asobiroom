import assert from 'node:assert/strict';
import { lifeScore, span, stepSeconds } from './life-jackpot/song.js';
import { locations } from './life-jackpot/postcard.js';
import { JOBS } from './life-jackpot/catalog.js';
import { wardrobes } from './life-jackpot/stars.js';

assert.equal(wardrobes.length, JOBS.length);
assert.equal(locations.length, JOBS.length);
assert.equal(new Set(locations).size, 21);
assert.equal(lifeScore([]), null);
let checks = 0;
for (let i = 0; i < 96; i++) {
  const log = Array.from({ length: 12 }, (_, j) => ({
    v: Array.from({ length: 6 }, (_, k) => (k === (i + j) % 6 ? 20 : 1 + ((3 * k + 5 * j + i) % 16))),
    route: i & 1 && j === 4 ? '中学校' : null,
    exam: i & 2 && j === 6 ? { pass: true } : null,
    battle: i & 4 && j === 3 ? { win: true } : null,
    freeze: !!(i & 8) && j === 2,
  }));
  const snapshot = JSON.stringify(log);
  const music = lifeScore(log);
  assert.deepEqual(lifeScore(JSON.parse(snapshot)), music);
  assert.equal(JSON.stringify(log), snapshot);
  assert.equal(music.starts.length, 14);
  for (let j = 0; j < 12; j++) {
    const n = music.starts[j];
    assert.equal(music.ticks[n].bar, j);
    assert.equal(music.ticks[n].pos, 0);
    assert.equal(music.starts[j + 1] - n, span(log[j]));
    assert(music.ticks[n].pitch >= 60);
    checks++;
  }
  assert(music.ticks.length * stepSeconds > 35);
  for (const n of music.ticks) {
    if (!n.pitch) continue;
    assert(Number.isInteger(n.pitch) && n.pitch >= 60 && n.pitch <= 92);
    assert(n.length > 0 && n.length <= 12);
  }
}
const motifs = new Set();
for (let i = 0; i < 6; i++) {
  const rows = Array.from({ length: 12 }, () => ({ v: [0, 1, 2, 3, 4, 5].map((j) => (i === j ? 12 : 1)) }));
  motifs.add(lifeScore(rows).ticks[0].pitch);
}
assert.equal(motifs.size, 6);
console.log('PASS', checks, 'synchronized chapters, six different lead tones, 100 costumes, 21 settings');
