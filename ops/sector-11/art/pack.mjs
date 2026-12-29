// Offline DEV packer. Run with Node.js 24. The workshop originals remain the
// editable, uncompressed GLBs, including the full precision of computed normals.
import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {MeshoptEncoder as encoder} from './vendor/meshopt_encoder.js';

const original = realpathSync(new URL('../../../sector-11/art/', import.meta.url));
const [output, option, ...etc] = process.argv.slice(2);
assert(output && !output.startsWith('-') && (!option || option === '--lossless') && !etc.length,
  'Usage: node ops/sector-11/art/pack.mjs OUTPUT_DIR [--lossless]');
mkdirSync(resolve(output), {recursive: true});
const target = realpathSync(output);
assert.notEqual(target, original, 'Choose a staging directory outside the original GLB set');
const codec = 'KHR_meshopt_compression';
const align4 = x => (x + 3) & ~3;

function glb(json, bin) {
  const text = Buffer.from(JSON.stringify(json));
  const n = align4(text.length);
  const out = Buffer.alloc(28 + n + bin.length);
  out.write('glTF');
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(n, 12);
  out.write('JSON', 16);
  text.copy(out, 20);
  out.fill(32, 20 + text.length, 20 + n);
  out.writeUInt32LE(bin.length, 20 + n);
  out.write('BIN', 24 + n);
  bin.copy(out, 28 + n);
  return out;
}

// Match the actual vertex attribute sent to WebGL by engine/mason.js.
// VEC3 signed bytes require a fourth byte to align each vertex in glTF.
function signedNormals(input) {
  const src = new Float32Array(input.buffer, input.byteOffset, input.byteLength / 4);
  const dst = new Int8Array(4 * src.length / 3);
  for (let i = 0, k = 0; i < src.length; i += 3, k += 4)
    for (let j = 0; j < 3; j++) dst[k + j] = Math.round(127 * src[i + j]);
  return new Uint8Array(dst.buffer);
}

function encode(raw, compact) {
  assert.equal(raw.readUInt32LE(0), 0x46546c67);
  assert.equal(raw.readUInt32LE(4), 2);
  assert.equal(raw.readUInt32LE(8), raw.length);
  const len = raw.readUInt32LE(12);
  const json = JSON.parse(raw.toString('utf8', 20, 20 + len));
  assert(!json.extensionsUsed && json.buffers.length === 1);
  const normal = new Set();
  for (const mesh of json.meshes) {
    if (compact) assert(!/^(small)?(pose|head)\d+$/.test(mesh.name), mesh.name);
    for (const p of mesh.primitives) normal.add(p.attributes.NORMAL);
  }
  const streams = [];
  let packed = 0, decoded = 0;
  for (const [index, a] of json.accessors.entries()) {
    // The workshop writes one contiguous and unique buffer view per accessor.
    assert.equal(a.bufferView, index);
    const v = json.bufferViews[index];
    assert(v.buffer === 0 && !a.byteOffset && !v.byteStride && !a.sparse && !v.extensions);
    let bytes = new Uint8Array(raw.buffer, raw.byteOffset + 28 + len + v.byteOffset, v.byteLength);
    if (compact && normal.has(index)) {
      assert.equal(a.componentType, 5126);
      assert.equal(a.type, 'VEC3');
      bytes = signedNormals(bytes);
      a.normalized = true;
      a.componentType = 5120;
      v.byteStride = 4;
    }
    const stride = bytes.length / a.count;
    const isIndex = v.target === 34963;
    assert(isIndex ? [2, 4].includes(stride) : [4, 8, 12].includes(stride));
    // INDICES preserves even the starting corner of each triangle. No vertex
    // reordering, triangle rotation, simplification or attribute filter.
    const data = isIndex ? encoder.encodeIndexSequence(bytes, a.count, stride) :
      encoder.encodeVertexBufferLevel(bytes, a.count, stride, 3, 1);
    v.buffer = 1;
    v.byteOffset = decoded;
    v.byteLength = bytes.length;
    v.extensions = {[codec]: {
      buffer: 0, byteOffset: packed, byteLength: data.length,
      byteStride: stride, count: a.count, mode: isIndex ? 'INDICES' : 'ATTRIBUTES',
    }};
    streams.push(data, Buffer.alloc(align4(data.length) - data.length));
    packed += align4(data.length);
    decoded += align4(bytes.length);
  }
  // The second buffer is the virtual uncompressed destination described by
  // KHR_meshopt_compression. There is no external resource nor duplicate BIN.
  json.buffers = [{byteLength: packed}, {
    byteLength: decoded, extensions: {[codec]: {fallback: true}},
  }];
  const used = compact ? [codec, 'KHR_mesh_quantization'] : [codec];
  json.extensionsRequired = used;
  json.extensionsUsed = used;
  return glb(json, Buffer.concat(streams));
}

await encoder.ready;
let size = 0, outSize = 0;
const files = readdirSync(original).filter(name => name.endsWith('.glb')).sort();
assert.equal(files.length, 17);
for (const file of files) {
  const source = readFileSync(join(original, file));
  const packed = encode(source, !option && !file.startsWith('mourner'));
  const path = join(target, file);
  const temporary = path + '.' + process.pid + '.tmp';
  writeFileSync(temporary, packed, {flag: 'wx'});
  renameSync(temporary, path);
  size += source.length;
  outSize += packed.length;
  console.log(file, source.length, packed.length);
}
console.log('GLB bytes', size, 'to', outSize);
