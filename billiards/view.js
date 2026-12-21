import { Club } from './club.js?v=20261220b';
import { Lens } from './lens.js?v=20261220';
import { software } from './software.js?v=20261220b';
import { PoolSurface } from './surface.js?v=20261220';
import { drawInk } from './ink.js?v=20261220';

export class PoolView {
  constructor(canvas, ink, invalidate) {
    this.canvas = canvas;
    this.ink = ink;
    this.ctx = ink.getContext('2d');
    this.lens = new Lens();
    this.effects = [];
    this.club = new Club(canvas);
    if (this.club.renderer) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
        invalidate();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.surface?.release();
        this.surface = null;
        this.lost = false;
        this.resize();
        invalidate();
      });
    }
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio, Math.sqrt(3000000 / (w * h)));
    this.ink.width = Math.round(w * dpr);
    this.ink.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.lens.resize(w, h);
    this.dpr = dpr;
    if (!this.lost) this.club.resize(w, h, dpr);
  }
  drawTable(data) {
    const { club, ctx, lens } = this;
    club.pose(data, lens.camera);
    if (club.renderer && !this.lost) {
      club.renderer.render(club.scene, lens.camera);
      return;
    }
    if (!this.restricted) {
      try {
        this.surface ??= new PoolSurface(club.set.sheet);
        this.surface.draw(ctx, club, lens, data.pose, this.dpr);
        return;
      } catch (e) {
        // getImageData on a same-origin canvas can still be denied.
        if (e.name !== 'SecurityError' && e.name !== 'NotAllowedError') throw e;
        this.restricted = true;
        this.surface?.release();
        this.surface = null;
      }
    }
    software(ctx, lens, data);
  }
  impact(hit, pot) {
    if (this.effects.length >= 16) this.effects.shift();
    this.effects.push({ x: hit.x, z: hit.z, pot, scratch: hit.id === 0, age: 0, life: pot ? 0.53 : 0.19 });
  }
  render(data, dt, snap) {
    const lens = this.lens;
    const changing = lens.look(data, dt, snap);
    this.ctx.clearRect(0, 0, lens.w + 1, lens.h + 1);
    this.drawTable(data);
    drawInk(this.ctx, lens, data, this.effects);
    const fading = this.effects.length > 0;
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.age += dt;
      if (e.age >= e.life || data.reduced) this.effects.splice(i, 1);
    }
    return changing || fading;
  }
}
