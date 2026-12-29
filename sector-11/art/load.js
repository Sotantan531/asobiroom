// Reader for the workshop's rigid GLB packs. All node/mesh transforms are
// baked. A node can share one palette material with many other props.
// Reject unsupported files instead of silently dropping transforms or UVs.
import * as THREE from '../engine/three.js';
import {codec, decode} from './meshopt.js';

// Project an SNORM8 normal back to the unit sphere *inside* its quantization
// cell. Renormalizing without the bound can change a byte on re-upload.
// The fallback meets the sphere along the diagonal toward the cell corner.
function normals(src) {
  const result = new Float32Array(src.length * 3 / 4);
  for (let i = 0, j = 0; i < src.length; i += 4) {
    const x = src[i], y = src[i + 1], z = src[i + 2];
    const n = x * x + y * y + z * z;
    const scale = 1 / Math.sqrt(n);
    const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z);
    if (Math.max(a, b, c) * Math.abs(127 * scale - 1) < .49998) {
      result[j++] = x * scale;
      result[j++] = y * scale;
      result[j++] = z * scale;
    } else {
      const d = 127 * 127 - n, sum = a + b + c;
      const axes = (x !== 0) + (y !== 0) + (z !== 0);
      const shift = d / (sum + Math.sqrt(sum * sum + axes * d));
      if (!(Math.abs(shift) < .501)) throw Error('Invalid workshop normal');
      const t = Math.max(-.49998, Math.min(.49998, shift));
      result[j++] = (x + Math.sign(x) * t) / 127;
      result[j++] = (y + Math.sign(y) * t) / 127;
      result[j++] = (z + Math.sign(z) * t) / 127;
    }
  }
  return result;
}

// Sector 01's marble projection. The source exporter evaluates in float32
// and the scene applies its UV scale in float64 before storing float32.
// Match both rounding steps so the uploaded bytes remain identical.
function gardenUV(pos){
  const uv=new Float32Array(2*pos.length/3),f=Math.fround;
  const u=f(.417),v=f(.327),s=f(.968),k=1/1.23;
  for(let i=0,j=0;i<pos.length;i+=3){
    uv[j++]=f(f(pos[i]+f(u*pos[i+2]))*s)*k;
    uv[j++]=f(f(pos[i+1]+f(v*pos[i+2]))*s)*k;
  }
  return uv;
}

export function unpack(bytes, kit=false) {
  const header = new DataView(bytes);
  const u32 = i => header.getUint32(i, true);
  if (u32(0) !== 0x46546c67 || u32(4) !== 2 || u32(8) !== bytes.byteLength ||
      u32(16) !== 0x4e4f534a) throw Error('Invalid workshop GLB');
  const length = u32(12), start = length + 28;
  if (u32(start - 4) !== 0x004e4942 || u32(start - 8) + start !== bytes.byteLength)
    throw Error('Missing workshop binary chunk');
  const data = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  const bin = new Uint8Array(bytes, start);
  const packed = data.extensionsRequired?.includes(codec);
  const quantized = data.extensionsRequired?.includes('KHR_mesh_quantization');
  const dest = data.buffers[packed ? 1 : 0];
  if (data.buffers.length !== (packed ? 2 : 1) || data.buffers[0].byteLength !== bin.length ||
      !Number.isSafeInteger(dest?.byteLength) || dest.byteLength < 1 || dest.byteLength > 25 * 2 ** 20 ||
      (packed && dest.extensions?.[codec]?.fallback !== true) || (quantized && !packed))
    throw Error('Invalid workshop destination');
  let remaining = dest.byteLength;
  const array = (i, type, Ctor, kind, width) => {
    const a = data.accessors[i];
    const view = data.bufferViews[a.bufferView];
    const n = a.count * width, stride = width * Ctor.BYTES_PER_ELEMENT;
    const offset = view.byteOffset ?? 0;
    if (a.type !== type || a.componentType !== kind || view.buffer !== (packed ? 1 : 0) ||
        (view.byteStride && view.byteStride !== stride) || !Number.isSafeInteger(a.count) ||
        !Number.isSafeInteger(offset) || offset < 0 || offset + view.byteLength > dest.byteLength ||
        ((kind === 5120 || kind === 5121) && !a.normalized) || (kind === 5120 && view.byteStride !== 4) ||
        view.byteLength !== a.count * stride || a.byteOffset || a.sparse || n <= 0)
      throw Error('Unsupported workshop accessor');
    if (packed) {
      remaining -= view.byteLength;
      if (remaining < 0 || !view.extensions?.[codec]) throw Error('Invalid workshop view');
      return new Ctor(decode(bin, view.extensions[codec], a.count, stride, type === 'SCALAR'));
    }
    return new Ctor(bytes, start + offset, n);
  };
  const models = Object.create(null);
  for (const node of data.nodes) {
    if (node.matrix || node.scale || node.rotation || node.translation || models[node.name])
      throw Error('Expected named meshes in local space');
    const mesh = data.meshes[node.mesh];
    const parts = mesh.primitives.map(p => {
      const a = p.attributes, g = new THREE.BufferGeometry();
      g.name = mesh.name;
      const indices = data.accessors[p.indices].componentType === 5123 ?
        array(p.indices, 'SCALAR', Uint16Array, 5123, 1) :
        array(p.indices, 'SCALAR', Uint32Array, 5125, 1);
      g.setIndex(new THREE.BufferAttribute(indices, 1));
      if(kit){
        // The compact kit has already been transformed into the renderer's
        // palette, normal bytes and UV scale. Hold only one copy of each.
        if(!quantized||a._FINISH==null)throw Error('Missing compact mesh data');
        const pos=array(a.POSITION,'VEC3',Float32Array,5126,3);
        const raw=array(a.NORMAL,'VEC3',Int8Array,5120,4);
        const garden=node.extras?.garden===true;
        if(garden&&!/^(small)?(pose|head)[0-3]$/.test(node.name))throw Error('Invalid carving');
        const uv=garden?gardenUV(pos):array(a.TEXCOORD_0,'VEC2',Float32Array,5126,2);
        const surface=array(a._FINISH,'VEC4',Uint8Array,5121,4);
        const n=pos.length/3;
        if(raw.length!==4*n||surface.length!==4*n||uv.length!==2*n)throw Error('Invalid compact vertex count');
        const normal=new Int8Array(n*3);
        for(let i=0,j=0;i<raw.length;i+=4){
          normal[j++]=raw[i];normal[j++]=raw[i+1];normal[j++]=raw[i+2];
        }
        const ranges=node.extras?.closed;
        if(ranges){
          if(garden||!Array.isArray(ranges)||ranges.length%2!==0||
              ranges.some((v,i)=>!Number.isInteger(v)||v<0||v>indices.length/3||(i&&v<=ranges[i-1])))
            throw Error('Invalid enclosed surface ranges');
          g.userData.closed=ranges;
        }
        g.setAttribute('position',new THREE.BufferAttribute(pos,3));
        g.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
        g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
        g.setAttribute('finish',new THREE.BufferAttribute(surface,4,true));
        g.computeBoundingBox();
        g.computeBoundingSphere();
        return {geometry:g};
      }
      for (const [key, semantic, size] of [
        ['position', 'POSITION', 3], ['normal', 'NORMAL', 3], ['uv', 'TEXCOORD_0', 2],
      ]) {
        const attr = quantized && semantic === 'NORMAL' ?
          normals(array(a.NORMAL, 'VEC3', Int8Array, 5120, 4)) :
          array(a[semantic], 'VEC' + size, Float32Array, 5126, size);
        g.setAttribute(key, new THREE.BufferAttribute(attr, size));
      }
      // Expand linear UNORM bytes into RGB like the architecture stream.
      // Allows merging instances without an extra alpha shader variant.
      const rgba = array(a.COLOR_0, 'VEC4', Uint8Array, 5121, 4);
      const color = new Float32Array(3 * (rgba.length / 4));
      for (let i = 0, j = 0; i < rgba.length; i += 4) {
        color[j++] = rgba[i] / 255;
        color[j++] = rgba[i + 1] / 255;
        color[j++] = rgba[i + 2] / 255;
      }
      g.setAttribute('color', new THREE.BufferAttribute(color, 3));
      return {geometry: g, material: data.materials[p.material].name};
    });
    models[node.name] = {parts, wicks: node.extras?.wicks ?? []};
    if(kit&&node.extras?.carved)models[node.name].carved=true;
  }
  return models;
}

export async function loadPack(name, signal) {
  const kit=/^handheld\/(cloister|furnishings|carvings[01])$/.test(name);
  if (!kit&&!/^[a-zA-Z0-9]+$/.test(name)) throw Error('Invalid workshop pack');
  const res = await fetch(new URL('./' + name + '.glb', import.meta.url), {signal});
  if (!res.ok) throw Error(name + '.glb (' + res.status + ')');
  const bytes = await res.arrayBuffer();
  if (signal?.aborted) throw signal.reason;
  return unpack(bytes,kit);
}
