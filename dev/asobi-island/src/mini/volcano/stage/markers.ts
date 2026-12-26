import type { Stage } from '../../feature/stage/common';
import { v } from './models';
import { clamp, seats } from '../sim/base';

// Steer head tags around nearby faces on open arenas. The arrow points at the
// character and a short leader line keeps stacked opponents distinguishable.
// Calculations stay in viewport fractions, avoiding layout reads per frame.
export class ArenaMarkers {
  private readonly tags;
  private readonly lines;
  private readonly head = seats.map(() => ({ x: 0, y: 0, r: 0, visible: false }));
  private readonly placed = seats.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  private readonly scratch = v();
  private readonly order: number[];
  constructor(private readonly stage: Stage) {
    const root = stage.labels.root;
    this.order = [stage.focus, ...seats.filter((n) => n !== stage.focus)];
    this.tags = Array.from(root.querySelectorAll<HTMLElement>('.fi-label'));
    const style = document.createElement('style');
    style.textContent = '.ve-open .fi-label:before,.ve-open .fi-label:after{left:var(--pin,50%)}';
    root.classList.add('ve-open');
    root.prepend(style);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.style.cssText =
      'position:absolute;inset:0;overflow:visible;pointer-events:none;filter:drop-shadow(0 1px 1px #24182777)';
    this.lines = seats.map(() => {
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('stroke', '#fffaf0');
      line.setAttribute('stroke-width', '1.8');
      line.setAttribute('stroke-linecap', 'round');
      svg.append(line);
      return line;
    });
    root.prepend(svg);
  }
  draw() {
    const { camera, actors, focus } = this.stage;
    const a = camera.aspect;
    const fu = clamp(Math.min(innerWidth * 0.01, innerHeight * 0.0178), 6, 22) / innerHeight;
    const localHeight = Math.tan((camera.fov * Math.PI) / 360) * 2;
    for (const i of seats) {
      const m = actors[i].model,
        q = this.scratch;
      const h = this.head[i],
        tag = this.tags[i];
      const line = this.lines[i];
      line.style.visibility = 'hidden';
      h.visible = m.visible && !tag.hidden;
      if (!h.visible) continue;
      q.set(0, m.scale.y * 1.38, 0)
        .applyQuaternion(m.quaternion)
        .add(m.position);
      const depth = -q.applyMatrix4(camera.matrixWorldInverse).z;
      q.applyMatrix4(camera.projectionMatrix);
      h.x = 0.5 + 0.5 * q.x;
      h.y = 0.5 - 0.5 * q.y;
      h.r = (0.67 * m.scale.y) / (depth * localHeight);
    }
    let count = 0;
    for (const i of this.order) {
      const tag = this.tags[i],
        p = this.head[i];
      if (!p.visible) continue;
      const f = (i === focus ? 2.04 : 1.75) * fu;
      const w = (f * 3.08) / a,
        h = f * 1.59;
      const extra = tag.lastElementChild?.textContent ? f * 0.98 : 0;
      const ty = p.y - p.r - 0.49 * f;
      let best = Infinity,
        x = p.x,
        y = ty;
      for (const dy of [0, -0.83, 0.86, -1.78, 1.73])
        for (const dx of [0, -0.68, 0.68, -1.29, 1.29, -1.85, 1.85]) {
          const cx = clamp(p.x + dx * w, w * 0.61, 1 - w * 0.61),
            cy = clamp(ty + dy * h, 0.117 + h + extra, 0.728);
          let cost = Math.hypot((cx - p.x) * a, cy - ty) * 16 + Math.max(0, dy) * 0.14;
          for (const other of this.head) {
            if (!other.visible) continue;
            const overX = Math.abs(cx - other.x) * a - w * a * 0.5 - other.r;
            const overY = Math.abs(cy - (h + extra) * 0.5 - other.y) - (h + extra) * 0.5 - other.r;
            if (overX < 0 && overY < 0) cost += 2 + Math.min(-overX, -overY) * 45;
          }
          for (let j = 0; j < count; j++) {
            const other = this.placed[j];
            const overX = Math.abs(cx - other.x) * a - 0.51 * (w + other.w) * a;
            const overY = Math.abs(cy - (h + extra) * 0.5 - other.y) - 0.59 * (h + extra + other.h);
            if (overX < 0 && overY < 0) cost += 5 + Math.min(-overX, -overY) * 45;
          }
          if (cost < best) {
            best = cost;
            x = cx;
            y = cy;
          }
        }
      const q = this.placed[count++];
      q.x = x;
      q.y = y - (h + extra) * 0.5;
      q.w = w;
      q.h = h + extra;
      tag.style.left = (x * 100).toFixed(2) + '%';
      tag.style.top = ((y + 0.44 * f) * 100).toFixed(2) + '%';
      const pin = clamp(0.5 + (p.x - x) / w, 0.27, 0.73);
      tag.style.setProperty('--pin', (pin * 100).toFixed(2) + '%');
      const x1 = x + (pin - 0.5) * w,
        y1 = y + 0.45 * f;
      const d = Math.hypot((x1 - p.x) * a, y1 - p.y);
      if (d > p.r + 0.01) {
        const line = this.lines[i],
          s = p.r / d;
        line.setAttribute('x1', x1 * 100 + '%');
        line.setAttribute('y1', y1 * 100 + '%');
        line.setAttribute('x2', (p.x + (x1 - p.x) * s) * 100 + '%');
        line.setAttribute('y2', (p.y + (y1 - p.y) * s) * 100 + '%');
        line.style.visibility = 'visible';
      }
    }
  }
}
