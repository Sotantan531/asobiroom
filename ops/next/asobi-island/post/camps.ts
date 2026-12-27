import * as T from 'three';
import { Clay, Finish as F, TAU, v, offset, radial } from '../world/mesh';
import type { Board } from '../view/board';
import { Kit, hoop, letter, ribbon, group, ivory, gold, honey, wood, navy, red } from './sculpt';
import { counters, ceremony } from './colours';
import { allBooks, districts } from './records';
import { pouch } from './pouch';
import { jst, type District } from './flight.mjs';
import type { Progress } from './postbook.mjs';

// A spit off the harbour, a shelf between the two trails and the north
// shoulder behind the caldera. The mine rails run through the lower gorge.
const addresses = [v(-47.8, 0.2, 18.35), v(15.02, 8.68, 0.281), v(-15.84, 28.92, -41.02)];
const stone = 0x566678;
function gallery(c: Clay, height: number) {
  c.body(
    v(0, height, 0),
    [
      [0, 1.06],
      [0.2, 1.62],
      [0.36, 1.65],
      [0.46, 1.42],
    ],
    wood,
    F.Timber,
    14,
  );
  c.body(
    v(0, height, 0),
    [
      [0.324, 1.678],
      [0.401, 1.681],
    ],
    gold,
    F.Gilt,
    14,
  );
  const rail = [];
  for (let i = 0; i <= 12; i++) {
    const base = radial(v(0, height, 0), (i * TAU) / 12, 1.39, 0.42);
    const top = offset(base, 0, 0.68, 0);
    rail.push(top);
    if (i < 12) c.post(base, top, 0.053, navy, F.Timber, 6);
  }
  c.pipe(rail, 0.077, gold, F.Gilt, 6);
}
function lighthouse(c: Clay) {
  c.body(
    v(),
    [
      [0, 1.49],
      [0.22, 1.46],
      [0.63, 1.22],
      [6.4, 0.894],
    ],
    ivory,
    F.Limestone,
    16,
  );
  const shell = (h: number) => 1.22 - ((h - 0.63) * 0.326) / 5.77;
  for (const h of [1.31, 3.58]) {
    c.body(
      v(0, h, 0),
      [
        [0, shell(h) + 0.023],
        [1.09, shell(h + 1.09) + 0.023],
      ],
      red,
      F.Canvas,
      16,
    );
  }
  for (let i = 0; i < 5; i++) {
    const r = shell(0.92 + i * 1.143) + 0.053;
    const p = v(0.06, 0.92 + i * 1.143, r);
    c.oval(p, 0.204, 0.261, 0.083, navy);
    hoop(c, offset(p, 0, 0, 0.047), 0.195, 0.034, gold, 12);
  }
  gallery(c, 6.05);
  for (let n = 0; n < 8; n++) {
    const p = radial(v(0, 6.402, 0), (TAU * n) / 8, 0.782);
    c.post(p, offset(p, 0, 2.05), 0.069, navy);
  }
  c.body(
    v(0, 8.077, 0),
    [
      [0, 1.033],
      [0.134, 1.028],
      [0.672, 0.272],
      [0.802, 0.041],
    ],
    red,
    F.Canvas,
    14,
  );
  c.post(v(0, 8.75), v(0, 9.59), 0.07, gold);
}
function breakwater(c: Clay) {
  for (let i = 0; i < 11; i++) {
    const p = radial(v(), (i * TAU) / 11, 1.76 + 0.15 * Math.sin(6.7 * i), -0.25);
    c.oval(
      p,
      0.566 + 0.223 * Math.cos(i * 2.73),
      0.481 + 0.14 * Math.sin(i * 1.27),
      0.562,
      i % 2 ? 0x6e7786 : 0x9b9281,
      F.Granite,
      8,
      4,
    );
  }
  // Stairs from the tide line to a small weatherproof door.
  c.place(v(), -0.82, 1, () => {
    c.block(v(0, 0.951, 1.202), 0.798, 1.341, 0.249, navy, F.Plain, 0.095);
    c.block(v(0, 0.929, 1.264), 0.652, 1.243, 0.245, wood, F.Plank, 0.06);
    for (const h of [0.487, 1.336]) c.block(v(0, h, 1.391), 0.648, 0.063, 0.043, honey);
    c.oval(v(0.174, 0.964, 1.428), 0.061, 0.061, 0.055, gold, F.Gilt, 8, 4);
    for (let i = 0; i < 4; i++) {
      c.block(v(0, 0.246 - i * 0.105, 1.54 + 0.262 * i), 1.18, 0.182, 0.315, 0xae9981, F.Granite, 0.075);
    }
    for (const s of [-1, 1]) {
      for (const z of [1.56, 2.36]) {
        const p = v(s * 0.531, 0.236 - (z - 1.56) * 0.367, z);
        c.post(p, offset(p, 0, 0.552), 0.041, navy);
        c.oval(offset(p, 0, 0.573), 0.057, 0.058, 0.059, gold, F.Gilt, 7, 4);
      }
      c.post(v(s * 0.531, 0.81, 1.535), v(s * 0.531, 0.512, 2.39), 0.029, gold);
    }
  });
}
function mill(c: Clay) {
  c.body(
    v(),
    [
      [0, 1.24],
      [0.65, 1.33],
      [5.8, 0.753],
    ],
    wood,
    F.Timber,
    12,
  );
  for (let i = 0; i < 7; i++) {
    const h = 0.72 + i * 0.811,
      r = 1.33 - 0.09 * i;
    c.body(
      v(0, h, 0),
      [
        [0, r],
        [0.112, r],
        [0.19, r - 0.061],
      ],
      i % 2 ? gold : 0x12746f,
      F.Gilt,
      12,
    );
  }
  gallery(c, 3.37);
  c.body(
    v(0, 5.62, 0),
    [
      [0, 1.497],
      [0.177, 1.465],
      [1.42, 0.199],
    ],
    0x24714b,
    F.Thatch,
    15,
  );
  c.body(
    v(0, 6.18, 0),
    [
      [0, 1.239],
      [1.33, 0.05],
    ],
    0x7fba43,
    F.Leaf,
    15,
  );
  c.post(v(0, 5.55), v(0, 5.55, 1.621), 0.158, navy);
  c.post(v(0, 7.35), v(0, 8.52), 0.063, wood);
}
function observatory(c: Clay) {
  c.body(
    v(),
    [
      [0, 1.47],
      [0.55, 1.44],
      [0.79, 0.941],
      [5.09, 0.765],
      [5.612, 1.231],
    ],
    stone,
    F.Basalt,
    12,
  );
  for (let s = 0; s < 8; s++) {
    const p = radial(v(), (s * TAU) / 8, 1.32, 0.55);
    c.post(p, radial(v(), (s * TAU) / 8, 0.934, 5.63), 0.103, s % 2 ? wood : honey);
  }
  gallery(c, 5.4);
  for (const s of [-1, 1])
    c.pipe(
      [v(1.12 * s, 5.8, 0), v(1.354 * s, 7.65, 0), v(0.62 * s, 8.71, 0)],
      [0.212, 0.144, 0.069],
      gold,
      F.Gilt,
      8,
    );
  c.post(v(0, 7.07), v(0, 9.45), 0.076, navy);
}

// Also used as the miniature model on each counter. No geometry is rebuilt
// when a rotor starts, a flag is earned or the festival lights are turned on.
export function beacon(kit: Kit, owner: T.Group, id: District, full = true) {
  const root = group(owner, counters[id].device);
  const H = [7.28, 5.55, 7.17][id];
  const col = counters[id].cloth;
  kit.sculpt(root, 'Station', (c) => {
    c.body(
      v(),
      [
        [-(full ? 13 : 0.22), 1.71],
        [-0.2, 1.72],
        [0.118, 1.62],
      ],
      stone,
      F.Basalt,
      13,
    );
    [lighthouse, mill, observatory][id](c);
    if (full && id === 0) breakwater(c);
  });
  const flag = kit.sculpt(
    root,
    'Mail pennant',
    (c) => {
      const y = H + 2.22;
      if (id === 1) c.post(v(0, H + 1.32), v(0, y + 0.46), 0.048, wood);
      c.sheet(
        v(0, y + 0.09),
        v(0, y - 0.799),
        v(1.51, y - 0.603, 0.152),
        v(1.371, y + 0.216, 0.098),
        red,
        F.Canvas,
      );
      c.badge(v(0.617, y - 0.239, 0.12), 0.32, 0.043, ivory, 4);
    },
    kit.foil,
  );
  const turn = group(root, 'Fresnel glass, seed wheel or celestial dial', 0, H, id === 1 ? 1.62 : 0);
  kit.sculpt(
    turn,
    'Driven mechanism',
    (c) => {
      if (id === 0) {
        c.body(
          v(),
          [
            [-0.822, 0.727],
            [-0.65, 0.712],
            [0.638, 0.669],
            [0.805, 0.704],
          ],
          0x028799,
          F.Gilt,
          14,
        );
        for (const side of [-1, 1]) hoop(c, v(0, 0, 0.64 * side), 0.49, 0.053, gold, 17);
      } else if (id === 1) {
        for (let k = 0; k < 5; k++) {
          const m = new T.Matrix4().makeRotationZ((k * TAU) / 5);
          c.at(m, () => {
            c.beam(v(), v(0, 2.692, 0), 0.081, 0.096, gold);
            c.sheet(
              v(0, 0.45),
              v(0.87, 0.823),
              v(0.66, 2.594),
              v(0, 2.65),
              k === 0 ? 0xffae2a : 0x5ebd93,
              F.Canvas,
            );
            c.beam(v(0, 2.067, 0.02), v(0.698, 2.009, 0.052), 0.093, 0.048, ivory);
          });
        }
        c.oval(v(0, 0, 0.07), 0.424, 0.424, 0.281, red);
      } else {
        for (let k = 0; k < 3; k++) {
          const m = new T.Matrix4().makeRotationY((k * TAU) / 3).multiply(new T.Matrix4().makeRotationZ(0.47));
          c.at(m, () => {
            hoop(c, v(), 1.09 + k * 0.103, 0.049, gold);
            c.oval(v(1.09 + k * 0.103, 0), 0.171, 0.171, 0.171, k === 2 ? ivory : col);
          });
        }
        c.oval(v(), 0.724, 0.724, 0.724, 0x3758ad, F.Gilt, 13, 7);
      }
    },
    kit.foil,
  );
  const lamp = kit.sculpt(
    turn,
    'Signal',
    (c) => {
      if (id === 0) for (const s of [-1, 1]) c.oval(v(0, 0, 0.694 * s), 0.444, 0.444, 0.074, 0xffee99);
      if (id === 1) c.badge(v(0, 0, 0.359), 0.365, 0.048, ivory);
      if (id === 2) for (const s of [-1, 1]) c.badge(v(0, 0, 0.699 * s), 0.671, 0.081 * s, 0xfffc9a, 7);
    },
    kit.lamp,
  );
  const flags = kit.sculpt(
    root,
    'Signed by the crew',
    (c) => {
      for (const s of [-1, 1]) {
        c.post(v(0, 1, 0), v(s * 3.52, H * 0.456, 0.21), 0.07, wood);
        ribbon(c, v(0, H - 0.821, 0), v(s * 3.523, H * 0.456, 0.24), 0.611, 6, [ivory, col, red, gold]);
      }
    },
    kit.foil,
  );
  const mail = kit.sculpt(
    root,
    'Letter of the day',
    (c) => {
      letter(c, v(), 1.31, red);
      for (const s of [-1, 1]) {
        c.sheet(
          v(s * 0.63, 0.27),
          v(s * 0.63, -0.21),
          v(s * 1.179, 0.027, 0.09),
          v(s * 1.378, 0.517, 0.141),
          gold,
          F.Gilt,
        );
        c.badge(v(s * 0.942, 0.113, 0.118), 0.102, 0.022, ivory, 4);
      }
    },
    kit.foil,
  );
  const restored = kit.sculpt(
    root,
    'Island colours',
    (c) => {
      for (const side of [-1, 1]) {
        const a = v(0.053 * side, H + 1.799, 0.02);
        const b = offset(a, 1.921 * side, 0.689, 0);
        c.post(a, b, 0.043, honey);
        c.sheet(
          a,
          b,
          offset(b, -0.336 * side, -1.188, 0.087),
          offset(a, 0.093 * side, -0.637, 0.021),
          col,
          F.Canvas,
        );
        c.badge(offset(a, 0.841 * side, -0.114, 0.093), 0.276, 0.043, ivory, 4);
      }
    },
    kit.foil,
  );
  return {
    root,
    animate(t: number, p: Progress, walk = 0) {
      root.visible = !!p.level || !full || walk >= 3;
      restored.visible = walk === 9;
      flag.visible = p.level >= 3 && walk !== 9;
      flags.visible = p.joint > 0;
      lamp.visible = p.level >= 2;
      const spin = p.level >= 2 ? t * (id === 1 ? -0.573 : 0.85) : 0.127;
      turn.rotation[id === 1 ? 'z' : 'y'] = spin;
      flag.rotation.y = Math.sin(t * 1.97 + id) * 0.186;
      mail.visible = p.posted;
      if (mail.visible) {
        mail.position.set(0.18 * Math.sin(0.6 * t), H + 3.844 + 0.16 * Math.sin(1.22 * t), 0.23);
        mail.rotation.z = 0.083 * Math.cos(t + id);
      }
    },
  };
}

export class Camps {
  private kit = new Kit();
  private day = jst();
  private books = allBooks();
  private walks = districts.map((id) => pouch.list(id).filter(Boolean).length);
  private stations = districts.map((id) => {
    const site = beacon(this.kit, this.kit.root, id);
    site.root.position.copy(addresses[id]);
    return site;
  });
  private lanterns = districts.map((id) => {
    const group = this.kit.sculpt(
      this.kit.root,
      'Floating lanterns',
      (c) => {
        for (let i = 0; i < 7; i++) {
          const p = v(Math.sin(i * 4.1) * 3.48, 10.54 + ((i * 3.173) % 5.711), Math.cos(i * 2.45) * 2.147);
          c.oval(p, 0.26, 0.4, 0.26, i % 2 ? ivory : 0xffb72a, F.Canvas, 7, 4);
          c.post(offset(p, 0, -0.34), offset(p, 0, -0.55), 0.07, red);
        }
      },
      this.kit.lamp,
    );
    group.position.copy(addresses[id]);
    return group;
  });
  constructor(private board: Board) {
    this.hide();
    board.scene.add(this.kit.root);
  }
  refresh(books = allBooks()) {
    this.day = jst();
    this.books = books;
    this.walks = districts.map((id) => pouch.list(id).filter(Boolean).length);
  }
  scene(now: number, motion: boolean, close = false) {
    if (this.day !== jst()) this.refresh();
    const t = motion ? now : 0;
    const party = ceremony(this.books);
    this.kit.root.visible = true;
    for (const id of districts) {
      const p = this.books[id],
        station = this.stations[id],
        lights = this.lanterns[id];
      station.animate(t, p, this.walks[id]);
      // Competing players always have a clear view of the action. Decorations
      // stay on the distant horizon when the turn camera approaches a site.
      if (close && this.board.camera.position.distanceTo(addresses[id]) < 37) station.root.visible = false;
      lights.visible = station.root.visible && (p.level === 4 || party);
      lights.position.y = addresses[id].y + 0.66 * Math.sin(t * 0.88 + id);
    }
  }
  hide() {
    this.kit.root.visible = false;
  }
  lookAt(id: District, point: T.Vector3) {
    return point.copy(addresses[id]);
  }
  dispose() {
    this.kit.dispose();
  }
}
