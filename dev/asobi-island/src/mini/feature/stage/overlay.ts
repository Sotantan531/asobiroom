import * as T from 'three';
import { seats, clamp } from '../sim/base';
import { DASH_RELOAD, type Raft } from '../sim/raft';
import type { MiniContext } from '../../../contracts';

const colors = [
  ['#ff5a4b', '#de0c12', '#7b080b'],
  ['#39bfff', '#0067d3', '#052762'],
  ['#35dd70', '#019842', '#003927'],
  ['#ffdc3c', '#f49000', '#80420a'],
];
const style = `
.fi-layer{--fu:clamp(6px,min(1vw,1.78dvh),22px);position:absolute;inset:0;pointer-events:none;overflow:hidden;isolation:isolate;user-select:none;font-family:var(--round,system-ui,sans-serif);font-weight:950;color:white;line-height:1;container-type:size}
.fi-layer div{position:absolute;top:0;left:0;white-space:nowrap;box-sizing:border-box}
.fi-label{font-size:calc(var(--fu)*1.75);text-shadow:0 .07em .06em #17152599;filter:drop-shadow(0 .06em .07em #1928558f);transform-origin:50% 100%;transition:opacity 80ms linear}
.fi-label span{background:linear-gradient(var(--c1),var(--c2) 48%,var(--c3));border-radius:1em;display:block;padding:.13em .46em .15em;border:.106em solid #fff;box-shadow:0 0 0 .035em var(--c3),inset 0 .065em .07em #fff9;letter-spacing:.015em}
.fi-label:before,.fi-label:after{content:"";position:absolute;top:calc(100% - .065em);left:50%;width:0;height:0;transform:translateX(-50%);border:.53em solid transparent;border-top:.68em solid white;border-bottom:0}
.fi-label:after{top:calc(100% - .108em);border:.405em solid transparent;border-top:.52em solid var(--c3)}
.fi-label.fi-focus{font-size:calc(var(--fu)*2.04);z-index:5;filter:drop-shadow(0 .05em .05em #63320aaa) drop-shadow(0 0 .17em #fb3)}
.fi-label.fi-focus span{box-shadow:0 0 0 .06em #ffc92b,inset 0 .07em .07em #fffa}
.fi-label b{position:absolute;left:50%;bottom:109%;transform:translateX(-50%);font-size:.84em;letter-spacing:.03em;color:#fff2ac;text-shadow:0 .07em #552617,0 .1em .12em #572610;paint-order:stroke fill;-webkit-text-stroke:.21em #351c0a}
.fi-label b:empty,.fi-label[hidden],.fi-alert[hidden],.fi-meter[hidden]{display:none}
.fi-label:not(.fi-focus) b{font-size:.63em}
.fi-alert,.fi-meter{background:linear-gradient(#274d68,#07233e 52%,#071e32);border:.1em solid #ffe895;box-shadow:inset 0 -.14em 0 #062338,0 0 0 .07em #954606,0 .08em .21em .08em #1022346b;border-radius:2em;text-align:center}
.fi-alert{top:auto!important;bottom:calc(17.8% + env(safe-area-inset-bottom,0px));left:50%!important;transform:translateX(-50%);font-size:calc(var(--fu)*1.58);padding:.35em .80em;display:flex;align-items:center;gap:.35em;line-height:1.1;text-shadow:0 .08em #1d0d0c;color:#fff}
.fi-alert i{width:2em;height:.31em;background:linear-gradient(to right,#ffe861 var(--wait,0%),#0c172c var(--wait,0%));border-radius:.2em;box-shadow:0 0 0 .04em #ffd966}
.fi-meter{top:auto!important;transition:opacity .2s;transform:translateX(-50%);bottom:max(3%,env(safe-area-inset-bottom,0px));font-size:calc(var(--fu)*1.39);padding:.54em .93em;display:flex;gap:.86em;line-height:1.2;left:44%!important;isolation:isolate;background:linear-gradient(#32728d,#0c344d 46%,#071c36 53%,#0e2c45);border:.155em solid #ffcd38;box-shadow:0 0 0 .055em #52230a,0 .12em .07em #823c06,0 .26em .24em #152434a0,inset 0 .11em .19em #fffbc978,inset 0 -.11em .21em #f49718ad;text-shadow:0 .084em .08em #070c19}
.fi-meter span{display:grid;align-items:center;gap:.33em;grid-template-columns:auto 5.7em}
.fi-meter i{height:.64em;border-radius:.42em;background:linear-gradient(#fff7,#fff1 42%,#2221 51%,#0003),linear-gradient(to right,var(--color) var(--v),#010e1b var(--v));box-shadow:0 0 0 .059em #081427,0 0 0 .101em #c4f2ffcc,inset 0 .081em 0 #fffb}
@container (aspect-ratio < 6/5) {.fi-layer div.fi-alert{bottom:23%;font-size:clamp(11px,2.15cqw,19px)}.fi-layer div.fi-meter{bottom:18%;left:50%!important;font-size:clamp(9px,1.75cqw,15px)}}
.fi-shared{display:grid;grid-template-columns:repeat(var(--seats),1fr);position:absolute;left:max(.9%,env(safe-area-inset-left,0px));right:max(.9%,env(safe-area-inset-right,0px));bottom:calc(21.4% + env(safe-area-inset-bottom,0px));gap:.5%;justify-items:center;align-items:end}
.fi-shared>section{display:flex;align-items:center;gap:.35em;justify-content:center;min-width:0;max-width:100%;font-size:min(1.26vw,2.66dvh)}
.fi-shared.lounge2>section{font-size:min(1.54vw,2.74dvh)}
.fi-shared .fi-id{display:grid;gap:.16em;text-align:center;font-size:1.02em;white-space:nowrap}
.fi-shared .fi-id>span{font-size:1.15em;background:linear-gradient(var(--c1),var(--c2) 48%,var(--c3));border-radius:2em;padding:.21em .36em .18em;border:.081em solid white;box-shadow:0 .12em .084em #09123385,inset 0 .07em .03em #ffffffe3}
.fi-shared .fi-id small{font-size:.94em;text-shadow:.08em .08em .11em #000;paint-order:stroke fill;-webkit-text-stroke:.28em #03173b}
.fi-shared .fi-reserve{display:grid;gap:.22em;padding:.39em .67em;background:linear-gradient(180deg,#1d5875ed,#091737ee 53%);border:.12em solid #ffd653;border-radius:1em;box-shadow:0 .18em .16em #07234c6b}
.fi-shared .fi-reserve>span{display:grid;grid-template-columns:auto 5.7em;gap:.42em;align-items:center}
.fi-shared .fi-reserve i{height:.62em;border-radius:1em;box-shadow:0 0 0 .061em #ffffffb0;background:linear-gradient(#fff6,#fff0 46%,#0002 48%),linear-gradient(to right,var(--c) var(--n),#020c1e var(--n))}
.fi-shared .fi-reserve .fi-off,.fi-shared .fi-reserve.lost>span{display:none}
.fi-shared .fi-reserve.lost .fi-off{display:block;color:#ffcb9c}
.fi-layer.shared .fi-alert{bottom:34%}
@container (aspect-ratio < 6/5){.fi-shared{grid-template-columns:repeat(2,1fr);bottom:22.5%;gap:1.34cqw 0}.fi-shared>section,.fi-shared.lounge2>section{font-size:2.43cqw}.fi-layer.shared .fi-alert{bottom:auto;top:20%!important}}
@media(prefers-reduced-motion:reduce){.fi-label,.fi-meter{transition:none}}
`;

export class Overlay {
  readonly root = document.createElement('div');
  readonly local: number[];
  readonly slots = new Map<number, HTMLElement>();
  private status = new Map<number, HTMLElement>();
  private gauges = new Map<number, { wrapper: HTMLElement; dash: HTMLElement; guard: HTMLElement }>();
  private labels = seats.map(() => document.createElement('div'));
  private show = this.labels.map(() => false);
  private readonly message = document.createElement('div');
  private readonly alertText = document.createElement('span');
  private readonly meter = document.createElement('div');
  private readonly dash = document.createElement('i');
  private readonly brace = document.createElement('i');
  private readonly projected = seats.map(() => new T.Vector3());
  private readonly rankList = [0, 1, 2, 3];
  private readonly bounds = seats.map(() => ({ x: 0, y: 0 }));
  constructor(public readonly ctx: MiniContext) {
    this.local = ctx.local?.length ? [...new Set(ctx.local)] : [ctx.focus];
    this.root.className = 'fi-layer' + (this.local.length > 1 ? ' shared' : '');
    const css = document.createElement('style');
    css.textContent = style;
    this.root.append(css);
    this.labels.forEach((node, i) => {
      node.className = 'fi-label' + (ctx.focus === i ? ' fi-focus' : '');
      colors[i].forEach((tone, k) => node.style.setProperty('--c' + (k + 1), tone));
      const tag = document.createElement('span');
      tag.textContent = i + 1 + 'P';
      node.append(tag, document.createElement('b'));
      this.root.append(node);
    });
    this.message.className = 'fi-alert';
    this.message.hidden = true;
    this.message.append(this.alertText, document.createElement('i'));
    this.message.role = 'status';
    this.meter.className = 'fi-meter';
    this.meter.hidden = true;
    const a = document.createElement('span'),
      b = document.createElement('span');
    a.append('体当たり', this.dash);
    b.append('ふんばり', this.brace);
    this.meter.append(a, b);
    this.root.append(this.message, this.meter);
    if (this.local.length > 1) {
      const shared = document.createElement('section');
      shared.className = 'fi-shared lounge' + this.local.length;
      shared.style.setProperty('--seats', String(this.local.length));
      for (const i of this.local) {
        const slot = document.createElement('section');
        const badge = document.createElement('span');
        badge.className = 'fi-id';
        const tag = document.createElement('span'),
          rank = document.createElement('small');
        colors[i].forEach((value, k) => badge.style.setProperty('--c' + (k + 1), value));
        tag.textContent = i + 1 + 'P';
        badge.append(tag, rank);
        slot.append(badge);
        shared.append(slot);
        this.status.set(i, rank);
        this.slots.set(i, slot);
      }
      this.root.append(shared);
    }
    ctx.overlay.append(this.root);
  }
  rank(i: number, value: string) {
    const rank = this.status.get(i);
    if (rank && rank.textContent !== value) rank.textContent = value;
  }
  reserves(s: Raft) {
    for (const [i, slot] of this.slots) {
      let gauge = this.gauges.get(i);
      if (!gauge) {
        const wrapper = document.createElement('section');
        wrapper.className = 'fi-reserve';
        const dash = document.createElement('i'),
          guard = document.createElement('i');
        const a = document.createElement('span'),
          b = document.createElement('span'),
          msg = document.createElement('b');
        msg.className = 'fi-off';
        msg.textContent = '海に落ちた！';
        a.append('体当たり', dash);
        b.append('ふんばり', guard);
        wrapper.append(a, b, msg);
        slot.append(wrapper);
        gauge = { wrapper, dash, guard };
        this.gauges.set(i, gauge);
      }
      const p = s.people[i];
      gauge.wrapper.classList.toggle('lost', !!p.lost);
      this.rank(i, p.lost ? s.order.indexOf(i) + 1 + '位' : p.guard ? 'ガード' : p.broken ? '回復中' : '');
      gauge.dash.style.setProperty('--n', Math.round(100 * (1 - p.cool / DASH_RELOAD)) + '%');
      gauge.dash.style.setProperty('--c', '#ffcd0c');
      gauge.guard.style.setProperty('--n', Math.round(100 * p.stamina) + '%');
      gauge.guard.style.setProperty('--c', p.broken ? '#ee451e' : '#1af9e0');
    }
  }
  tag(i: number, point: T.Vector3, callout = '') {
    this.projected[i].copy(point);
    this.show[i] = true;
    const text = this.labels[i].lastElementChild!;
    if (text.textContent !== callout) text.textContent = callout;
  }
  alert(text: string, t = 1, warn = false) {
    this.message.hidden = !text;
    if (text !== this.alertText.textContent) this.alertText.textContent = text;
    this.message.style.setProperty('--wait', Math.round(clamp(t) * 100) + '%');
    this.message.style.background = warn ? 'linear-gradient(#f77a2c,#c0340d 55%,#852117)' : '';
  }
  charge(dash: number, guard: number, broken: boolean) {
    this.meter.hidden = false;
    this.dash.style.setProperty('--color', '#ffd614');
    this.brace.style.setProperty('--color', broken ? '#ed5626' : '#2bfcee');
    this.dash.style.setProperty('--v', Math.round(clamp(dash) * 100) + '%');
    this.brace.style.setProperty('--v', Math.round(clamp(guard) * 100) + '%');
    this.meter.style.opacity = dash > 0.999 && guard > 0.999 ? '.93' : '1';
  }
  hideCharge() {
    this.meter.hidden = true;
  }
  render() {
    const cam = this.ctx.camera;
    const clips = this.projected;
    cam.updateMatrixWorld();
    this.show.forEach((active, i) => {
      if (active) clips[i].project(cam);
    });
    const a = cam.aspect;
    const tagWidth = Math.min(0.115, 0.148 / a);
    const list = this.rankList.sort(
      (i, j) => Number(j === this.ctx.focus) - Number(i === this.ctx.focus) || clips[i].z - clips[j].z,
    );
    let count = 0;
    for (const i of list) {
      const p = clips[i],
        element = this.labels[i];
      const on = this.show[i] && p.z < 1 && p.z > -1 && Math.abs(p.x) < 1.03 && p.y > -0.77 && p.y < 0.965;
      this.show[i] = false;
      if (!on) {
        element.hidden = true;
        continue;
      }
      let x = clamp(p.x, -0.93, 0.93);
      const top = p.y + 0.038;
      let y = clamp(top, -0.58, 0.63);
      for (let j = 0; j < count; j++) {
        const prev = this.bounds[j];
        if (Math.abs(prev.x - x) < tagWidth && Math.abs(prev.y - y) < 0.129) {
          if (y < 0.48) y = prev.y + 0.134;
          else x = clamp(prev.x + (x < prev.x ? -1 : 1) * tagWidth, -0.935, 0.935);
        }
      }
      this.bounds[count].x = x;
      this.bounds[count].y = y;
      count++;
      element.hidden = false;
      element.style.left = ((x + 1) * 50).toFixed(2) + '%';
      element.style.top = ((1 - y) * 50).toFixed(2) + '%';
      element.style.transform = 'translate(-50%,-128%)';
    }
  }
  dispose() {
    this.root.remove();
  }
}
