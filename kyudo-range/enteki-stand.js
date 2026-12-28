// A portable circular straw butt on a folding timber easel. The scoring
// plane is the paper, independent of the cradle, mat and net behind it.
import { T, Batch, TAU, surface, sequence, pigment } from './engine.js?v=kyudo20261229';
import { survey, bankDepth } from './targets.js?v=kyudo20261229';
import { raisedTexture } from './relief.js?v=kyudo20261229';

import { MAT_RADIUS as radius } from './sen.js?v=kyudo20261229';

const field = survey('enteki');
const depth = 0.204;
const z = -field.range;
const normalGap = (z - bankDepth(field.height, 'enteki')) * Math.cos(field.tilt);

function reed(soft) {
  const n = soft ? 384 : 768;
  const random = sequence(777);
  const mats = raisedTexture(n, n, 1, (pixel, height) => {
    for (let y = 0, i = 0; y < n; y++) {
      for (let x = 0; x < n; x++, i++) {
        const u = x / n - 0.5, v = y / n - 0.5;
        const a = Math.atan2(v, u);
        const r = Math.hypot(u, v) * 2;
        // Coiled rushes, bound at intervals by a radial lock stitch.
        const twist = r * 33 + a / TAU + Math.sin(9 * a + 4 * r) * 0.046;
        const lay = twist - Math.floor(twist);
        const cord = Math.abs(Math.sin(24 * a + Math.sin(twist * TAU) * 0.079));
        const stroke = 0.46 * Math.sin(twist * 31.416) + 0.54 * random();
        const fiber = (lay < 0.12 ? -64 : 0) + 29 * stroke + 29 * (random() - 0.5)
          + (cord < 0.05 ? 29 : cord < 0.13 ? -52 : 0);
        const light = 0.83 + Math.min(0.17, Math.max(0, (r - 0.8) * 5)) - Math.max(0, r - 0.949) * 6;
        pixel[i * 4] = (185 + fiber) * light;
        pixel[i * 4 + 1] = (144 + fiber) * light;
        pixel[i * 4 + 2] = (84 + fiber * 0.82) * light;
        pixel[i * 4 + 3] = 255;
        height[i] = 140 + fiber * 1.5;
      }
    }
  }, !soft);
  return new T.MeshStandardMaterial({ ...mats, roughness: 0.96, bumpScale: 0.002 });
}

export function entekiStand(scene, soft) {
  const face = new T.CircleGeometry(radius, 96);
  face.translate(0, 0, -normalGap);
  const center = [0, field.height, z];
  const tilt = [-field.tilt, 0, 0];
  surface(scene, face, reed(soft), center, tilt).name = 'enteki-butt';

  const frame = new Batch();
  const axis = [Math.PI / 2, 0, 0];
  frame.space(center, tilt);
  frame.lathe(0xb98b4f, [0, 0, -normalGap], [
    [0, -depth], [radius - 0.011, -depth], [radius, -depth + 0.011], [radius, 0],
  ], 80, axis);
  for (const d of [0.03, depth - 0.03]) {
    frame.lathe(0x775034, [0, 0, -normalGap - d], [
      [radius, -0.013], [radius + 0.004, -0.011], [radius + 0.004, 0.011], [radius, 0.013],
    ], 72, axis);
  }
  // A pair of cradles below the rolled mat and a brass retaining strap.
  for (const s of [-1, 1]) {
    const foot = (0.068 - field.height + 0.27 * Math.sin(field.tilt)) / Math.cos(field.tilt);
    frame.box(0xa26b38, [s * 0.37, (foot + 0.43) * 0.5, -0.27], [0.081, 0.43 - foot, 0.084]);
    frame.box(0xc3874a, [s * 0.361, -0.571, -0.164], [0.109, 0.054, 0.318], [0, 0, s * 0.57]);
    frame.box(0x865d3c, [s * 0.351, -0.549, -0.038], [0.1, 0.061, 0.04], [0, 0, s * 0.57]);
    frame.box(0x8f7444, [s * 0.383, -0.574, -0.011], [0.058, 0.076, 0.014], [0, 0, s * 0.57]);
    frame.add(new T.CylinderGeometry(0.009, 0.01, 0.012, 8), 0x545351, [s * 0.383, -0.574, -0.003], axis);
  }
  frame.box(0x73422e, [0, -0.695, -0.271], [0.722, 0.066, 0.077]);
  frame.box(0x73422e, [0, 0.28, -0.271], [0.708, 0.066, 0.077]);
  frame.space();
  for (const s of [-1, 1]) {
    frame.box(0x845332, [s * 0.37, 0.041, z - 0.452], [0.102, 0.082, 1.173]);
    frame.box(0x6f4933, [s * 0.37, 0.568, z - 0.662], [0.075, 1.17, 0.072], [0.513, 0, 0]);
    for (const d of [-0.93, 0.04])
      frame.box(0x43483f, [s * 0.37, 0.043, z + d], [0.118, 0.086, 0.077]);
  }
  frame.box(0x906338, [0, 0.066, z - 1], [0.78, 0.107, 0.071]);
  frame.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.82 })).name = 'enteki-stand';

  const shade = pigment(256, 256, (c) => {
    c.translate(128, 170);
    c.scale(100, 100);
    c.shadowColor = '#122f2b82';
    c.shadowBlur = 8;
    c.fillStyle = '#09262859';
    c.beginPath();
    c.ellipse(0.39, 0.31, 0.659, 0.348, 0.32, 0, TAU);
    c.fill();
    for (const s of [-1, 1]) {
      c.fillRect(s * 0.37 - 0.072, -1.05, 0.144, 1.19);
      c.beginPath();
      c.moveTo(s * 0.37 - 0.07, 0);
      c.lineTo(s * 0.37 + 0.07, 0);
      c.lineTo(s * 0.37 + 0.43, 0.31);
      c.lineTo(s * 0.37 + 0.31, 0.31);
      c.fill();
    }
    c.fillRect(-0.41, -1.057, 0.82, 0.138);
  });
  surface(scene, new T.PlaneGeometry(2.56, 2.56),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    [0, 0.002, z - 0.42], [-Math.PI / 2, 0, 0]).name = 'enteki-contact';
}
