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
import { Drums } from '../rules/drums';
import { pennants, palm, bush, hibiscus, crab } from '../../feature/stage/island';

const red = 0xf32c27,
  blue = 0x008cfb;
function plaza(b: Batch) {
  // A scalloped stage lined with lanterns and palm leaves, out beyond the jetty.
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.08;
    b.box(v(x, -0.085, -1.76), 1.072, 0.154, 6.012, i % 2 ? 0xce7830 : 0xd28b42, Skin.Deck, 0.034);
    for (const z of [-4.579, 1.116]) {
      b.rod(v(x, -1.232, z), v(x, 0.033, z), 0.128, 0x955825, Skin.Bark, 12);
      b.ring(v(x, -0.012, z), 0.141, 0.031, brass, Skin.Rope, 14);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 5.363;
    b.rock(v(side * 6.62, -0.386, -3.84), 1.938, 1.121, 1.984, 0x98552e, Skin.Crags, 9, 0x4f9929);
    palm(b, v(side * 6.72, 0.383, -3.83), 5.623, side * -0.228, 1.213, 1);
    bush(b, v(side * 6.75, 0.322, -2.21), 1.433, 16);
    hibiscus(b, v(side * 5.929, 0.733, -2.06), 0.355, 0xff3f21);
    b.rod(v(x, -0.332, -3.08), v(x, 5.3, -3.08), 0.099, 0xbb762f, Skin.Wood);
    for (let k = 0; k < 7; k++) b.ring(v(x, 0.32 + k * 0.694, -3.08), 0.105, 0.033, brass, Skin.Rope);
    b.seal(v(x, 5.249, -3.08), 0.403, 8, axisX, axisY, brass);
    crab(b, v(side * 4.85, 0, -2.207), 0.663);
  }
  pennants(b, v(-5.363, 4.76, -3.09), v(5.363, 4.76, -3.09), 0.753, 21, [blue, cream, red, brass], 0.329);
  for (let k = 0; k < 17; k++) {
    const x = (k - 8) * 0.672,
      y = 2.87 + 0.88 * (k / 8 - 1) ** 2,
      z = -3.01;
    const tint = [0xff8534, 0xffc23e, 0xff483b, 0x45e3fe][k % 4];
    if (k > 0)
      b.rod(
        v(x - 0.672, 3.157 + 0.88 * ((k - 1) / 8 - 1) ** 2, z),
        v(x, y + 0.287, z),
        0.019,
        ink,
        Skin.Rope,
        5,
      );
    b.rod(v(x, y - 0.203, z), v(x, y + 0.281, z), 0.083, 0x472517, Skin.Wood, 9);
    b.ball(v(x, y, z), 0.18, 0.239, 0.18, tint, Skin.Melt, 11, 6);
    for (const dir of [-1, 1]) b.ring(v(x, y + dir * 0.195, z), 0.096, 0.018, brass, Skin.Steel);
  }
  for (let j = 0; j < 36; j++)
    b.ball(
      v(-5.414 + j * 0.31, 0.071, 1.118),
      0.072,
      0.072,
      0.071,
      j % 2 ? 0xff5527 : 0xffd932,
      Skin.Melt,
      8,
      5,
    );
}
function djembe(b: Batch, color: number) {
  b.rod(v(0, 0.003, 0), v(0, 0.291, 0), 0.321, 0xa65123, Skin.Wood, 16, 0.213);
  b.rod(v(0, 0.261, 0), v(0, 0.714, 0), 0.214, color, Skin.Cloth, 16, 0.389);
  b.rod(v(0, 0.706, 0), v(0, 0.773, 0), 0.39, 0xffe6b6, Skin.Plain, 22);
  b.rod(v(0, 0.771, 0), v(0, 0.778, 0), 0.256, color, Skin.Plain, 22);
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14,
      next = ((i + 1) * tau) / 14;
    b.rod(
      v(0.225 * Math.cos(a), 0.258, 0.225 * Math.sin(a)),
      v(0.391 * Math.cos(next), 0.711, 0.391 * Math.sin(next)),
      0.015,
      0xffbb43,
      Skin.Rope,
      5,
    );
    b.ball(v(0.391 * Math.cos(a), 0.674, 0.391 * Math.sin(a)), 0.031, 0.041, 0.031, brass, Skin.Steel, 6, 4);
  }
  for (const [h, r] of [
    [0.044, 0.317],
    [0.271, 0.228],
    [0.703, 0.383],
  ])
    b.ring(v(0, h, 0), r, 0.035, 0xffce65, Skin.Rope, 18);
  b.ring(v(0, 0.771, 0), 0.398, 0.023, color, Skin.Cloth, 18);
  b.seal(v(0, 0.783, 0), 0.191, 5, axisX, axisZ, cream);
}
const trackCss = `
.drum-ribbon{position:absolute;top:14.2%;left:18%;width:64%;height:8%;font-family:var(--round,system-ui);font-weight:950;display:flex;align-items:center;pointer-events:none;color:white;background:linear-gradient(#144d70eb,#071f3df5 52%,#0e3458f9);border-radius:5vmin;box-shadow:inset 0 .2vmin .2vmin #a7e2ff,0 0 0 .31vmin #ffdc55,0 0 0 .49vmin #5e2609,0 .56vmin .65vmin #0f2a5399}
.drum-ribbon:before{content:"";position:absolute;left:4%;width:92%;height:.4vmin;background:repeating-linear-gradient(90deg,#dbfbffa3 0 .8%,transparent .8% 2.5%)}
.drum-ribbon i,.drum-ribbon span{position:absolute;display:grid;place-items:center;font-style:normal;transform:translateX(-50%);font-size:3.31vmin;line-height:1;height:82%;aspect-ratio:1;border-radius:50%;background:linear-gradient(#ff7774,#eb221e 45%,#b90808 56%,#fa4717);box-shadow:0 .22vmin .23vmin #000a,inset 0 0 0 .3vmin white;text-shadow:0 .1em .08em #15234b}
.drum-ribbon i[hidden]{display:none}
.drum-ribbon i[data-mask="1"]{background:linear-gradient(#2fcbff,#009dfe 48%,#0066ef 53%,#008ef4)}
.drum-ribbon i[data-mask="3"]{background:linear-gradient(90deg,#ee3022 0 49%,#fff9db 49% 51%,#0089ff 51%)}
.drum-ribbon i[data-echo=true]{height:73%;font-size:2.94vmin;box-shadow:0 0 .72vmin #ffae0f,0 0 0 .49vmin #ffdf26,inset 0 0 0 .23vmin white}
.drum-ribbon i[data-echo=true]:after{content:'★';font-size:2.94vmin;color:#fff43d;position:absolute;right:-21%;top:-26%;text-shadow:0 0 .08em #5d1700,0 .08em .07em #8d4e00}
.drum-ribbon span{left:14%;height:106%;background:#672d0826;box-shadow:0 0 0 .44vmin #ffd127,0 0 1vmin .55vmin #ffdc37a8,inset 0 0 0 .42vmin white}
.drum-ribbon[data-hot=true] span{background:#fff291c9;box-shadow:0 0 0 .44vmin #fffead,0 0 2.2vmin 1.01vmin #ffd13d,inset 0 0 0 .42vmin white}
@media(aspect-ratio<6/5){.drum-ribbon{width:88%;left:6%;top:21%;height:6%}}
`;
export class DrumsView extends BeachStage<Drums> {
  private readonly ribbon = document.createElement('div');
  private readonly chips = Array.from({ length: 12 }, () => document.createElement('i'));
  private readonly drums = [red, blue].map((color) => this.repeats(4, (b) => djembe(b, color)));
  private readonly podium = set4((i) =>
    this.part((b) => {
      b.rod(v(0, 0.001, 0), v(0, 0.095, 0), 1.067, paint[i], Skin.Cloth, 24);
      b.ring(v(0, 0.087, 0), 1.051, 0.04, brass, Skin.Rope, 26);
      b.seal(v(0, 0.102, 0), 0.91, 8, axisX, axisZ, 0xffde63);
    }),
  );
  private readonly sticks = set4((i) =>
    [-1, 1].map((side) => ({
      hand: this.actors[i].hero.root.getObjectByName(side === 1 ? 'LHand' : 'RHand')!,
      baton: this.part((b) => {
        b.rod(v(), v(0, 1, 0), 0.031, 0xeda955, Skin.Wood, 8);
        b.ball(v(0, 0.99, 0), 0.086, 0.099, 0.086, side === 1 ? blue : red, Skin.Cloth);
        b.ring(v(0, 0.916, 0), 0.051, 0.025, cream, Skin.Rope);
      }),
    })),
  );
  constructor(ctx: MiniContext) {
    super(ctx, 51, 'water');
    this.part(plaza);
    this.ribbon.className = 'drum-ribbon';
    const css = document.createElement('style');
    css.textContent = trackCss;
    this.ribbon.append(css, document.createElement('span'), ...this.chips);
    ctx.overlay.append(this.ribbon);
  }
  protected renderGame(s: Drums) {
    this.frameView(8.873, 3.82, 1.223, -0.171, 0, 39.38);
    for (const drum of this.drums) drum.clear();
    let cursor = 0,
      hot = false;
    let response = 0;
    const paintNote = (at: number, mask: number, echo = false) => {
      const f = at - s.frame;
      if (f < -13 || f > 148 || cursor >= this.chips.length) return;
      const chip = this.chips[cursor++];
      chip.hidden = false;
      chip.style.left = 14 + f * 0.54 + '%';
      chip.dataset.mask = String(mask);
      chip.dataset.echo = String(echo);
      chip.style.opacity = String(clamp((148 - f) * 0.12) * clamp((13 + f) * 0.147));
      chip.textContent = mask === 1 ? '右' : mask === 2 ? '左' : '両';
      hot ||= Math.abs(f) < 6;
      if (echo && f >= -s.optional && f < 52) response = mask;
    };
    for (const note of s.notes) {
      paintNote(note.at, note.mask);
      if (note.echo) paintNote(note.echo, 3 - note.mask, true);
    }
    while (cursor < this.chips.length) this.chips[cursor++].hidden = true;
    this.ribbon.dataset.hot = String(hot);
    for (const i of seats) {
      const p = s.crew[i],
        x = s.spots[i] * 2.324;
      this.podium[i].visible = s.enabled[i];
      if (!s.enabled[i]) {
        for (const stick of this.sticks[i]) stick.baton.visible = false;
        continue;
      }
      this.podium[i].position.set(x, 0, -0.194);
      const elapsed = s.frame - p.hit,
        smashed = elapsed < 17;
      const actor = this.actor(
        s,
        i,
        x,
        0.098,
        -0.547,
        1.038,
        smashed ? (p.combo ? 'clap' : 'surprise') : 'happy',
        '-',
        -0.043 * x,
        0.102,
      );
      if (smashed) actor.hero.pose(p.combo ? 'clap' : 'surprise', elapsed / 36);
      actor.model.rotation.z = 0.053 * Math.cos(8.977 * s.time + i);
      actor.label(this.labels, 1.923, smashed ? p.verdict : p.combo > 1 ? p.combo + '連続' : '');
      for (let k = 0; k < 2; k++) {
        const side = k * 2 - 1;
        const t = s.frame - (k ? p.right : p.left),
          strike = clamp(1 - t / 11);
        const dx = x + side * 0.438,
          z = 0.239,
          y = 0.115;
        this.drums[k].add(dx, y, z, 1 - 0.065 * strike);
        const { hand, baton } = this.sticks[i][k];
        baton.visible = true;
        hand.getWorldPosition(baton.position);
        const tip = v(
          dx + side * 0.087 * (1 - strike),
          y + 0.832 + 0.496 * (1 - strike),
          z - 0.156 * (1 - strike),
        );
        const dir = tip.sub(baton.position);
        baton.scale.y = dir.length();
        baton.quaternion.setFromUnitVectors(axisY, dir.normalize());
        if (t < 25) this.spray.burst(v(dx, 0.994, z), t / 60, 0.524);
      }
      if (s.frame - p.encore < 16) this.glitter(x, 0.896, 0.108, s.time, 1.168);
      else if (p.combo >= 4 && elapsed < 12) this.glitter(x, 1.27, -0.311, s.time, 0.811);
    }
    const focused = s.crew[this.focusSeat];
    this.hud.meter('コンボ', Math.min(1, focused.combo / 20), focused.combo + '回', '#ffcc1c');
    const recover = !this.hud.shared && focused.lost && Math.abs(s.frame - focused.echoAt) < 17;
    this.hud.note(
      s.frame < 90
        ? '赤は左、青は右！'
        : response
          ? recover
            ? '★でコンボ復活！'
            : '★はおまけ！ +' + s.follow + '点'
          : s.frame > 1618
            ? 'ラスト！'
            : '',
      'gold',
      true,
    );
  }
  protected override gauge(s: Drums, i: number) {
    const p = s.crew[i];
    return s.scores[i] + '点　' + (s.frame - p.encore < 21 ? '★ +' + s.follow : p.combo + '連続');
  }
  override dispose() {
    this.ribbon.remove();
    super.dispose();
  }
}
