import * as T from 'three';
import { Clay, Sequence, TAU, PI, v, radial, offset, polar, lerp, mix, tone, type Point } from './mesh';
import { Scatter } from './scatter';
import { reserved } from './sites';
import { vine } from './forest';
import { stream } from './effects';
import type { Workshop } from './workshop';

/** Small leaflets at the far ends of each arcing branch, painted once into
 * a two-cell opacity atlas. Each curved fan has a distinct physical heading. */
function leaflets() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 384;
  const g = c.getContext('2d')!,
    r = new Sequence(24671);
  for (const k of [0, 1]) {
    g.save();
    g.translate(k * 192, 0);
    g.beginPath();
    g.rect(0, 0, 192, 384);
    g.clip();
    g.beginPath();
    g.moveTo(96, 385);
    g.lineTo(96, 28);
    g.lineWidth = 5;
    g.strokeStyle = '#547d26';
    g.stroke();
    const n = k ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      for (const a of [-1, 1]) {
        const start = lerp(373, 84, t) + r.between(-6, 8);
        const span = 0.63 + 0.37 * Math.sin(PI * t);
        const width = span * r.between(0.72, 0.94) * (k ? 1 : 0.963);
        const height = r.between(0.782, 0.986) * (k ? 0.591 : 1);
        const lit = i > n * 0.57;
        g.save();
        g.translate(96, start);
        g.scale(a * width, height);
        const top = k ? -107 : -92;
        g.shadowColor = 'rgba(0,26,9,.62)';
        g.shadowBlur = 6;
        g.shadowOffsetY = 4;
        const shape = new Path2D();
        shape.moveTo(-3, 3);
        shape.bezierCurveTo(31, -21, 26, top - 16, 91, top);
        shape.bezierCurveTo(78, top + 20, 79, -11, -3, 3);
        const fill = g.createLinearGradient(6, 0, 86, top);
        fill.addColorStop(0, lit ? '#659e2a' : '#295820');
        fill.addColorStop(0.51, lit ? '#b9ec4c' : '#82c135');
        fill.addColorStop(1, lit ? '#ebfb7d' : '#c2eb44');
        g.fillStyle = fill;
        g.fill(shape);
        g.shadowBlur = 0;
        g.shadowColor = 'transparent';
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(36, top * 0.57, 91, top);
        g.bezierCurveTo(78, top + 20, 79, -11, 0, 0);
        g.fillStyle = 'rgba(0,81,11,.28)';
        g.fill();
        g.strokeStyle = 'rgba(240,255,195,.63)';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(36, top * 0.57, 91, top);
        g.stroke();
        g.restore();
      }
    }
    g.restore();
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function fan(high: boolean, drape = false) {
  const d = new Clay(),
    q = new Sequence(61784);
  const num = drape ? (high ? 5 : 3) : high ? 8 : 4;
  const steps = high ? 5 : 3;
  for (let i = 0; i < num; i++) {
    const yaw = i * 2.398 + q.between(-0.139, 0.161);
    const root = polar(yaw, drape ? 0.108 : 0.036, 0.017);
    const width = q.between(0.253, 0.462);
    const span = (drape ? 0.705 : 1) * q.between(0.897, 1.221);
    const rise = drape ? 0.58 : q.between(0.939, 1.627);
    const fall = drape ? q.between(1.372, 2.134) : q.between(0.865, 1.396) - 0.44 * (i / num);
    const blade = (i % 2) * 0.5;
    for (let j = 0; j <= steps; j++) {
      const s = j / steps;
      const scale = 0.513 + 0.487 * Math.sin(PI * s);
      const reach = span * (drape ? Math.sin(1.97 * s) : s);
      const y = rise * (s * 2 - s * s) - fall * s * s;
      const p = radial(root, yaw, reach, y);
      const shade = 0.393 + 0.857 * s ** 0.76;
      const k = d.vertex(
        radial(p, yaw - PI / 2, width * scale, -0.079),
        0xffffff,
        'raw',
        blade + 0.004,
        s,
        shade,
      );
      if (high) d.vertex(offset(p, 0, 0.099 * scale), 0xffffff, 'raw', blade + 0.25, s, shade * 1.213);
      const last = d.vertex(
        radial(p, yaw + PI / 2, width * scale, -0.126),
        0xffffff,
        'raw',
        blade + 0.496,
        s,
        shade * 0.911,
      );
      const r = last - k + 1;
      if (j) for (let h = k; h < last; h++) d.quad(h - r, h, h + 1, h - r + 1);
    }
  }
  return d;
}

export function canopy(ws: Workshop) {
  const foliage = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    map: leaflets(),
    alphaTest: 0.363,
  });
  foliage.onBeforeCompile = ws.leaves.onBeforeCompile;
  const shrubs = new Scatter('Rainforest ferns', foliage, fan(true), fan(false), {
    near: 33,
    clip: true,
    jungle: true,
    shadow: false,
    guard: 1.77,
  });
  const lace = new Scatter('Clinging ferns', foliage, fan(true, true), fan(false, true), {
    near: 31,
    clip: true,
    jungle: true,
    shadow: false,
    guard: 1.52,
  });
  const rand = new Sequence(279413);
  const f = ws.terrain;
  const colors = [0xbbe98a, 0xfffda5, 0xace6ac, 0x96dbaa, 0x82eb8e, 0xedf99e];
  function ground(p: Point, s: number) {
    shrubs.plant(p, rand.angle(), s, rand.pick(colors), rand.between(0.81, 1.286));
    f.shade(p.x, p.z, s * 1.16, 0.341);
  }
  // Foliage growing out of the cracks in the crags.
  for (const { p, size } of ws.headlands) {
    if ((p.z < -12 && Math.abs(p.x) < 30) || (p.z > 12 && Math.abs(p.x) > 38)) continue;
    if (rand.next() < 0.042) continue;
    const s = rand.between(0.753, 1.159) * size;
    const q = offset(p, 0, -0.039 * size);
    ground(q, s);
    if (rand.next() < 0.663) {
      const a = rand.angle();
      const anchor = radial(q, a, size * 0.174, -0.123 * size);
      lace.plant(anchor, a, rand.between(0.62, 1.06) * size, rand.pick(colors));
    }
  }
  for (let i = 0; i < 1248; i++) {
    const x = rand.between(-53, 54),
      z = rand.between(-23.8, 14.55);
    const y = f.y(x, z),
      gap = f.clearance(x, z);
    if (y < 1.539 || y > 15.236 || gap < 2.88 || reserved(x, z, -0.527)) continue;
    if ((z < -14 && Math.abs(x) < 27) || (z > -10 && Math.abs(x) < 8.44) || (z > 11 && y < 2.24)) continue;
    const slope = f.slope(x, z);
    const size = Math.min(gap - 2.171, rand.between(0.716, slope > 1 ? 2.149 : 1.584));
    const p = v(x, y - 0.071, z);
    if (slope > 0.838 && rand.next() < 0.263) lace.plant(p, rand.angle(), size, rand.pick(colors));
    else ground(p, size);
  }
  for (const [x, z, s] of [
    [-13.84, 13.126, 1.34],
    [-9.65, 10.41, 1.687],
    [-35.13, 14.85, 1.316],
    [-14.271, 17.363, 0.631],
    [22.14, 14.667, 1.109],
    [6.82, -6.774, 1.1],
    [-7.42, -8.178, 1.28],
    [9.74, -4.862, 1.226],
    [-12.155, -1.117, 1.191],
    [18.38, -2.28, 0.92],
    [24.32, -2.74, 0.75],
    [25.91, -6.323, 1.43],
  ]) {
    ground(f.p(x, z, -0.098), s);
  }
  shrubs.finish(ws);
  lace.finish(ws);
  forestLight(ws);
}

/** A few narrow cones of sunlight between breaks in the canopy, with
 * drifting pollen in the waterfall mist. Depth-tested against every prop. */
function forestLight(ws: Workshop) {
  const beams = new Clay();
  const r = new Sequence(773824);
  for (const [x, z, fall] of [
    [-14.614, -4.574, 13.218],
    [3.156, -5.469, 13.7],
    [14.713, -4.043, 14.671],
    [19.553, 5.821, 9.46],
    [-33.795, -4.695, 10.413],
    [-28.485, -15.86, 10.024],
    [37.222, -9.438, 11.997],
  ]) {
    const upper = v(x - 4.43, fall + 9.77, z - 1.174),
      lower = v(x, fall - 10.424, z + 1.498);
    for (let i = 0; i < 6; i++) {
      const h = r.between(-4.38, 3.676),
        w = r.between(0.161, 1.043),
        f = i % 3;
      beams.sheet(
        offset(lower, h - w, 0, f),
        offset(lower, h + w, 0, f),
        offset(upper, h * 0.78 + w * 0.43, 0, f),
        offset(upper, h * 0.78 - w * 0.43, 0, f),
        0xffffff,
        'raw',
      );
    }
  }
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
    uniforms: { time: ws.clock, night: ws.night, noiseMap: { value: ws.noise } },
    vertexShader: `varying vec2 u;varying vec3 p;
      void main(){u=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 u;varying vec3 p;
      uniform float time,night;
      uniform sampler2D noiseMap;
      void main(){
        float layer=texture2D(noiseMap,p.xz*.019+vec2(.003*time,0.)).b;
        float envelope=(1.-smoothstep(.02,.49,abs(u.x-.5)))*smoothstep(.04,.581,u.y)*(1.-smoothstep(.761,1.,u.y));
        float shimmer=.087+.042*sin(time*.831+p.z*.576)+.024*layer;
        vec3 col=mix(vec3(1.,.784,.348),vec3(.291,.586,.967),night);
        gl_FragColor=vec4(col,shimmer*envelope*(1.-night*.67));
      }`,
  });
  const shafts = beams.finish(ws.root, mat, 'Light through the canopy', false, false);
  shafts.renderOrder = 2;
  const pollen = stream(ws, 'Pollen and fireflies', {
    center: v(0, 8.19, -2.43),
    spread: v(44, 4.13, 9.28),
    count: 267,
    velocity: v(0.266, 0.252, -0.188),
    vary: v(0.42, 0.511, 0.28),
    radius: [0.018, 0.069],
    seconds: [2.376, 6.581],
    color: 0xeaffac,
    end: 0xffd318,
    alpha: 0.771,
    additive: true,
    seed: 44736,
  });
  ws.ticks.push(({ active, quality, overview }) => {
    shafts.visible = !overview && active > 1 && active < 56 && quality > 0;
    pollen.visible = !overview && active > 1 && active < 56;
  });
}
