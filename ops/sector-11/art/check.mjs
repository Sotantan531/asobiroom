// Verifies the runtime loader, geometry integrity and exact transfer from the
// Sector 01 geometry source. No networking or browser context required.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {stone, statueScale} from '../../../sector-01/stone.js';
import {Box3, Ray, Triangle, Vector3} from '../../../sector-11/engine/three.js';
import {unpack} from '../../../sector-11/art/load.js';

const root = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + sep) :
  new URL('../../../sector-11/art/', import.meta.url);
const files = readdirSync(root).filter(f => f.endsWith('.glb')).sort();
const props = {
  abbey: 'booth hearth cart benchGarden tablelight ladder',
  choir: 'pew altar organ stool',
  crypt: 'tomb pedestal reliquary urn fountain skull bone barrel crate',
  ossuary: 'bones bones2',
  refectory: 'table bed wardrobe plate goblet cauldron ewer porringer trencher dresser ironrail scrolls',
  reredos: 'reredos',
  scriptorium: 'desk chair globe armillary openbook book bookpile quill hourglass',
  vestry: 'chandelier candlestand lantern hanging candle candles waxspill',
  works: 'bell gear pulley link key lever leverbase',
};
for (const [i, suffix] of ['A', 'B', 'C'].entries())
  props['procession' + suffix] = Array.from({length: 6}, (_, j) => 'saint' + (i * 6 + j)).join(' ');
const expected = {mourners: []};
for (let i = 0; i < 4; i++) {
  expected['mourner' + i] = ['head' + i, 'pose' + i];
  expected.mourners.push('smallhead' + i, 'smallpose' + i);
}
for (const [file, ids] of Object.entries(props))
  expected[file] = ids.split(' ').flatMap(id => id === 'waxspill' ? [id] : [id, id + 'Far']);
assert.deepEqual(files, Object.keys(expected).map(s => s + '.glb').sort());
const palette = new Set('marble stone oak wood iron brass steel wax glass crystal velvet paper leather ceramic bone'.split(' '));
const wicks = {chandelier: 16, candlestand: 5, candle: 1, candles: 5, lantern: 1, hanging: 1, tablelight: 3};
const decks = {desk: .80, table: .80, pedestal: .63, altar: 1.18, reliquary: .86};
const tunnel = new Box3(new Vector3(-1.38, 0, -1), new Vector3(1.38, 2.64, 1.49));

function blocked(model, xyz, direction, range) {
  const ray = new Ray(new Vector3(...xyz), new Vector3(...direction));
  const tri = new Triangle(), hit = new Vector3();
  for (const {geometry: g} of model.parts) {
    for (let i = 0; i < g.index.count; i += 3) {
      const idx = g.index.array;
      tri.setFromAttributeAndIndices(g.attributes.position, idx[i], idx[i + 1], idx[i + 2]);
      if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit) && hit.distanceTo(ray.origin) < range)
        return true;
    }
  }
  return false;
}

// Probe actual triangle apertures on both LODs. These are independent of
// gameplay hit boxes. A cap across a hub or grille must not pass as open.
function fit(name, model, bounds) {
  const {min, max} = bounds;
  if (name === 'reredos') {
    assert(min.x >= -3.465 && max.x <= 3.465 && min.z >= -.67 && max.z <= 1.34);
    assert(Math.abs(max.y - 8.1) < .01 && Math.abs(min.y) < .001);
    for (const x of [-1.37, 0, 1.37]) assert(blocked(model, [x, 2.86, 2], [0, 0, -1], 3));
  }
  if (name === 'booth') {
    const clear = z => !blocked(model, [-.5, 1.61, z], [1, 0, 0], 1);
    const samples = Array.from({length: 20}, (_, i) => clear(.04 * i));
    assert(samples.some(Boolean) && samples.some(b => !b));
    assert(blocked(model, [-.5, .93, .31], [1, 0, 0], 1));
    for (const x of [-.72, .72]) {
      assert(!blocked(model, [x, 1.55, 2], [0, 0, -1], 2.8));
      assert(blocked(model, [x, 1.55, 2], [0, 0, -1], 3.4));
    }
  }
  if (name === 'gear') {
    assert(!blocked(model, [0, 0, 1], [0, 0, -1], 2));
    assert(blocked(model, [.76, 0, 1], [0, 0, -1], 2));
    assert(blocked(model, [0, .97, 1], [0, 0, -1], 2));
  }
  if (name === 'tablelight') assert.equal(model.wicks[0][1], .672);
  // A curved toe or hoop tessellated at distance can miss the exact
  // tangent by a few millimetres. Flat decks must fit to within 1 mm.
  if (name === 'chandelier' || name === 'hanging') assert(Math.abs(max.y) < .006 && min.y < -.55);
  if (name === 'bones' || name === 'bones2') {
    assert(Math.abs(min.z) < .001 && max.z <= .53 && max.x <= 1.735 && min.x >= -1.735);
    assert(Math.abs(max.y - 2.93) < .001);
  }
  if (/^saint[0-9]+$/.test(name)) {
    assert(Math.abs(min.y) < .006 && max.y > 1.3 && max.y < 2.2, name + ' contact');
    assert(min.x > -.75 && max.x < .75);
  }
  if (name in decks) assert(Math.abs(max.y - decks[name]) < .001, name + ' surface');
}

const models = new Set();
let total = 0, bytes = 0, portraits = 0, reduced = 0;
for (const file of files) {
  const raw = readFileSync(new URL(file, root));
  const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const pack = unpack(buffer);
  assert(buffer.byteLength <= 25 * 2 ** 20);
  assert.deepEqual(Object.keys(pack).sort(), expected[file.slice(0, -4)].sort());
  bytes += raw.length;
  for (const [name, model] of Object.entries(pack)) {
    assert(!models.has(name), 'duplicate prop ' + name);
    models.add(name);
    assert(model.parts.length > 0);
    const base = name.replace(/Far$/, '');
    const bounds = new Box3();
    const tri = new Triangle();
    assert.equal(model.wicks.length, wicks[base] ?? 0, name);
    if (base !== name) {
      assert.deepEqual(model.wicks, pack[base].wicks, name);
      const count = prop => prop.parts.reduce((n, p) => n + p.geometry.index.count, 0);
      assert(count(model) < count(pack[base]), name);
    }
    for (const {geometry: g, material} of model.parts) {
      const {position, normal, uv, color} = g.attributes;
      const idx = g.index.array;
      assert(palette.has(material), material);
      assert(position.count === normal.count && normal.count === uv.count && uv.count === color.count);
      assert(idx.length > 0 && idx.length % 3 === 0 && idx.every(i => i < position.count));
      total += idx.length / 3;
      if (base !== name || name.startsWith('small')) reduced += idx.length / 3;
      for (let i = 0; i < idx.length; i += 3) {
        tri.setFromAttributeAndIndices(position, idx[i], idx[i + 1], idx[i + 2]);
        assert(tri.getArea() > 5e-12, name);
        if (base === 'reredos') assert(!tunnel.intersectsTriangle(tri), name + ' stair clearance');
      }
      for (const attr of [position, normal, color, uv]) {
        assert(attr.array.every(Number.isFinite), name);
      }
      assert(color.array.every(c => c >= 0 && c <= 1));
      for (let i = 0; i < normal.count; i++) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        assert(Math.abs(length - 1) < .001, name);
      }
      g.computeBoundingSphere();
      assert(g.boundingSphere.radius > 0);
      g.computeBoundingBox();
      bounds.union(g.boundingBox);
      if (/^(small)?(head|pose)[0-3]$/.test(name)) {
        const {vertices, index} = stone(name);
        const scale = name.startsWith('small') ? statueScale : 1;
        assert.equal(material, 'marble');
        assert.equal(model.parts.length, 1);
        assert.equal(model.wicks.length, 0);
        assert.equal(vertices.length, position.count * 7);
        assert.deepEqual(idx, index);
        for (let i = 0; i < position.count; i++) {
          for (let k = 0; k < 3; k++) {
            assert.equal(position.array[i * 3 + k], Math.fround(vertices[i * 7 + k] / scale), name);
            assert.equal(normal.array[i * 3 + k], vertices[i * 7 + 3 + k], name);
          }
        }
        portraits++;
      }
    }
    fit(base, model, bounds);
    for (const w of model.wicks) assert(w.length === 3 && w.every(Number.isFinite));
    for (const part of model.parts) part.geometry.dispose();
  }
}
assert.throws(() => unpack(new ArrayBuffer(28)), /Invalid workshop GLB/);
assert.equal(portraits, 16);
console.log('PASS', files.length, 'packs,', models.size, 'meshes,', total - reduced,
            'near and', reduced, 'far triangles,', portraits, 'exact 01 parts,', bytes, 'bytes');
