import { T, Batch, pigment, surface } from './engine.js?v=kyudo20261227';
import { disposeModel } from '../asobi-mesh.js?v=20261220';

// Draw all lane numbers and row headers into one plate. Leave mutable
// station names separate so a new team does not rebuild every label.
export function lettering(c, text, w, h, fg, bg, aspect = w / h) {
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = fg;
  c.lineWidth = 1.5;
  c.strokeRect(4, 4, w - 8, h - 8);
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  // Unstretch the lettering when the atlas is wrapped over a narrow sign.
  const scale = w / h / aspect;
  c.save();
  c.scale(scale, 1);
  c.font = 'bold ' + Math.round(h * (text.length === 1 ? 0.77 : 0.64)) + 'px serif';
  c.fillText(text, (w * 0.5) / scale, h * 0.52, (w * 0.89) / scale);
  c.restore();
}
export function namePlate(text, color = '#fbf6e6', bg = '#203845') {
  return pigment(512, 56, (c, w, h) => lettering(c, text, w, h, color, bg, 3.2 / 0.28));
}
export function printSigns(group, signs) {
  const cols = Math.min(4, signs.length),
    rows = Math.ceil(signs.length / cols);
  const map = pigment(cols * 256, rows * 96, (c) => {
    signs.forEach(([text, width, height, , , , fg = '#ffe69d', bg = '#102d3a'], i) => {
      c.save();
      c.translate((i % cols) * 256, Math.floor(i / cols) * 96);
      lettering(c, text, 256, 96, fg, bg, width / height);
      c.restore();
    });
  });
  const b = new Batch();
  signs.forEach(([, w, h, x, y, z, , , yaw = 0], i) => {
    const g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++)
      uv.setXY(
        j,
        ((i % cols) + 0.012 + uv.getX(j) * 0.976) / cols,
        (rows - 1 - Math.floor(i / cols) + 0.02 + uv.getY(j) * 0.96) / rows,
      );
    b.add(g, 0xffffff, [x, y, z], [0, yaw, 0]);
  });
  map.anisotropy = 4;
  const panel = b.mesh(group, new T.MeshBasicMaterial({ map, toneMapped: false, side: T.DoubleSide }));
  panel.userData.signs = signs;
  return panel;
}
export function stationFrame(group, field, positions) {
  const frame = new T.Group();
  group.add(frame);
  const title = surface(
    group,
    new T.PlaneGeometry(3.2, 0.28),
    new T.MeshBasicMaterial({ map: namePlate(field + ' / 看的') }),
    [0, 2.59, 0.38],
  );
  let labels = '';
  function setPositions(next) {
    const key = next.join('|');
    if (labels === key) return;
    labels = key;
    // Only the frame owns these meshes and the label atlas. The game owns
    // the animated prisms and the team title, which survive a roster change.
    disposeModel(frame);
    const b = new Batch();
    const brass = 0xc7975e,
      cedar = 0x634331,
      ink = 0x102428;
    const span = next.length * 0.5;
    const width = Math.max(2.46, span + 0.46);
    title.scale.x = (width - 0.26) / 3.2;
    b.box(cedar, [0, 0.13, 0], [width + 0.14, 0.12, 1.1]);
    b.box(ink, [0, 1.46, -0.33], [width, 2.54, 0.08]);
    for (const x of [-width / 2, width / 2]) {
      b.box(cedar, [x, 1.45, -0.12], [0.103, 2.7, 0.14]);
      for (const y of [0.22, 2.63]) b.box(brass, [x, y, -0.12], [0.12, 0.067, 0.15]);
      b.box(0x3e3730, [x, -0.023, 0], [0.16, 0.186, 0.75]);
      for (const y of [0.27, 2.67])
        b.lathe(
          brass,
          [x, y, -0.03],
          [
            [0.018, 0],
            [0.022, 0.005],
            [0.014, 0.017],
            [0, 0.018],
          ],
          8,
          [Math.PI / 2, 0, 0],
        );
    }
    b.box(0x2c4549, [0, 2.87, -0.03], [width + 0.24, 0.12, 1.35]);
    b.box(brass, [0, 2.811, 0.622], [width + 0.24, 0.04, 0.067]);
    for (let j = 0; j <= next.length; j++)
      b.box(brass, [j * 0.5 - span / 2, 1.215, 0.141], [0.013, 1.965, 0.025]);
    for (let j = 0; j <= 4; j++) b.box(cedar, [0, 0.236 + 0.49 * j, 0.143], [span + 0.03, 0.019, 0.046]);
    b.mesh(frame, new T.MeshStandardMaterial({ roughness: 0.73 })).name = 'kanteki-frame';
    const signs = next.map((p, i) => [
      i + 1 + ' ' + p,
      0.46,
      0.218,
      (next.length - 1) * 0.25 - i * 0.5,
      2.297,
      0.29,
      '#ffedc5',
      '#1d3a3e',
    ]);
    for (let r = 0; r < 4; r++)
      signs.push([String(r + 1), 0.22, 0.23, -span / 2 - 0.122, 0.48 + r * 0.49, 0.3, '#eee9d8', '#294136']);
    printSigns(frame, signs);
  }
  setPositions(positions);
  title.userData.setPositions = setPositions;
  return title;
}
