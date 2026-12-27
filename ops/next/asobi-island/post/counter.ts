import * as T from 'three';
import type { Board } from '../view/board';
import { Clay, Finish as F, v, offset, clamp } from '../world/mesh';
import {
  Kit,
  group,
  hoop,
  letter,
  ribbon,
  ivory,
  wood,
  honey,
  gold,
  navy,
  red,
  white,
  frameOf,
} from './sculpt';
import { beacon } from './camps';
import { resident } from './residents';
import type { District } from './flight.mjs';
import type { Progress } from './postbook.mjs';
import { counters } from './colours';

function mailbox(c: Clay) {
  c.place(v(-1.09, 0, 0.28), 0.31, 0.8, () => {
    c.body(
      v(),
      [
        [0, 0.366],
        [0.113, 0.357],
        [0.203, 0.234],
        [0.329, 0.217],
        [0.42, 0.062],
      ],
      navy,
      F.Gilt,
      18,
    );
    c.body(
      v(),
      [
        [0.17, 0.19],
        [0.44, 0.186],
        [0.486, 0.241],
        [1.28, 0.241],
        [1.31, 0.297],
        [1.43, 0.294],
        [1.52, 0.261],
        [1.563, 0.19],
        [1.579, 0.055],
      ],
      red,
      F.Canvas,
      20,
    );
    for (const y of [0.48, 1.32])
      c.body(
        v(0, y),
        [
          [0, 0.275],
          [0.042, 0.284],
          [0.067, 0.281],
        ],
        gold,
        F.Gilt,
        18,
      );
    c.block(v(0, 1.17, 0.226), 0.33, 0.114, 0.083, navy, F.Plain, 0.09);
    c.block(v(0, 1.25, 0.218), 0.382, 0.049, 0.161, gold, F.Gilt, 0.16);
    c.block(v(0, 0.87, 0.214), 0.284, 0.347, 0.068, 0xad241b, F.Plain, 0.08);
    letter(c, v(0, 0.878, 0.259), 0.208);
    c.post(v(0, 1.549), v(0, 1.639), 0.054, honey);
    c.oval(v(0, 1.64), 0.078, 0.068, 0.078, gold, F.Gilt, 13, 6);
    c.post(v(-0.252, 1.034, 0), v(-0.3, 1.918, 0), 0.033, honey);
    c.sheet(v(-0.301, 1.91), v(-0.276, 1.66), v(-0.624, 1.643, 0.019), v(-0.655, 1.893, 0.026), red, F.Canvas);
    c.badge(v(-0.472, 1.78, 0.025), 0.087, 0.018, white);
  });
}
function dock(c: Clay) {
  const r = 2.08;
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.32;
    const len = Math.sqrt(r * r - x * x) * 2;
    c.block(v(x, -0.071, 0), 0.311, 0.142, len, i % 2 ? 0xb16532 : 0xc47a3e, F.Plank, 0.04);
    for (const side of [-1, 1])
      c.post(v(x, -0.01, side * 0.425 * len), v(x, 0.005, side * 0.425 * len), 0.017, wood, F.Gilt, 6);
  }
  c.body(
    v(),
    [
      [-0.66, 1.44],
      [-0.43, 1.917],
      [-0.291, 1.962],
      [-0.113, 1.94],
    ],
    wood,
    F.Timber,
    23,
  );
  c.body(
    v(),
    [
      [-0.31, 1.981],
      [-0.223, 1.973],
    ],
    honey,
    F.Gilt,
    23,
  );
  for (const side of [-1, 1]) {
    const a = v(1.666 * side, -1.45, -0.43),
      top = v(1.666 * side, 0.447, -0.43);
    c.post(a, top, 0.13, wood, F.Timber, 11);
    c.post(top, offset(top, 0, 0.016), 0.109, honey, F.Timber, 10);
    for (let j = 0; j < 3; j++) {
      const p = offset(top, 0, -0.136 + 0.035 * j);
      c.post(p, offset(p, 0, 0.026), 0.152, ivory, F.Cord, 10);
    }
    c.pipe(
      [offset(top, 0, -0.131), v(1.27 * side, 0.151, -1.049), v(0.61 * side, 0.112, -1.53), v(0, 0.17, -1.62)],
      0.041,
      ivory,
      F.Cord,
      6,
    );
  }
}
function trophies(c: Clay) {
  c.place(v(1.074, 0, 0.39), -0.204, 0.858, () => {
    c.block(v(0, 0.258), 0.76, 0.516, 0.669, wood, F.Timber, 0.043);
    for (const s of [-1, 1]) {
      c.block(v(s * 0.311, 0.271, 0.34), 0.084, 0.544, 0.044, honey, F.Timber, 0.09);
      c.oval(v(s * 0.311, 0.398, 0.369), 0.026, 0.029, 0.014, gold);
    }
    c.block(v(0, 0.548), 0.803, 0.103, 0.704, 0xc77b3f, F.Timber, 0.067);
    c.block(v(0, 0.261, 0.353), 0.39, 0.256, 0.047, ivory, F.Plain, 0.17);
    hoop(c, v(0, 0.262, 0.381), 0.105, 0.014, red, 14);
    c.badge(v(0, 0.262, 0.382), 0.083, 0.011, red, 4);
  });
}
function garland(c: Clay, id: District) {
  const col = counters[id].cloth;
  const top = v(-1.477, 2.451, -0.387),
    hitch = v(1.377, 2.323, -0.661);
  for (const p of [top, hitch]) {
    c.post(v(p.x, -0.22, p.z), p, 0.032, wood, F.Timber);
    c.oval(p, 0.073, 0.082, 0.073, gold);
  }
  ribbon(c, top, hitch, 0.236, 11, [col, white, gold, col, red]);
}
// A local offset over each tile keeps programme changes, token locations and
// the board camera untouched. The postcard renderer uses this same view.
export class Counter {
  private readonly kit = new Kit();
  private readonly camera = new T.PerspectiveCamera(32, 1, 0.07, 550);
  private readonly stage = group(this.kit.root, 'Air mail counter');
  private readonly hero = group(this.stage, 'Resident');
  private readonly model = group(this.stage, 'Miniature', 1.074, 0.54, 0.39);
  private readonly flags = group(this.stage, 'Festival');
  private display: ReturnType<typeof beacon>;
  private wave: ReturnType<typeof resident>;
  private last = -1;
  private greeted = 0;
  private target = v();
  private light = new T.DirectionalLight(0xffefd4, 1.452);
  constructor(
    private board: Board,
    private id: District,
  ) {
    this.kit.sculpt(this.stage, 'Bollards and wharf', (c) => dock(c));
    this.kit.sculpt(
      this.stage,
      'Brass mailbox and model crate',
      (c) => {
        mailbox(c);
        trophies(c);
      },
      this.kit.foil,
    );
    const shadow = this.kit.own(
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false, vertexColors: true }),
    );
    this.kit.sculpt(
      this.stage,
      'Contact shadows',
      (c) => {
        for (const [x, z, w, d] of [
          [0, 0.134, 0.584, 0.34],
          [-1.104, 0.31, 0.314, 0.276],
          [1.1, 0.462, 0.454, 0.4],
        ])
          c.oval(v(x, 0.015, z), w, 0.008, d, 0x421427, F.Plain, 16, 4);
      },
      shadow,
    );
    this.model.scale.setScalar(0.102);
    this.model.rotation.y = -0.336;
    this.display = beacon(this.kit, this.model, id, false);
    this.wave = resident(this.kit, this.hero, id);
    this.kit.sculpt(this.flags, 'Decorations', (c) => garland(c, id), this.kit.foil);
    this.light.position.set(-2, 2.84, 4.55);
    this.stage.add(this.light, this.light.target);
    this.board.scene.add(this.kit.root);
  }
  greet() {
    this.greeted = -1;
  }
  hide() {
    this.kit.root.visible = false;
  }
  glance = 0;
  paint(
    dt: number,
    time: number,
    p: Progress,
    panel: HTMLElement,
    motion: boolean,
    evening: boolean,
    walk: number,
    print = false,
  ) {
    const { board, id, stage, camera } = this;
    const { w, h, x, y, W, H } = frameOf(board.host.canvas, panel, print);
    if (w < 1 || h < 1 || W < 1 || H < 1) return;
    this.kit.root.visible = true;
    const t = motion ? time : 0;
    if (this.last !== p.level || this.greeted < 0) {
      this.last = p.level;
      this.greeted = time;
    }
    const greeting = clamp((time - this.greeted) / 1.425, 0, 1);
    this.wave(t, greeting, motion);
    this.flags.visible = p.level >= 3 || evening;
    this.display.animate(t, p, walk);
    const tile = [7, 44, 61][id];
    stage.position.copy(board.island.spots[tile]);
    stage.position.y += [0.31, 0.702, 1.28][id];
    const yaw = [-0.416, 0.124, 0.46][id];
    stage.rotation.y = yaw;
    const a = yaw + this.glance + 0.035 * Math.sin(t * 0.338);
    this.target.copy(stage.position);
    this.target.y += this.flags.visible ? 1.123 : 0.923;
    const span = Math.max(this.flags.visible ? 3.012 : print ? 2.895 : 2.65, (4.02 * h) / w);
    const distance = 5.31;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)));
    camera.position.set(Math.sin(a) * distance, 1.214, Math.cos(a) * distance).add(this.target);
    camera.lookAt(this.target);
    camera.setViewOffset(w, h, x, y, W, H);
    camera.updateMatrixWorld();
    const round = evening ? 14 : [2, 5, 8][id];
    this.light.intensity = evening ? 2.21 : id === 2 ? 1.682 : 1.286;
    board.island.update({
      time: t,
      dt,
      round,
      active: tile,
      overview: false,
      bridge: 3,
      camera,
      quality: board.host.quality,
      focus: stage.position,
    });
    board.host.paint(board.scene, camera);
  }
  dispose() {
    this.kit.dispose();
  }
}
