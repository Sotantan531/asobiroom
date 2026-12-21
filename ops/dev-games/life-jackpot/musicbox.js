// The twelve jewels are the opening notes of the same twelve bars that
// accompany replay. This controller only ever reads a finished life.
import { marker, cardWidth, jewelX } from './card.js';
import { colors, labels } from './catalog.js';
import { maxIndex } from './story.js';
import { stepSeconds } from './song.js';
import { projector } from './projector.js';

const keyCount = 12;
const unit = 4000 * stepSeconds;
const gap = 36;
const first = jewelX(0),
  spacing = jewelX(1) - first;
export function melodyKey(ratio, selected = -1) {
  const key = (ratio * cardWidth - first) / spacing;
  if (selected >= 0 && Math.abs(key - selected) < 0.59) return selected;
  return Math.max(0, Math.min(keyCount - 1, Math.round(key)));
}
export function strum(from, to) {
  const dx = Math.sign(to - from);
  return Array.from({ length: Math.abs(to - from) }, (_, i) => from + dx * (i + 1));
}

export function musicBox(clock, audio, reduced, souvenir) {
  const $ = (id) => document.getElementById(id);
  const track = $('melodyLine'),
    play = $('melodyPlay'),
    sleeve = $('sleeve'),
    frame = $('cardMemory'),
    windowArt = $('melodyPicture');
  const now = clock.performance.now;
  let log = null,
    voice = null,
    picture = null,
    next = 0,
    painting = 0,
    done = 0,
    auto = false,
    stroke = null,
    selected = 0,
    targetBeat = 0,
    words = null,
    last = -Infinity,
    queue = [],
    suppress = false;
  const ready = () => log?.length === keyCount && !$('ending').hidden && !clock.paused && !$('dialog').open;
  function state(playing) {
    auto = playing;
    play.setAttribute('aria-pressed', String(auto));
    play.setAttribute('aria-label', auto ? '演奏を止める' : '12音のメロディーを聴く');
    play.firstElementChild.textContent = auto ? '' : '♪';
    play.lastElementChild.textContent = auto ? '演奏を止める' : 'なぞって演奏';
  }
  function indicate(i) {
    const e = log[i],
      trait = maxIndex(e.v);
    selected = i;
    track.value = i;
    const age = e.age + '歳';
    const lead = labels[trait] + ' ＋' + e.v[trait];
    const comment = e.exam
      ? (e.exam.pass ? '合格' : '入試') + '・' + e.exam.total + '点'
      : e.battle
        ? e.battle.win
          ? '大会突破！'
          : '大会に挑戦'
        : e.value;
    track.setAttribute('aria-valuetext', age + '、' + e.stage + '、' + comment + '、' + lead);
    sleeve.style.setProperty('--note', colors[trait]);
    sleeve.style.setProperty('--mark', marker(i) + '%');
    words = { age, lead, comment };
  }
  function free() {
    const previous = stroke;
    stroke = null;
    if (previous?.target.hasPointerCapture(previous.id)) previous.target.releasePointerCapture(previous.id);
  }
  function clearTimers() {
    clock.clearTimeout(next);
    clock.clearTimeout(painting);
    clock.clearTimeout(done);
    next = painting = done = 0;
    queue.length = 0;
  }
  function close() {
    free();
    clearTimers();
    if (!voice) {
      if (auto) state(false);
      return;
    }
    picture?.dispose();
    picture = null;
    windowArt.width = windowArt.height = 1;
    frame.hidden = true;
    delete sleeve.dataset.note;
    state(false);
    voice.resume((selected + 1) % keyCount);
    voice = null;
    last = -Infinity;
  }
  function setup(entries) {
    close();
    log = entries;
    if (log?.length === keyCount) indicate(0);
  }
  function show() {
    painting = 0;
    if (!voice || !ready()) return;
    $('melodyAge').textContent = words.age;
    $('melodyLead').textContent = words.lead;
    $('melodyEvent').textContent = words.comment;
    frame.hidden = false;
    picture ??= projector(clock, reduced);
    picture.thumbnail(log[selected], selected, reduced, windowArt);
  }
  function ring(i) {
    if (!ready()) return close();
    if (!voice) voice = audio.instrument();
    if (!voice) return;
    clock.clearTimeout(done);
    clock.clearTimeout(painting);
    indicate(i);
    sleeve.dataset.note = String(i);
    voice.pluck(i, auto);
    souvenir.light(i, log);
    // While gliding past several keys, move the jewel immediately. Never
    // strobe through twelve contrasting pictures in a fraction of a second.
    if (auto) show();
    else painting = clock.setTimeout(show, 164);
    last = now();
    if (!stroke && !auto) done = clock.setTimeout(close, 1580);
  }
  function listen() {
    if (!ready()) return close();
    const i = auto ? selected + 1 : 0;
    if (!auto) {
      close();
      state(true);
    }
    // Anchor the beat to game time. Drawing a detailed backdrop does
    // not slow the phrase. Never burst through a backlog after a stall.
    if (!i || now() - targetBeat > unit * 0.15) targetBeat = now();
    targetBeat += unit;
    ring(i);
    if (!voice) return close();
    if (i + 1 < keyCount) next = clock.setTimeout(listen, Math.max(unit * 0.5, targetBeat - now()));
    else done = clock.setTimeout(close, unit * 1.68);
  }
  function consume() {
    next = 0;
    if (!queue.length) return;
    const delay = last + gap - now();
    if (delay > 0.9) {
      next = clock.setTimeout(consume, delay);
      return;
    }
    ring(queue.shift());
    if (queue.length) next = clock.setTimeout(consume, gap);
  }
  function move(ratio) {
    const i = melodyKey(ratio, stroke.key);
    if (stroke.key === i) return;
    if (stroke.key === -1) ring(i);
    else {
      // Reverse direction without playing a backlog of stale notes.
      const direction = Math.sign(i - stroke.key);
      if (stroke.direction && stroke.direction !== direction) queue.length = 0;
      stroke.direction = direction;
      queue.push(...strum(stroke.key, i));
      if (!next) consume();
    }
    if (stroke) stroke.key = i;
  }
  function point(e) {
    if (!stroke || e.pointerId !== stroke.id) return;
    if (!ready()) return close();
    if (stroke.target === play && !suppress) {
      const dx = Math.abs(e.clientX - stroke.x),
        dy = Math.abs(e.clientY - stroke.y);
      if (dx < 9 && dy < 12) return;
      suppress = true;
      if (dx < dy) return free();
      if (auto) {
        state(false);
        clearTimers();
      }
      move((stroke.x - stroke.bounds.x) / stroke.bounds.width);
    }
    if (stroke) move((e.clientX - stroke.bounds.x) / stroke.bounds.width);
  }
  for (const target of [track, play]) {
    target.addEventListener('pointerdown', (e) => {
      if (!ready() || !e.isPrimary || e.button || stroke) return;
      const bounds = sleeve.getBoundingClientRect();
      if (!bounds.width) return;
      if (target === track) {
        e.preventDefault();
        if (e.pointerType !== 'touch') track.focus({ preventScroll: true });
        clearTimers();
        if (auto) state(false);
      }
      suppress = false;
      target.setPointerCapture(e.pointerId);
      stroke = { id: e.pointerId, target, x: e.clientX, y: e.clientY, bounds, key: -1 };
      if (target === track) point(e);
    });
    target.addEventListener('pointermove', point);
    target.addEventListener('pointerup', (e) => {
      if (stroke?.id !== e.pointerId) return;
      point(e);
      free();
      if (voice && !auto && !queue.length) {
        clock.clearTimeout(done);
        done = clock.setTimeout(close, 1580);
      }
    });
    for (const type of ['pointercancel', 'lostpointercapture'])
      target.addEventListener(type, (e) => {
        if (stroke?.id === e.pointerId) close();
      });
  }
  // The native range also speaks to keyboard and assistive technologies.
  track.addEventListener('input', () => {
    if (!ready()) return;
    if (stroke) {
      track.value = selected;
      return;
    }
    clearTimers();
    if (auto) state(false);
    ring(track.valueAsNumber);
  });
  track.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      close();
      return;
    }
    if (!['Space', 'Enter'].includes(e.code)) return;
    e.preventDefault();
    if (!e.repeat && ready() && !stroke) {
      clearTimers();
      state(false);
      ring(selected);
    }
  });
  play.onclick = (e) => {
    if (!ready() || stroke) return;
    if (e.detail && suppress) {
      suppress = false;
      return;
    }
    if (auto) close();
    else listen();
  };
  $('ending').addEventListener(
    'click',
    (e) => {
      if (e.target !== track && !play.contains(e.target)) close();
    },
    true,
  );
  document.addEventListener('asobi:pause', () => {
    if (stroke) close();
  });
  window.addEventListener('resize', () => {
    if (stroke) close();
  });
  window.addEventListener('blur', () => {
    if (stroke) close();
  });
  return { setup, close };
}
