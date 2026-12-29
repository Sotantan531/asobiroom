import { stone } from '../../../sector-01/stone.js';

// Tests use the original garden sculptor directly in Node, so no canvas,
// GLB reader, browser or production network access is required.
const assets = new Map();
export function geometry(key) {
  if (!assets.has(key)) {
    const { vertices, index } = stone(key);
    const positions = new Float32Array(vertices.length / 7 * 3);
    const scale = key.startsWith('small') ? 1 / 0.55 : 1;
    for (let i = 0; i < positions.length; i++)
      positions[i] = vertices[7 * Math.floor(i / 3) + (i % 3)] * scale;
    assets.set(key, { vertices: positions, stride: 3, index });
  }
  return assets.get(key);
}
