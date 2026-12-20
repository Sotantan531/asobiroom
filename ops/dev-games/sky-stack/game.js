import {
  $,
  put,
  item,
  reveal,
  common,
  clock,
  room,
  now,
  stamp,
  reduced,
  sound,
  memory,
  share,
} from '../arcade/hall.js';
import { fit } from '../life-jackpot/paint.js';
import { start, place, zone, zones, names, mix, clamp } from './floors.js';
import { makeTower } from './tower.js';
import { mast } from './horizon.js';
import { stratus } from './stratus.js';

const db = memory('sky-stack-v1'),
  old = db.load();
const saved = { best: 0, history: [], sound: true };
if (Number.isFinite(old?.best) && Array.isArray(old.history)) Object.assign(saved, old);
const music = sound(stratus, saved, () => db.save(saved));
const scene = $('scene'),
  draw = makeTower();
const showroom = start(0);
for (let i = 0; i < 22; i++) place(showroom, showroom.moving.start + 4500 / showroom.moving.speed);
showroom.log = [];
showroom.floor = 0;

const meter = Array.from({ length: 5 }, () => item('i'));
$('meter').replaceChildren(...meter);
mast($('logo'));
document.fonts?.ready.then(() => mast($('logo')));
let state = 'menu',
  game,
  film,
  view,
  frame = 0,
  lastTitle = -1e4;

function change(next) {
  state = next;
  $('sky').dataset.mode = next;
  reveal('menu', state === 'menu');
  reveal('hud', state === 'play' || state === 'ending');
  reveal('end', state === 'end');
  reveal('replay', state === 'replay');
  if (!document.querySelector('dialog[open]')) document.activeElement?.blur?.();
  lastTitle = -1e4;
  queue();
}
function title() {
  music.scene('intro');
  put('menuBest', saved.best);
  game = null;
  film = null;
  change('menu');
}
function refresh() {
  const { floor, combo } = game;
  put('score', floor);
  put('best', Math.max(saved.best, floor));
  put('zone', zones[zone(floor)]);
  put('combo', combo ? 'PERFECT ×' + combo : 'PERFECT');
  meter.forEach((n, i) => n.classList.toggle('lit', !!combo && i < (combo % 5 || 5)));
  reveal('hint', floor === 0 && state === 'play');
}
function begin() {
  if (clock.paused || !['menu', 'end'].includes(state)) return;
  music.unlock();
  music.scene('play');
  music.effect('start');
  film = null;
  game = start(now());
  change('play');
  refresh();
}
function strike(event) {
  if (clock.paused || state !== 'play') return;
  event.preventDefault();
  const r = place(game, stamp(event));
  if (!r) return;
  if (r.miss) {
    change('ending');
    music.effect('miss');
    reveal('hint', false);
    return;
  }
  if (game.floor === 15) music.scene('play', true);
  music.effect(r.perfect ? 'perfect' : 'drop', game.combo);
  if (r.bonus) music.effect('restore');
  else if (game.floor % 15 === 0) music.effect('height');
  refresh();
}
function finish() {
  if (state !== 'ending') return;
  music.scene('intro');
  const { floor, perfect, maxCombo } = game;
  const record = floor > saved.best;
  saved.best = Math.max(saved.best, floor);
  saved.history.unshift({ score: floor, combo: maxCombo, time: Date.now() });
  saved.history = saved.history.slice(0, 50);
  put('saveInfo', db.save(saved) ? '' : '記録を保存できませんでした');
  put('newBest', record ? 'NEW BEST!' : 'FLOORS STACKED');
  $('newBest').classList.toggle('record', record);
  put('finalScore', floor);
  put('finalBest', saved.best + '階');
  put('quality', perfect + '回');
  put('finalCombo', maxCombo);
  const region = zone(floor);
  put('area', names[region] + (region < 4 ? '　次の空まで ' + (15 - (floor % 15)) + ' 階' : '　最高エリア'));
  if (record) music.effect('height');
  change('end');
}
function history() {
  const list = $('recordList');
  list.replaceChildren();
  const dates = new Intl.DateTimeFormat('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  for (const v of saved.history.slice(0, 50)) {
    if (!Number.isFinite(v?.score)) continue;
    const row = item('div');
    row.append(
      item('b', v.score + '階'),
      item('span', 'コンボ ' + (v.combo || 0)),
      item('time', Number.isFinite(v.time) ? dates.format(v.time) : ''),
    );
    list.append(row);
  }
  if (!list.childElementCount) list.append(item('p', 'まだ記録はありません。'));
  room?.pause();
  $('records').showModal();
  list.scrollTop = 0;
}
function setHead(ratio) {
  const f = film;
  f.pos = clamp(ratio);
  $('cursor').value = Math.round(1000 * f.pos);
  const offset = (mix(f.first, f.last, f.pos) - f.ideal) * 0.001;
  const label =
    Math.abs(offset) < 0.005 ? 'ぴったり' : Math.abs(offset).toFixed(2) + '秒' + (offset > 0 ? '後' : '前');
  $('cursor').setAttribute('aria-valuetext', label);
}
function play(on) {
  film.moving = on;
  film.anchor = now() - film.duration * film.pos;
  put('hold', on ? '停止' : '再生');
  queue();
}
function review() {
  if (state !== 'end' || clock.paused) return;
  const e = game.log.at(-1);
  const ideal = e.at + (e.early ? 1 : -1) * e.timing;
  const first = Math.max(e.first, Math.min(e.at, ideal) - 360);
  const last = Math.max(e.at, ideal) + 345;
  film = {
    s: { ...game, ended: false, moving: e.cut, log: game.log.slice(0, -1) },
    ideal,
    first,
    last,
    duration: Math.max(2580, (last - first) * 2.25),
  };
  put('verdict', (e.timing / 1000).toFixed(2) + '秒 ' + (e.early ? '早い' : '遅い'));
  const track = $('track');
  track.style.setProperty('--ideal', ((ideal - first) / (last - first)) * 100 + '%');
  track.style.setProperty('--pressed', ((e.at - first) / (last - first)) * 100 + '%');
  change('replay');
  setHead(reduced ? (e.at - first) / (last - first) : 0);
  play(!reduced);
}
function closeFilm() {
  if (state !== 'replay') return;
  film = null;
  change('end');
}
function queue() {
  if (!frame) frame = clock.requestAnimationFrame(tick);
}
function tick(t) {
  frame = 0;
  if (!view) return;
  if (state === 'ending' && t - game.log.at(-1).at >= 650) finish();
  if (state === 'menu' && t - lastTitle < 32 && !reduced) {
    queue();
    return;
  }
  let s = game,
    at = t;
  if (state === 'menu') {
    s = showroom;
    lastTitle = t;
  }
  if (state === 'replay') {
    if (film.moving) {
      setHead((t - film.anchor) / film.duration);
      if (film.pos >= 1) play(false);
    }
    s = film.s;
    at = mix(film.first, film.last, film.pos);
  }
  draw(view, { s, state, t, at, reduced, cover: $('sky').classList.contains('cover') });
  if (
    state === 'play' ||
    state === 'ending' ||
    (state === 'menu' && !reduced) ||
    (state === 'replay' && film.moving)
  )
    queue();
}
function resize() {
  view = fit(scene, 1.9, 2e6);
  lastTitle = -1e4;
  queue();
}
new ResizeObserver(resize).observe(scene);
window.addEventListener('resize', resize);
scene.addEventListener('pointerdown', (e) => {
  if (e.isPrimary && e.button === 0) strike(e);
});
window.addEventListener('keydown', (e) => {
  if (
    e.code !== 'Space' ||
    e.defaultPrevented ||
    e.repeat ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    clock.paused ||
    e.target.closest?.('button,input,dialog,a,textarea')
  )
    return;
  if (state === 'play') strike(e);
  else if (state === 'replay') {
    e.preventDefault();
    $('hold').click();
  } else if (state === 'menu' || state === 'end') {
    e.preventDefault();
    begin();
  }
});
$('start').onclick = $('retry').onclick = begin;
$('back').onclick = $('quit').onclick = title;
$('history').onclick = $('reviews').onclick = history;
$('closeHistory').onclick = () => $('records').close();
$('records').onclose = () => room?.resume();
$('review').onclick = review;
$('leave').onclick = closeFilm;
$('cursor').oninput = (e) => {
  if (film) {
    play(false);
    setHead(e.target.valueAsNumber / 1000);
  }
};
$('hold').onclick = () => {
  if (film) {
    if (film.pos >= 1) setHead(0);
    play(!film.moving);
  }
};
$('share').onclick = () =>
  share(
    'SKY STACK',
    'SKY STACK ☁ ' + game.floor + '階に到達！\n自己ベスト ' + saved.best + '階 | asobiroom',
    (text) => put('saveInfo', text),
    $('share'),
  );
common({
  active: () => ['play', 'ending', 'replay'].includes(state),
  notice: () => (state === 'replay' ? '最後の一手を再生中' : (game?.floor ?? 0) + '階 ・ 5連続でブロック回復'),
});
title();
resize();
