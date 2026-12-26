import type { CameraMode } from '../contracts';
import { v, offset, polar, type Point, smooth } from './mesh';

export function islandView(spots: Point[], n: number, mode: CameraMode, aspect: number, time: number) {
  const pos = spots[n] || spots[0];
  if (mode === 'title' || mode === 'map') {
    const beauty = mode === 'title';
    const baseFov = beauty ? 31 : 35;
    const target = v(0, beauty ? 12.74 : 11, beauty ? -9 : -8);
    const elevation = (beauty ? 0.399 : 0.815) + 0.012 * (beauty ? Math.sin(0.17 * time) : 0);
    const yaw = beauty ? 0.168 * Math.sin(0.11 * time) : 0;
    // Moving backwards on tall screens used to put the entire island in
    // the distant haze, outside the water plane. Widen the vertical lens
    // past the cinematic camera radius while preserving horizontal framing.
    const height = Math.max(beauty ? 83 : 98, (beauty ? 124 : 125) / aspect);
    const radius = Math.min(165, height / (2 * Math.tan((baseFov * Math.PI) / 360)));
    const fov = (360 * Math.atan(height / (2 * radius))) / Math.PI;
    return {
      eye: polar(yaw, radius * Math.cos(elevation), radius * Math.sin(elevation)).add(target),
      target,
      fov,
    };
  }
  const event = mode === 'event',
    roll = mode === 'roll';
  let yaw = 0;
  if (n < 9) yaw = -0.465 + 0.4 * smooth(1, 9, n);
  else if (n < 20) yaw = 0.11 * Math.sin(0.33 * n);
  else if (n < 42) yaw = 0.36 - 0.28 * smooth(25, 35, n) - 0.373 * smooth(24, 20, n);
  else if (n < 47) yaw = 0.44 - 0.51 * smooth(42, 47, n);
  else if (n < 56) yaw = -0.08 - 0.28 * smooth(47, 52, n);
  else if (n < 72) yaw = -0.403 + 0.658 * smooth(61, 70, n);
  else yaw = 0.18 - 0.18 * smooth(72, 78, n);
  const rimShot = smooth(70, 73, n) * smooth(76, 73, n);
  yaw += 0.651 * rimShot - 0.898 * smooth(73, 74, n) * smooth(76, 74, n);
  const portrait = smooth(1.24, 0.53, aspect);
  const height = mode === 'goal' ? 4.7 : event ? 3.2 : n === 0 ? 3.65 : 3.3;
  const target = offset(pos, 0, height + 0.303 * rimShot);
  const theta =
    (n < 3 ? -0.026 + 0.103 * n : 0.28) + 0.045 * Math.sin(n * 0.34) + (event ? 0.05 : 0) - 0.035 * portrait;
  const radius = (mode === 'goal' ? 22.8 : event ? 19.35 : roll ? 15.5 : 17.6) * (1 + 0.105 * portrait);
  const rim = smooth(55, 61, n) * smooth(77, 69, n);
  const pitch = theta - 0.138 * rim + 0.486 * rimShot;
  const eye = polar(yaw, radius * Math.cos(pitch), radius * Math.sin(pitch)).add(target);
  return { eye, target, fov: (mode === 'goal' ? 40 : n === 0 ? 42 : 36) + 5 * portrait + 3 * rim };
}
