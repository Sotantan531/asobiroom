import * as T from 'three';
import type { Board } from '../view/board';
import type { Camps } from './camps';
import type { District } from './flight.mjs';
import { v } from '../world/mesh';
import { frameOf } from './sculpt';
import { counters } from './colours';

// Curated bearings keep buildings, lava, cables and the cliff face out of
// the foreground. The very same restored structures appear on the board.
const angles = [
  [-1.302, -0.769, -0.217],
  [-0.993, -0.34, 0.343],
  [-0.266, 0.236, 0.935],
];
const ranges = [17.6, 16.4, 17.91];
const periods = [2, 8, 14];
export const views = ['左から', '正面', '右から'];
export const hours = ['昼', '夕焼け', '夜'];

export class Vista {
  private camera = new T.PerspectiveCamera(41, 1, 0.1, 560);
  private light = new T.DirectionalLight(0xffefcf, 1.45);
  private target = v();
  angle = 1;
  hour = 0;
  private bearing: number;
  constructor(
    private board: Board,
    private camps: Camps,
    private area: District,
    festival: boolean,
  ) {
    this.hour = festival ? 2 : 0;
    this.bearing = angles[area][1];
    board.scene.add(this.light, this.light.target);
  }
  paint(dt: number, time: number, panel: HTMLElement, motion: boolean, print = false) {
    const { area: id, board, camera, light, camps, hour } = this;
    const { w, h, x, y, W, H } = frameOf(board.host.canvas, panel, print);
    if (Math.min(w, h, W, H) < 1) return;
    const t = motion ? time : 0;
    const centre = angles[id][this.angle];
    const fraction = motion && !print ? 1 - Math.exp(-8.12 * dt) : 1;
    this.bearing += (centre - this.bearing) * fraction;
    const yaw = this.bearing + 0.031 * Math.sin(0.32 * t);
    const r = ranges[id];
    const target = camps.lookAt(id, this.target);
    target.y += id === 1 ? 4.12 : 4.85;
    const pitch = [0.272, 0.43, 0.347][id];
    const rise = pitch * r + 0.109 * Math.cos(0.44 * t);
    camera.position.set(r * Math.sin(yaw), rise, r * Math.cos(yaw)).add(target);
    camera.lookAt(target);
    const span = Math.max(13.7, (10.62 * h) / w);
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan((0.5 * span) / Math.hypot(r, rise)));
    camera.setViewOffset(w, h, x, y, W, H);
    camera.updateMatrixWorld();
    light.position.copy(camera.position);
    light.position.y += 3.5;
    light.intensity = hour === 2 ? 1.822 : hour === 1 ? 1.406 : 0.906;
    light.target.position.copy(target);
    camps.scene(time, motion);
    board.island.update({
      time: t,
      dt,
      round: periods[hour],
      bridge: 3,
      active: counters[id].spot,
      camera,
      overview: false,
      quality: board.host.quality,
      focus: target,
    });
    board.host.paint(board.scene, camera);
  }
  dispose() {
    this.light.removeFromParent();
    this.light.target.removeFromParent();
    this.camps.hide();
  }
}
