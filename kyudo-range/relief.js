// Small repeatable surface textures built at venue creation, never per frame.
// The colour canvas also feeds Asobiroom's software renderer. Only the WebGL
// material reads the single-channel height map for grazing light.
import { T, pigment, sequence } from './engine.js?v=kyudo20261227';

export function noise(w, h, seed, octaves) {
  const values = new Float32Array(w * h);
  const rand = sequence(seed);
  for (const [nx, ny, strength] of octaves) {
    const grid = new Float32Array(nx * (ny + 1));
    for (let i = 0; i < grid.length; i++) grid[i] = (2 * rand() - 1) * strength;
    for (let y = 0; y < h; y++) {
      const sy = (y * ny) / h;
      const row = Math.floor(sy);
      const fy = sy - row;
      const t = fy * fy * (3 - 2 * fy);
      const a = row * nx,
        b = a + nx;
      for (let x = 0; x < w; x++) {
        const sx = (x * nx) / w;
        const j = Math.floor(sx);
        const k = (j + 1) % nx;
        const fx = sx - j;
        const u = fx * fx * (3 - 2 * fx);
        const upper = grid[a + j] * (1 - u) + grid[a + k] * u;
        const lower = grid[b + j] * (1 - u) + grid[b + k] * u;
        values[y * w + x] += (1 - t) * upper + t * lower;
      }
    }
  }
  return values;
}

export function raisedTexture(w, h, repeat, paint, detail = true) {
  const height = new Uint8ClampedArray(w * h);
  const map = pigment(w, h, (c) => {
    const pixels = c.createImageData(w, h);
    paint(pixels.data, height);
    c.putImageData(pixels, 0, 0);
  });
  const maps = { map };
  if (detail) {
    const bumpMap = new T.DataTexture(new Uint8Array(height.buffer), w, h, T.RedFormat);
    bumpMap.generateMipmaps = true;
    bumpMap.minFilter = T.LinearMipmapLinearFilter;
    bumpMap.magFilter = T.LinearFilter;
    bumpMap.flipY = true;
    bumpMap.needsUpdate = true;
    maps.bumpMap = bumpMap;
  }
  for (const texture of Object.values(maps)) {
    texture.wrapS = T.RepeatWrapping;
    texture.repeat.x = repeat;
    texture.anisotropy = 4;
  }
  return maps;
}
