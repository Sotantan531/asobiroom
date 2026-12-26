import { Quaternion, Vector3 } from 'three';
import { faces, type Die } from '../game/dice';
import { cap } from '../game/random';
export const recordCount = 16,
  steps = 46,
  sampling = 30;
export const normals = [
  new Vector3(0, 1, 0),
  new Vector3(0, 0, 1),
  new Vector3(1, 0, 0),
  new Vector3(-1, 0, 0),
  new Vector3(0, 0, -1),
  new Vector3(0, -1, 0),
];
const up = new Vector3(0, 1, 0);
const temp = new Vector3(),
  target = new Vector3(),
  end = new Quaternion();
export function readTrajectories(buffer: ArrayBuffer) {
  const raw = new Int16Array(buffer);
  if (raw.length !== recordCount * 10 * steps * 7) throw Error('サイコロのデータを読み込めませんでした');
  return raw;
}
export function alignFace(orientation: Quaternion, die: Die) {
  const face = (faces[die.metal] as readonly number[]).indexOf(die.value);
  if (face < 0) throw Error('Unknown die face');
  temp.copy(up).applyQuaternion(end.copy(orientation).invert());
  const axis = normals.find((v) => v.dot(temp) > 0.999);
  if (!axis) throw Error('Unsettled die');
  return new Quaternion().setFromUnitVectors(normals[face], axis);
}
export function trajectory(raw: Int16Array, seed: number, group: Die[], id: number) {
  const count = group.length;
  const offset =
    ((((count - 1) * count) / 2) * recordCount + count * ((seed >>> 0) % recordCount)) * 7 * steps + id * 7;
  const at = (k: number, p: Vector3, q: Quaternion) => {
    const i = offset + k * 7 * count;
    p.set(raw[i] / 4600, raw[i + 1] / 4600, raw[i + 2] / 4600);
    q.set(raw[i + 3] / 32766, raw[i + 4] / 32766, raw[i + 5] / 32766, raw[i + 6] / 32766).normalize();
  };
  const p = new Vector3(),
    q = new Quaternion();
  at(steps - 1, p, q);
  const shift = alignFace(q, group[id]);
  return (time: number) => {
    const k = cap(time * sampling, 0, steps - 1),
      i = Math.floor(k);
    at(i, p, q);
    if (k > i) {
      at(i + 1, target, end);
      p.lerp(target, k - i);
      q.slerp(end, k - i);
    }
    q.multiply(shift);
    return { p, q };
  };
}
