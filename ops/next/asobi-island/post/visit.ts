import * as T from 'three';
import type { Board } from '../view/board';
import { Finish as F, v, offset, clamp, smooth } from '../world/mesh';
import { Kit, group, letter, ribbon, ivory, wood, honey, gold, navy, red, frameOf } from './sculpt';
import { resident } from './residents';
import type { District } from './flight.mjs';
import { counters } from './colours';

// The delivery walk borrows views and terrain from the adventure. The tile
// engine and RNG are never ticked, even on a shop, duel, bridge or goal.
export class Visit {
  private readonly kit = new Kit();
  private readonly camera = new T.PerspectiveCamera(37, 1, 0.08, 590);
  private readonly scene = group(this.kit.root, 'Village post');
  private readonly hero = group(this.scene, 'Resident');
  private readonly parcel = group(this.scene, 'Parcel', 1.16, 0.041, 0.154);
  private readonly burst = group(this.scene, 'Reply');
  private readonly wave: ReturnType<typeof resident>;
  private readonly lamp = new T.DirectionalLight(0xffebc7, 1.06);
  private readonly target = v();
  private previous = -1;
  private from = -1;
  private step = 0;

  constructor(
    private board: Board,
    id: District,
  ) {
    const col = counters[id].cloth;
    this.wave = resident(this.kit, this.hero, id);
    this.hero.scale.setScalar(1.72);
    this.hero.position.x = -0.358;
    const shade = this.kit.own(
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.24, depthWrite: false, vertexColors: true }),
    );
    this.kit.sculpt(
      this.scene,
      'Contact shadows',
      (c) => {
        c.oval(v(-0.141, 0.014, 0.044), 1.118, 0.012, 0.676, 0x3e2b2b, F.Plain, 17, 4);
      },
      shade,
    );
    this.kit.sculpt(
      this.parcel,
      'Stamped parcel',
      (c) => {
        c.block(v(0, 0.43), 0.847, 0.847, 0.829, 0xc77631, F.Plank, 0.041);
        for (const a of [-1, 1]) {
          c.block(v(0.305 * a, 0.434), 0.123, 0.894, 0.857, honey, F.Timber, 0.061);
          c.block(v(0, 0.422, 0.253 * a), 0.875, 0.896, 0.124, col, F.Canvas, 0.081);
        }
        letter(c, v(0, 0.424, 0.43), 0.495, red);
        c.oval(v(0, 0.889), 0.105, 0.114, 0.106, gold);
        for (const s of [-1, 1]) {
          const mid = v(0.216 * s, 1.031);
          c.pipe(
            [
              v(0, 0.884),
              offset(mid, -0.081 * s, 0.136, 0),
              offset(mid, 0.061 * s, 0.092, 0.016),
              offset(mid, 0.043 * s, -0.043, 0.006),
              v(0, 0.878, 0.016),
            ],
            0.049,
            ivory,
            F.Cord,
          );
        }
      },
      this.kit.foil,
    );
    this.kit.sculpt(
      this.burst,
      'Thank you',
      (c) => {
        ribbon(c, v(-2.21, 3.94, 0), v(2.228, 4.14, 0), 0.266, 10, [col, red, ivory, gold]);
        for (const s of [-1, 1]) {
          const p = v(s * 2.225, 3.93);
          c.post(v(s * 1.472, -0.13), p, 0.041, wood);
          c.oval(p, 0.103, 0.103, 0.103, gold);
          c.badge(v(s * 1.977, 2.89, 0.39), 0.332, 0.079, gold);
          c.badge(v(s * 2.444, 2.201, 0.23), 0.177, 0.079, ivory, 4);
        }
      },
      this.kit.foil,
    );
    this.kit.root.add(this.lamp, this.lamp.target);
    this.board.scene.add(this.kit.root);
  }

  paint(dt: number, time: number, panel: HTMLElement, motion: boolean, tile: number, done: boolean) {
    const { camera, board } = this;
    const { w, h, x, y, W, H } = frameOf(board.host.canvas, panel);
    if (w < 1 || h < 1 || W < 1 || H < 1) return;
    if (this.previous !== tile) {
      this.from = this.previous;
      this.previous = tile;
      this.step = time;
    }
    const t = motion ? time : 0;
    const blend =
      motion && Math.abs(tile - this.from) === 1 && this.from >= 0 ? smooth(0, 0.39, time - this.step) : 1;
    const walking = 1 - blend;
    const waypoint = board.island.view(tile, 'turn', w / h, t);
    camera.position.copy(waypoint.eye);
    this.target.copy(waypoint.target);
    this.scene.position.copy(board.island.spots[tile]);
    if (walking) {
      const from = board.island.view(this.from, 'turn', w / h, t);
      camera.position.lerp(from.eye, walking);
      this.target.lerp(from.target, walking);
      this.scene.position.lerp(board.island.spots[this.from], walking);
    }
    this.scene.position.y += 0.196 * Math.sin(Math.PI * blend);
    this.scene.rotation.y = Math.atan2(camera.position.x - this.target.x, camera.position.z - this.target.z);
    this.target.y -= 1.27;
    const yaw = Math.sin(Math.PI * blend) * (tile - this.from);
    this.hero.rotation.y = yaw * 1.07;
    this.hero.rotation.z = yaw * 0.061;
    this.parcel.position.y = 0.1 + (motion ? 0.071 * Math.sin(3.4 * t) : 0);
    this.parcel.rotation.y = -0.438;
    this.parcel.visible = !done;
    this.burst.visible = done;
    this.wave(t, done ? 0.53 : clamp((time - this.step) / 1.252, 0, 1), motion);
    camera.lookAt(this.target);
    camera.fov = clamp(waypoint.fov * 0.746, 26, 34);
    camera.setViewOffset(w, h, x, y, W, H);
    camera.updateMatrixWorld();
    this.lamp.position.copy(camera.position);
    this.lamp.target.position.copy(this.scene.position);
    const round = tile < 26 ? 2 : tile < 56 ? 5 : 8;
    board.island.update({
      time: t,
      dt,
      active: tile,
      round,
      overview: false,
      bridge: 3,
      camera,
      quality: board.host.quality,
      focus: this.scene.position,
    });
    board.host.paint(board.scene, camera);
  }
  dispose() {
    this.kit.dispose();
  }
}
