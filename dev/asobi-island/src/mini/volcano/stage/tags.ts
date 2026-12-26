import type { Stage } from '../../feature/stage/common';
import { v } from './models';
import type { Tone } from './panel';

const styles = `
.ve-tag{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;display:block;text-align:center;font-size:calc(1.8 * var(--fu));line-height:1.1;min-width:1.64em;max-width:48%;padding:.17em .37em .2em;color:white;border:.115em solid #ffe29a;background:linear-gradient(#347a9f,#0a305c 50%,#071b37 52%,#07112c);box-shadow:0 0 0 .07em #51310b,0 .16em .13em #120c3299,inset 0 .067em .07em #ffffff88;text-shadow:0 .1em .042em #071533;border-radius:2em;pointer-events:none}
.ve-tag:not([hidden])[data-mode=gold]{background:linear-gradient(#fffd85,#ffbc13 48%,#ed7d01 58%,#ffac07);color:#321807;border-color:#fffadc;text-shadow:0 .04em #ffcc21;box-shadow:0 0 0 .08em #a63d07,0 0 .42em .06em #ffd934}
.ve-tag:not([hidden])[data-mode=alert]{background:linear-gradient(#fa691c,#cf0303 50%,#820408);border-color:#fff}
.ve-tag:not([hidden])[data-mode=nice]{background:linear-gradient(#65d7dd,#0a918b 49%,#006658 52%,#017259)}
.ve-tag[hidden]{display:none}
@container (aspect-ratio < 6/5){.ve-tag{font-size:clamp(9px,2.69cqw,16px)}}
`;
export class Tags {
  private readonly nodes: HTMLOutputElement[] = [];
  private count = 0;
  private readonly p = v();
  constructor(private readonly stage: Stage) {
    const style = document.createElement('style');
    style.textContent = styles;
    stage.labels.root.append(style);
  }
  add(x: number, y: number, z: number, text: string, mode: Tone = '') {
    const p = this.p.set(x, y, z).project(this.stage.camera);
    if (Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05 || p.z < 0 || p.z > 1) return;
    let n = this.nodes[this.count++];
    if (!n) {
      n = document.createElement('output');
      n.className = 've-tag';
      this.nodes.push(n);
      this.stage.labels.root.append(n);
    }
    n.hidden = false;
    n.style.left = (50 + p.x * 50).toFixed(2) + '%';
    n.style.top = (50 - p.y * 50).toFixed(2) + '%';
    if (n.textContent !== text) n.textContent = text;
    if (n.dataset.mode !== mode) n.dataset.mode = mode;
  }
  flush() {
    for (let i = this.count; i < this.nodes.length; i++) this.nodes[i].hidden = true;
    this.count = 0;
  }
}
