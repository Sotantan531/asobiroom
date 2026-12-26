import type { BufferGeometry } from 'three';
import { Surface } from './geometry';
import { sculptHead } from './face';
import { hairstyle } from './hair';
import { costume } from './costume';
import { limbs } from './limbs';

/** Shared bind-space geometry for rendering and the offline light baker. */
export function makeBody(id: number, detail: boolean) {
  const surface = new Surface(detail);
  sculptHead(surface, id);
  hairstyle(surface, id);
  costume(surface, id);
  limbs(surface, id);
  return surface.finishGeometry();
}

/** Changes to rest positions invalidate previous bakes even if the vertex count is unchanged. */
export function reliefName(id: number, detail: boolean, geometry: BufferGeometry) {
  const p = geometry.getAttribute('position').array;
  let version = Number(detail);
  for (let i = 0; i < p.length; i++) version = Math.imul(version ^ ((p[i] * 100000) | 0), 16777619);
  return 'relief-' + id + '-' + (version >>> 0).toString(36) + '.bin';
}
