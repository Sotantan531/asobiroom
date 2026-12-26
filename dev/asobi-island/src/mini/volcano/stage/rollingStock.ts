import { Batch, Skin, v, axisZ, iron, brass, bronze, medallion } from './models';
import { axisX } from '../../feature/stage/mesh';

export function wagon(tint: number, freight = false) {
  const b = new Batch();
  b.box(v(0, 0.31), 1.76, 0.198, 1.89, 0x70311a, Skin.Deck, 0.045);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const y = 0.534 + j * 0.226,
        z = side * (0.82 + j * 0.061);
      b.box(v(0, y, z), 1.78 + j * 0.113, 0.233, 0.146, tint, Skin.Wood, 0.034);
      b.box(v(z, y), 0.146, 0.233, 1.78 + j * 0.113, tint, Skin.Wood, 0.034);
    }
    for (const j of [0, 1]) {
      const e = side * (0.86 + j * 0.14),
        y = 0.413 + 0.73 * j;
      b.box(v(0, y, e), 1.94 + j * 0.28, 0.132, 0.163, brass, Skin.Steel, 0.034);
      b.box(v(e, y), 0.162, 0.132, 1.94 + j * 0.28, brass, Skin.Steel, 0.034);
    }
    for (const edge of [-1, 1]) {
      b.beam(
        v(side * 0.877, 0.331, edge * 0.873),
        v(side * 0.99, 1.196, edge * 0.989),
        0.166,
        0.16,
        bronze,
        Skin.Steel,
        0.034,
      );
      b.box(v(side * 0.96, 1.069, edge * 0.994), 0.26, 0.241, 0.22, brass, Skin.Steel, 0.047);
      b.ball(v(side * 0.953, 1.073, edge * 1.12), 0.048, 0.047, 0.051, 0xffe078, Skin.Steel, 6, 4);
      const y = 0.234,
        z = edge * 0.615;
      b.rod(v(0.6 * side, y, z), v(0.854 * side, y, z), 0.247, iron, Skin.Steel, 10);
      b.ring(v(0.83 * side, y, z), 0.198, 0.036, bronze, Skin.Steel, 11, axisX, 4);
      b.rod(v(0.854 * side, y, z), v(0.91 * side, y, z), 0.11, copperColor, Skin.Steel, 8);
    }
  }
  b.rod(v(0, 0.72, 1.052), v(0, 0.72, 1.115), 0.296, bronze, Skin.Steel, 17);
  b.ring(v(0, 0.72, 1.13), 0.27, 0.029, brass, Skin.Steel, 14, axisZ, 5);
  medallion(b, v(0, 0.72, 1.17), 0.249);
  if (!freight) {
    b.rod(v(-0.58, 1.13, -0.46), v(0.58, 1.13, -0.46), 0.059, iron, Skin.Steel, 8);
    for (const x of [-0.51, 0.51]) b.rod(v(x, 0.49, -0.79), v(x, 1.13, -0.46), 0.048, iron, Skin.Steel, 8);
  }
  return b;
}
const copperColor = 0xff9d49;
