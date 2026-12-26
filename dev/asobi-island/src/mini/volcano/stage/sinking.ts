import { Volcanic, paint, type MiniContext, clamp } from './base';
import { Sinking, CHOICE } from '../sim/sinking';
import { Batch, Skin, v, polar, tau, at, tile, brass, iron, copper, medallion } from './models';
import { Tags } from './tags';

function block() {
  const b = new Batch(198);
  tile(b, v(), 1.48, 2.2, 8, Math.PI / 8, 0xac8467);
  b.ring(v(0, 0.002), 1.138, 0.024, brass, Skin.Steel, 24);
  b.ring(v(0, -0.46), 1.32, 0.038, copper, Skin.Steel, 8);
  for (let j = 0; j < 8; j++) {
    const a = (j * tau) / 8;
    b.box(polar(a, 1.29, 0.007), 0.19, 0.012, 0.079, iron, Skin.Grit, 0, a);
  }
  return b;
}
function fracture() {
  const b = new Batch(49);
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5;
    const path = [
      v(0, 0.023, 0),
      polar(a, 0.43, 0.023),
      polar(a + 0.33, 0.72, 0.023),
      polar(a + 0.16, 1.08, 0.023),
      polar(a + 0.33, 1.34, 0.019),
    ];
    b.sweep(path, [0.082, 0.069, 0.047, 0.064, 0.036], 0x471313, Skin.Grit, 5);
    b.sweep(
      path.map((p) => at(p, 0, 0.034, 0)),
      [0.064, 0.047, 0.036, 0.041, 0.019],
      0xff4209,
      Skin.Melt,
      5,
    );
    b.rod(path[2], polar(a - 0.37, 1.09, 0.034), 0.026, 0xff7014, Skin.Melt, 5, 0.011);
  }
  return b;
}
function startingRock(i: number) {
  const b = new Batch();
  tile(b, v(), 1.44, 2.4, 8, Math.PI / 8, 0xa58159);
  b.ring(v(0, 0.025), 1.12, 0.067, paint[i], Skin.Melt, 20);
  medallion(b, v(0, -0.45, 1.31), 0.36, paint[i]);
  return b;
}

export class SinkingView extends Volcanic<Sinking> {
  private stones;
  private cracks;
  private start;
  private glyphs;
  constructor(ctx: MiniContext) {
    super(ctx, 'abyss');
    this.landscape.floor.position.y = -0.94;
    const rock = block(),
      fissure = fracture();
    this.stones = Array.from({ length: 5 }, () => rock.mesh(this.root, this.material));
    this.cracks = this.stones.map(() => fissure.mesh(this.root, this.material));
    this.start = this.actors.map((_a, i) => startingRock(i).mesh(this.root, this.material));
    this.glyphs = new Tags(this);
    const style = document.createElement('style');
    style.textContent = '.fi-layer.shared .fi-alert{top:13.6%!important;bottom:auto}';
    this.labels.root.append(style);
  }
  protected present(s: Sinking) {
    const t = s.time,
      w = s.wave,
      reveal = s.air >= 36;
    const shared = this.panels.length > 1 && this.camera.aspect > 1.2;
    this.cameraTo(
      v(0.37 * Math.sin(t * 0.46), 10.63, 10.85),
      v(0, shared ? 0.31 : 0.54, shared ? 1.19 : 0.24),
      15.68,
      10.29,
      t,
    );
    const emerge = clamp(s.age / 18),
      down = clamp((s.air - 38) / 23);
    const steam = s.age - w.show - 18;
    const select = s.phase === 'choose',
      clue = s.phase === 'clue';
    const z = -1.88;
    for (let j = 0; j < this.stones.length; j++) {
      const m = this.stones[j],
        c = this.cracks[j];
      m.visible = j < w.count;
      c.visible = false;
      if (!m.visible) continue;
      const safe = j === w.safe;
      const moves = s.moving(j) || (!safe && reveal);
      const clue = w.clues[j];
      const targetX = s.position(j);
      const wiggle = moves ? 0.067 * clue.strength : 0;
      const h = -1.79 * (1 - emerge) ** 2 - (safe ? 0 : down ** 2 * 3.94) + wiggle * Math.cos(36 * t + j);
      const x = targetX + wiggle * Math.cos(t * 57 + j);
      m.position.set(x, h, z);
      m.rotation.set(wiggle * Math.sin(31 * t), 0, wiggle * Math.cos(t * 32 + j) + (!safe ? down * 0.62 : 0));
      if (moves) {
        c.visible = true;
        c.position.copy(m.position);
        c.quaternion.copy(m.quaternion);
        c.rotateY(clue.angle);
        for (let k = 0; k < 9; k++) {
          const u = (t * 1.97 + k * 0.618) % 1;
          this.spray.add(x + Math.cos(k), h + u * 0.78, z + Math.sin(k), 0.11, 0.24, 0xff8106, 1 - u, 4);
        }
      }
      if (s.air < 0) this.glyphs.add(x, h + 0.021, z - 1.55, String(j + 1), select ? 'gold' : '');
      if (steam >= -3 && steam < 34) {
        for (let j = 0; j < 17; j++) {
          const u = clamp((steam + (j % 4)) / 34);
          const a = 0.76 * Math.sin(Math.PI * u);
          this.spray.add(
            targetX + 1.21 * Math.cos(j * 5.1),
            0.08 + 1.8 * u,
            z + 0.57 * Math.sin(j * 2.4),
            2.1 + u,
            2.14 + u,
            0xffe7c7,
            a,
          );
        }
      }
    }
    for (const [i, m] of this.start.entries()) {
      m.visible = s.enabled[i];
      if (!m.visible) continue;
      const p = s.people[i],
        a = this.actors[i];
      m.position.set(p.home, -down * 3.4, 2.74);
      const u = p.locked ? clamp(s.air / 36) : 0,
        jump = 4 * u * (1 - u);
      const pack = s.active.filter((n) => s.people[n].choice === p.choice && s.people[n].locked).sort();
      const index = pack.indexOf(i),
        count = pack.length;
      const tx = s.position(p.choice) + (count > 1 ? (index % 2 ? 1 : -1) * 0.49 : 0);
      const tz = z + (count > 2 ? (index >= 2 ? 0.52 : -0.52) : 0);
      const x = p.home * (1 - u) + tx * u,
        zz = 2.74 * (1 - u) + tz * u;
      const falling = reveal && !p.reward;
      if (falling && down > 0.73) a.hide();
      else {
        const y = 0.061 + jump * 1.73 - (falling ? 3.4 * down : 0);
        a.position(x, y, zz, Math.sin(u * Math.PI) * Math.sign(tx - p.home) * 0.89, 0.99 - 0.23 * u, 0.12);
        a.shadow.visible = !falling && jump < 0.11;
        a.setAction(
          falling ? 'fall' : reveal ? 'cheer' : jump ? 'jump' : p.locked ? 'happy' : 'idle',
          t,
          1,
          jump ? s.air / 60 : undefined,
        );
        a.label(
          this.labels,
          1.93,
          reveal
            ? shared
              ? ''
              : p.reward
                ? '+' + p.reward
                : '！'
            : p.locked && s.air < 0
              ? p.early
                ? '先読み'
                : '決定'
              : '',
        );
      }
      const panel = this.slots.get(i);
      if (!panel) continue;
      if (select || clue) {
        const help = p.choice < 0 && s.frame - p.warn < 22;
        panel
          .info(
            p.locked
              ? p.early
                ? '早決め'
                : '決定'
              : help
                ? '左右で'
                : clue
                  ? s.earlyWindow
                    ? '先読み'
                    : '観察'
                  : '選ぶ',
            '',
            help ? 'alert' : clue ? 'gold' : '',
          )
          .gauge()
          .choices(
            w.clues.map((_c, n) => String(n + 1)),
            p.choice,
          );
      } else {
        const time = clamp((s.age - 18) / w.show);
        panel
          .info(
            reveal
              ? p.reward
                ? '成功！'
                : '沈んだ！'
              : clue
                ? 'ヒビを覚える'
                : s.air > 0
                  ? 'ジャンプ！'
                  : '次の岩',
            p.score + '点',
            reveal ? (p.reward ? 'nice' : 'alert') : '',
          )
          .gauge(clue ? 1 - time : undefined, '#ffbd15')
          .choices([], -1);
      }
    }
    const alert = clue
      ? s.earlyWindow
        ? '先読みで +135点！'
        : 'ヒビを見て！'
      : select
        ? '左右で選んでジャンプ！'
        : s.phase === 'steam'
          ? 'どの岩だった？'
          : '';
    this.labels.alert(alert, clue ? clamp(1 - (s.age - 18) / w.show) : clamp(-s.air / CHOICE));
    this.glyphs.flush();
    this.burst(s);
  }
}
