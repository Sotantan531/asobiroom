import * as T from 'three';
import type { MiniContext, Motion } from '../../../contracts';
import { Clay, Finish as F, PI, v, offset, polar, smooth } from '../../../world/mesh';
import { banner, brazier, gilt, plinth, sunMask } from '../../../world/relics';
import { bollard, bunting } from '../../../world/bridge';
import { type Animal, makeCrab, makeCrocodile, makeMonkey } from '../../../world/animals';
import { shadow } from '../../../world/workshop';
import { slots, seats, arrows, timeLeft } from '../rules/base';
import {
  Cipher,
  Counting,
  Changes,
  HideSeek,
  animals,
  nests,
  objects,
  animalProgress,
  crosses,
} from '../rules/memory';
import { color } from './overlay';
import { Repeater } from './repeat';
import { SetScene } from './set';
import { Grove, tuft, hibiscus } from './grove';
import { hoop, idol, offering, plinthDisc } from './props';

const gemColors = [0xff4550, 0xffb602, 0x047dff, 0x0cce62];

export class CipherView extends SetScene<Cipher> {
  private readonly keys: T.Group[] = [];
  private readonly flash: T.Sprite[] = [];
  private readonly lamps: T.MeshStandardMaterial[] = [];
  private readonly dials: T.Mesh[] = [];
  private readonly order: T.Mesh;
  constructor(ctx: MiniContext) {
    super(ctx, 22);
    const g = new Grove(this.ws, 22),
      d = g.art;
    g.canopy(-11.5, -1, 8);
    g.banks(-8, 3, 8.2);
    g.river(0, -3, 34, 33, -1.42);
    g.waterfall(v(-7, -1.42, -6.78), 3.54, 8.8, true);
    g.court(0, 0.23, 14, 6.8);
    g.gate(v(0, -0.05, -5.7), 1.6);
    for (const k of [-1, 1]) {
      idol(d, v(5.35 * k, 0, -1.87), 1.61);
      brazier(this.ws, this.root, d, g.fire, v(5.8 * k, 0, -0.45), 0.94);
      g.bloom(v(6.54 * k, 0.09, 1.23), 1.39);
      banner(d, v(3.82 * k, 5.24, -3.5), 1.28);
      plinth(d, v(2.65 * k, -0.16, -2.9), 1.17, 5.08, 1.46);
    }
    d.block(v(0, 2.27, -2.75), 5.33, 5.92, 0.94, 0x704f3d, F.Granite, 0.22);
    d.block(v(0, 2.72, -2.188), 5.64, 5.33, 0.41, 0x422a28, F.Limestone, 0.28);
    sunMask(d, v(0, 2.91, -1.68), 0.81);
    this.order = this.prop(
      'Order of the sun',
      (a) => {
        // Arrowheads on the face of the dial turn with the reading order.
        for (let j = 0; j < 7; j++) {
          const t = (j / 7) * PI * 2,
            pt = (r: number, angle: number) => v(Math.sin(angle) * r, Math.cos(angle) * r, 0);
          a.beam(pt(0.52, t), pt(0.384, t - 0.44), 0.071, 0.065, 0xfff151, F.Gilt, 0.015);
          a.beam(pt(0.52, t), pt(0.711, t - 0.267), 0.071, 0.065, 0xfff151, F.Gilt, 0.015);
        }
      },
      this.ws.unlit.clone(),
    );
    this.order.position.set(0, 2.89, -1.108);
    for (const i of seats) {
      const a = i * PI * 0.5,
        p = v(Math.sin(a) * 1.83, 2.88 + 1.65 * Math.cos(a), -1.88);
      const group = this.ws.add('Glyph ' + i, p);
      group.rotation.z = -a;
      this.keys.push(group);
      const border = new Clay(),
        centre = new Clay();
      const normal = new T.Matrix4().makeRotationX(PI * 0.5);
      border.at(normal, () => {
        border.body(
          v(),
          [
            [-0.31, 1.0],
            [0.01, 1.055],
            [0.13, 0.987],
          ],
          0x834915,
          F.Granite,
          10,
        );
        hoop(border, v(0, 0.11), 0.92, 0.086, gilt);
      });
      centre.at(normal, () =>
        centre.body(
          v(),
          [
            [0.078, 0.862],
            [0.195, 0.834],
            [0.231, 0.73],
          ],
          gemColors[i],
          F.Marble,
          24,
        ),
      );
      border.block(v(0, -0.159, 0.253), 0.36, 0.86, 0.077, 0x20223c, F.Marble, 0.031);
      for (const k of [-1, 1])
        border.beam(v(0, 0.451, 0.25), v(k * 0.448, 0.012, 0.25), 0.162, 0.343, 0x20223c, F.Marble, 0.024);
      border.block(v(0, -0.159, 0.29), 0.29, 0.79, 0.102, 0xfffff8, F.Marble, 0.043);
      for (const k of [-1, 1])
        border.beam(v(0, 0.451, 0.282), v(k * 0.435, 0.022, 0.282), 0.125, 0.269, 0xfffff8, F.Marble, 0.036);
      const material = this.ws.gloss.clone();
      material.emissive.setHex(gemColors[i]);
      this.lamps.push(material);
      this.mesh(centre, 'Engraved glyph', material, group);
      this.mesh(border, 'Arrow relief', this.ws.gloss, group);
      this.flash.push(this.ws.sprite(group, v(0, 0, 0.041), gemColors[i], 3.531, 0.79));
      this.dials.push(this.prop('Player stand', (d) => plinthDisc(d, v(), 0.96, color[i]), this.ws.gloss));
    }
    g.seal();
    this.ctx.scene.fog = new T.FogExp2(0x81cfc5, 0.019);
  }
  protected draw(s: Cipher) {
    this.frame(v(0, 2.42, -0.04), 13.39, 10, 0, 33);
    this.order.rotation.z = (s.reverse ? 1 : -1) * s.time * 0.721;
    this.order.scale.x = s.reverse ? -1 : 1;
    (this.order.material as T.MeshBasicMaterial).color.setHex(s.reverse ? 0xff6633 : 0xfff9cc);
    const order = s.reverse ? '逆から' : '順番通り';
    this.ui.mark('order', v(-4.336, 3.74, -1.497), order, s.reverse ? 'glow' : 'good');
    for (const i of seats) {
      const lit = s.lit === i;
      this.keys[i].position.z = lit ? -1.32 : -1.87;
      this.keys[i].scale.setScalar(lit ? 1.12 : 1);
      this.lamps[i].emissiveIntensity = lit ? 0.474 : 0.01;
      this.flash[i].material.opacity = lit ? 0.781 : 0;
      this.flash[i].visible = lit;
      this.dials[i].visible = s.mask[i];
    }
    for (const i of s.active) {
      const p = s.people[i],
        x = this.lane(i, 2.58),
        q = v(x, 0.23, 1.32 + 0.24 * Math.cos(x));
      this.dials[i].position.copy(q);
      const recent = p.pulse && s.frame - p.pulse < 24;
      const motion: Motion = p.wrong ? 'sad' : p.complete ? 'cheer' : recent ? 'item' : 'idle';
      const label = p.wrong
        ? '×'
        : p.complete
          ? '正解'
          : s.beat >= s.start
            ? p.position + ' / ' + s.pattern.length
            : '';
      const retry = s.hint(i);
      this.actor(
        i,
        q,
        -x * 0.066,
        retry >= 0 ? 'surprise' : motion,
        0.96,
        q.y,
        undefined,
        retry >= 0 ? 'もう一度' : label,
      );
      if (retry >= 0 && this.local.includes(i)) {
        this.ui.mark('repeat' + i, v(q.x + 0.84, q.y + 1.74, q.z), arrows[retry], 'glow');
        continue;
      }
      if (recent && p.last !== -1 && this.local.includes(i))
        this.ui.mark('input' + i, v(q.x + 0.84, q.y + 1.74, q.z), arrows[p.last], p.wrong ? 'danger' : 'good');
    }
    if (s.beat < s.start) {
      const revealed = Math.max(0, Math.min(s.pattern.length, Math.floor((s.beat - 26) / 33) + 1));
      this.ui.ribbon('光る順を覚えよう', s.pattern.map((_, k) => (k < revealed ? '◆' : '◇')).join(' '));
    } else {
      const p = s.people[this.focus],
        finished = s.active.every((j) => !!(s.people[j].complete || s.people[j].wrong));
      this.ui.ribbon(
        finished
          ? '正解'
          : p.complete
            ? '解読成功！'
            : p.wrong
              ? 'まちがい！'
              : s.hint(this.focus) >= 0
                ? '次は ' + arrows[s.hint(this.focus)] + ' ！'
                : order + 'に入力',
        finished ? s.pattern.map((_, k) => arrows[s.glyph(k)]).join('') : timeLeft(450 - s.beat) + ' 秒',
        (450 - s.beat) / (450 - s.start),
      );
    }
  }
}

export class CountView extends SetScene<Counting> {
  private readonly models: Animal[] = [makeMonkey(), makeCrocodile(), makeCrab()];
  private readonly actorsPool: Repeater[];
  private readonly shadows: Repeater;
  private readonly ropes: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 24);
    const g = new Grove(this.ws, 24),
      d = g.art;
    g.canopy(-12, -1, 8.2);
    g.waterfall(v(-2.82, -1.37, -7.47), 5.2, 9.1, true);
    g.river(0, 0, 42, 40, -1.37);
    g.court(0, -0.28, 18.6, 5.96, 1.28, true);
    d.block(v(0, 0.031, -0.28), 18.6, 1.45, 5.96, 0x673623, F.Bark);
    for (let j = 0; j < 16; j++)
      d.block(v(-7.82 + j * 1.039, 0.622, 2.72), 1.02, 0.98, 0.16, 0x955531, F.Plank, 0.05);
    g.court(0, 4.17, 14, 3.55, 0.23);
    for (let j = 0; j < 3; j++) {
      const z = -2.17 + 1.82 * j;
      const stripe = this.prop(
        'Passage line',
        (a) => {
          a.block(v(0, 1.331, z), 0.183, 0.031, 1.42, 0xffffff, F.Gilt, 0.014);
          for (const sign of [-1, 1])
            a.block(v(sign * 0.198, 1.335, z), 0.063, 0.038, 1.42, 0xffffff, F.Gilt, 0.01);
        },
        this.ws.unlit.clone(),
      );
      this.ropes.push(stripe);
      for (const y of [-0.754, 0.754]) {
        bollard(d, v(0, 1.32, z + y), 0.59, 0.079);
        d.oval(v(0, 1.94, z + y), 0.139, 0.119, 0.139, 0xffc744, F.Gilt, 10, 5);
      }
      d.block(v(0, 1.277, z), 18.7, 0.065, 1.43, 0xe7c085, F.Sand, 0.024);
      for (let x = -9; x < 9; x += 0.84)
        d.block(v(x, 1.289, z + 0.817), 0.48, 0.066, 0.094, 0xffe890, F.Sand, 0.022);
    }
    g.rail(v(-8.7, 1.28, -3.32), v(8.7, 1.28, -3.32), 6, 0.86);
    for (const k of [-1, 1]) {
      const x = 7 * k;
      for (let j = -1; j <= 1; j++) {
        g.bloom(v(x + 1.9 * k, 1.29, j * 1.48), 1.17);
        if (j !== 0) idol(d, v(x, 1.24, j * 2.79 - 0.13), 0.88);
      }
      g.bloom(v(x - k * 0.28, 0.21, 3.82), 1.27);
      bollard(d, v(x, 0, -3.26), 4.34, 0.183);
    }
    bunting(d, v(-7, 4.16, -3.29), v(7, 4.16, -3.29), 0.5, 23, [0xf93223, 0xffce14, 0x1eaaff, 0x39b758]);
    g.seal();
    this.actorsPool = this.models.map((a) => new Repeater(this.root, a.root, 16));
    const shade = new Clay();
    shadow(shade, v(), 1, 0.36);
    this.shadows = new Repeater(
      this.root,
      this.mesh(shade, 'Animal shadow', this.ws.contact, this.root, false),
      16,
    );
  }
  protected draw(s: Counting) {
    this.frame(v(0, 1.26, 0.45), 16.41, 23, 0, 34);
    for (const m of this.ropes) (m.material as T.MeshBasicMaterial).color.setHex(0xffe663);
    for (const o of s.herd) {
      if (s.beat < o.at || s.beat > o.at + o.duration) continue;
      const u = animalProgress(o, s.beat) - 0.5;
      const after = s.beat - crosses(o);
      if (after >= 0 && after < 14) {
        const door = this.ropes[o.lane];
        (door.material as T.MeshBasicMaterial).color.setHex(s.counts(o) ? 0x4dffad : 0x74ccfa);
        if (o.turns && o.kind === s.species)
          this.ui.mark('u' + o.lane, v(-o.dir * 1.88, 2.481, -2.17 + 1.82 * o.lane), '↩', 'danger');
      }
      const a = this.models[o.kind],
        x = 17.73 * u * o.dir;
      a.root.position.set(
        x,
        1.317 + (o.kind === 0 ? 0.094 * Math.abs(Math.sin(s.time * 13)) : 0),
        -2.17 + 1.82 * o.lane,
      );
      a.root.scale.setScalar([0.478, 0.383, 0.32][o.kind]);
      const shade = this.shadows.model;
      shade.position.copy(a.root.position);
      shade.position.y = 1.34;
      shade.scale.x = o.kind === 0 ? 0.56 : 0.92;
      a.root.rotation.y = o.dir * (o.kind === 2 ? 0.25 : 1.28) * (o.turns ? 1 - 2 * smooth(-7, 7, after) : 1);
      a.pose(s.time + o.at, 0.84);
      this.actorsPool[o.kind].add();
      this.shadows.add();
    }
    for (const row of this.actorsPool) row.finish();
    this.shadows.finish();
    for (const i of s.active) {
      const p = s.people[i],
        x = this.lane(i, 2.61),
        at = v(x, 0.237, 3.91);
      const result = s.beat >= s.reveal;
      const action: Motion = result ? (p.reward >= 40 ? 'cheer' : 'sad') : p.lock ? 'item' : 'idle';
      const show = this.local.includes(i);
      const value = result
        ? p.lock
          ? p.value + '匹'
          : '−'
        : p.lock
          ? '決定'
          : show
            ? p.value + '匹' + (s.stamps(i) ? ' ★' + s.stamps(i) : '')
            : '';
      this.actor(i, at, -x * 0.055, action, 0.94, at.y, undefined, value);
    }
    this.ui.ribbon(
      s.answering ? '左右で調整' : s.beat < s.ask ? animals[s.species] + ' が門を通ったら →' : '正解は',
      s.answering ? '決めたら回答！' : s.beat < s.ask ? '正解で ★×4点' : s.correct + ' 匹',
      s.answering ? (s.reveal - s.beat) / (s.reveal - s.ask) : undefined,
    );
  }
}

export class ChangesView extends SetScene<Changes> {
  private readonly exhibits: T.Mesh[] = [];
  private readonly curtains: T.Mesh[] = [];
  private readonly cursors: T.Mesh[] = [];
  private readonly pedestals = slots(5, (i) => v((i - 2) * 2.62, 1.723, -1.09));
  constructor(ctx: MiniContext) {
    super(ctx, 25);
    const g = new Grove(this.ws, 25),
      d = g.art;
    g.canopy(-12.2);
    g.gate(v(0, 0, -7.46), 1.2);
    g.river(0, 0, 43, 43, -1.07);
    g.banks(-8, 4, 8.37);
    g.court(0, 0, 15.06, 8.2);
    for (const k of [-1, 1]) {
      g.waterfall(v(6.6 * k, -1.07, -7.45), 2.73, 8.27);
      g.bloom(v(k * 6.6, 0, 0.44), 1.24);
      brazier(this.ws, this.root, d, g.fire, v(k * 6.44, 0, -2.71), 0.83);
      const curtain = this.prop('Painted shutter', (a) => {
        a.block(v(3.57 * k, 0), 7.18, 3.99, 0.21, 0x9a1116, F.Canvas, 0.057);
        for (let j = 0; j < 15; j++) {
          const x = (0.145 + j * 0.48) * k;
          a.oval(v(x, 0, 0.049), 0.266, 2.02, 0.144, j % 2 ? 0xcc2118 : 0xb70c18, F.Canvas, 8, 4);
        }
        a.block(v(3.57 * k, 1.82, 0.17), 7.18, 0.139, 0.14, gilt, F.Gilt, 0.027);
        a.block(v(3.57 * k, -1.86, 0.17), 7.18, 0.139, 0.14, gilt, F.Gilt, 0.027);
        sunMask(a, v(3.4 * k, 0, 0.17), 1.19);
      });
      this.curtains.push(curtain);
    }
    this.pedestals.forEach(({ x, z }) => {
      plinth(d, v(x, 0, z), 1.958, 1.707, 1.74, 0xbb9964);
      d.block(v(x, 1.34, z + 0.886), 1.25, 0.47, 0.098, 0x4e2f17, F.Timber, 0.041);
      shadow(g.shade, v(x, 1.732, z), 0.769, 0.624);
    });
    for (let k = 0; k < objects.length; k++)
      this.exhibits.push(this.prop('Altered offering ' + k, (a) => offering(a, v(), k), this.ws.gloss));
    for (const i of seats)
      this.cursors.push(
        this.prop('Stone marker ' + i, (a) => hoop(a, v(), 0.84, 0.062, color[i]), this.ws.gloss),
      );
    g.seal();
  }
  protected draw(s: Changes) {
    this.frame(v(0, 1.58, 0.47), 14.84, 18.1, 0, 36);
    const close = smooth(126, 149, s.beat) - smooth(156, 171, s.beat);
    this.curtains.forEach((obj, k) => {
      obj.visible = close > 0;
      obj.position.set((k ? 1 : -1) * (1 - close) * 7.4, 2.23, 0.16);
    });
    for (const e of this.exhibits) e.visible = false;
    for (let k = 0; k < 5; k++) {
      const p = this.pedestals[k],
        e = this.exhibits[s.display[k]];
      e.position.copy(p);
      e.visible = true;
      if (close === 0)
        this.ui.mark(
          'base' + k,
          offset(p, 0, -0.245, 0.992),
          String(k + 1),
          s.beat >= s.reveal && s.current.spots.includes(k)
            ? 'glow'
            : s.answering && s.marked(this.focus, k)
              ? 'good'
              : '',
        );
    }
    for (const i of seats) this.cursors[i].visible = false;
    for (const i of s.active) {
      const p = s.people[i],
        result = s.beat >= s.reveal;
      const x = this.lane(i, 2.82),
        q = v(x, 0, 2.91);
      const action: Motion = result ? (p.reward ? 'happy' : 'sad') : p.lock ? 'item' : 'idle';
      const show = this.local.includes(i);
      const label = result
        ? '＋' + p.reward
        : s.answering
          ? p.wrong
            ? '× ' + p.count + '個'
            : p.lock
              ? '全部発見！'
              : show
                ? p.value + 1 + '番　' + p.count + '/' + s.current.spots.length
                : ''
          : '';
      this.actor(i, q, -x * 0.05, action, 0.857, q.y, undefined, label);
      if (s.answering && show && !p.lock) {
        const marker = this.cursors[i];
        marker.visible = true;
        marker.position.copy(this.pedestals[p.value]);
        marker.position.y += 0.062 + 0.048 * i;
        marker.scale.setScalar(1.213 + 0.064 * Math.sin(this.time * 6));
        const local = this.local.filter((j) => s.people[j].value === p.value && !s.people[j].lock && s.mask[j]);
        const slide = (local.indexOf(i) - (local.length - 1) * 0.5) * 0.576;
        this.ui.mark('cursor' + i, offset(marker.position, slide, 1.337, 0.971), '▼', 'player', i);
      }
    }
    const total = s.current.spots.length;
    if (s.beat < s.ask) this.ui.ribbon('覚えよう！', total + ' か所変わるよ', 1 - s.beat / s.ask);
    else if (s.answering)
      this.ui.ribbon(
        s.people[this.focus].wrong
          ? 'そこは同じ！'
          : s.people[this.focus].lock
            ? '全部発見！'
            : '変わった ' + total + ' か所を選ぼう',
        timeLeft(s.reveal - s.beat) + ' 秒',
        1 - (s.beat - s.ask) / (s.reveal - s.ask),
      );
    else
      this.ui.ribbon(
        '変わったのは',
        s.current.spots
          .slice()
          .sort()
          .map((k) => k + 1)
          .join('・') + ' 番',
      );
  }
}

export class HideView extends SetScene<HideSeek> {
  private shrubs: T.Group[] = [];
  private flower: T.Group;
  private gusts: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 33);
    const g = new Grove(this.ws, 33),
      d = g.art;
    g.canopy(-12.5);
    g.banks(-8, 3, 8);
    g.river(0, -3, 36, 28, -1.19);
    g.waterfall(v(2, -1.19, -7.7), 4.42, 9.3, true);
    g.court(0, 0, 15.69, 8.52, 0, true);
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * 4.5;
      const cluster = this.ws.add('Fern hideaway', v(x, 0, -0.82));
      const leaves = new Clay();
      for (let j = 0; j < 11; j++) {
        const phi = 2.378 * j,
          r = 1.31 * Math.sqrt(j / 11),
          p = polar(phi, r, 0.22);
        leaves.oval(p, 0.848, 0.658, 0.704, 0x367315, F.Moss, 8, 4);
        tuft(leaves, g.rng, offset(p, 0, 0.12), 1.04, 10);
        if (j % 3 === 0) hibiscus(leaves, offset(p, 0, 0.73, 0.44), 0.84, [0xff2831, 0xffed87, 0xff8347][k]);
      }
      this.mesh(leaves, 'Shaking fronds', this.ws.leaves, cluster, false);
      this.shrubs.push(cluster);
      shadow(g.shade, v(x, 0.028, -0.82), 2.11, 1.55);
    }
    for (const k of [-1, 1]) {
      idol(d, v(k * 6.55, 0, -2.83), 1.41);
      g.bloom(v(k * 6.83, 0, 1.08), 1.31);
    }
    for (let k = 0; k < 13; k++) {
      const gust = this.prop(
        'Wind trail',
        (a) => {
          a.oval(v(), 0.24, 0.057, 0.083, k % 3 === 0 ? 0xfff348 : 0xadff78, F.Moss, 7, 4);
          a.post(v(-0.13), v(-0.99), 0.018, 0xd3ffff, F.Marble, 6);
        },
        this.ws.unlit,
      );
      this.gusts.push(gust);
    }
    this.flower = this.ws.add('Golden blossom');
    this.prop(
      'Prize bloom',
      (a) => {
        hibiscus(a, v(), 1.26, 0xffb600);
        hoop(a, v(0, -1.82), 1.828, 0.077, 0xffde56);
      },
      this.ws.gloss,
      this.flower,
    );
    this.ws.sprite(this.flower, v(0, 0.24, 0.14), 0xffbd3e, 2.7, 0.81);
    g.rail(v(-7, 0, -4.1), v(7, 0, -4.1), 5, 0.98, true);
    g.seal();
  }
  protected draw(s: HideSeek) {
    this.frame(v(0, 1.092, 0.19), 15.16, 19.5, 0, 35);
    this.flower.position.set(this.shrubs[s.golden].position.x, 1.874, -0.544);
    this.flower.rotation.y = Math.sin(2 * s.time) * 0.51;
    for (const [k, g] of this.gusts.entries()) {
      g.visible = s.windCue;
      if (!g.visible) continue;
      const u = (k * 0.384 - s.until / 46) % 1;
      g.position.set(-8.01 + u * 16.02, 1.023 + 0.36 * Math.sin(k * 1.731 + 11 * u), -0.71 + 0.07 * k);
      g.rotation.z = 0.31 * Math.cos(k * 1.731 + 11 * u);
      g.scale.setScalar(0.76 + 0.231 * (k % 3));
    }
    this.shrubs.forEach((q, k) => {
      q.rotation.z = s.windCue
        ? -0.18 + 0.076 * Math.sin(this.time * 23 + 2 * k)
        : s.reveal
          ? 0.094 * Math.sin(this.time * 10 + k)
          : 0.011 * Math.sin(this.time * 2.2 + k);
      q.scale.y = s.reveal ? 0.55 : 1;
      this.ui.mark(
        'fern' + k,
        v(q.position.x, s.reveal ? 0.01 : k === s.golden ? 2.511 : 1.87, s.reveal ? 3.21 : -0.03),
        (s.reveal ? nests[k] : ['← ＋ 決める', '決める', '→ ＋ 決める'][k]) + (k === s.golden ? ' ×2' : ''),
        k === s.golden ? 'glow' : s.reveal ? 'good' : '',
      );
      // Previous votes come only from the public reveal log. Do not expose
      // this round's hide or search before the locked reveal tick.
      const round = s.turn - (s.reveal ? 0 : 1);
      if (round < 0) return;
      const field = s.reveal || s.hide ? 'seek' : 'hide';
      const seen = s.active.filter((i) => s.history[i][round]?.[field] === k).sort();
      if (!seen.length) return;
      const prefix = s.reveal ? '探した' : s.hide ? '前に探索' : '前に隠れた';
      this.ui.mark(
        'history' + k,
        v(q.position.x, s.reveal ? 2.84 : 0.08, s.reveal ? -0.18 : 3.587),
        prefix + ' ' + seen.map((i) => i + 1 + 'P').join(' '),
        s.reveal ? 'good' : '',
      );
    });
    for (const i of s.active) {
      const p = s.people[i];
      const lock = (s.hide ? p.hide : p.seek) >= 0;
      if (s.reveal && p.hide >= 0) {
        const here = s.active.filter((j) => s.people[j].hide === p.hide);
        const at = here.indexOf(i),
          x = 4.5 * (p.hide - 1) + (at - (here.length - 1) * 0.5) * 1.32;
        const jump = Math.max(0, 1 - ((s.beat - 334) / 19) ** 2);
        const q = v(x, 0.03 + jump * 0.663, 1.26 + 0.29 * (at % 2));
        this.actor(i, q, -x * 0.075, p.caught ? 'surprise' : 'cheer', 0.83, 0.02, undefined, '＋' + p.reward);
      } else {
        const x = this.lane(i, 2.72);
        this.actor(
          i,
          v(x, 0, 2.36),
          -x * 0.05,
          s.reveal ? 'sad' : lock ? 'item' : 'idle',
          0.932,
          0,
          undefined,
          s.reveal ? '−' : lock ? '決定' : '',
        );
      }
    }
    this.ui.ribbon(
      s.reveal ? '答え合わせ' : s.hide ? (s.windCue ? '風！ 今隠れよう' : 'どこに隠れる？') : 'どこを探す？',
      s.reveal
        ? '隠れ成功 15点・発見 12点'
        : s.hide
          ? s.windCue || s.until > 0
            ? '風の間 ＋12'
            : '金の花は2倍！'
          : '別の茂みで発見 ＋6',
      s.reveal ? undefined : s.hide ? 1 - s.beat / 162 : (315 - s.beat) / 153,
    );
  }
}
