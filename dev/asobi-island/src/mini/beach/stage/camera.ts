import {
  BeachStage,
  Batch,
  Skin,
  v,
  tau,
  paint,
  cream,
  ink,
  brass,
  axisX,
  axisY,
  axisZ,
  clamp,
  type MiniContext,
  set4,
  seats,
} from './base';
import { Camera, birdAt, flying } from '../rules/camera';
import { bush, palm } from '../../feature/stage/island';

function harbor(b: Batch) {
  // Red-and-white keeper's tower over a tidewashed headland.
  const x = 10.31,
    z = -10.192;
  for (let j = 0; j < 16; j++) {
    const a = j * 2.4,
      rx = x + Math.sin(a) * 1.748,
      rz = z + Math.cos(a) * 1.762;
    b.rock(v(rx, -0.6, rz), 1.287, 1.793 + 0.76 * b.random(), 1.017, 0x8f715e, Skin.Crags, 9, 0x7ca52f);
    bush(b, v(rx, 1.145, rz), 0.912, 7);
  }
  for (let k = 0; k < 5; k++) {
    const y = 1.108 + k * 1.134;
    b.rod(
      v(x, y, z),
      v(x, y + 1.142, z),
      0.977 - k * 0.084,
      k % 2 ? 0xf53324 : cream,
      Skin.Stone,
      18,
      0.978 - (k + 1) * 0.084,
    );
    b.box(v(x - 0.157, y + 0.47, z + 0.932 - k * 0.084), 0.237, 0.345, 0.152, ink, Skin.Wood, 0.064);
  }
  b.rod(v(x, 6.827, z), v(x, 7.881, z), 0.492, 0xff9a1b, Skin.Melt, 16);
  for (const height of [6.81, 7.903]) {
    b.rod(v(x, height - 0.071, z), v(x, height + 0.069, z), 0.872, ink, Skin.Steel, 19);
    b.ring(v(x, height + 0.077, z), 0.855, 0.044, brass, Skin.Steel, 20);
  }
  b.rod(v(x, 7.943, z), v(x, 8.661, z), 0.93, 0xde2817, Skin.Plain, 17, 0.079);
  b.ball(v(x, 8.686, z), 0.107, 0.16, 0.107, brass, Skin.Steel);
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9,
      rx = x + 0.536 * Math.cos(a),
      rz = z + 0.536 * Math.sin(a);
    b.rod(v(rx, 6.827, rz), v(rx, 7.876, rz), 0.041, ink, Skin.Steel, 6);
  }
  palm(b, v(-7.981, -0.77, -1.62), 6.472, 0.247, 0.93, 1);
  for (const side of [-1, 1]) {
    b.rod(v(side * 5.378, -0.217, 0.535), v(side * 5.378, 1.268, 0.535), 0.084, 0xb96926, Skin.Wood, 12);
    b.ring(v(side * 5.378, 1.139, 0.535), 0.115, 0.041, cream, Skin.Rope);
  }
}
function gull(b: Batch, gold: boolean) {
  const feather = gold ? 0xffbd09 : cream,
    beak = gold ? 0xff4a19 : 0xff9414;
  b.sweep(
    [v(-0.407, 0.055, 0), v(-0.211, 0.026, 0), v(0.041, 0.009, 0), v(0.18, 0.056, 0), v(0.236, 0.114, 0)],
    [0.028, 0.114, 0.178, 0.124, 0.072],
    feather,
    Skin.Plain,
    13,
  );
  b.rod(v(-0.119, -0.103, 0), v(-0.242, -0.182, 0), 0.017, beak, Skin.Plain, 6);
  b.ball(v(0.174, 0.121, 0), 0.165, 0.157, 0.145, feather, Skin.Plain, 16, 11);
  b.sweep(
    [v(0.272, 0.095, 0), v(0.382, 0.113, 0), v(0.462, 0.077, 0)],
    [0.066, 0.048, 0.014],
    beak,
    Skin.Plain,
    8,
  );
  for (const side of [-1, 1]) {
    b.ball(v(0.221, 0.157, side * 0.121), 0.042, 0.047, 0.037, ink, Skin.Plain, 10, 7);
    b.ball(v(0.236, 0.174, side * 0.151), 0.016, 0.014, 0.009, cream, Skin.Melt, 7, 5);
    b.sweep(
      [v(-0.211, 0.062, side * 0.038), v(-0.342, 0.075, side * 0.072), v(-0.48, 0.119, side * 0.111)],
      [0.071, 0.052, 0.006],
      gold ? 0xec6312 : 0x5283a6,
      Skin.Plain,
      7,
    );
    b.ball(v(0.221, 0.092, side * 0.138), 0.037, 0.016, 0.014, 0xff8e56);
  }
  if (gold) {
    b.ring(v(0.166, 0.263, 0), 0.087, 0.024, brass, Skin.Steel, 13);
    for (let k = 0; k < 5; k++)
      b.rod(
        v(0.166 + 0.074 * Math.cos((k * tau) / 5), 0.269, 0.074 * Math.sin((k * tau) / 5)),
        v(0.166 + 0.117 * Math.cos((k * tau) / 5), 0.391, 0.117 * Math.sin((k * tau) / 5)),
        0.051,
        brass,
        Skin.Steel,
        6,
        0.004,
      );
  }
}
function wing(b: Batch, gold: boolean, side: number) {
  const bright = gold ? 0xffdd44 : cream;
  for (let k = 0; k < 6; k++) {
    const u = k / 5;
    const tip = v(-0.403 + u * 0.417, 0.087 + 0.116 * u, side * (0.258 + u * 0.357));
    b.sweep(
      [v(-0.119 + 0.168 * u, 0, side * 0.059), v(-0.092 + 0.183 * u, 0.086, side * 0.305), tip],
      [0.038, 0.059, 0.012],
      k > 3 ? (gold ? 0xf27313 : 0x4381bc) : bright,
      Skin.Plain,
      7,
    );
  }
}
function lens(b: Batch, tint: number) {
  b.box(v(), 0.548, 0.299, 0.237, ink, Skin.Plain, 0.048);
  b.box(v(0.009, 0.038, 0.072), 0.49, 0.226, 0.147, tint, Skin.Plain, 0.033);
  b.box(v(-0.086, 0.167, 0), 0.187, 0.111, 0.166, ink, Skin.Plain, 0.029);
  b.rod(v(0, 0, 0.081), v(0, 0, 0.268), 0.124, ink, Skin.Steel, 15);
  b.ring(v(0, 0, 0.246), 0.139, 0.023, brass, Skin.Steel, 16, axisZ);
  b.ball(v(0, 0, 0.265), 0.1, 0.105, 0.021, 0x0a699c, Skin.Steel);
  b.ball(v(-0.048, 0.046, 0.286), 0.018, 0.023, 0.013, cream, Skin.Melt);
}
function finder(b: Batch, tint: number, active: boolean) {
  if (active) {
    b.ring(v(), 1, 0.038, ink, Skin.Plain, 48, axisZ);
    b.ring(v(0, 0, 0.029), 1, 0.023, cream, Skin.Melt, 48, axisZ);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * tau) / 4,
      dir = v(Math.sin(a), Math.cos(a), 0);
    const target = (r: number) => v(dir.x * r, dir.y * r, 0.06);
    const arc = Array.from({ length: 8 }, (_, j) =>
      v(Math.sin(a + 0.239 + j * 0.153), Math.cos(a + 0.239 + j * 0.153), 0.07),
    );
    b.sweep(arc, active ? 0.048 : 0.022, tint, Skin.Plain, 6);
    if (active) b.rod(target(0.833), target(1.063), 0.033, cream, Skin.Melt, 6);
    if (active) b.rod(target(0.049), target(0.143), 0.013, tint, Skin.Melt, 5);
  }
}
export class CameraView extends BeachStage<Camera> {
  private zoom = 0;
  private readonly flock = [false, true].map((gold) => ({
    body: this.repeats(9, (b) => gull(b, gold)),
    wings: [-1, 1].map((side) => this.repeats(9, (b) => wing(b, gold, side))),
  }));
  private readonly bands = this.repeats(
    12,
    (b) => {
      b.ring(v(), 0.169, 0.051, 0x035779, Skin.Plain, 14, axisZ);
      b.ring(v(), 0.151, 0.035, 0x09e8ec, Skin.Melt, 14, axisZ);
      b.seal(v(0, 0, 0.028), 0.137, 5, axisX, axisY, 0xffc000);
    },
    false,
  );
  private readonly cameras = set4((i) => this.part((b) => lens(b, paint[i])));
  private readonly reticles = set4((i) =>
    this.part((b) => finder(b, paint[i], this.labels.local.includes(i)), false, false),
  );
  private readonly pedestals = this.repeats(4, (b) => {
    b.rod(v(), v(0, 0.196, 0), 0.518, 0xb7672a, Skin.Deck, 17);
    b.ring(v(0, 0.185, 0), 0.512, 0.032, brass, Skin.Rope, 18);
    b.rod(v(0, 0.197, 0), v(0, 0.226, 0), 0.514, 0xf9c777, Skin.Wood, 17);
  });
  private readonly receipts = set4((i) =>
    this.repeats(
      9,
      (b) => {
        b.rod(v(), v(0, 0, 0.021), 0.084, paint[i], Skin.Plain, 11);
        b.sweep(
          [v(-0.044, 0.001, 0.033), v(-0.009, -0.031, 0.033), v(0.047, 0.037, 0.033)],
          0.014,
          cream,
          Skin.Melt,
          6,
        );
      },
      false,
    ),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 53, 'pier');
    this.part(harbor);
    this.sun.color.setHex(0xffedc0);
    this.hemi.groundColor.setHex(0xffcea4);
  }
  protected renderGame(s: Camera, dt: number) {
    const p = s.crew[this.focusSeat];
    // The player at a shared display still gets the precision reticle; only
    // a single local photographer can move the common camera without
    // pushing another person's targets out of the frame.
    const want = p.scope && !this.hud.shared && !this.reduced ? 1 : 0;
    this.zoom += (want - this.zoom) * (dt <= 0 ? 1 : 1 - Math.exp(-Math.min(0.09, dt) * 12));
    const cx = p.x * this.zoom * 0.881,
      cy = 2.357 + (p.y - 2.357) * this.zoom * 0.813;
    const adjust = Math.max(1, 1.682 / this.camera.aspect);
    this.see(
      v(cx, cy - 0.317, ((this.hud.shared ? 12.66 : 11.303) * adjust) / (1 + 0.765 * this.zoom)),
      v(cx, cy, 0),
      36.967,
    );
    this.pedestals.clear();
    this.bands.clear();
    let pairing = false;
    const platform = this.hud.shared ? 0.228 : 0;
    const badges: { x: number; y: number }[] = [];
    for (const f of this.flock) {
      f.body.clear();
      for (const w of f.wings) w.clear();
    }
    for (const m of this.receipts) m.clear();
    for (let j = 0; j < s.birds.length; j++) {
      const g = s.birds[j];
      if (!flying(g, s.frame)) continue;
      const q = birdAt(g, s.frame),
        f = this.flock[Number(g.gold)];
      if (
        g.wing === -1 &&
        this.labels.local.some((i) => !s.crew[i].prints.includes(j) && !s.crew[i].prints.includes(j + 1))
      ) {
        const mate = birdAt(s.birds[j + 1], s.frame);
        const span = Math.hypot(q.x - mate.x, q.y - mate.y);
        const close = span < 1.47;
        if (close) pairing = true;
        for (let k = 1; k <= 5; k++) {
          const u = k / 6;
          this.spray.add(
            q.x + (mate.x - q.x) * u,
            q.y + (mate.y - q.y) * u,
            0.065,
            0.073,
            0.073,
            close ? 0x01fff5 : 0xffd236,
            0.92,
            0,
          );
        }
        this.bands.add((q.x + mate.x) * 0.5, (q.y + mate.y) * 0.5, 0.087, close ? 1.064 : 0.779);
      }
      const yaw = g.from > 0 ? Math.PI - 0.261 : 0.261;
      const tilt = Math.cos(g.phase + s.time * 2.21) * 0.172;
      const scale = g.gold ? 1.115 : 1.008;
      f.body.add(q.x, q.y, 0, scale, yaw, tilt);
      const flap = 0.93 * Math.sin(s.time * (g.gold ? 11.422 : 8.716) + g.phase) - 0.165;
      for (let k = 0; k < 2; k++) f.wings[k].add(q.x, q.y, 0, scale, yaw, tilt, (k * 2 - 1) * flap);
      for (const i of this.labels.local)
        if (s.enabled[i] && s.crew[i].prints.includes(j)) {
          this.receipts[i].add(
            q.x + s.spots[i] * 0.145 * Number(this.hud.shared),
            q.y - 0.316,
            0.137,
            this.hud.shared ? 0.856 : 1.17,
          );
        }
      if (g.gold && !p.prints.includes(j)) this.glitter(q.x, q.y - 0.246, 0.121, s.time, 0.638);
    }
    for (const i of seats) {
      const c = s.crew[i],
        camera = this.cameras[i],
        ring = this.reticles[i],
        x = s.spots[i] * 2.452;
      camera.visible = ring.visible = s.enabled[i];
      if (!s.enabled[i]) continue;
      const local = this.labels.local.includes(i);
      const frame = s.frame - c.shot;
      if (this.hud.shared) this.pedestals.add(x, 0, 0.732);
      const text =
        this.zoom > 0.22 || this.hud.shared
          ? '-'
          : frame < 31
            ? c.bonus
              ? (c.flock ? 'ペア ' : '') + '+' + c.bonus
              : '空振り'
            : '';
      this.actor(
        s,
        i,
        x,
        platform + 0.008,
        0.732,
        0.529,
        frame < 24 ? (c.bonus ? 'cheer' : 'surprise') : 'item',
        text,
        0.072 * (c.x - x),
        platform,
      );
      camera.scale.setScalar(0.736);
      camera.position.set(x + 0.031, platform + 0.441, 0.986);
      camera.rotation.set(-0.204, 0.073 * (c.x - x), 0);
      const radius = c.scope ? 0.434 : 0.803;
      const z = local ? 0.384 : 0.174;
      // Align the crosshair with the physical capture circle at z = 0.
      const u = 1 - z / this.camera.position.z;
      ring.position.set(c.x * u + cx * (1 - u), c.y * u + this.camera.position.y * (1 - u), z);
      ring.scale.setScalar(radius * u);
      if (local) {
        // Reserve one of eight label positions around the viewfinder. Multiple
        // local players often go after a single rare bird at the same time.
        for (let k = 0; k < 8; k++) {
          const theta = ((k + (this.hud.shared ? i * 2 : 0)) * tau) / 8;
          const loc = v(
            c.x + Math.sin(theta) * (radius + 0.246),
            c.y + Math.cos(theta) * (radius + 0.182),
            0,
          ).project(this.camera);
          const sx = clamp((1 + loc.x) * 50, 5, 95);
          let sy = clamp((1 - loc.y) * 50, 14.85, 68.6);
          const blocked = (y: number) =>
            badges.some((prev) => Math.abs(sx - prev.x) < 6.65 && Math.abs(y - prev.y) < 5.4);
          if (blocked(sy)) {
            if (k < 7) continue;
            // At a clamped screen edge even the eighth position can overlap.
            // Each of three prior badges can mask at most two of these rows.
            let best = Infinity,
              selected = sy;
            for (let row = 15; row <= 68; row += 6.5) {
              const gap = Math.abs(row - sy);
              if (gap < best && !blocked(row)) {
                best = gap;
                selected = row;
              }
            }
            sy = selected;
          }
          badges.push({ x: sx, y: sy });
          this.hud.badge(i + 1 + 'P' + (c.scope ? ' ×2' : ''), sx, sy, '', i);
          break;
        }
        if (frame < 11) this.spray.add(c.x, c.y, 0.5, radius * 2, radius * 2, cream, 0.6 * (1 - frame / 11), 1);
      }
      if (frame < 14)
        this.spray.add(camera.position.x, platform + 0.521, 1.162, 0.676, 0.739, 0xfafffe, 1 - frame / 14, 3);
    }
    const loaded = clamp((s.frame - p.shot) / 36);
    const prompt = pairing ? '★のペアはズームなし！' : '';
    const tip =
      s.frame - p.rush < 38
        ? 'ペア成功 +' + s.familyBonus + '点'
        : s.frame - p.shot < 27 && p.near
          ? 'ど真ん中！'
          : p.scope
            ? 'ズームで２倍！'
            : prompt;
    this.hud.meter(
      'シャッター',
      loaded,
      tip || (loaded === 1 ? '準備OK' : '待って'),
      loaded === 1 ? '#3ce25a' : '#ffb92a',
    );
    this.hud.note(this.hud.shared ? prompt : '', 'cold');
    this.spray.add(10.31, 7.222, -9.478, 4.483, 4.416, 0xffda5a, 0.612 + 0.29 * Math.cos(s.time * 1.867), 0);
  }
  protected override gauge(s: Camera, i: number) {
    const p = s.crew[i];
    return (
      s.scores[i] +
      '点　' +
      (s.frame - p.shot >= 36 ? 'OK' : p.bonus ? (p.flock ? 'ペア+' : '+') + p.bonus : '待機')
    );
  }
}
