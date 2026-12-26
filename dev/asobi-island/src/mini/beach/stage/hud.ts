import type { MiniContext } from '../../../contracts';
import { Vector3 } from 'three';
import { clamp } from '../rules/base';

const styles = `
.beach-props{position:absolute;inset:0;pointer-events:none;overflow:hidden;container-type:size;isolation:isolate;line-height:1.1;font-weight:950;white-space:nowrap;color:white;text-shadow:0 .085em .044em #14304f;--bsize:clamp(9px,min(1.55vw,2.76dvh),29px);font-size:var(--bsize);font-family:var(--round,system-ui,sans-serif)}
.beach-props [hidden]{display:none!important}
.beach-coin{position:absolute;display:inline-flex;align-items:center;justify-content:center;gap:.33em;transform:translate(-50%,-50%);border:.128em solid #ffdc64;border-radius:2em;padding:.274em .667em .312em;background:linear-gradient(#18527d,#043656 48%,#011d38 52%,#083053);box-shadow:0 0 0 .069em #431f13,0 .11em .061em #76320f,0 .18em .21em #1f1b3a77,inset 0 .079em .096em #fff9,inset 0 -.1em .12em #16082167}
.beach-coin[data-tone="good"]{background:linear-gradient(#42db75,#12983b 49%,#00723a 51%,#109847)}
.beach-coin[data-tone="warn"]{background:linear-gradient(#ff7846,#df150d 50%,#9b0c0c 51%,#e8331d)}
.beach-coin[data-tone="cold"]{background:linear-gradient(#06dae0,#00a7c3 50%,#01558b 51%,#034c8e)}
.beach-coin[data-tone="gold"]{background:linear-gradient(#ffef70,#ffb500 55%,#fc9404);color:#3c200a;text-shadow:0 .06em #ffe799;border-color:#fff6cc}
.beach-msg{left:50%;top:18.6%;font-size:1.15em;z-index:4;letter-spacing:.02em}
.beach-props.shared .beach-rail{display:none}
.beach-props.shared .beach-msg{top:15.4%;font-size:1.02em}
.fi-layer.shared.beach-labels .fi-shared>section[hidden]{display:none}
.fi-layer.shared.beach-labels .fi-shared{bottom:calc(20.45% + env(safe-area-inset-bottom,0px))}
.fi-layer.shared.beach-labels .fi-id{grid-template-columns:auto auto;align-items:center;gap:.47em;border-radius:2em;padding:.31em .58em .32em .26em;line-height:1;background:linear-gradient(#132f4c,#061830);box-shadow:0 0 0 .086em var(--c1),0 .123em .087em #08203989,inset 0 .09em .11em #ffffff73}
.fi-layer.shared.beach-labels .fi-id>span{font-size:1.01em}
.fi-layer.shared.beach-labels .fi-id small{font-size:1.1em;-webkit-text-stroke-width:.059em}
.fi-layer.shared.beach-labels .fi-id small:empty{display:none}
@container (aspect-ratio < 6/5){.fi-layer.shared.beach-labels .fi-shared>section[hidden]{display:none}
.fi-layer.shared.beach-labels .fi-shared{bottom:24%;gap:.62cqw 0}}
.beach-mark{padding:.23em .45em;font-size:.86em;border-width:.1em}
.beach-msg[data-low="true"]{top:79%}
.beach-mark[data-seat]{font-size:1.06em;background:linear-gradient(var(--top),var(--mid) 48%,var(--dark) 53%,var(--mid));border-color:#fff8ef;box-shadow:0 .12em .13em #24171088,0 0 0 .055em var(--dark),inset 0 .067em .09em #fff9}
.beach-mark[data-seat="0"]{--top:#ff6455;--mid:#e42d20;--dark:#9d0707}
.beach-mark[data-seat="1"]{--top:#41bbfb;--mid:#038fed;--dark:#0052a2}
.beach-mark[data-seat="2"]{--top:#32c95e;--mid:#06a84c;--dark:#047135}
.beach-mark[data-seat="3"]{--top:#ffcc24;--mid:#f99c08;--dark:#ad4f00}
.beach-rail{left:47%;top:91%;font-size:1.04em;gap:.62em;padding:.48em .82em}
.beach-rail strong{min-width:3em;text-align:center;color:#fff2b2}
.beach-rail i{height:.68em;width:7.6em;border-radius:1em;position:relative;background:#061028;box-shadow:0 0 0 .068em #01182d,0 0 0 .118em #fae393}
.beach-rail i:before,.beach-rail i:after{content:'';position:absolute;inset:0;border-radius:1em}
.beach-rail i:before{background:linear-gradient(white,#fff4 27%,transparent 48%,#0018 102%),var(--wet,#32dbf9);right:calc(100% - var(--value))}
.beach-rail i:after{background:#e0ff896b;left:var(--lo,0%);right:calc(100% - var(--hi,0%));border-radius:.08em}
.beach-rail i b{position:absolute;left:var(--value);top:50%;transform:translate(-50%,-50%);height:1.12em;width:.25em;border-radius:1em;background:white;box-shadow:0 0 .102em .049em #174574}
@container (aspect-ratio < 7/5){.beach-rail{top:79%;left:50%}.beach-msg{top:19%}.beach-msg[data-low="true"]{top:70%}}
`;
export type Tone = 'good' | 'warn' | 'cold' | 'gold' | '';
export class BeachHud {
  private el = document.createElement('div');
  private message = document.createElement('div');
  private rail = document.createElement('div');
  private caption = document.createElement('span');
  private value = document.createElement('strong');
  private track = document.createElement('i');
  private readonly marks: HTMLDivElement[] = [];
  private readonly point = new Vector3();
  private available = 0;
  readonly shared: boolean;
  constructor(private ctx: MiniContext) {
    const css = document.createElement('style');
    css.textContent = styles;
    this.shared = (ctx.local?.length ?? 0) > 1;
    this.el.className = 'beach-props' + (this.shared ? ' shared' : '');
    this.message.className = 'beach-msg beach-coin';
    this.message.role = 'status';
    this.rail.className = 'beach-rail beach-coin';
    this.track.append(document.createElement('b'));
    this.rail.append(this.caption, this.track, this.value);
    this.message.hidden = this.rail.hidden = true;
    this.el.append(css, this.message, this.rail);
    ctx.overlay.append(this.el);
  }
  note(text: string, tone: Tone = '', low = false) {
    const m = this.message;
    if (m.hidden !== !text) m.hidden = !text;
    if (m.dataset.low !== String(low)) m.dataset.low = String(low);
    if (m.textContent !== text) m.textContent = text;
    if (m.dataset.tone !== tone) m.dataset.tone = tone;
  }
  meter(name: string, fraction: number, value: string, color = '#18e9fa', from = 0, to = 0) {
    if (this.shared) return;
    if (this.rail.hidden) this.rail.hidden = false;
    if (this.caption.textContent !== name) this.caption.textContent = name;
    if (this.value.textContent !== value) this.value.textContent = value;
    const f = (n: number) => (100 * clamp(n)).toFixed(1) + '%';
    const st = this.track.style;
    st.setProperty('--value', f(fraction));
    st.setProperty('--wet', color);
    st.setProperty('--lo', f(from));
    st.setProperty('--hi', f(to));
  }
  pin(text: string, x: number, y: number, z: number, tone: Tone = '') {
    const p = this.point.set(x, y, z).project(this.ctx.camera);
    if (Math.abs(p.x) > 0.973 || p.y < -0.736 || p.y > 0.746 || Math.abs(p.z) > 1) return;
    this.badge(text, (1 + p.x) * 50, (1 - p.y) * 50, tone);
  }
  badge(text: string, x: number, y: number, tone: Tone = '', seat?: number) {
    let mark = this.marks[this.available];
    if (!mark) {
      mark = document.createElement('div');
      mark.className = 'beach-mark beach-coin';
      this.el.append(mark);
      this.marks.push(mark);
    }
    this.available++;
    if (mark.hidden) mark.hidden = false;
    mark.style.left = x.toFixed(2) + '%';
    mark.style.top = y.toFixed(2) + '%';
    if (seat === undefined) {
      if (mark.dataset.seat !== undefined) delete mark.dataset.seat;
    } else if (mark.dataset.seat !== String(seat)) mark.dataset.seat = String(seat);
    if (mark.textContent !== text) mark.textContent = text;
    if (mark.dataset.tone !== tone) mark.dataset.tone = tone;
  }
  seat(i: number, text: string, x: number, y: number) {
    this.badge(i + 1 + 'P　' + text, x, y, '', i);
  }
  release() {
    for (let i = this.available; i < this.marks.length; i++) this.marks[i].hidden = true;
    this.available = 0;
  }
  dispose() {
    this.el.remove();
  }
}
