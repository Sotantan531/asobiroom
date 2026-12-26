import * as T from 'three';
import type { MiniContext } from '../../../contracts';
import { cap, seats } from '../rules/base';

export const color = [0xef2528, 0x008de8, 0x00ae55, 0xffac04];
const team = [
  ['#ff7050', '#e61521', '#7f0719'],
  ['#31dafa', '#047ada', '#083d87'],
  ['#35e878', '#009c55', '#074137'],
  ['#ffe630', '#ee9000', '#91420c'],
];
const stylesheet = `
.jn-layer{--em:clamp(7px,min(1vw,1.8dvh),23px);pointer-events:none;overflow:hidden;position:absolute;inset:0;isolation:isolate;
 color:white;line-height:1.08;text-align:center;font-family:var(--round,system-ui,sans-serif);font-weight:950;user-select:none;container-type:size}
.jn-layer [hidden]{display:none!important}
.jn-tag,.jn-mark,.jn-strip{position:absolute;box-sizing:border-box;white-space:nowrap}
.jn-tag,.jn-mark{font-size:calc(var(--em)*1.48);left:0;top:0;transform-origin:center bottom;will-change:transform;translate:-50% -100%}
.jn-tag{filter:drop-shadow(0 .09em .11em #0c1a3699);padding-bottom:.52em;letter-spacing:.03em}
.jn-tag i{display:inline-block;font-style:normal;background:linear-gradient(var(--hi),var(--mid) 43%,var(--lo));
 border-radius:2em;border:.11em solid #fff;box-shadow:inset 0 .091em .055em #fff7,inset 0 -.03em .08em #33100088;
 text-shadow:0 .07em .11em #0a121c99;padding:.05em .36em .15em}
.jn-tag i:after,.jn-tag i:before{position:absolute;content:'';bottom:.05em;left:50%;translate:-50% 0;width:0;height:0;border-top:.62em solid #fff;border-inline:.48em solid transparent}
.jn-tag i:after{bottom:.19em;border-top:.52em solid var(--lo);border-inline:.37em solid transparent}
.jn-tag b{display:block;font-size:.86em;line-height:1.25;letter-spacing:.01em;color:#fffbc3;
 -webkit-text-stroke:.24em #251400;paint-order:stroke fill;text-shadow:0 .10em .11em #000}
.jn-tag b:empty{display:none}
.jn-focus{font-size:calc(var(--em)*1.88);z-index:4}
.jn-focus i{box-shadow:inset 0 .09em .06em #ffff,0 0 0 .05em #ffbf00,0 0 .26em .08em #ffbf1077}
.jn-mark{z-index:1;padding:.13em .45em;border-radius:1em;color:#fff;
 text-shadow:0 .08em .07em #07131f;box-shadow:0 .1em .17em #070c1e64,inset 0 .07em .08em #fff8;
 background:linear-gradient(#1d456c,#07172f);border:.11em solid #ffe77c}
.jn-mark.glow{background:linear-gradient(#ff953d,#ae2300);color:#fffab8}
.jn-mark.danger{background:linear-gradient(#f40e3d,#85000a);border-color:#fff;color:#fff}
.jn-mark.good{background:linear-gradient(#00ba91,#066257);border-color:#fff0a3}
.jn-mark.player{background:linear-gradient(var(--hi),var(--mid) 51%,var(--lo));border-color:white;color:white;font-size:calc(var(--em)*1.74);padding:.13em .26em}
.jn-mark.icon{font-size:calc(var(--em)*2.35);background:none;border:0;box-shadow:none;padding:0;color:#ffdd34;-webkit-text-stroke:.18em #2d1c0e;paint-order:stroke fill}
.jn-mark.aim{z-index:2;padding:0;width:1.65em;height:1.65em;border:.095em solid #fff;background:none;
 box-shadow:inset 0 0 0 .084em var(--mid),0 0 .1em #0a1135;translate:-50% -50%}
.jn-mark.aim:before,.jn-mark.aim:after{content:'';position:absolute;left:50%;top:50%;translate:-50% -50%;width:145%;height:.126em;background:var(--mid);box-shadow:0 0 .055em .035em white}
.jn-mark.aim:after{rotate:90deg}
.jn-mark.aim em{display:block;position:absolute;left:50%;top:50%;width:.22em;height:.22em;border:.085em solid #fff;translate:-50% -50%;z-index:2;border-radius:100%;background:var(--mid)}
.jn-strip{z-index:6;bottom:3.3%;left:45%;translate:-50% 0;display:flex;gap:.53em;align-items:center;justify-content:center;
 padding:.4em .83em .49em;font-size:calc(var(--em)*1.46);border-radius:1.4em;border:.11em solid #ffe37b;
 box-shadow:0 0 0 .057em #86400a,0 .083em 0 .079em #5d2906,0 .15em .17em #07183377,inset 0 .086em .101em #fff9,inset 0 -.14em .17em #00203c;
 background:linear-gradient(#214e71,#082f51 48%,#05132d 55%,#092748);
 color:#fff;text-shadow:0 .09em .13em #0b1020}
.jn-strip b{color:#ffe252}
.jn-meter{display:inline-block;width:8.4em;height:.69em;overflow:hidden;border-radius:.52em;box-shadow:0 0 0 .075em #ecf9ff;background:#031127;
 position:relative;flex-shrink:0}
.jn-meter i{display:block;position:absolute;inset:0;background:linear-gradient(#fff8,#fff0 48%,#0001 51%,#0004),linear-gradient(90deg,#00e960,#a0ee00 55%,#ffd800 78%,#ff7916);
 clip-path:inset(0 calc(100% - var(--value)) 0 0 round 1em)}
.jn-layer.maze .jn-tag{font-size:calc(var(--em)*1.23)}
.jn-layer.maze .jn-focus{font-size:calc(var(--em)*1.49)}
.jn-layer.shared .jn-strip{bottom:19.9%;font-size:calc(var(--em)*1.41);left:50%}
@container(aspect-ratio >= 6/5) and (max-height:500px){
  .jn-strip {font-size:calc(var(--em)*1.59)}
  .jn-mark:not(.aim,.icon){font-size:calc(var(--em)*1.61)}
  .jn-tag b{font-size:.925em}
}
@container(aspect-ratio < 6/5){
 .jn-tag{font-size:clamp(8px,2.44cqw,20px)}.jn-focus{font-size:clamp(10px,2.98cqw,22px)}
 .jn-strip,.jn-layer.shared .jn-strip{font-size:clamp(10px,2.73cqw,21px);bottom:21%;left:50%;max-width:95%}
 .jn-mark{font-size:clamp(8px,2.6cqw,17px)}
}
@container(aspect-ratio < 5/7){
 .jn-layer.pinball .jn-strip{bottom:15.4%}
}
`;
function set(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}
function pigment(node: HTMLElement, i: number) {
  ['--hi', '--mid', '--lo'].forEach((name, k) => node.style.setProperty(name, team[i][k]));
}
const el = (name: string, cls = '') => {
  const node = document.createElement(name);
  node.className = cls;
  return node;
};
type CaptionMode = 'hide' | 'raise' | 'pin';
interface Mark {
  node: HTMLElement;
  visible: boolean;
  pos: T.Vector3;
  caption?: CaptionMode;
}
type Bubble = Mark & { id: number; txt: HTMLElement; cached: T.Vector3 };
export class JungleHUD {
  readonly layer = el('div', 'jn-layer');
  private readonly labels: Bubble[] = [];
  private readonly marks = new Map<string, Mark>();
  private readonly strip = el('div', 'jn-strip');
  private readonly lead = el('span');
  private readonly note = el('b');
  private readonly meter = el('span', 'jn-meter');
  private readonly fill = el('i');
  private readonly clip = new T.Vector3();
  constructor(readonly ctx: MiniContext) {
    const sheet = document.createElement('style');
    sheet.textContent = stylesheet;
    this.layer.append(sheet);
    if ((ctx.local?.length ?? 1) > 1) this.layer.classList.add('shared');
    for (const i of seats) {
      const node = el('div', 'jn-tag' + (i === ctx.focus ? ' jn-focus' : ''));
      pigment(node, i);
      const txt = el('b'),
        badge = el('i');
      badge.textContent = i + 1 + 'P';
      node.append(txt, badge);
      node.hidden = true;
      this.layer.append(node);
      this.labels.push({ id: i, node, txt, pos: new T.Vector3(), cached: new T.Vector3(), visible: false });
    }
    this.meter.append(this.fill);
    this.strip.append(this.lead, this.meter, this.note);
    this.layer.append(this.strip);
    this.strip.hidden = true;
    ctx.overlay.append(this.layer);
  }
  reset() {
    for (const n of this.labels) n.visible = false;
    for (const n of this.marks.values()) n.visible = false;
    this.strip.hidden = true;
  }
  tag(i: number, p: T.Vector3, text = '') {
    const n = this.labels[i];
    n.visible = true;
    n.pos.copy(p);
    set(n.txt, text);
  }
  mark(key: string, p: T.Vector3, value: string, style = '', i?: number) {
    let n = this.marks.get(key);
    if (!n) {
      const node = el('div');
      n = { pos: new T.Vector3(), visible: false, node };
      this.marks.set(key, n);
      this.layer.append(node);
      if (i !== undefined) pigment(node, i);
      if (style === 'aim') node.append(el('em'));
    }
    const cls = 'jn-mark ' + style;
    if (n.node.className !== cls) n.node.className = cls;
    n.visible = true;
    n.pos.copy(p);
    if (style !== 'aim') set(n.node, value);
  }
  /** Move a caption up when another player runs beneath it. Keep vital
   * prompts pinned. Ground and colour cues persist if extra text must hide. */
  caption(key: string, p: T.Vector3, value: string, style = '', mode: CaptionMode = 'hide') {
    this.mark(key, p, value, style);
    const mark = this.marks.get(key)!;
    mark.caption = mode;
  }
  ribbon(title: string, detail = '', progress?: number) {
    this.strip.hidden = false;
    set(this.lead, title);
    set(this.note, detail);
    this.note.hidden = !detail;
    this.meter.hidden = progress === undefined;
    if (progress !== undefined) this.fill.style.setProperty('--value', 100 * cap(progress, 0, 1) + '%');
  }
  private place(n: Mark, x: number, y: number) {
    const node = n.node;
    node.style.left = x.toFixed(3) + '%';
    node.style.top = y.toFixed(3) + '%';
    node.hidden = false;
  }
  draw() {
    const cam = this.ctx.camera;
    const stack: Bubble[] = [];
    const portrait = cam.aspect < 1.2;
    const placed = this.labels.filter((n) => n.visible);
    for (const n of this.labels) n.node.hidden = !n.visible;
    // Preserve the first row of visible cells during the maze preview.
    // A horizontal row of badges leaves the path above the party readable.
    const compact = this.layer.classList.contains('maze');
    for (const n of placed) {
      const q = n.cached.copy(n.pos).project(cam);
      if (!Number.isFinite(q.x) || Math.abs(q.x) > 1.064 || Math.abs(q.y) > 1.025 || q.z > 1) {
        n.node.hidden = true;
        continue;
      }
      const extra = n.txt.textContent ? 2.4 : 0;
      q.x = cap(50 + 50 * q.x, 3, 97);
      q.y = cap(50 - 50 * q.y, portrait ? 22 : compact ? 15.3 : 16.8 + extra, 88);
      stack.push(n);
    }
    stack.sort((a, b) => a.cached.x - b.cached.x || a.id - b.id);
    const w = portrait ? 7.22 : compact ? 3.53 : 4.35;
    const h = portrait ? 3.64 : compact ? 4.27 : 6.11;
    for (let iteration = 0; iteration < 5; iteration++) {
      for (let a = 0; a < stack.length; a++)
        for (let b = a + 1; b < stack.length; b++) {
          const left = stack[a],
            right = stack[b],
            p = left.cached,
            q = right.cached;
          const pad = left.txt.textContent || right.txt.textContent ? 2.04 : 0;
          if (Math.abs(q.y - p.y) > h + pad) continue;
          const missing =
            w + (left.id === this.ctx.focus || right.id === this.ctx.focus ? 0.43 : 0) - q.x + p.x;
          if (missing <= 0) continue;
          const shift = Math.min(97 - q.x, Math.max(missing / 2, missing - p.x + 3));
          p.x = Math.max(3, p.x + shift - missing);
          q.x += shift;
        }
    }
    for (const n of stack) this.place(n, n.cached.x, n.cached.y);
    const shared = (this.ctx.local?.length ?? 1) > 1;
    for (const n of this.marks.values()) {
      if (!n.visible) {
        n.node.hidden = true;
        continue;
      }
      const q = this.clip.copy(n.pos).project(cam);
      if (Math.abs(q.x) > 1.06 || Math.abs(q.y) > 1 || q.z > 1) {
        n.node.hidden = true;
        continue;
      }
      const x = 50 + 50 * q.x;
      let y = 50 - 50 * q.y;
      if (n.caption) {
        const width = (2.6 + 0.68 * Math.min(7, n.node.textContent?.length ?? 0)) * (portrait ? 2.42 : 1);
        const fits = (py: number) =>
          x >= width &&
          x <= 100 - width &&
          py >= (portrait ? 19 : 16.15) &&
          py <= (portrait || shared ? 72.5 : 86) &&
          (py < 71 || (x > 20 && x < 72)) &&
          !stack.some(
            (b) => Math.abs(x - b.cached.x) < width && Math.abs(py - b.cached.y) < (portrait ? 4.6 : 8.5),
          );
        if (!fits(y)) {
          const lift = portrait ? 5.1 : 9.36;
          if (n.caption !== 'hide' && fits(y - lift)) y -= lift;
          else if (n.caption !== 'pin' || x < 4 || x > 96 || y < 14 || y > 82) {
            n.node.hidden = true;
            continue;
          }
        }
      }
      this.place(n, x, y);
    }
  }
  dispose() {
    this.layer.remove();
    this.marks.clear();
  }
}
