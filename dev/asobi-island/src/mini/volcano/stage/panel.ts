import type { Overlay } from '../../feature/stage/overlay';
import { clamp } from '../sim/base';

const css = `
.ve-panel{font:inherit;font-size:1em;display:flex;align-items:center;justify-content:center;gap:.54em;letter-spacing:.02em;max-width:100%;box-sizing:border-box;padding:.36em .76em .43em;background:linear-gradient(#3d617e,#112e52 38%,#071c3e 47%,#021435);border:.113em solid #ffc531;color:#fff8c8;border-radius:.94em;isolation:isolate;box-shadow:inset 0 .08em .13em #fdfff996,0 0 0 .066em #783917,0 .13em .08em #7a3208,0 .21em .31em #160c31ac;white-space:nowrap;text-shadow:0 .074em .04em #07132d}
.ve-panel.ve-solo{font-size:calc(var(--fu)*1.65);position:absolute;bottom:max(3%,env(safe-area-inset-bottom,0px));left:43%;transform:translateX(-50%);max-width:36%}
.ve-panel.ve-solo.long{left:50%;bottom:19%}
.ve-panel[hidden],.ve-panel [hidden],.ve-panel small:empty,.ve-panel b:empty,.ve-panel span:empty{display:none}
.ve-panel b{font-weight:1000;color:white;line-height:1.2}
.ve-panel small{font-weight:900;font-size:.88em;line-height:1.12}
.ve-panel .ve-gauge{width:6.7em;height:.74em;position:relative;border:.065em solid #ffcf66;background:#01071d;border-radius:.32em;box-shadow:0 .045em .08em #f9ffff96;isolation:isolate;min-width:3.45em}
.ve-panel .ve-gauge:before,.ve-panel .ve-gauge:after,.ve-panel .ve-gauge i{content:'';position:absolute;top:0;left:0;bottom:0;border-radius:inherit}
.ve-panel .ve-gauge:before{width:var(--v);background:linear-gradient(#fff9,#fff0 48%,#12264830 55%,#12264804),var(--c);box-shadow:0 0 .22em var(--c)}
.ve-panel .ve-gauge:after{width:var(--width);left:var(--lo);background:linear-gradient(#ffff8d,#ffc805);box-shadow:0 0 .18em #fff338;border-radius:.12em}
.ve-panel .ve-gauge i{display:block;left:var(--pointer);top:-.28em;bottom:-.26em;transform:translateX(-50%);z-index:1;width:.21em;border-radius:.2em;background:#fff;box-shadow:0 .04em .04em .07em #590a0a,0 .04em .13em .1em #31070599}
.ve-panel[data-mode=alert]{background:linear-gradient(#ff9416,#e3390a 46%,#a60710 51%,#842607)}
.ve-panel[data-mode=nice]{background:linear-gradient(#34ded8,#008a95 46%,#006176 52%,#122f53)}
.ve-panel[data-mode=gold]{background:linear-gradient(#ffde43,#d96500 49%,#b24c00 54%,#792003)}
.ve-panel[data-mode=lost]{filter:saturate(.47);opacity:.91}
.ve-panel span{font-size:.89em;line-height:1.17}
.ve-panel strong{font-size:1.13em;padding:.09em .33em;border-radius:.4em;min-width:1.56em;text-align:center;color:white;background:#060815b5;box-shadow:0 .055em .07em #e3f4ffe0}
.ve-panel strong.on{color:#ffe872;background:#ad210a;box-shadow:inset 0 .03em .07em #ffc62d,0 0 0 .08em #ffdd41}
.fi-shared .ve-panel{font-size:1.015em;gap:.42em;padding:.35em .57em .45em}
.fi-shared .ve-panel .ve-gauge{width:5.2em;min-width:2.5em}
@container (aspect-ratio >= 6/5){.fi-layer.volcano-pad .fi-shared{bottom:calc(17.8% + env(safe-area-inset-bottom,0px))}}
@container (aspect-ratio < 6/5){
 .ve-panel.ve-solo,.ve-panel.ve-solo.long{left:50%;bottom:19.8%;max-width:87%;font-size:clamp(11px,3.05cqw,19px)}
 .fi-shared .ve-panel{font-size:1em;gap:.25em;padding:.41em .49em .43em}
 .fi-shared .ve-panel .ve-gauge{min-width:2.15em;width:4.7em}
}
@container (aspect-ratio < 43/50){
 .fi-layer .fi-shared{bottom:calc(18.7% + env(safe-area-inset-bottom,0px))}
}
`;
const percent = (n: number) => (100 * clamp(n)).toFixed(2) + '%';
export type Tone = '' | 'nice' | 'alert' | 'gold' | 'lost';
export class Panel {
  readonly frame = document.createElement('section');
  readonly name = document.createElement('b');
  readonly note = document.createElement('small');
  readonly range = document.createElement('span');
  readonly marker = document.createElement('i');
  readonly values = document.createElement('span');
  private children: HTMLElement[] = [];
  constructor(
    overlay: Overlay,
    readonly seat: number,
  ) {
    const slot = overlay.slots.get(seat);
    this.frame.className = 've-panel' + (slot ? '' : ' ve-solo');
    this.range.className = 've-gauge';
    this.range.hidden = true;
    this.range.append(this.marker);
    this.frame.append(this.name, this.range, this.values, this.note);
    (slot ?? overlay.root).append(this.frame);
  }
  info(title: string, note = '', mode: Tone = '') {
    this.frame.hidden = !title && !note;
    if (title !== this.name.textContent) this.name.textContent = title;
    if (note !== this.note.textContent) this.note.textContent = note;
    if (this.frame.dataset.mode !== mode) this.frame.dataset.mode = mode;
    return this;
  }
  gauge(value?: number, color = '#39e7ea', pointer?: number, start = 0, end = 0) {
    const s = this.range.style;
    this.range.hidden = value === undefined;
    if (value === undefined) return this;
    this.marker.hidden = pointer === undefined;
    if (pointer !== undefined) s.setProperty('--pointer', percent(pointer));
    s.setProperty('--v', percent(value));
    s.setProperty('--c', color);
    s.setProperty('--lo', percent(start));
    s.setProperty('--width', percent(end - start));
    return this;
  }
  choices(labels: string[], cursor: number) {
    while (this.children.length < labels.length) {
      const box = document.createElement('strong');
      this.values.append(box);
      this.children.push(box);
    }
    this.values.hidden = !labels.length;
    this.children.forEach((el, i) => {
      el.hidden = i >= labels.length;
      el.classList.toggle('on', cursor === i);
      if (i < labels.length && el.textContent !== labels[i]) el.textContent = labels[i];
    });
    return this;
  }
}
export function panels(overlay: Overlay) {
  const style = document.createElement('style');
  style.textContent = css;
  overlay.root.append(style);
  return overlay.local.map((i) => new Panel(overlay, i));
}
