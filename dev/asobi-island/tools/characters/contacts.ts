/** Diagnose ankle or sole drift in any sampled animation. Run with node --import tsx. */
import { Vector3 } from 'three';
import type { SkinnedMesh } from 'three';
import { createHero } from '../../src/art/index.ts';
import { J } from '../../src/art/design.ts';
import type { Motion } from '../../src/contracts.ts';

const motions: Motion[] = [
  'idle',
  'walk',
  'run',
  'turn',
  'stop',
  'jump',
  'land',
  'trip',
  'stand',
  'slide',
  'hit',
  'fall',
  'swim',
  'tired',
  'ride',
  'roll',
  'punch',
  'item',
  'open',
  'surprise',
  'scared',
  'happy',
  'angry',
  'sad',
  'cheer',
  'clap',
  'win',
  'lose',
];
const hero = await createHero(Number(process.argv[2] || 0));
const mesh = hero.root.children[1] as SkinnedMesh;
const geo = mesh.geometry;
const sk = geo.getAttribute('skinIndex'),
  p = geo.getAttribute('position');
const all = process.argv.includes('--all');
const sample: number[] = [];
for (let i = 0; i < sk.count; i++)
  if (all || ((sk.getX(i) === J.LBoot || sk.getX(i) === J.RBoot) && p.getY(i) < 0.06)) sample.push(i);
const point = new Vector3();
for (const mode of motions) {
  const frames = all ? 12 : ['idle', 'turn'].includes(mode) ? 120 : 60;
  hero.pose(mode, 0);
  hero.pose(mode, 0.15);
  let bone = -1;
  let max = -Infinity,
    min = Infinity,
    mk = 0,
    hk = 0,
    range = [0, 0];
  for (let k = 0; k <= frames; k++) {
    const t = k / (all ? 16 : 60);
    hero.pose(mode, t);
    hero.root.updateMatrixWorld(true);
    mesh.skeleton.update();
    const low = [Infinity, Infinity];
    for (const i of sample) {
      const foot = sk.getX(i) === J.RBoot ? 0 : 1;
      const v = mesh.applyBoneTransform(i, point.fromBufferAttribute(p, i)).y;
      if (v < Math.min(low[0], low[1], min)) bone = sk.getX(i);
      low[foot] = Math.min(low[foot], v);
    }
    const y = Math.min(...low);
    if (y > max) {
      max = y;
      hk = k;
    }
    if (y < min) {
      min = y;
      mk = k;
      range = low;
    }
  }
  console.log(
    mode.padEnd(11),
    String(J[bone] ?? bone).padEnd(7),
    min.toFixed(4),
    max.toFixed(4),
    'at',
    mk,
    hk,
    'lowest',
    range.map((v) => v.toFixed(3)).join(' '),
  );
}
hero.dispose();
