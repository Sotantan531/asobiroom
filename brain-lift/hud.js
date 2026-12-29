import { $, write, icon, escape, seconds } from './ui.js';
import { drawLanding } from './day.js';
import { clamp } from './run.js';
export const images = new Map();
export async function preload(bank) {
  await Promise.all(
    bank
      .filter((q) => q.image)
      .map(async (q) => {
        const image = new Image();
        image.alt = '問題の図';
        image.src = q.image;
        await image.decode();
        images.set(q.id, image);
      }),
  );
}
const face = $('clue'),
  play = $('play'),
  screen = $('monitor'),
  controls = $('controls');
let lastStep = '',
  lastTone = 61,
  lastCount = 0;
export function setup(run) {
  lastStep = '';
  lastTone = 61;
  lastCount = 0;
  $('home').hidden = true;
  play.hidden = false;
  play.dataset.input = run.opts.input;
  play.dataset.team = ['battle', 'coop'].includes(run.opts.mode);
  $('display').hidden = controls.hidden = $('skip').hidden = true;
  $('clock').firstElementChild.hidden = run.limit === Infinity;
}
function updateStep(run, f) {
  const high = run.practice || run.endless;
  const n = f.motion === 'rise' && f.elapsed < run.move.stop
    ? run.move.from
    : Math.max(1, Math.round(f.floor));
  const finish = f.motion === 'roof' || (!high && n === 11);
  const key = n + ':' + finish + ':' + f.day;
  if (lastStep === key) return;
  lastStep = key;
  const end = high ? Math.max(11, n + 3) : 11;
  const label = (i) => (high || i !== 11 ? String(i).padStart(2, '0') : 'RF');
  write('floor', label(n));
  write('unit', !high && n === 11 ? '' : 'F');
  $('shaft').innerHTML = Array.from({ length: 11 }, (_, j) => {
    const i = end - j;
    return (
      '<b class="' +
      (i === n || finish ? 'on' : i < n ? 'done' : '') +
      '">' +
      (f.day ? (i === 11 && !high ? 'CLEAR' : i) : label(i)) +
      '</b>'
    );
  }).join('');
  play.dataset.zone = n >= 10 ? 'gold' : n >= 8 ? 'high' : n >= 5 ? 'mid' : 'base';
}
function showClue(run, { q }) {
  write('genre', !run.endless && !run.practice && run.final === 10 ? '最終問題' : q.genre);
  write('prompt', q.prompt);
  if (q.image) face.replaceChildren(images.get(q.id));
  else face.textContent = q.text;
  $('display').hidden = false;
  $('answerMark').hidden = true;
  fit();
}
export function present(run, entry) {
  const { mode, players, team, input } = run.opts;
  showClue(run, run.card);
  $('player').innerHTML =
    mode === 'coop'
      ? escape(players[run.turn]) +
        '<small>次　' +
        escape(players[(run.turn + 1) % players.length]) +
        '</small>'
      : mode === 'battle'
        ? escape(team)
        : '';
  entry.show(run.card, input);
}
export function fit() {
  if (!face.textContent || $('display').hidden) return;
  const n = Array.from(face.textContent).reduce((a, c) => a + (/[ -~]/.test(c) ? 0.63 : 1), 0);
  face.style.whiteSpace = /^[a-zA-Z-]+$/.test(face.textContent) ? 'nowrap' : 'normal';
  const w = face.clientWidth,
    h = face.clientHeight;
  let size = Math.min(h * 0.69, w / (n > 8 ? Math.ceil(n / 2) : Math.max(3, n)), n > 8 ? h * 0.35 : Infinity);
  face.style.fontSize = size + 'px';
  while (size > 11 && (face.scrollHeight > h + 1 || face.scrollWidth > w + 1))
    face.style.fontSize = (size -= 2) + 'px';
}
export function verdict(run) {
  const ok = run.move.motion !== 'fall';
  const el = $('answerMark');
  if (!ok) {
    const q = run.card.q;
    $('solution').innerHTML =
      (q.image ? '<img alt="" src="' + q.image + '">' : '<span>' + escape(q.text) + '</span>') +
      '<strong>' +
      escape(q.answer) +
      '</strong>';
  }
  el.hidden = false;
  el.innerHTML =
    icon(ok ? 'rise' : 'close') +
    '<b>' +
    (ok ? (run.move.motion === 'roof' ? '完全正解！' : '正解！') : run.expired ? '時間切れ' : '不正解') +
    '</b>' +
    (ok ? '' : '<small>正解　' + escape(run.card.q.answer) + '</small>');
}
export function hud(run, f, now, audio) {
  const { state, motion, elapsed: t, remaining } = f;
  const fall = motion === 'fall';
  const banner = $('announcement');
  if (play.dataset.motion !== motion) play.dataset.motion = motion;
  const lite = f.low || $('world').dataset.backend === 'canvas';
  if (play.dataset.lite !== String(lite)) play.dataset.lite = String(lite);
  const blur = fall && !f.reduced ? clamp(-f.speed / 30) : 0;
  play.style.setProperty('--speed', blur.toFixed(2));
  drawLanding(run, f, now);
  $('solution').hidden = !(f.day && fall && t < 1.28);
  updateStep(run, f);
  write('time', remaining === Infinity ? '∞' : (Math.ceil(remaining * 10) / 10).toFixed(1));
  $('clock').className = remaining <= 10 ? 'danger' : remaining <= 30 ? 'warn' : '';
  if (Math.ceil(remaining) !== lastTone && !run.clearMs) {
    lastTone = Math.ceil(remaining);
    if (lastTone <= 10 && lastTone > 5) audio.play('warning');
    if (lastTone <= 5 && lastTone > 0) audio.play('tick');
  }
  if (state === 'COUNTDOWN') {
    const count = 3 - Math.floor((now - run.at) / 650);
    if (lastCount !== count) {
      lastCount = count;
      audio.play('count');
      write('announcement', count);
      banner.className = '';
    }
  } else if (state === 'TIME_UP') {
    banner.className = 'banner';
    write('announcement', 'TIME UP');
  } else if (state === 'ROOFTOP' && f.roofTime > 1.25) {
    if (banner.className !== 'roof') {
      banner.className = 'roof';
      banner.innerHTML = 'BRAIN LIFT<small>完全クリア　' + seconds(run.clearMs) + '</small>';
    }
  } else if (banner.textContent) banner.replaceChildren();
  if (state === 'QUESTION' || run.move) {
    const rise = motion === 'rise' && run.move;
    const reveal = rise && t >= rise.open && run.left(now) > 0 && run.preview();
    if (reveal && !rise.shown) {
      showClue(run, reveal);
      rise.shown = true;
    }
    let left = 0;
    if (reveal || state === 'QUESTION') {
      left = reveal || run.opened === null
        ? run.questionMs
        : Math.max(0, run.opened + run.questionMs - now);
    }
    $('bar').style.transform = 'scaleX(' + left / run.questionMs + ')';
    $('bar').style.background = left < 1300 ? '#ff654e' : '';
    write('seconds', (Math.ceil(left / 100) / 10).toFixed(1));
    // On a normal ascent the leaves cover the outgoing clue before it is removed.
    let retract = 0;
    if (fall) retract = f.day ? clamp(t / 0.112) : clamp((t - 0.14) / 0.25);
    else if (run.move && !reveal) {
      retract = rise && !rise.quick && !f.reduced ? Number(t >= rise.depart) : clamp((t - 0.07) / 0.17);
    }
    const retreat = retract * retract * (3 - 2 * retract);
    screen.style.transform = f.reduced
      ? ''
      : `translateZ(${-170 * retract}px) translateY(${-135 * retreat}%) rotateX(${23 * retreat}deg)`;
    screen.style.opacity = 1 - retreat;
    const mark = $('answerMark');
    const slide = f.reduced ? 1 : retreat;
    mark.style.transform = 'translate(-50%,-50%) translateY(' + slide * 10 + 'dvh)';
    mark.style.opacity = f.day || rise ? 1 - clamp((t - 0.083) / 0.12) : 1 - clamp((t - (fall ? 1.05 : 0.58)) / 0.16);
    controls.style.visibility = run.move && t > 0.1 ? 'hidden' : '';
    $('display').style.filter = run.move && !lite ? 'drop-shadow(0 0 16px var(--accent))' : '';
  } else {
    $('display').hidden = controls.hidden = true;
  }
}
