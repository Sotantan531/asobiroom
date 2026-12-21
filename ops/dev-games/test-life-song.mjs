import assert from 'node:assert/strict';
import { marker } from './life-jackpot/card.js';
import { melodyKey, strum } from './life-jackpot/musicbox.js';
import { lifeScore, span, stepSeconds } from './life-jackpot/song.js';
import { locations } from './life-jackpot/postcard.js';
import { frames, picture } from './life-jackpot/picture.js';
import { icons } from './life-jackpot/paint.js';
import { STAGES, JOBS } from './life-jackpot/catalog.js';
import { wardrobes } from './life-jackpot/stars.js';

const positions = Array.from({ length: 12 }, (_, i) => marker(i) / 100);
for (const [i, x] of positions.entries()) {
  assert.equal(melodyKey(x), i);
  for (const dx of [-0.041, 0, 0.041]) assert.equal(melodyKey(x + dx, i), i);
  for (const [j, y] of positions.entries()) {
    const direction = i <= j ? 1 : -1;
    const trace = Array.from({ length: 1 + Math.abs(i - j) }, (_, n) => i + n * direction);
    assert.deepEqual([i, ...strum(melodyKey(x), melodyKey(y))], trace);
  }
}
assert.equal(melodyKey(-1), 0);
assert.equal(melodyKey(2), 11);
assert.equal(wardrobes.length, JOBS.length);
assert.equal(locations.length, JOBS.length);
assert.equal(new Set(locations).size, 21);
assert.equal(lifeScore([]), null);
assert.equal(frames.length, STAGES.length);
for (const [i, stage] of STAGES.entries()) {
  assert.equal(frames[i].length, stage[3].length);
  for (const [t, value] of stage[3].entries()) {
    const entry = { value };
    const art = picture(i, entry);
    assert.equal(art.tier, t);
    assert(locations.includes(art.world));
    assert(icons[art.prop], art.prop);
    assert.deepEqual(art, picture(i, { ...entry }));
    assert.equal(picture(i, { value, exam: { pass: true } }).prop, 'cup');
    assert.equal(picture(i, { value, battle: { win: false } }).bright, false);
    assert.deepEqual(entry, { value });
  }
}
for (const job of JOBS) {
  const last = picture(12, null, job);
  assert.equal(last.world, locations[job.id - 1]);
  assert(icons[last.prop]);
}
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
    // Playing a stamp during a run must have the same music as those ages in the completed one.
    const excerpt = lifeScore(log.slice(0, j + 1));
    const end = music.starts[j + 1];
    assert.deepEqual(excerpt.ticks.slice(n, end), music.ticks.slice(n, end));
    assert.equal(excerpt.ticks[end].bar, 12);
    assert.equal(excerpt.ticks.at(-1).bar, 13);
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
console.log(
  'PASS',
  checks,
  'synchronized chapters, six different lead tones, 100 costumes, 21 settings, 60 story frames',
);
