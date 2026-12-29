// Use the shipped GLBs and the same loader as the integrated WebGL game.
import { readFileSync } from 'node:fs';
import { unpack } from '../../../sector-11/art/load.js';

const models = new Map();
export function geometry(name) {
  if (!models.has(name)) {
    const file = name.startsWith('small') ? 'mourners.glb' : 'mourner' + name.at(-1) + '.glb';
    const raw = readFileSync(new URL('../../../sector-11/art/' + file, import.meta.url));
    const pack = unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    for (const [key, model] of Object.entries(pack)) {
      const g = model.parts[0].geometry;
      models.set(key, { vertices: g.attributes.position.array, index: g.index.array, stride: 3 });
    }
  }
  if (!models.has(name)) throw Error('Missing GLB statue part ' + name);
  return models.get(name);
}
