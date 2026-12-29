// Compare the exact data consumed by both CPU sight tests and renderer inputs.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {unpack} from '../../../sector-11/art/load.js';
import {packModel} from '../../../sector-11/engine/mason.js';

const original = fileURLToPath(new URL('../../../sector-11/art/', import.meta.url));
const [dir, option, ...etc] = process.argv.slice(2);
assert(dir && (!option || option === '--lossless') && !etc.length,
  'Usage: node ops/sector-11/art/verify-pack.mjs OUTPUT_DIR [--lossless]');
const files = directory => readdirSync(directory).filter(f => f.endsWith('.glb')).sort();
const names = files(original);
assert.deepEqual(files(dir), names);

// Exercise rejection of invalid metadata and stream headers without changing
// any files. In particular, never trust decoded allocation sizes from a GLB.
function rejectsMalformed(path) {
  const raw = readFileSync(path);
  const jsonLength = raw.readUInt32LE(12);
  const data = JSON.parse(raw.toString('utf8', 20, 20 + jsonLength));
  const ext = v => v.extensions.KHR_meshopt_compression;
  const damaged = patch => {
    const bytes = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
    const meta = structuredClone(data);
    patch(meta, new Uint8Array(bytes, 28 + jsonLength));
    const text = Buffer.from(JSON.stringify(meta));
    assert(text.length <= jsonLength);
    new Uint8Array(bytes, 20, jsonLength).fill(32).set(text);
    assert.throws(() => unpack(bytes), /Invalid workshop|Unsupported workshop/);
  };
  damaged(meta => delete meta.buffers[1].byteLength);
  damaged(meta => ext(meta.bufferViews[0]).count = 0);
  damaged(meta => ext(meta.bufferViews[0]).byteLength = 1);
  for (const mode of ['ATTRIBUTES', 'INDICES']) {
    damaged((meta, bin) => {
      const view = meta.bufferViews.find(v => ext(v).mode === mode);
      bin[ext(view).byteOffset] = 0;
    });
  }
}

rejectsMalformed(join(resolve(dir), names[0]));

function read(path) {
  const b = readFileSync(path);
  const data = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
  return {models: unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), data};
}

function compareAttribute(a, b) {
  assert.equal(a.itemSize, b.itemSize);
  assert.equal(a.normalized, b.normalized);
  assert.equal(a.array.constructor, b.array.constructor);
  const bytes = x => Buffer.from(x.array.buffer, x.array.byteOffset, x.array.byteLength);
  assert(bytes(a).equals(bytes(b)), 'attribute bytes changed');
  return a.array.byteLength;
}

function compareGeometry(a, b, signedNormal) {
  assert.deepEqual(Object.keys(a.attributes), Object.keys(b.attributes));
  let bytes = compareAttribute(a.index, b.index);
  for (const name of Object.keys(a.attributes)) {
    const l = a.attributes[name], r = b.attributes[name];
    if (signedNormal && name === 'normal') {
      assert.equal(l.count, r.count);
      for (let i = 0; i < l.array.length; i++)
        assert(Math.round(127 * l.array[i]) === Math.round(127 * r.array[i]));
    } else bytes += compareAttribute(l, r);
  }
  return bytes;
}

let models = 0, enemyParts = 0, bytes = 0, batches = 0;
for (const name of names) {
  const a = read(join(original, name)), b = read(join(resolve(dir), name));
  const enemy = name.startsWith('mourner');
  const signed = !option && !enemy;
  assert.deepEqual(a.data.nodes, b.data.nodes);
  assert.deepEqual(a.data.meshes, b.data.meshes);
  assert.deepEqual(a.data.materials, b.data.materials);
  assert.deepEqual(b.data.extensionsRequired, signed ?
    ['KHR_meshopt_compression', 'KHR_mesh_quantization'] : ['KHR_meshopt_compression']);
  assert.deepEqual(Object.keys(a.models), Object.keys(b.models));
  for (const [id, lhs] of Object.entries(a.models)) {
    const rhs = b.models[id];
    assert.deepEqual(lhs.wicks, rhs.wicks);
    assert.equal(lhs.parts.length, rhs.parts.length);
    for (const [i, p] of lhs.parts.entries()) {
      assert.equal(p.material, rhs.parts[i].material);
      compareGeometry(p.geometry, rhs.parts[i].geometry, signed);
    }
    // As in scene/workshop.js, the transparent hourglass case has a separate
    // draw call. Check its indices and all four shader attributes separately.
    for (const crystal of [false, true]) {
      const subset = model => model.parts.filter(p => (p.material === 'crystal') === crystal);
      if (!subset(lhs).length) continue;
      const render = model => packModel({parts: subset(model)}, enemy);
      const x = render(lhs), y = render(rhs);
      bytes += compareGeometry(x, y, false);
      assert(x.boundingBox.equals(y.boundingBox) && x.boundingSphere.equals(y.boundingSphere));
      x.dispose();
      y.dispose();
      batches++;
    }
    models++;
    if (enemy) enemyParts++;
  }
}
assert.equal(enemyParts, 16);
console.log('PASS', names.length, 'files', models, 'models', enemyParts, 'exact 01 parts',
  batches, 'final geometries', bytes, 'identical final bytes');
