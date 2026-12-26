import * as T from 'three';

// Bind a baked visibility field to the same vertices used in the dynamic
// geometry. A changed source mesh is rendered unoccluded until it is rebaked.
export function signature(g: T.BufferGeometry) {
  const xyz = g.getAttribute('position').array;
  let hash = 2166136261;
  for (let i = 0; i < xyz.length; i++) {
    if (!Number.isFinite(xyz[i])) throw new Error('non-finite vertex at ' + i);
    hash = Math.imul(hash ^ Math.round(xyz[i] * 512), 16777619);
  }
  return hash >>> 0;
}
export function applyLight(g: T.BufferGeometry, url: string) {
  const key = signature(g);
  new T.FileLoader().setResponseType('arraybuffer').load(url, (bin) => {
    if (typeof bin === 'string' || bin.byteLength < 5) return;
    const samples = new Uint8Array(bin, 4);
    const colors = g.getAttribute('color');
    if (key !== new DataView(bin).getUint32(0, true) || samples.length !== colors.count) {
      console.warn('Lighting file needs rebaking', url);
      return;
    }
    for (let i = 0; i < samples.length; i++) {
      const occlusion = samples[i] / 255;
      colors.setXYZ(
        i,
        colors.getX(i) * occlusion,
        colors.getY(i) * (occlusion * 0.98 + 0.02),
        colors.getZ(i) * (occlusion * 0.9 + 0.1),
      );
    }
    colors.needsUpdate = true;
  });
}
