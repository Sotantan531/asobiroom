import { Smith, CHARGE, CORE, RANGE } from '../sim/smith';
import { Volcanic, type MiniContext, paint, clamp } from './base';
import { Batch, Skin, v, at, Copies, copper, iron, brass, medallion, gear, axisZ } from './models';
import { fire } from '../../feature/stage/sun';

function anvil(i: number) {
  const b = new Batch(144);
  b.box(v(0, -0.24), 4.08, 0.45, 4.66, 0x95451a, Skin.Deck, 0.063);
  b.box(v(0, -0.2, 2.28), 4.1, 0.28, 0.21, paint[i], Skin.Grit, 0.04);
  medallion(b, v(0, -0.21, 2.41), 0.29);
  const o = v(0.48, 0, 0.4);
  b.rod(o, at(o, 0, 0.71, 0), 0.6, 0x803421, Skin.Wood, 12, 0.48);
  for (const y of [0.14, 0.53]) b.ring(at(o, 0, y, 0), 0.53, 0.086, brass, Skin.Steel, 14);
  b.box(at(o, 0, 0.62, 0), 1.34, 0.17, 0.77, iron, Skin.Steel, 0.05);
  b.box(at(o, 0, 0.82, 0), 0.74, 0.32, 0.62, iron, Skin.Steel, 0.073);
  b.box(at(o, 0.19, 1.04, 0), 1.84, 0.24, 0.83, 0x565465, Skin.Steel, 0.047);
  b.rod(at(o, 1.07, 1.02, 0), at(o, 1.51, 1.08, 0), 0.18, iron, Skin.Steel, 8, 0.051);
  b.box(v(0, 0.28, -1.44), 3.86, 0.64, 1.18, 0x685259, Skin.Crags, 0.029);
  for (let j = 0; j < 13; j++) {
    b.rock(v((j - 6) * 0.271, 0.58, -1.44), 0.22, 0.26, 0.31, j % 2 ? 0xff4402 : 0x513128, Skin.Melt, 6);
  }
  for (const side of [-1, 1]) {
    b.rod(v(1.84 * side, 0.23, -1.5), v(1.84 * side, 4.51, -1.5), 0.226, iron, Skin.Steel, 9);
    for (const y of [1.34, 2.31, 4.31])
      b.rod(v(1.84 * side, y, -1.5), v(1.84 * side, y + 0.18, -1.5), 0.279, copper, Skin.Steel, 9);
  }
  b.box(v(0, 3.53, -1.44), 3.77, 1.01, 1.48, 0x50323a, Skin.Crags, 0.066);
  b.box(v(0, 3.03, -1.44), 3.81, 0.17, 1.63, brass, Skin.Steel, 0.056);
  gear(b, v(0, 3.58, -0.52), 0.66, 0.124, 11, axisZ);
  medallion(b, v(0, 3.58, -0.39), 0.46, paint[i]);
  return b;
}
function hammer() {
  const b = new Batch();
  b.rod(v(-0.22, 0), v(1, 0), 0.057, 0x944316, Skin.Wood, 8);
  b.box(v(0.819, 0), 0.34, 0.64, 0.361, iron, Skin.Steel, 0.073);
  b.box(v(0.819, 0.029), 0.36, 0.143, 0.383, brass, Skin.Steel, 0.042);
  return b;
}
export class SmithView extends Volcanic<Smith> {
  private stands;
  private tools;
  private metal;
  private pumps;
  constructor(ctx: MiniContext) {
    super(ctx, 'forge');
    const style = document.createElement('style');
    style.textContent =
      '.ve-panel.ve-solo .ve-gauge{width:10em;height:1.08em}.ve-panel .ve-gauge:after{background:linear-gradient(#93ff49,#08c454);box-shadow:0 0 .18em #46ffa5}';
    this.labels.root.append(style);
    this.stands = this.actors.map((_a, i) => anvil(i).mesh(this.root, this.material));
    this.tools = new Copies(this, hammer(), 4);
    const b = new Batch();
    b.box(v(), 1.24, 0.113, 0.329, 0xffffff, Skin.Steel, 0.042);
    b.rod(v(0.61, 0), v(0.979, 0), 0.15, 0xffffff, Skin.Steel, 6, 0.019);
    this.metal = new Copies(this, b, 4);
    const pump = new Batch();
    for (let j = 0; j < 5; j++)
      pump.rod(
        v(0, j * 0.168),
        v(0, j * 0.168 + 0.18),
        0.291,
        j % 2 ? 0xd65704 : 0x89381d,
        Skin.Cloth,
        9,
        0.406,
      );
    pump.rod(v(0, 0.83), v(0, 0.97), 0.4, brass, Skin.Steel, 12);
    this.pumps = new Copies(this, pump, 4);
  }
  protected present(s: Smith) {
    const t = s.time,
      span = 1.24 + s.active.length * 4.2;
    if (this.splitRows(s, 4.13, 6.61)) this.cameraTo(v(0, 9.7, 19.72), v(0, 3.98, 0.37), 9.68, 20.24, t);
    else this.cameraTo(v(0, 5.79, 12.42), v(0, 1.04, 0.6), span, Math.max(6.4, span / 1.88), t);
    this.tools.clear();
    this.metal.clear();
    this.pumps.clear();
    for (const [i, m] of this.stands.entries()) {
      m.visible = s.enabled[i];
      if (!m.visible) continue;
      const p = s.people[i],
        a = this.actors[i],
        x = p.x + this.shifts[i].x,
        y = this.shifts[i].y,
        age = p.hold ? Math.min(4, s.frame - p.at) : s.frame - p.at;
      const charged = p.hold >= CHARGE;
      const strength = clamp(p.hold / CHARGE);
      const forecast = s.upcoming && s.changeIn < 66 ? s.upcoming : 0;
      const feed = s.keys[i].b && !p.cool;
      m.position.set(x, y, 0);
      a.position(x - 0.73, y + 0.013, 0.36, 1.11, 1.14);
      a.setAction(
        p.cool ? 'scared' : age < 22 ? 'punch' : feed ? 'item' : 'idle',
        t,
        1,
        age < 22 ? age / 60 : undefined,
      );
      a.label(
        this.labels,
        1.94,
        p.cool
          ? '過熱！'
          : charged
            ? '強打！'
            : p.hold > 6
              ? Math.floor(100 * strength) + '%'
              : age >= 8 && age < 26
                ? p.last
                  ? '+' + p.last
                  : 'ミス'
                : forecast
                  ? forecast > s.goal
                    ? '次 ↑'
                    : '次 ↓'
                  : '',
      );
      const swing =
        age < 4
          ? 0.84 + age * 0.112
          : age < 9
            ? 1.288 - (age - 4) * 0.313
            : age < 12
              ? 0.036
              : 0.036 + clamp((age - 12) / 9) * 0.804;
      this.tools.at(x - 0.27, y + 1.511, 0.48, 1, 0, 0, swing);
      if (p.hold > 6) {
        const color = charged ? 0xffdd27 : 0x69eeff;
        const xh = x - 0.094;
        this.spray.add(xh, y + 2.32, 0.579, 1.38 * strength, 1.38 * strength, color, 0.87, 2, t * 4.3);
        for (let j = 0; j < 6; j++) {
          const a = t * 5.31 + 1.047 * j;
          const d = 0.28 + 0.31 * (1 - strength);
          this.spray.add(
            xh + Math.sin(a) * d,
            y + 2.32 + Math.cos(a) * d,
            0.638,
            strength * 0.16,
            strength * 0.28,
            color,
            0.93,
            3,
            a,
          );
        }
      }
      if (p.strong && age >= 8 && age < 34 && p.last)
        this.spray.burst(v(x + 0.57, y + 1.21, 0.41), (age - 8) / 60, 1.18);
      const range = charged ? CORE : RANGE;
      const glow = Math.abs(p.heat - s.goal) < range;
      this.metal.at(
        x + 0.566,
        y + 1.201,
        0.413,
        0.76 + 0.35 * clamp(p.hit / 24),
        0,
        0,
        0,
        p.heat > 0.89 ? 0xffeb67 : glow ? 0xff8f11 : p.heat > 0.42 ? 0xff461a : 0x9f9da0,
        1,
        1,
      );
      this.pumps.at(x + 1.46, y + 0.1, -0.32, 1, 0, 0, 0, undefined, feed ? 0.67 + 0.29 * Math.sin(25 * t) : 1);
      for (const dx of [-0.91, 0, 0.91]) fire(this.spray, x + dx, y + 0.71, -1.44, 0.53 + p.heat, t + dx);
      this.spray.add(x + 0.69, y + 1.26, 0.44, 1.74, 0.54, 0xff5d08, p.heat * 0.67);
      this.slots
        .get(i)
        ?.info(
          p.cool
            ? '冷却中'
            : glow
              ? charged
                ? '離す！'
                : p.hold > 6
                  ? 'ため中'
                  : '叩け！'
              : p.heat < s.goal
                ? '加熱'
                : '冷ます',
          forecast ? (forecast > s.goal ? '次 ↑' : '次 ↓') : p.chain + '連',
          p.cool ? 'alert' : glow ? 'nice' : '',
        )
        .gauge(strength, charged ? '#ffd82d' : '#cf3439', p.heat, s.goal - range, s.goal + range);
    }
    this.burst(s);
  }
}
