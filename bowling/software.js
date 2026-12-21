import { MeshRaster } from '../asobi-raster.js?v=5';
import { paintMaple, reflectPulse } from './varnish.js?v=20261220';
import { Mirror, Pearl, porcelain, shadowPad } from './enamel.js?v=20261220';

// Reuse the scoreboard atlas and split out the untextured status LEDs.
// Their positions and order are authored by the same masking unit as GL.
class Marquee {
  constructor(T, source) {
    const board = source.geometry.clone(),
      leds = source.geometry.clone();
    const p = board.attributes.position;
    const all = source.geometry.index.array;
    board.setIndex(Array.from(all).filter((i) => p.getY(i) > 0.8));
    leds.setIndex(Array.from(all).filter((i) => p.getY(i) <= 0.8));
    const map = source.material.uniforms.screen.value;
    this.board = new T.Mesh(board, new T.MeshBasicMaterial({ map }));
    this.leds = new T.Mesh(leds, new T.MeshBasicMaterial());
    this.source = source;
  }
  draw(target, uniforms) {
    const center = uniforms.laneCenter.value,
      down = uniforms.down.value,
      flash = uniforms.flash.value;
    const { position: p, color: base } = this.board.geometry.attributes;
    const color = this.leds.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - center;
      const active = Math.abs(x) < 0.95;
      if (p.getY(i) > 0.8) {
        const v = active ? 1 : 0.51;
        base.setXYZ(i, v, active ? 1 - flash * 0.16 : v, active ? 1 - flash * 0.26 : v);
      } else {
        const n = 1 + Math.floor((x + 0.505) / 0.101);
        if (!active || n > down) color.setXYZ(i, 0.021, 0.054, 0.089);
        else if (n >= 7) color.setXYZ(i, 0.99, 0.37, 0.13);
        else color.setXYZ(i, 0.055, 0.72, 0.84);
      }
    }
    target.object(this.board);
    target.object(this.leds);
  }
}

// One camera, rig, pinsetter and neighbour simulation in both renderers.
// Only the shader finishes and projected buffer are specific to this path.
export class LaneSurface extends MeshRaster {
  constructor(T, canvas) {
    super(T, canvas);
    this.T = T;
    this.white = porcelain(T);
    this.wood = new T.MeshBasicMaterial({ color: 0x8b5128 });
    this.drawable = (o) => {
      if (o.isMesh) this.object(o);
    };
    this.ambientLight = { x: -0.38, y: 0.82, z: 0.41, ambient: 0.6, strength: 0.67 };
    this.pinLight = { x: -0.507, y: 0.7, z: 0.502, ambient: 0.48, strength: 0.76 };
  }
  resize(w, h, dpr) {
    const k = Math.min(dpr, Math.sqrt(900000 / (w * h)));
    if (this.width !== Math.round(w * k) || this.height !== Math.round(h * k)) this.resizeSurface(w, h, k);
  }
  draw(view, rig, data) {
    const { scene, camera, venue, uniforms, reflections, ambient, pins, machine } = view;
    const { boards, displays, table, sweep, raised } = machine;
    const ball = view.resin.ball;
    const T = this.T;
    this.pearl ??= new Pearl(T, ball);
    this.shadow ??= shadowPad(T, reflections.shadow);
    this.pinMirror ??= new Mirror(T, reflections.pins);
    this.ballMirror ??= new Mirror(T, reflections.ball);
    if (this.screen?.source !== displays) {
      this.screen = new Marquee(T, displays);
      this.deck = new T.Mesh(boards.geometry, this.wood);
    }
    this.project(scene, camera);
    this.light = this.ambientLight;
    const key = [venue.id, boards.id, data.lane, data.oilLength, uniforms.oilOn.value].join('/');
    if (this.background(scene, key)) {
      this.object(this.deck);
      paintMaple(this, rig, uniforms);
      for (const item of venue.children) {
        if (
          item === boards ||
          item === displays ||
          item === table ||
          item === sweep ||
          item === raised ||
          item === ambient.balls ||
          item === ambient.pins
        )
          continue;
        item.traverseVisible(this.drawable);
      }
      this.saveBackground();
    }
    reflectPulse(this, rig, uniforms);
    this.screen.draw(this, uniforms);
    table.traverseVisible(this.drawable);
    sweep.traverseVisible(this.drawable);
    if (raised.visible) this.object(raised);
    this.object(ambient.balls);
    this.pinMirror.draw(this, camera);
    this.ballMirror.draw(this, camera);
    this.object(this.shadow);
    this.light = this.pinLight;
    this.object(this.white(ambient.pins));
    this.object(this.white(pins));
    if (ball.visible) this.pearl.draw(this, rig, ball);
    this.ctx.putImageData(this.image, 0, 0);
  }
  dispose() {
    this.canvas.width = this.canvas.height = 1;
  }
}
