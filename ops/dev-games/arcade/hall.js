// DOM helpers for the stand-alone, one-player DEV trials.
import { band } from '../jackpot/band.js';
export const room = globalThis.AsobiRoom;
export const clock = room?.clock || globalThis;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const now = () => clock.performance.now();
export const stamp = (e) => clock.stamp?.(e.timeStamp) ?? now();
export const $ = (id) => document.getElementById(id);
export const put = (id, value) => {
  $(id).textContent = String(value);
};
export const reveal = (id, on = true) => {
  $(id).hidden = !on;
};
export function item(tag, str = '', className = '') {
  const n = document.createElement(tag);
  n.textContent = str;
  n.className = className;
  return n;
}
export function memory(key) {
  return {
    load(defaults = {}) {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? defaults;
      } catch {
        return defaults;
      }
    },
    save(data) {
      try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
      } catch {
        return false;
      }
    },
  };
}
export function common({ active, notice, release = () => {} }) {
  const stop = () => {
    release();
    if (active() && !clock.paused && !document.querySelector('dialog[open]')) room?.open?.('pause');
  };
  document.addEventListener('asobi:pause', release);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.addEventListener('pagehide', stop);
  room?.connect({ active, notice });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.repeat && active() && !clock.paused && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      room?.open?.('pause');
    }
  });
}
export function sound(arrangement, saved, persist) {
  const desk = band(room, clock, arrangement),
    control = $('sound');
  let phase = 'intro',
    bonus = false;
  function update() {
    if (control) {
      control.textContent = saved.sound === false ? '音 OFF' : '音 ON';
      control.setAttribute('aria-pressed', String(saved.sound !== false));
    }
    if (saved.sound === false) {
      desk.scene('intro');
      desk.silence(true);
    } else desk.scene(phase, bonus);
  }
  if (control)
    control.onclick = () => {
      saved.sound = saved.sound === false;
      persist();
      update();
      if (saved.sound) desk.unlock();
    };
  update();
  return {
    unlock() {
      if (saved.sound !== false) desk.unlock();
    },
    scene(name, hot = false) {
      phase = name;
      bonus = hot;
      update();
    },
    effect(...values) {
      if (saved.sound !== false) desk.effect(...values);
    },
    chord(...values) {
      if (saved.sound !== false) desk.chord(...values);
    },
    tone(...values) {
      if (saved.sound !== false) desk.tone(...values);
    },
    silence() {
      desk.silence();
    },
  };
}
// Three explicit actions, so a platform without navigator.share can still
// provide a selectable score. Called during a user's click only.
export async function share(title, text, onChange, button, link = location.href) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url: link });
      return;
    }
    await navigator.clipboard.writeText(text + '\n' + link);
    onChange?.('結果をコピーしました');
  } catch (e) {
    if (e.name === 'AbortError') return;
    const panel = item('dialog', '', 'fallback');
    const area = item('textarea');
    area.value = text + '\n' + link;
    area.readOnly = true;
    const close = item('button', '閉じる');
    panel.append(item('p', '結果を選択してコピー'), area, close);
    close.onclick = () => panel.close();
    panel.addEventListener(
      'close',
      () => {
        panel.remove();
        button?.focus();
      },
      { once: true },
    );
    document.body.append(panel);
    panel.showModal();
    area.select();
  }
}
