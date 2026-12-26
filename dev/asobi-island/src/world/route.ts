import * as T from 'three';
import { tiles, type TileKind } from '../game/board';
import {
  Clay,
  Finish as F,
  type Point,
  type Profile,
  v,
  mix,
  lerp,
  offset,
  midway,
  up,
  PI,
  TAU,
  Sequence,
  radial,
  smooth,
} from './mesh';
import { Scatter } from './scatter';
import { radialTexture, shadow, type Workshop } from './workshop';

export const tileRadius = 1.79;
const colors: Record<TileKind, number> = {
  start: 0x00bcbf,
  normal: 0x0070f7,
  coin: 0xffa000,
  advance: 0x51c301,
  item: 0x9b0be7,
  back: 0xe50922,
  event: 0xff5a06,
  branch: 0x00b8b4,
  shop: 0x00a177,
  duel: 0x263bd1,
  reroll: 0x218ddd,
  mystery: 0xeb2398,
  danger: 0xc3021c,
  gate: 0x263565,
  goal: 0xffab06,
};

/** Horizontal turns guide the camera, stepping motion and physical trail.
 * Ease vertically only between the flat circular pad shoulders. */
export function boardCurve(spots: Point[], n: number, t: number) {
  const a = spots[n],
    b = spots[n + 1];
  const c = spots[n - 1] || a,
    d = spots[n + 2] || b;
  const prev = v().subVectors(b, c).normalize();
  const next = v().subVectors(d, a).normalize();
  const len = a.distanceTo(b);
  const result = midway(a, b, t * t * (3 - 2 * t));
  result.addScaledVector(prev, t * (1 - t) ** 2 * len).addScaledVector(next, -t * t * (1 - t) * len);
  result.y = lerp(a.y, b.y, smooth(0.246, 0.754, t));
  return result;
}

function paving(ws: Workshop) {
  const rand = new Sequence(11325);
  const road = new Clay(),
    marks = new Clay();
  for (let n = 2; n < 80; n++) {
    if (n >= 43 && n <= 46) continue;
    const volcanic = n >= 56,
      rock = n >= 26;
    const baseColor = volcanic ? 0x79615f : rock ? 0xc1975b : 0xe8aa6f;
    const size = ws.spots[n].distanceTo(ws.spots[n + 1]);
    const count = Math.max(3, Math.ceil(size / 1.78));
    function section(t: number) {
      const c = boardCurve(ws.spots, n, t);
      const f = boardCurve(ws.spots, n, t + 0.001).sub(boardCurve(ws.spots, n, t - 0.001));
      const right = up.clone().cross(f).normalize();
      c.y -= 0.45;
      return { c, right };
    }
    for (let j = 0; j < count; j++) {
      const a = section(j / count),
        b = section((j + 1) / count);
      const tangent = b.c.clone().sub(a.c).normalize();
      const shape = (u: number, r: number, h: number, bvl: number) => {
        const pos = midway(a.c, b.c, u).addScaledVector(tangent, bvl * (1 - 2 * u));
        pos.y += h;
        return pos.addScaledVector(u ? b.right : a.right, r);
      };
      const width = 2.21 + rand.between(-0.06, 0.06);
      const color = mix(baseColor, 0xffdfaf, rand.next() * (volcanic ? 0.16 : 0.31));
      const surf = volcanic ? F.Basalt : F.Limestone;
      const A = shape(0, -width, 0.0, 0.07),
        B = shape(1, -width, 0.0, 0.07),
        C = shape(1, width, 0.0, 0.07),
        D = shape(0, width, 0.0, 0.07);
      road.sheet(A, B, C, D, color, surf, 0.87);
      const edge = width + 0.085,
        low = -0.128;
      const ll = shape(0, -edge, low, 0.009),
        lr = shape(0, edge, low, 0.009),
        rl = shape(1, -edge, low, 0.009),
        rr = shape(1, edge, low, 0.009);
      road.sheet(ll, rl, B, A, color, surf, 0.83);
      road.sheet(rr, lr, D, C, color, surf, 0.83);
      road.sheet(lr, ll, A, D, color, surf, 0.73);
      road.sheet(rl, rr, C, B, color, surf, 0.73);
      const below = (p: Point) => offset(p, 0, -1.15);
      road.sheet(below(ll), below(rl), rl, ll, color, surf, 0.48);
      road.sheet(below(rr), below(lr), lr, rr, color, surf, 0.48);
      road.sheet(ll, lr, below(lr), below(ll), color, surf, 0.57);
      road.sheet(rr, rl, below(rl), below(rr), color, surf, 0.57);
    }
    if (size < 4.31) continue;
    const { c, right } = section(0.5);
    const dir = right.clone().cross(up).normalize();
    dir.y = (section(0.505).c.y - section(0.495).c.y) / (size * 0.01);
    const w = Math.min(0.24, (size - 3.8) * 0.22);
    const xy = (along: number, side: number, above = 0) =>
      offset(c, 0, 0.045 + above)
        .addScaledVector(dir, along * w)
        .addScaledVector(right, side * 0.355);
    for (const j of [-1, 1]) {
      for (const k of [-1, 1]) {
        const u = j - 0.58;
        const pts = [xy(u, k), xy(u + 0.67, 0), xy(u + 1.51, 0), xy(u + 0.82, k)];
        if (k > 0) pts.reverse();
        marks.sheet(pts[0], pts[1], pts[2], pts[3], 0xfff4ca);
      }
    }
  }
  road.finish(ws.root, ws.matte, 'Hand-set island stone paving', false);
  marks.finish(
    ws.root,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false }),
    'Trail chevrons',
    false,
    false,
  );
}

const symbolColor = 0xfff8db;
function raised(d: Clay, outline: number[][], tint: number, scale = 1) {
  const pts = outline.map(([x, y]) => new T.Vector2(x * scale * 0.53, y * scale * 0.53));
  if (!T.ShapeUtils.isClockWise(pts)) pts.reverse();
  const faces = T.ShapeUtils.triangulateShape(pts, []);
  const base = d.size;
  for (const p of pts) d.vertex(v(p.x, 0.034, p.y - 0.38), tint, F.Plain, 0.5, 0.5, 1.09);
  for (const [a, b, c] of faces) d.tri(base + a, base + c, base + b);
  for (const p of pts) d.vertex(v(p.x * 1.05, 0.003, p.y * 1.05 - 0.38), tint, F.Plain, 0.5, 0.5, 0.38);
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    d.quad(base + i, base + j, base + j + pts.length, base + i + pts.length);
  }
}
const rect = (x: number, y: number, w: number, h: number) => [
  [x - w, y - h],
  [x + w, y - h],
  [x + w, y + h],
  [x - w, y + h],
];
const arrow = [
  [-1, -0.29],
  [0.04, -0.29],
  [0.04, -0.7],
  [1, 0],
  [0.04, 0.7],
  [0.04, 0.29],
  [-1, 0.29],
];
const bolt = [
  [-0.8, -0.85],
  [0.8, -0.85],
  [0.14, -0.18],
  [0.77, -0.18],
  [-0.45, 0.94],
  [-0.18, 0.18],
  [-0.76, 0.18],
];
const turn = [
  [-0.92, -0.56],
  [-0.55, -0.96],
  [-0.55, -0.76],
  [0.12, -0.76],
  [0.63, -0.52],
  [0.81, 0],
  [0.7, 0.42],
  [0.31, 0.73],
  [-0.21, 0.81],
  [-0.75, 0.5],
  [-0.44, 0.18],
  [-0.06, 0.38],
  [0.28, 0.21],
  [0.37, -0.08],
  [0.08, -0.35],
  [-0.55, -0.35],
  [-0.55, -0.09],
];
function icon(d: Clay, kind: TileKind) {
  const mark = (pts: number[][], k = 1, color = symbolColor) => raised(d, pts, color, k);
  switch (kind) {
    case 'normal':
      break;
    case 'start':
    case 'goal':
    case 'coin': {
      d.at(new T.Matrix4().makeRotationX(-PI / 2).setPosition(0, 0.03, -0.36), () =>
        d.badge(v(), 0.59, 0.143, kind === 'start' ? 0xffec8a : 0xfff39d, kind === 'coin' ? 5 : 8),
      );
      break;
    }
    case 'advance':
      mark(arrow);
      break;
    case 'back':
      mark(arrow.map(([x, y]) => [-x, y]));
      break;
    case 'mystery':
      mark(
        [
          [0.2, 0.38],
          [-0.25, 0.38],
          [-0.23, -0.06],
          [0.21, -0.29],
          [0.26, -0.47],
          [0, -0.63],
          [-0.28, -0.45],
          [-0.67, -0.57],
          [-0.53, -0.87],
          [-0.04, -1],
          [0.47, -0.87],
          [0.69, -0.61],
          [0.69, -0.17],
          [0.22, 0.15],
        ],
        0.93,
      );
      mark(rect(0, 0.71, 0.21, 0.18));
      break;
    case 'event':
    case 'danger': {
      mark(
        [
          [-0.26, -1],
          [0.26, -1],
          [0.18, 0.24],
          [-0.18, 0.24],
        ],
        0.91,
      );
      mark(rect(0, 0.61, 0.225, 0.22));
      break;
    }
    case 'duel':
      mark(voltSword(-1));
      mark(voltSword(1));
      break;
    case 'branch': {
      mark(
        [
          [-0.23, 0.86],
          [-0.23, 0.41],
          [-0.61, -0.14],
          [-0.96, 0.11],
          [-1, -0.83],
          [-0.12, -0.66],
          [-0.33, -0.43],
          [0, -0.03],
          [0.33, -0.43],
          [0.12, -0.66],
          [1, -0.83],
          [0.96, 0.11],
          [0.61, -0.14],
          [0.23, 0.41],
          [0.23, 0.86],
        ],
        1.14,
      );
      break;
    }
    case 'item': {
      mark(rect(0, 0.28, 0.75, 0.44));
      mark(rect(0, -0.28, 0.87, 0.18));
      mark([
        [-0.2, -0.48],
        [-0.66, -0.63],
        [-0.72, -0.94],
        [-0.51, -1.04],
        [-0.18, -0.93],
        [0, -0.55],
        [0.18, -0.93],
        [0.51, -1.04],
        [0.72, -0.94],
        [0.66, -0.63],
        [0.2, -0.48],
      ]);
      d.block(v(0, 0.041, -0.307), 0.118, 0.021, 0.78, 0x9742ce, F.Plain, 0.008);
      break;
    }
    case 'shop':
      mark([
        [-0.97, -0.24],
        [-0.65, -0.85],
        [0.65, -0.85],
        [0.97, -0.24],
        [0.72, -0.08],
        [0.3, -0.2],
        [0, -0.08],
        [-0.3, -0.2],
        [-0.72, -0.08],
      ]);
      mark([
        [-0.75, 0],
        [-0.34, 0],
        [-0.34, 0.33],
        [0.22, 0.33],
        [0.22, 0.0],
        [0.75, 0.0],
        [0.75, 0.66],
        [-0.75, 0.66],
      ]);
      break;
    case 'reroll':
      mark(turn, 1.07);
      break;
    case 'gate':
      mark(voltPortal(), 0.96);
      break;
    default:
      mark(bolt);
  }
}
function voltSword(h: number) {
  return [
    [0.66, 0.89],
    [0.87, 0.67],
    [0.57, 0.4],
    [0.85, 0.19],
    [0.69, 0.04],
    [0.4, 0.18],
    [-0.56, -0.85],
    [-0.99, -0.9],
    [-0.91, -0.52],
    [0.19, 0.39],
    [0.03, 0.61],
    [0.21, 0.78],
    [0.39, 0.56],
  ].map(([x, z]) => [x * h, z]);
}
function voltPortal() {
  return [
    [-1, -0.55],
    [0, -1],
    [1, -0.55],
    [1, -0.27],
    [0.82, -0.27],
    [0.82, 0.61],
    [1, 0.61],
    [1, 0.81],
    [-1, 0.81],
    [-1, 0.61],
    [-0.82, 0.61],
    [-0.82, -0.27],
    [-1, -0.27],
  ];
}
function numberTexture() {
  const canvas = document.createElement('canvas');
  const dim = 128;
  canvas.width = canvas.height = 9 * dim;
  const g = canvas.getContext('2d')!;
  g.lineJoin = 'round';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 81; i++) {
    const x = ((i % 9) + 0.5) * dim,
      y = (Math.floor(i / 9) + 0.5) * dim;
    g.font = '1000 84px Arial, sans-serif';
    g.strokeStyle = 'rgba(46,16,10,.58)';
    g.lineWidth = 9;
    g.strokeText('' + i, x, y + 6);
    g.fillStyle = 'white';
    g.strokeStyle = 'white';
    g.lineWidth = 2;
    g.strokeText('' + i, x, y + 4);
    g.fillText('' + i, x, y + 4);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
/** The enamel is a separate inset, with a rounded, reflective shoulder and
 * a shallow optical coating. Pad coordinates stay continuous over the rim. */
function resin(detail: boolean) {
  const d = new Clay(),
    p = v(),
    base = 0xffffff;
  const rings = detail
    ? [
        [1.565, -0.126, 0.22],
        [1.573, -0.094, 0.59],
        [1.54, -0.052, 0.94],
        [1.466, -0.014, 1.21],
        [1.389, -0.005, 1.04],
        [1.032, -0.002, 1],
        [0.621, 0, 1],
      ]
    : [
        [1.558, -0.117, 0.55],
        [1.514, -0.041, 1.14],
        [1.397, -0.006, 1],
      ];
  const count = detail ? 42 : 16;
  const begin = d.size;
  for (const [j, [r, y, light]] of rings.entries()) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const p1 = radial(p, a, r, y);
      const index = d.vertex(p1, base, 'raw', (Math.sin(a) * r) / 1.573, (Math.cos(a) * r) / 1.573, light);
      if (j) {
        const next = i < count - 1 ? index + 1 : index - count + 1;
        d.quad(index - count, next - count, next, index);
      }
    }
  }
  const center = d.vertex(p, base, 'raw', 0, 0, 1.05);
  const start = begin + (rings.length - 1) * count;
  for (let i = 0; i < count; i++) d.tri(center, start + i, start + ((i + 1) % count));
  return d;
}
function candyMaterial() {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.208,
    metalness: 0.081,
    envMapIntensity: 0.762,
    toneMapped: false,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 resinUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      resinUV = uv;`,
      );
    shader.fragmentShader =
      'varying vec2 resinUV;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p=resinUV;
      float radius=length(p);
      float back=1.-smoothstep(-.81,.07,p.y);
      float slope=dot(p,vec2(-.58,-.82));
      float band=1.-smoothstep(.004,.064,abs(radius-.893));
      float high=1.-smoothstep(.003,.029,abs(radius-.961));
      float sheen=smoothstep(.666,.917,slope);
      float window=smoothstep(.133,.88,slope)*smoothstep(.61,.929,radius)*(1.-smoothstep(.931,.98,radius));
      float streak=1.-smoothstep(.002,.031,abs(p.x*.292-p.y+.406));
      float streakLight=streak*(1.-smoothstep(.316,.742,length(p-vec2(-.014,.382))));
      float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      // Tone and directional light carry through to night. The inset catches a
      // broad reflected skylight and a narrow highlight on its front bevel.
      float room=min(outgoingLight.r,min(outgoingLight.g,outgoingLight.b));
      outgoingLight-=.72*room;
      outgoingLight*=.685+.131*back+.166*pow(max(0.,1.-radius),2.);
      outgoingLight+=diffuseColor.rgb*(.204*(1.-radius)+band*.316+high*.39);
      outgoingLight*=1.-.426*smoothstep(.95,1.,radius);
      outgoingLight+=vec3(.91,.973,1.)*(band*(.056+.177*back)+high*.567+sheen*(.226+.23*high)+.016*back+.339*window+.054*streakLight);
      outgoingLight+=vec3(.119,.241,.331)*pow(1.-facing,4.);
      #include <opaque_fragment>`,
      );
  };
  return m;
}

function pads(ws: Workshop) {
  const nums = new Clay(),
    embossed = new Clay(),
    shades = new Clay();
  const lip: Profile[] = [
    [-0.48, 1.56, 1.56, 0.19],
    [-0.395, 1.709, 1.709, 0.44],
    [-0.311, tileRadius, tileRadius, 0.78],
    [-0.15, tileRadius],
    [-0.075, 1.754],
    [-0.033, 1.695, 1.695, 1.12],
    [-0.043, 1.6],
    [-0.05, 1.568, 1.568, 0.69],
    [-0.104, 1.53, 1.53, 0.23],
  ];

  const boundary = (full: boolean) => {
    const g = new Clay();
    g.body(v(), full ? lip : [lip[0], lip[2], lip[5], lip[8]], 0xffffff, F.Plain, full ? 42 : 16);
    return g;
  };
  const rim = new Scatter('Carved ceramic edge', ws.matte, boundary(true), boundary(false), {
    near: 35,
    guard: 1,
    shadow: false,
  });
  const enamel = new Scatter('Enamel insets', candyMaterial(), resin(true), resin(false), {
    near: 35,
    guard: 1,
    shadow: false,
  });
  for (const { n, kind } of tiles) {
    const pos = offset(ws.spots[n], 0, -0.071);
    rim.plant(pos, 0, 1, kind === 'goal' || kind === 'gate' ? 0xffc43b : 0xfff2da);
    enamel.plant(ws.spots[n], 0, 1, colors[kind]);
    embossed.place(ws.spots[n], 0, 1, () => icon(embossed, kind));
    const simple = kind === 'normal';
    const a = (n % 9) / 9,
      b = 1 - (Math.floor(n / 9) + 1) / 9;
    const p = offset(ws.spots[n], 0, 0.009, simple ? 0.09 : 0.73);
    const S = simple ? 1.267 : 0.874;
    const k = nums.vertex(offset(p, -S, 0, S), 0xffffff, 'raw', a, b);
    nums.vertex(offset(p, S, 0, S), 0xffffff, 'raw', a + 1 / 9, b);
    nums.vertex(offset(p, S, 0, -S), 0xffffff, 'raw', a + 1 / 9, b + 1 / 9);
    nums.vertex(offset(p, -S, 0, -S), 0xffffff, 'raw', a, b + 1 / 9);
    nums.quad(k, k + 1, k + 2, k + 3);
    shadow(shades, offset(ws.spots[n], 0.038, -0.396, 0.022), 2.255, 2.245, 0x381310);
  }
  rim.finish(ws);
  enamel.finish(ws);
  embossed.finish(ws.root, ws.gloss, 'Cast relief icons', false);
  nums.finish(
    ws.root,
    new T.MeshBasicMaterial({
      map: numberTexture(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    'Waymarks',
    false,
    false,
  ).renderOrder = 1;
  const ao = new T.MeshBasicMaterial({
    map: radialTexture(0.682, [1, 0.81, 0.22, 0]),
    vertexColors: true,
    transparent: true,
    opacity: 0.79,
    depthWrite: false,
  });
  shades.finish(ws.root, ao, 'Pad occlusion', false, false);
}

function marker(ws: Workshop) {
  const ring = ws.add('Golden player marker');
  const rim = new T.Mesh(
    new T.TorusGeometry(1.87, 0.074, 9, 68),
    new T.MeshBasicMaterial({ color: 0xfffcb2, toneMapped: false }),
  );
  rim.rotation.x = PI / 2;
  ring.add(rim);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    toneMapped: false,
    uniforms: { time: ws.clock },
    vertexShader: `varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p;uniform float time;
      void main(){
        float a=atan(p.y,p.x);
        float pulse=sin(time*4.7);
        float dist=length(p.xy);
        float ring=exp(-abs(dist-1.89)*(5.8+.91*pulse));
        float sparks=abs(cos(a*23.+time*.84)*sin(a*11.-time*1.4))*exp(-abs(dist-1.87)*2.0);
        gl_FragColor=vec4(1.,.78,.16,ring+sparks*.87);
      }`,
  });
  const glow = new T.Mesh(new T.RingGeometry(1.37, 3.55, 96), mat);
  glow.rotation.x = -PI / 2;
  glow.renderOrder = 3;
  ring.add(glow);
  const dust = new Clay();
  const rand = new Sequence(345);
  for (let i = 0; i < 22; i++) {
    const a = rand.angle(),
      r = rand.between(0.035, 0.115),
      p = radial(v(), a, rand.between(1.78, 2.22), rand.between(0.05, 0.77));
    dust.place(p, a, 1, () => dust.badge(v(), r, 0.042, 0xffef83, 4, 0, 0.26));
  }
  const gleam = ws.unlit.clone();
  gleam.transparent = true;
  gleam.depthWrite = false;
  const glints = dust.finish(ring, gleam, 'Firefly glints', false, false);
  glints.renderOrder = 5;
  ws.ticks.push(({ active, time }) => {
    ring.visible = active >= 0 && active <= 80;
    if (!ring.visible) return;
    ring.position.copy(ws.spots[active]);
    ring.position.y += 0.025;
    rim.scale.setScalar(1 + 0.012 * Math.sin(4.6 * time));
    glints.rotation.y = time * 0.58;
    glints.position.y = 0.13 + 0.14 * Math.sin(3 * time);
  });
}

function shortcuts(ws: Workshop) {
  const lines = new Clay(),
    head = new Clay();
  const dark = 0x073041,
    jade = 0x58ffdd;
  for (const [a, b, dx, dz, h] of [
    [8, 17, 1, 10, 0],
    [32, 42, -0.9, 0, 4.8],
    [48, 55, 4, 0, 4.4],
    [61, 71, 5, -2.5, 2.8],
  ]) {
    const start = ws.spots[a],
      end = ws.spots[b];
    const mid = midway(start, end).add(v(dx, h, dz));
    const pieces = Math.round(start.distanceTo(end) / 1.632);
    const curve = new T.QuadraticBezierCurve3(start, mid, end);
    const trim = 1.831 / curve.getLength();
    const root = curve.getPointAt(trim),
      tip = curve.getPointAt(1 - trim);
    lines.pipe(
      Array.from({ length: pieces + 1 }, (_, i) => curve.getPointAt(lerp(trim, 1 - trim, i / pieces))),
      0.494,
      dark,
      F.Plain,
      8,
    );
    for (let j = 1; j < pieces - 1; j++) {
      const p = curve.getPointAt((j + 0.108) / pieces),
        q = curve.getPointAt((j + 0.823) / pieces);
      head.post(p, q, 0.262, jade, F.Plain, 8);
    }
    const p = curve.getPointAt(1 - trim * 2.093);
    lines.post(p, end, 1.398, dark, F.Plain, 9, 0.071);
    head.post(p.clone().lerp(end, 0.064), tip.clone().lerp(end, 0.639), 0.976, jade, F.Plain, 9, 0.074);
  }
  const trails = ws.add('Shortcuts in overview');
  const material = new T.MeshBasicMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexColors: true,
    transparent: true,
  });
  lines.finish(trails, material, 'Seaways', false, false).renderOrder = 8;
  head.finish(trails, material, 'Arrival arrows', false, false).renderOrder = 9;
  ws.ticks.push(({ overview, active }) => (trails.visible = overview && active >= 0));
}

export function route(ws: Workshop) {
  paving(ws);
  pads(ws);
  marker(ws);
  shortcuts(ws);
}
