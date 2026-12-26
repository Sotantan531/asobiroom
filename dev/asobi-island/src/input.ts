import type { Input } from './contracts';
import { cap, seats } from './game/random';
import { neutral } from './game/trials';
import type { GameSpec } from './mini/catalog';
import { icon } from './ui/art';
import { tag } from './ui/widgets';

export const shortcuts = [
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyX'],
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG'],
  ['KeyJ', 'KeyL', 'KeyI', 'KeyK', 'KeyU', 'KeyO'],
  ['Numpad4', 'Numpad6', 'Numpad8', 'Numpad5', 'Numpad1', 'Numpad3'],
];
export const labels = [
  ['矢印', 'Space', 'X'],
  ['WASD', 'F', 'G'],
  ['IJKL', 'U', 'O'],
  ['数字キー 8456', '1', '3'],
];
type MotionKey = 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 'stick';
type Touch = { button: HTMLElement; id: number; key: MotionKey; rect: DOMRect };
const ordered: MotionKey[] = ['left', 'right', 'up', 'down', 'a', 'b'];
const strip = (v: number) => (Math.abs(v) < 0.16 ? 0 : Math.round(v * 20) / 20);
export function quantize(input: Input): Input {
  const x = cap(input.x, -1, 1),
    y = cap(input.y, -1, 1),
    len = Math.max(1, Math.hypot(x, y));
  return { x: strip(x / len), y: strip(y / len), a: input.a, b: input.b };
}
// Queue edges for one simulation frame even when a fast tap starts and ends
// between two paints. Repeats never grant extra taps.
export class InputHub {
  private listeners = new AbortController();
  private pressed = new Set<string>();
  private touches = new Map<number, Touch>();
  private sticks = seats.map(() => ({ x: 0, y: 0 }));
  // Retain a short flick across the interval between two simulated frames.
  // The live stick always takes precedence and a poll consumes the flick once.
  private flicks = seats.map(() => ({ x: 0, y: 0 }));
  private edges = seats.map(() => new Set<MotionKey>());
  active: number[] = [];
  private pointers = true;
  constructor(public area: HTMLElement) {
    const opts = { signal: this.listeners.signal };
    addEventListener('keydown', this.key, opts);
    addEventListener('keyup', this.key, opts);
    addEventListener('blur', this.clear, opts);
    document.addEventListener('visibilitychange', this.clear, opts);
    area.addEventListener('pointerdown', this.down, opts);
    area.addEventListener('pointerup', this.up, opts);
    area.addEventListener('pointercancel', this.up, opts);
    area.addEventListener('lostpointercapture', this.up, opts);
    area.addEventListener('pointermove', this.move, opts);
  }
  private key = (ev: KeyboardEvent) => {
    if (!this.pointers || !this.active.length || ev.altKey || ev.ctrlKey || ev.metaKey || ev.isComposing)
      return;
    if ((ev.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')) return;
    const code = ev.code === 'KeyZ' ? 'Space' : ev.code === 'ShiftRight' ? 'KeyX' : ev.code;
    const row = shortcuts.findIndex((keys) => keys.includes(code));
    if (row < 0 || row >= this.active.length) return;
    ev.preventDefault();
    if (ev.type === 'keydown') {
      if (!this.pressed.has(code) && !ev.repeat) this.edges[row].add(ordered[shortcuts[row].indexOf(code)]);
      this.pressed.add(code);
    } else this.pressed.delete(code);
  };
  private down = (ev: PointerEvent) => {
    if (!this.pointers || ev.button > 0) return;
    const button = (ev.target as HTMLElement).closest<HTMLElement>('[data-hit]');
    if (!button || !this.active.length) return;
    const key = button.dataset.hit as MotionKey,
      id = Number(button.dataset.row);
    if (!Number.isInteger(id) || id < 0 || id >= this.active.length) return;
    if (key === 'stick' && [...this.touches.values()].some((t) => t.button === button)) return;
    ev.preventDefault();
    button.setPointerCapture(ev.pointerId);
    this.touches.set(ev.pointerId, { id, key, button, rect: button.getBoundingClientRect() });
    if (key === 'stick') this.move(ev);
    else this.edges[id].add(key);
    button.classList.add('pressed');
  };
  private move = (ev: PointerEvent) => {
    const t = this.touches.get(ev.pointerId);
    if (!t || t.key !== 'stick') return;
    const { rect } = t;
    const x = ((ev.clientX - rect.left) / rect.width - 0.5) * 2.82,
      y = ((ev.clientY - rect.top) / rect.height - 0.5) * 2.82;
    const len = Math.max(1, Math.hypot(x, y));
    const stick = this.sticks[t.id];
    stick.x = x / len;
    stick.y = y / len;
    if (Math.max(Math.abs(stick.x), Math.abs(stick.y)) > 0.16) {
      const flick = this.flicks[t.id];
      flick.x = stick.x;
      flick.y = stick.y;
    }
    t.button.style.setProperty('--dx', (x * 61) / len + '%');
    t.button.style.setProperty('--dy', (y * 61) / len + '%');
  };
  private up = (ev: PointerEvent) => {
    const t = this.touches.get(ev.pointerId);
    if (!t) return;
    this.touches.delete(ev.pointerId);
    if (ev.type !== 'pointerup') {
      if (t.key === 'stick') this.flicks[t.id].x = this.flicks[t.id].y = 0;
      else this.edges[t.id].delete(t.key);
    }
    if (t.key === 'stick') {
      this.sticks[t.id] = { x: 0, y: 0 };
      t.button.style.removeProperty('--dx');
      t.button.style.removeProperty('--dy');
    }
    if (!Array.from(this.touches.values()).some((r) => r.button === t.button))
      t.button.classList.remove('pressed');
  };
  clear = () => {
    this.pressed.clear();
    this.edges.forEach((b) => b.clear());
    for (const [i, t] of this.touches) {
      if (t.button.hasPointerCapture(i)) t.button.releasePointerCapture(i);
      t.button.classList.remove('pressed');
      t.button.style.removeProperty('--dx');
      t.button.style.removeProperty('--dy');
    }
    this.touches.clear();
    this.sticks.forEach((v) => (v.x = v.y = 0));
    this.flicks.forEach((v) => (v.x = v.y = 0));
  };
  configure(ids: number[], markup: string) {
    this.clear();
    this.active = [...ids];
    this.area.innerHTML = markup;
  }
  set blocked(locked: boolean) {
    this.pointers = !locked;
    if (locked) this.clear();
  }
  poll() {
    const result: (Input | null)[] = [null, null, null, null];
    let pads: (Gamepad | null)[] = [];
    try {
      pads = Array.from(navigator.getGamepads?.() ?? []).filter(Boolean);
    } catch {}
    for (const [i, id] of this.active.entries()) {
      const input = neutral(),
        c = shortcuts[i],
        pad = pads[i];
      const hit = (j: number, n: number) => {
        const key = ordered[j];
        if (this.pressed.has(c[j]) || this.edges[i].has(key) || pad?.buttons[n]?.pressed) return true;
        for (const t of this.touches.values()) if (t.id === i && t.key === key) return true;
        return false;
      };
      const live = this.sticks[i],
        flick = this.flicks[i];
      const stick = Math.max(Math.abs(live.x), Math.abs(live.y)) > 0.16 ? live : flick;
      input.x = +hit(1, 15) - +hit(0, 14) || stick.x || pad?.axes[0] || 0;
      input.y = +hit(3, 13) - +hit(2, 12) || stick.y || pad?.axes[1] || 0;
      input.a = hit(4, 0);
      input.b = hit(5, 1);
      result[id] = this.pointers ? quantize(input) : neutral();
      this.edges[i].clear();
      flick.x = flick.y = 0;
    }
    return result;
  }
  dispose() {
    this.listeners.abort();
    this.clear();
  }
}
const icons: Record<string, string> = {
  ジャンプ: 'jump',
  スライド: 'slide',
  ブレーキ: 'brake',
  ふんばる: 'shield',
  体当たり: 'hit',
  ガード: 'shield',
  ダッシュ: 'jump',
  決定: 'check',
  選ぶ: 'check',
  こぐ: 'next',
  回転: 'retry',
};
export type Commands = Pick<GameSpec, 'id' | 'primary' | 'secondary' | 'pad'>;
export function controls(spec: Commands, ids: number[]) {
  if (!ids.length) return '';
  const dual = ids.length > 1;
  return (
    '<div class="pads ' +
    (dual
      ? 'sharedPads count' + ids.length + ([15, 33, 45, 49].includes(spec.id) ? ' secretPick' : '')
      : 'singlePad') +
    '">' +
    ids
      .map((id, row) => {
        const touch = (key: MotionKey) => ' data-hit="' + key + '" data-row="' + row + '"';
        const mk = (key: 'a' | 'b', text: string) => {
          if (!text) return '';
          // The briefing names both flag actions. During play the button shows
          // the command for this seat, even when local seats are non-contiguous.
          const flag = key === 'a' && spec.id === 61;
          const sign = icons[text];
          return (
            '<button tabindex="-1" class="cap face key-' +
            key +
            (key === 'b' ? ' aqua' : '') +
            '"' +
            touch(key) +
            '>' +
            (sign ? icon(sign) : '') +
            (flag ? '<span data-action-seat="' + id + '">奪う' : '<span>' + text) +
            '</span></button>'
          );
        };
        const dir = (key: MotionKey) =>
          '<button tabindex="-1" class="arrowKey"' +
          touch(key) +
          ' aria-label="' +
          (key === 'left' ? '左' : '右') +
          '">' +
          icon(key === 'left' ? 'back' : 'next') +
          '</button>';
        const pad =
          spec.pad === 'horizontal'
            ? dir('left') + (spec.id === 36 && !dual ? speedometer() : '') + dir('right')
            : spec.pad === 'stick'
              ? '<div class="stick" role="group" aria-label="移動"' +
                touch('stick') +
                '><i></i><b></b><b></b><b></b><b></b></div>'
              : '';
        return (
          '<div class="touchGroup pc' +
          id +
          ' ' +
          (spec.id === 9 ? 'raftPad' : spec.id === 36 ? 'railPad' : '') +
          '">' +
          (dual ? tag(id) : '') +
          '<div class="direction">' +
          pad +
          '</div><div class="faceKeys">' +
          mk('b', spec.secondary) +
          mk('a', spec.primary) +
          '</div></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
function speedometer() {
  return (
    '<div class="speedo"><svg viewBox="0 0 204 113" class="dial" aria-hidden="true">' +
    '<defs><linearGradient id="tach"><stop offset="0" stop-color="#00e4c7"/><stop offset=".33" stop-color="#b7ed12"/><stop offset=".7" stop-color="#ffaf1a"/><stop offset="1" stop-color="#ef1719"/></linearGradient></defs>' +
    '<path d="M12 102A90 90 0 0 1 192 102" stroke="url(#tach)" stroke-width="17" fill="none"/>' +
    Array.from(
      { length: 13 },
      (_, i) =>
        '<path transform="rotate(' +
        (i * 15 - 90) +
        ' 102 102)" d="M102 3V' +
        (i % 3 === 0 ? 20 : 13) +
        '" stroke="white" stroke-width="2.1"/>',
    ).join('') +
    '<path class="needle" d="M98 91 102 10 106 91Z" fill="#ff2b18" stroke="#fff1c6" stroke-width="1.3"/></svg><div><b class="speedNum">0</b><small>km/h</small></div></div>'
  );
}
