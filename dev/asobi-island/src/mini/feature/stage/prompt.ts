import { clamp } from '../sim/base';
import type { Danger, Row } from '../sim/boulder';
import type { Gate } from '../sim/cart';
import type { Overlay } from './overlay';

type Sign = 'log' | 'gate' | 'rock' | 'curve' | 'speed' | '';
const symbols: Record<Sign, string> = {
  log: 'M3 18 16 4 29 18H22V28H10V18Z',
  gate: 'M3 14 16 28 29 14H22V4H10V14Z',
  rock: 'M8 3 16 11 24 3 29 8 21 16 29 24 24 29 16 21 8 29 3 24 11 16 3 8Z',
  '': 'M2 17 8 11 13 16 24 4 30 10 13 28Z',
  curve: 'M6 5H14V27H6ZM18 5H26V27H18Z',
  speed: 'M19 2 4 19H14L12 30 29 12H18Z',
};
const tint: Record<Sign, string> = {
  log: '#f08c00',
  gate: '#008adb',
  rock: '#db1813',
  '': '#00934a',
  curve: '#d4331b',
  speed: '#f1b400',
};
const words: Record<Sign, string> = {
  log: 'ジャンプ',
  gate: 'スライド',
  rock: '左右へ！',
  '': 'そのまま',
  curve: 'ブレーキ',
  speed: '加速！',
};
const css = `
.fi-road{--sign-size:calc(var(--fu)*2.53);display:flex;align-items:center;gap:.48em;left:44%!important;top:auto!important;bottom:max(2.9%,env(safe-area-inset-bottom,0px));transform:translateX(-50%);padding:.37em .65em .62em .83em;border:.126em solid #ffd356;border-radius:1em;background:linear-gradient(180deg,#376c84,#09335b 42%,#07182f 54%,#123453);box-shadow:0 0 0 .047em #6c350a,0 .11em .04em #a84a0f,0 .18em .17em #10192c9c,inset 0 .083em .1em #fff7;line-height:1;font-size:calc(var(--fu)*1.49);text-shadow:0 .082em .04em #041020;transition:border-color .10s;letter-spacing:.024em}
.fi-road[hidden]{display:none}
.fi-road .fi-row-title{display:grid;justify-items:center;text-align:center;gap:.32em;font-weight:950;min-width:4.6em;letter-spacing:.02em}
.fi-road .fi-row-title em{font-size:.71em;font-style:normal;color:#ffdf70;font-variant-numeric:tabular-nums}
.fi-road .fi-row-title strong{font-weight:inherit}
.fi-road .fi-cell{position:relative;display:grid;width:var(--sign-size);height:var(--sign-size);box-sizing:border-box;border:.078em solid #fff8;border-radius:27%;background:linear-gradient(#ffffff8a,transparent 45%,#07103f23 48%,#07103f4d),var(--tint);box-shadow:0 .08em .07em #0009,inset 0 .086em 0 #fffd;transition:transform .08s}
.fi-road .fi-cell svg{width:73%;height:73%;justify-self:center;align-self:center;fill:white;stroke:#102335;stroke-width:1.25;stroke-linejoin:round;filter:drop-shadow(0 .05em .04em #042230d4)}
.fi-road .fi-cell.chosen{transform:scale(1.135);border-color:#ffee77;box-shadow:0 0 0 .07em #f6a029,0 .083em .07em #020f41,0 0 .47em #ffd216a9,inset 0 .086em #fffe}
.fi-road .fi-cell.chosen:after{content:"";position:absolute;bottom:115%;left:50%;transform:translateX(-50%);border:.35em solid transparent;border-top:.44em solid #ffd524;border-bottom:0;filter:drop-shadow(0 0 .038em #433310) drop-shadow(0 .08em .029em #040f36bf)}
.fi-road .fi-cell.reward:before{content:"★";font-size:.68em;position:absolute;right:-.37em;top:-.33em;z-index:1;color:#fff7ac;text-shadow:0 .05em #8a3207;text-align:center;line-height:1.03em;border:.079em solid #ffef70;border-radius:1em;background:linear-gradient(#ffe845,#d96f0a);box-shadow:0 .04em .04em #000b}
.fi-road .fi-clock{position:absolute;left:6%;width:88%;bottom:.19em;height:.17em;background:#010c25;box-shadow:0 0 .04em #82dae4;border-radius:1em}
.fi-road .fi-clock:after{content:"";display:block;position:absolute;right:0;top:0;width:var(--time);height:100%;background:linear-gradient(#fff8,#fff0),var(--cue);border-radius:1em;box-shadow:0 0 .14em var(--cue)}
.fi-road.live{border-color:#fff17a;background:linear-gradient(180deg,#ffb001,#e75906 49%,#b62708 53%,#ce550b)}
.fi-road.live .fi-row-title em{color:#fff4c8}
@container (aspect-ratio < 6/5){.fi-layer div.fi-road{left:50%!important;bottom:18.4%;font-size:clamp(11px,2.89cqw,21px);--sign-size:clamp(21px,5.66cqw,39px)}}
.fi-layer .fi-shared .fi-road{position:relative;inset:auto!important;transform:none;--sign-size:1.84em;font-size:1em;gap:.25em;padding:.35em .43em .54em .41em;border-radius:.84em}
.fi-layer .fi-shared .fi-row-title{gap:.19em;min-width:4.27em;font-size:.99em}
.fi-layer .fi-shared .fi-row-title em{font-size:.94em}
.fi-layer .fi-shared .fi-cell.reward:before{right:-.27em;top:-.26em;font-size:.67em}
.fi-layer .fi-shared .fi-road.waiting .fi-cell,.fi-layer .fi-shared .fi-road.waiting .fi-clock{display:none}
.fi-layer .fi-shared .fi-road.waiting .fi-row-title{min-width:7em}
@container (aspect-ratio < 6/5){.fi-layer .fi-shared .fi-road{font-size:1em;--sign-size:1.81em}.fi-layer .fi-shared .fi-row-title{min-width:4.25em}}
@media(prefers-reduced-motion:reduce){.fi-road .fi-cell{transition:none}}
`;
export class Prompt {
  private readonly box = document.createElement('div');
  private readonly text = document.createElement('strong');
  private readonly sub = document.createElement('em');
  private readonly cells: { tile: HTMLElement; icon: SVGPathElement }[] = [];
  private lastId = -1;
  private lastChosen = -1;
  constructor(
    private labels: Overlay,
    count: number,
    readonly seat: number,
  ) {
    if (!labels.slots.size || labels.local[0] === seat) {
      const style = document.createElement('style');
      style.textContent = css;
      labels.root.append(style);
    }
    const left = document.createElement('span');
    left.className = 'fi-row-title';
    left.append(this.text, this.sub);
    this.box.className = 'fi-road';
    this.box.hidden = true;
    this.box.append(left);
    const ns = 'http://www.w3.org/2000/svg';
    for (let k = 0; k < count; k++) {
      const tile = document.createElement('span');
      tile.className = 'fi-cell';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 32 32');
      const icon = document.createElementNS(ns, 'path');
      svg.append(icon);
      tile.append(svg);
      this.cells.push({ tile, icon });
      this.box.append(tile);
    }
    const line = document.createElement('i');
    line.className = 'fi-clock';
    this.box.append(line);
    (labels.slots.get(seat) ?? labels.root).append(this.box);
  }
  hide() {
    this.box.hidden = true;
  }
  status(word: string, subline: string) {
    if (!this.labels.slots.size) {
      this.hide();
      return;
    }
    this.box.classList.add('waiting');
    this.box.classList.remove('live');
    this.box.hidden = false;
    if (this.text.textContent !== word) this.text.textContent = word;
    if (this.sub.textContent !== subline) this.sub.textContent = subline;
  }
  private show(
    k: number,
    meters: number,
    seconds: number,
    signs: Sign[],
    lane: number,
    cue: boolean,
    rewards?: number[],
    action?: string,
  ) {
    this.box.hidden = false;
    this.box.classList.remove('waiting');
    if (k !== this.lastId || lane !== this.lastChosen) {
      this.lastId = k;
      this.lastChosen = lane;
      this.cells.forEach(({ tile, icon }, j) => {
        tile.classList.toggle('chosen', j === lane);
        tile.classList.toggle('reward', !!rewards?.includes(j));
        tile.style.setProperty('--tint', tint[signs[j]]);
        icon.setAttribute('d', symbols[signs[j]]);
      });
    }
    this.box.style.setProperty('--time', Math.round(clamp(seconds / 1.58) * 100) + '%');
    this.box.style.setProperty('--cue', cue ? '#fff21d' : '#35fff7');
    this.box.classList.toggle('live', cue);
    const word = action || words[signs[lane]],
      remain = Math.ceil(meters) + ' m';
    if (this.text.textContent !== word) this.text.textContent = word;
    if (this.sub.textContent !== remain) this.sub.textContent = remain;
  }
  runner(row: Row | undefined, distance: number, speed: number, lane: number) {
    if (!row || row.d - distance > 22) {
      this.hide();
      return false;
    }
    const kind: Danger = row.cells[lane];
    const meters = row.d - distance,
      time = meters / Math.max(6, speed);
    const cue = kind === 'rock' ? time < 1.22 : kind !== '' && time < 0.61;
    this.show(row.d, meters, time, row.cells, lane, cue, row.medals);
    return cue;
  }
  cart(gate: Gate | undefined, distance: number, speed: number, lane: number, needBrake: boolean) {
    if (!gate || gate.d - distance > 45) {
      this.hide();
      return false;
    }
    const meters = gate.d - distance,
      time = meters / Math.max(12, speed);
    const kind = gate.kind === 'gap' || gate.kind === 'rubble' ? 'log' : gate.kind;
    const signs: Sign[] = this.cells.map((_, j) => ((gate.rails >> j) & 1 ? kind : ''));
    const cue = kind === 'curve' ? needBrake && time < 0.94 : signs[lane] === 'log' && time < 0.75;
    const hint =
      kind === 'curve'
        ? needBrake
          ? '76 km/h ↓'
          : '減速 OK'
        : kind === 'speed' && signs[lane] === ''
          ? '加速レーン'
          : undefined;
    this.show(gate.d, meters, time, signs, lane, cue, undefined, hint);
    return cue;
  }
}
