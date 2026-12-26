import * as T from 'three';
import {
  Clay,
  Finish as F,
  TAU,
  PI,
  Sequence,
  v,
  polar,
  offset,
  radial,
  lerp,
  smooth,
  tone,
  mix,
  hash,
  type Point,
} from './mesh';
import { stream } from './effects';
import { gem } from './relics';
import { outcrop } from './cliffs';
import { Scatter } from './scatter';
import type { Workshop } from './workshop';

const vertex = `
  uniform float time;
  varying vec2 flow;
  varying vec3 q;
  varying float heat;
  void main(){
    q=position;
    heat=color.r;
    flow=uv;
    q.y+=.044*sin(q.x*2.82+time*1.92)+.035*sin(q.z*3.16-time*2.428);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
  }
`;
const fragment = `
  uniform sampler2D noiseMap;
  uniform float time;
  varying vec2 flow;
  varying vec3 q;
  varying float heat;
  void main(){
    float t=time;
    vec2 w=q.xz*.068+q.xy*.021;
    float speed=heat;
    vec2 uv=flow;
    uv.y-=time*speed;
    vec4 viscosity=texture2D(noiseMap,.21*uv+vec2(.087*t,.061*t));
    vec2 warp=.176*(viscosity.bg-.5);
    vec4 broad=texture2D(noiseMap,.43*uv+warp);
    vec4 cells=texture2D(noiseMap,vec2(.69,.32)*uv+warp+vec2(.0,t*.121));
    vec4 fine=texture2D(noiseMap,.81*uv+.49*warp);
    float field=dot(broad.gb,vec2(.24,.31))+.29*cells.b+.16*fine.g;
    float crust=smoothstep(.554,.657,field)*(1.-smoothstep(.56,.89,speed));
    float seam=1.-smoothstep(.005,.061,abs(field-.457));
    float bright=smoothstep(.398,.548,field);
    vec3 core=mix(vec3(1.34,.016,.0),vec3(1.33,.226,.002),bright);
    core=mix(core,vec3(1.42,.674,.056),seam*.79);
    float ember=smoothstep(.513,.733,cells.g+.26*(fine.g-.52));
    core+=ember*vec3(.08,.089,.007);
    core=mix(core,vec3(.191,.009,.001),crust*.933);
    gl_FragColor=vec4(core,1.);
    #include <colorspace_fragment>
  }
`;

function basin(d: Clay) {
  const nx = 52,
    nz = 17;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = lerp(-25, 23, i / nx),
        z = lerp(-35.995, -19.481, j / nz);
      const p = v(x, 13.547, z);
      const k = d.vertex(p, 0xffffff, 'raw', x * 0.142, z * 0.142, 0.029);
      if (i && j) d.quad(k - nx - 2, k - 1, k, k - nx - 1);
    }
  }
}
/**
 * Sweep a glowing channel over a sampled hillside. The raised basaltic banks
 * dip below the hot center, preventing a detached flat ribbon at steep bends.
 */
function river(ws: Workshop, liquid: Clay, banks: Clay, anchors: number[][], width: number, seed: number) {
  const f = ws.terrain,
    rand = new Sequence(seed);
  const spline = new T.CatmullRomCurve3(
    anchors.map(([x, z]) => v(x, 0, z)),
    false,
    'centripetal',
  );
  const n = Math.max(8, Math.round(spline.getLength() / 0.419));
  let distance = 0,
    last = v();
  const count = 5;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const mid = spline.getPointAt(t);
    const tangent = spline.getTangentAt(t);
    const side = v(-tangent.z, 0, tangent.x);
    const r = width * (0.83 + 0.232 * Math.sin(t * 12.67) + rand.between(-0.117, 0.139)) * (i < 2 ? 0.646 : 1);
    mid.y = f.y(mid.x, mid.z) + 0.226;
    const gap = f.clearance(mid.x, mid.z);
    if (i) distance += mid.distanceTo(last);
    last = mid;
    for (let j = 0; j < count; j++) {
      const u = j / (count - 1),
        h = u * 2 - 1;
      const q = mid.clone().addScaledVector(side, r * h);
      q.y = lerp(mid.y, f.y(q.x, q.z) + 0.183, 0.64) + 0.057 * (1 - h * h);
      if (gap < 2.434) q.y -= 0.46;
      const k = liquid.vertex(q, 0xffffff, 'raw', u * 0.349, distance * 0.094, 0.23);
      if (i && j) liquid.quad(k - count - 1, k - count, k, k - 1);
      if (j === 0 || j === count - 1) {
        const at = j === 0 ? 0 : 1;
        const top = q.clone().addScaledVector(side, r * h * 0.46);
        top.y += 0.161;
        const low = top.clone().addScaledVector(side, h * 0.164);
        low.y -= 0.718;
        const a = banks.vertex(offset(q, 0, -0.417), 0x58182a, F.Basalt, 0.01, t, 0.536);
        banks.vertex(offset(q, 0, 0.037), 0xff5511, F.Basalt, 0.21, t, 1.394);
        banks.vertex(top, 0x562a32, F.Basalt, 0.669, t, 1.092);
        banks.vertex(low, 0x361f2a, F.Basalt, 0.92, t, 0.637);
        if (i) {
          for (let l = 0; l < 3; l++) {
            const b = a + l;
            if (at) banks.quad(b - 8, b - 7, b + 1, b);
            else banks.quad(b - 8, b, b + 1, b - 7);
          }
        }
      }
    }
  }
}
function vent(ws: Workshop, d: Clay, basalt: Clay, pos: Point, r: number, seed: number) {
  const n = 31,
    rand = new Sequence(seed);
  // A cutaway notch faces downhill, feeding the river of melt.
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const scar = a < 0.51 || a > 5.9 ? 0.518 : 1;
    const top = r * rand.between(0.57, 0.87) * scar;
    const ring = [
      [1.447 * r, -3.77, 0x251e29],
      [1.092 * r, top * 0.46, 0x40222e],
      [0.951 * r, top, 0x672531],
      [0.747 * r, top - 0.081, 0xd73c13],
      [0.596 * r, 0.11, 0xf35112],
      [0.546 * r, -0.171, 0x9d1407],
    ];
    for (let k = 0; k < ring.length; k++) {
      const [radius, h, c] = ring[k];
      const p = radial(pos, a, radius * rand.between(0.96, 1.078), h);
      const index = basalt.vertex(p, c, F.Basalt, (i % 4) * 0.234, k * 0.2, rand.between(0.674, 1.437));
      if (k === 0) continue;
      const next = i === n - 1 ? index - (n - 1) * ring.length : index + ring.length;
      basalt.quad(index - 1, next - 1, next, index);
    }
  }
  d.body(
    pos,
    [
      [-0.147, 0.712 * r],
      [0.469, 0.623 * r],
    ],
    0xffffff,
    'raw',
    24,
  );
  const center = offset(pos, 0, 0.883);
  stream(ws, 'Sulphurous plume', {
    center,
    spread: v(0.24, 0.13, 0.29),
    count: 29,
    velocity: v(0.126, 1.916, -0.16),
    vary: v(0.346, 0.438, 0.177),
    acceleration: v(0.224, 0.231, -0.08),
    seconds: [3.16, 4.02],
    radius: [0.68, 1.569],
    color: 0xf9a37a,
    end: 0x9794a5,
    growth: 1.19,
    smoke: true,
    alpha: 0.542,
    seed,
  });
  stream(ws, 'Fire fountain', {
    center,
    count: 53,
    velocity: v(-0.174, 5.646, 0.57),
    vary: v(1.594, 2.39, 1.49),
    acceleration: v(0, -10.421, 0),
    seconds: [1.127, 1.498],
    radius: [0.06, 0.27],
    color: 0xffdc64,
    end: 0xf32201,
    seed,
    alpha: 0.963,
  });
  ws.sprite(ws.root, offset(pos, 0, 1.681, 0.5), 0xff5700, 4 * r, 0.817);
}
const channels = [
  [
    [-21, -34.1],
    [-24.3, -34.4],
    [-27.61, -32.28],
    [-31.71, -29.11],
    [-33.08, -25.83],
    [-36.25, -23.41],
  ],
  [
    [-20, -34.1],
    [-18.44, -33.4],
    [-15.4, -32.9],
    [-12.7, -31.81],
    [-13.2, -30.8],
    [-12.8, -29],
  ],
  [
    [-20.19, -35],
    [-20.72, -31.24],
    [-23.71, -28.16],
    [-25.073, -25.41],
    [-27.331, -23.15],
    [-29.32, -19.56],
  ],
  [
    [-12.18, -39.59],
    [-12.3, -37.378],
    [-15.42, -35.31],
    [-16.847, -33.42],
    [-18.4, -29.76],
    [-18.36, -28.3],
  ],
  [
    [16.521, -34.964],
    [17.69, -32.79],
    [17.91, -31.614],
    [17.77, -29.224],
    [16.562, -27.783],
  ],
  [
    [16.72, -34.66],
    [13.84, -34.39],
    [12.47, -32.76],
    [11.921, -31.07],
    [11.329, -29.51],
    [12.301, -26.456],
  ],
  [
    [18.07, -34.24],
    [21.221, -33.38],
    [23.71, -31.646],
    [23.619, -28.157],
    [22.013, -25.315],
  ],
  [
    [-5.821, -32.315],
    [-5.03, -31.35],
    [-3.443, -30.552],
    [-3.97, -28.897],
  ],
  [
    [2.617, -31.894],
    [2.217, -30.297],
    [1.604, -28.497],
    [2.339, -26.72],
  ],
];
function chimney(ws: Workshop) {
  const p = offset(ws.spots[62], -0.453, -0.7, -2.754);
  const d = new Clay();
  d.body(
    p,
    [
      [-1.735, 0.913],
      [-0.133, 0.962],
      [0.12, 0.827],
      [0.227, 0.67],
      [0.254, 0.494],
    ],
    0x574044,
    F.Basalt,
    13,
  );
  d.body(
    p,
    [
      [0.248, 0.512],
      [0.258, 0.474],
    ],
    0x1b1022,
    F.Moss,
    15,
  );
  d.finish(ws.root, ws.matte, 'Geyser vent');
  const g = ws.add('Steam column', p);
  const vapor = stream(
    ws,
    'Eruption',
    {
      center: v(0, 0.214),
      spread: v(0.159, 0, 0.199),
      count: 32,
      velocity: v(0.075, 4.72, -0.094),
      vary: v(0.717, 1.156, 0.619),
      seconds: [0.811, 1.168],
      radius: [0.334, 0.645],
      growth: 0.789,
      color: 0xfffee2,
      end: 0xb49995,
      alpha: 0.591,
      smoke: true,
    },
    g,
  );
  ws.ticks.push(({ time, event }) => {
    const burst = smooth(0.41, 0.93, Math.sin(time * 1.15));
    g.visible = event !== 62;
    g.scale.y = 0.266 + burst * 0.779;
    vapor.material.uniforms.opacity.value = 0.36 + 0.32 * burst;
  });
}

export function volcano(ws: Workshop) {
  const f = ws.terrain;
  const streams = new Clay(),
    basins = new Clay(),
    banks = new Clay();
  basin(basins);
  const rock = new Scatter('Obsidian ledges', ws.matte, outcrop(526), outcrop(526, false), {
    near: 31,
    clip: true,
  });
  const r = new Sequence(82567);
  for (const [i, path] of channels.entries()) {
    river(ws, streams, banks, path, (i < 4 ? 0.91 : 0.661) * r.between(0.849, 1.14), 45663 + i * 761);
  }
  lavafall(ws, streams, banks, -11.541, 26.473, 1.031, 1.49);
  lavafall(ws, streams, banks, -7.661, 23.512, 0.691, 2.149);
  lavafall(ws, streams, banks, -3.581, 22.941, 0.898, 2.891);
  lavafall(ws, streams, banks, 1.617, 22.586, 0.581, 0.47);
  lavafall(ws, streams, banks, 14.571, 25.942, 0.917, 1.271);
  vent(ws, basins, banks, v(-20.256, 28.44, -34.49), 3.527, 4341);
  vent(ws, basins, banks, v(16.871, 27.675, -34.37), 2.815, 61123);
  const melt = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    toneMapped: false,
    uniforms: { time: ws.clock, noiseMap: { value: ws.noise } },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  basins.finish(ws.root, melt, 'Crater mouths and hot melt', false, false);
  streams.finish(ws.root, melt, 'Lava channels', false, false);
  banks.finish(ws.root, ws.matte, 'Clinker and darkening crust');
  for (let i = 0; i < 129; i++) {
    const x = r.between(-19.88, 21.07),
      z = r.between(-31.73, -22.38);
    const gap = f.clearance(x, z);
    const y = f.y(x, z);
    if (gap < 2.813 || y > 13.649 || (Math.abs(x - 1) < 8 && r.next() < 0.64)) continue;
    const p = v(x, 13.29, z);
    const size = r.between(0.382, 1.417);
    rock.plant(
      p,
      r.angle(),
      size,
      r.pick([0x383442, 0x4d3641, 0x563339]),
      r.between(0.397, 1.21),
      r.between(0.741, 1.45),
    );
  }
  rock.finish(ws);
  const ruby = new Clay(),
    gold = new Clay();
  for (const [j, [x, z, s]] of [
    [-14.342, -18.441, 0.876],
    [-8.488, -17.996, 0.56],
    [-3.372, -23.135, 0.494],
    [2.991, -14.782, 0.566],
    [12.376, -15.571, 0.92],
    [19.644, -23.511, 1.226],
    [24.11, -24.39, 1.487],
    [32.628, -29.635, 0.906],
    [-14.283, -25.115, 1.084],
    [12.91, -37.23, 1.16],
    [-12.54, -38.51, 1.47],
    [-6.224, -31.756, 1.13],
    [26.418, -36.742, 0.947],
  ].entries()) {
    if (f.clearance(x, z) < 2.29) continue;
    const p = f.p(x, z, -0.17),
      size = s * 1.54;
    for (let i = -3; i <= 3; i++) {
      const q = offset(p, 0.176 * i * size, 0, 0.14 * Math.abs(i) * size);
      const h = size * (i === 0 ? 1.37 : r.between(0.544, 1.146)) * (1 - Math.abs(i) * 0.167);
      const a = r.angle();
      const ore = j % 4 === 2;
      gem(ore ? gold : ruby, q, h, ore ? 0xffbb07 : i % 2 === 0 ? 0xf53c05 : 0xe61905, a, -i * 0.216);
    }
    f.shade(x, z, 1.987 * s, 0.474);
  }
  ruby.finish(ws.root, ws.gloss, 'Vermilion and cinnabar crystals');
  gold.finish(ws.root, ws.bronze, 'Gold rush outcrops');
  stream(ws, 'Windborne sparks', {
    center: v(0, 13.64, -27.316),
    spread: v(20, 0.87, 5.89),
    velocity: v(1.043, 2.22, -0.538),
    vary: v(0.344, 0.877, 0.315),
    count: 173,
    seconds: [2.41, 4.27],
    radius: [0.014, 0.102],
    growth: -0.361,
    color: 0xffb21b,
    end: 0xff3302,
    additive: true,
  });
  stream(ws, 'Hot haze', {
    center: v(0, 13.37, -26.365),
    spread: v(18, 0.1, 3.59),
    velocity: v(0.196, 0.616, 0.338),
    vary: v(0.27, 0.528, 0.319),
    count: 47,
    seconds: [2.62, 3.814],
    radius: [1.52, 3.687],
    growth: 0.286,
    color: 0xff5300,
    end: 0xff5709,
    smoke: true,
    additive: true,
    alpha: 0.279,
  });
  lavaBombs(ws);
  chimney(ws);
}

/** Projecting down Y avoids a gap where an over-steep descent crosses a single
 * row on the terrain grid. Each ribbon expands a little at the lava lake. */
function lavafall(ws: Workshop, d: Clay, q: Clay, cx: number, crest: number, width: number, phase: number) {
  const n = 38,
    m = 7;
  const field = ws.terrain;
  const from = crest,
    to = 13.132;
  const rand = new Sequence(51413 + cx * 10);
  const samples = [];
  const flanks = new Clay();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x =
      cx +
      Math.sin((8.19 + phase * 1.316) * t + phase) * 0.664 +
      Math.sin(4.13 * t + phase) * 1.23 +
      0.41 * Math.sin(t * 19.611 + phase);
    const y = lerp(from, to, t);
    const vent = 0.086 + 0.914 * smooth(0, 0.146, t);
    const w =
      width *
      vent *
      (0.754 + 0.293 * t + 0.221 * Math.sin(t * 23.617 + phase) + rand.between(-0.096, 0.111)) *
      (1 + smooth(0.761, 1, t) * 0.477);
    samples.push({ x, y, w });
  }
  for (const [i, { x, y, w }] of samples.entries()) {
    const t = i / n;
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * 2 - 1;
      const u = x + a * w;
      let z = -26.334;
      while (z > -35.556 && field.y(u, z) < y - 0.113) z -= 0.119;
      z += 0.891 + 0.143 * (1 - a * a) + 0.237 * Math.sin(2.42 * t) - 0.916 * (1 - smooth(0, 0.092, t));
      const p = v(u, y, z);
      const k = d.vertex(p, 0xffffff, 'raw', (j / m) * 0.228, 0.191 * (from - y), 0.212);
      if (j && i) d.quad(k - m - 2, k - 1, k, k - m - 1);
      if (j === 0 || j === m) {
        const side = j === 0 ? -1 : 1;
        const l = q.vertex(p, 0xff6713, F.Basalt, 0, t, 0.933);
        q.vertex(offset(p, side * 0.211, 0.081, -0.131), 0xa62e0f, F.Basalt, 0.199, t);
        q.vertex(offset(p, side * 0.569, 0.061, -0.335), 0x5b3842, F.Basalt, 0.559, t, 0.831);
        q.vertex(offset(p, side * 0.643, 0, -1.877), 0x482337, F.Basalt, 0.98, t, 0.631);
        if (i)
          for (let b = l; b < l + 3; b++) {
            if (j) q.quad(b - 8, b, b + 1, b - 7);
            else q.quad(b - 8, b - 7, b + 1, b);
          }
      }
      if ((j === 0 || j === m) && i % 3 === 0) {
        const side = j === 0 ? -1 : 1;
        const s = rand.between(0.31, 0.763);
        const stone = offset(p, (0.269 + s) * side, rand.between(-0.81, 0.17), -0.482);
        if (Math.abs(0.775 * (stone.x - 8.034) + 0.632 * (stone.z + 30.487)) < 2.831 && stone.y < 22.568)
          continue;
        flanks.body(
          stone,
          [
            [-s * 2.42, 0.972 * s, 0.82, 0.438],
            [-s * 0.713, s * 1.441, s * 1.493, 0.789],
            [s * 0.672, s * 1.137, s * 1.054, 1.032],
            [s * rand.between(1.2, 2.59), s * 0.53, s * 0.78, 1.278],
          ],
          rand.pick([0x552d32, 0x482e3a, 0x583b43, 0x3f2d3e]),
          F.Basalt,
          5,
          rand.angle(),
        );
      }
      if (j === 3 && i % 12 === 8) {
        const glow = ws.sprite(ws.root, offset(p, 0, 0, 0.481), 0xff3900, 6.37 * width, 0.52);
        ws.ticks.push(({ time }) => glow.scale.setScalar(width * (6.371 + 0.681 * Math.sin(time * 2.654 + i))));
      }
    }
  }
  flanks.finish(ws.root, ws.matte, 'Lava levee splinters');
}

/** Ejecta follow separate ballistic arcs from both calderas. Their geometry
 * rotates as they cool and is never tied to a character's event dice. */
function lavaBombs(ws: Workshop) {
  const g = new Clay(),
    rnd = new Sequence(13364);
  g.body(
    v(),
    [
      [-1, 0.317],
      [-0.654, 0.847],
      [0.21, 0.914],
      [0.516, 0.773],
      [0.983, 0.336],
    ],
    0xee4b07,
    F.Gilt,
    7,
  );
  for (let i = 0; i < 6; i++) {
    const p = polar(i * 2.397, 0.61, rnd.between(-0.43, 0.341));
    g.body(
      p,
      [
        [-0.422, 0.317],
        [-0.023, 0.53],
        [0.35, 0.273],
      ],
      i % 3 === 0 ? 0xffcb2b : 0x86332b,
      F.Basalt,
      5,
      i,
    );
  }
  const data = Array.from({ length: 12 }, (_, i) => ({
    center: i < 6 ? v(-20.256, 28.975, -34.49) : v(16.871, 28.21, -34.37),
    offset: rnd.next(),
    spin: rnd.angle(),
    push: polar(rnd.angle(), rnd.between(1.218, 3.374), rnd.between(6.783, 12.394)),
    radius: rnd.between(0.132, 0.359),
  }));
  const bombs = new T.InstancedMesh(g.geometry(), ws.unlit, data.length);
  bombs.frustumCulled = false;
  bombs.name = 'Ballistic spatter';
  ws.root.add(bombs);
  const model = new T.Object3D();
  ws.ticks.push(({ time, active, overview }) => {
    bombs.visible = overview || active >= 52;
    if (!bombs.visible) return;
    let n = 0;
    for (const { center, push, radius, spin, offset } of data) {
      const t = (time + offset * 4.63) % 4.63;
      const gravity = 11.97;
      if (t > (2.1 * push.y) / gravity) continue;
      model.position.copy(center).addScaledVector(push, t);
      model.position.y -= 0.5 * gravity * t * t;
      model.scale.setScalar(radius);
      model.rotation.set(t * 4.161, spin, t * 2.173 + spin);
      model.updateMatrix();
      bombs.setMatrixAt(n++, model.matrix);
    }
    bombs.count = n;
    bombs.instanceMatrix.needsUpdate = true;
  });
}
