// The outdoor azuchi is sloped compacted soil. The championship uses a
// straight, framed stack of straw mats. The same surveyed depth locates
// the skewer shadows, visible arrow penetration and backstop raycasts.
import { T, sequence, surface, smooth } from './engine.js?v=kyudo20261227';
import { survey, bankDepth } from './targets.js?v=kyudo20261227';
import { raisedTexture, noise } from './relief.js?v=kyudo20261227';

function finish(arena, soft) {
  const w = soft ? 384 : 768,
    h = soft ? 256 : 512;
  const random = sequence(arena ? 832 : 1287);
  const rough = noise(
    w,
    h,
    637,
    arena
      ? [
          [7, 14, 6],
          [9, 126, 12],
          [19, 279, 16],
        ]
      : [
          [5, 6, 7],
          [26, 20, 7],
          [101, 88, 11],
          [260, 211, 10],
        ],
  );
  return raisedTexture(
    w,
    h,
    arena ? 26 : 12,
    (pixels, height) => {
      for (let y = 0; y < h; y++) {
        const v = y / h;
        // Eaves cast a cool shadow near the top. A damp lower strip
        // darkens the soil just above the timber retaining lip.
        const exposure = arena
          ? 0.92 + 0.08 * Math.sin(Math.PI * v)
          : 0.62 + 0.4 * smooth((v - 0.09) * 1.82) - 0.39 * smooth((v - 0.79) * 5);
        for (let x = 0; x < w; x++) {
          const u = x / w,
            i = y * w + x;
          const grit = (random() - 0.5) * 42;
          let grain = rough[i] + grit;
          if (arena) {
            // Bundle ties cross the straw fibres. The slight irregularity in
            // the horizontal stalks breaks up banding on the approach camera.
            const stalk = Math.sin(v * 970 + Math.sin(u * 12.566 + v * 8) * 1.3);
            const cord = Math.abs(((u * 9 + 0.5) % 1) - 0.5);
            grain += stalk * 16;
            if (cord < 0.024) grain += cord < 0.013 ? -36 : 9;
            if ((v * 4) % 1 < 0.025) grain -= 53;
            if ((u * 2) % 1 < 0.006) grain -= 46;
          } else {
            const trowel = Math.sin(v * 72 + 2.2 * Math.sin(u * Math.PI * 4 - v * 7.7));
            grain += 3.2 * trowel;
            // Small chips and pockets catch the light on the raked face.
            if (random() < 0.021) grain *= 2.5;
          }
          const k = i * 4;
          pixels[k] = exposure * ((arena ? 198 : 164) + grain * 1.12);
          pixels[k + 1] = exposure * ((arena ? 158 : 124) + grain);
          pixels[k + 2] = exposure * ((arena ? 91 : 84) + grain * 0.79);
          pixels[k + 3] = 255;
          height[i] = 128 + grain * 2.05;
        }
      }
    },
    !soft,
  );
}

export function backstop(scene, b, arena, soft) {
  const mode = arena ? 'arena' : 'school';
  const { tilt, ground } = survey(mode);
  const width = arena ? 57 : 26.2;
  const top = arena ? 1.475 : 1.36;
  const bottom = ground - 0.024;
  const center = (top + bottom) / 2;
  const face = new T.PlaneGeometry(width, (top - bottom) / Math.cos(tilt), arena ? 52 : 104, 12);
  const random = sequence(88);
  const positions = face.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setZ(i, (random() - 0.5) * (arena ? 0.004 : 0.009));
  }
  face.computeVertexNormals();
  surface(
    scene,
    face,
    new T.MeshStandardMaterial({
      ...finish(arena, soft),
      bumpScale: arena ? 0.002 : 0.003,
      roughness: 0.98,
    }),
    [0, center, bankDepth(center, mode)],
    [-tilt, 0, 0],
  ).name = arena ? 'straw-weave' : 'azuchi-bank';
  if (arena) return;
  const lip = bankDepth(top, mode);
  b.box(0x684332, [0, top - 0.74, lip - 0.72], [width, 1.48, 1.436]);
  b.box(0x4c3126, [0, top + 0.018, lip - 0.458], [width, 0.042, 0.77]);
  // Retaining timber, swept apron and the occasional clod at the foot.
  b.box(0x60402e, [0, -0.088, -27.838], [width, 0.069, 0.071]);
  b.box(0x986a46, [0, -0.09, -27.922], [width, 0.032, 0.102]);
  for (const x of [-13.08, 13.08])
    b.plate(
      0x634634,
      [x, bottom, -27.85],
      [
        [0, 0],
        [0.93, top - bottom + 0.03],
        [2.34, top - bottom + 0.03],
        [2.34, 0],
      ],
      0.05,
      0.004,
      [0, Math.PI / 2, 0],
    );
  const clod = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 146; i++) {
    const k = 0.009 + random() * 0.021;
    b.add(
      clod,
      i % 3 ? 0x825138 : 0x936a47,
      [(random() - 0.5) * 26, -0.077, -27.896 - random() * 0.07],
      [random(), random(), random()],
      [k, k * 0.65, k * 0.82],
    );
  }
}
