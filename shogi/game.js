const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { createViewer } from './viewer.js?v=20261220room';
import {
  initial,
  legal,
  apply,
  inCheck,
  repetition,
  levelName,
  types,
  base,
  signIndex,
  forced,
  cpuChoose,
} from './rules.js?v=20261220';
import { name, square, player, mark, describe } from './notation.js?v=20261220';
import { plan } from './movement.js?v=20261220';
import { dimensions } from './craft.js?v=20261220';
import { createSound } from './sound.js?v=20261220room';

const $ = (id) => document.getElementById(id);
const host = $('scene'),
  reduced = matchMedia('(prefers-reduced-motion: reduce)');
const audio = createSound($('sound'));
const get = (key) => {
  try {
    return localStorage.getItem('asobiroom.shogi.' + key);
  } catch {
    return null;
  }
};
function save(key, v) {
  try {
    localStorage.setItem('asobiroom.shogi.' + key, String(v));
  } catch {}
}
let single = (get('single') ?? (innerWidth <= 635 || innerHeight <= 580 ? '1' : '0')) === '1';
let top = false,
  mode = 'cpu',
  near = 1,
  level = 10,
  side = '1',
  playing = false,
  busy = false,
  paused = false;
let st = initial(),
  positions = [],
  options = [],
  selected = -1,
  drop = null,
  target = -1,
  pending = [];
let pointer = null,
  worker = null,
  timer,
  epoch = 0;
const viewer = createViewer(st.b, single);
const active = () => playing && !paused && !busy && !document.hidden && !document.querySelector('dialog[open]');
const opponent = () => mode === 'cpu' && st.turn !== near;
const canAct = () => active() && !opponent();
const note = (s) => ($('notice').textContent = s);
const ply = () => positions.length - 1;
const current = () => positions.at(-1);
const used = (m) => (drop ? m.drop === drop : m.from === selected);
const targets = () => [...new Set(options.filter(used).map((m) => m.to))];
const human = (s) => (mode === 'local' ? player(s) : s === near ? 'あなた' : 'CPU');
const seatName = (s) => (mode === 'local' ? (s === 1 ? '1P' : '2P') : s === near ? 'あなた' : 'CPU Lv.' + level);
const king = (p) => (p.check ? p.st.b.findIndex((q) => q?.s === p.st.turn && q.t === 'K') : -1);
function panel(id) {
  for (const name of ['settings', 'play', 'result']) $(name).hidden = name !== id;
  $('menu').hidden = id !== 'play';
  host.tabIndex = id === 'play' ? 0 : -1;
  $('resume').hidden = !playing;
  $('start').textContent = playing ? '新しく対局' : '対局開始';
  $(id).scrollTop = 0;
}
function showRange(r) {
  r.style.setProperty('--val', (100 * r.value) / Math.max(1, +r.max) + '%');
}
function refreshLevel() {
  const r = $('level'),
    n = +r.value;
  $('levelOut').textContent = 'Lv.' + n + ' · ' + levelName(n);
  $('levelMinus').disabled = n === 1;
  $('levelPlus').disabled = n === 20;
  r.style.setProperty('--val', (100 * (n - 1)) / 19 + '%');
  save('level', n);
}
function refreshMode() {
  const local = document.querySelector('[name=mode]:checked').value === 'local';
  $('cpuField').hidden = $('sideField').hidden = local;
  $('localInfo').hidden = !local;
}
function lettering() {
  $('letters').textContent = single ? '二字駒' : '一字駒';
  $('letters').setAttribute('aria-label', $('letters').textContent + 'に切り替える');
}
function paintHand(id, s) {
  const box = $(id),
    seat = box.querySelector('.seat'),
    hand = box.querySelector('.hand');
  const current = st.turn === s;
  box.classList.toggle('active', current);
  seat.querySelector('small').textContent = mark(s) + ' ' + player(s);
  seat.querySelector('strong').textContent = seatName(s);
  const stash = st.h[signIndex(s)];
  hand.replaceChildren();
  for (const t of types) {
    const n = stash[t];
    if (!n) continue;
    const button = document.createElement('button'),
      tile = document.createElement('i'),
      count = document.createElement('b');
    button.dataset.drop = t;
    button.disabled = !current || opponent() || busy;
    button.setAttribute('aria-label', player(s) + 'の持駒 ' + name(t, s) + ' ' + n + '枚');
    tile.textContent = name(t, s, true);
    count.textContent = n;
    button.append(tile, count);
    hand.append(button);
  }
  if (!hand.childElementCount) {
    const none = document.createElement('span');
    none.className = 'none';
    none.textContent = 'なし';
    hand.append(none);
  }
}
function refreshHands() {
  paintHand('far', -near);
  paintHand('near', near);
}
function selection() {
  const moves = targets();
  viewer.update({ selected, moves, target });
  for (const button of document.querySelectorAll('.hand button')) {
    const chosen = !button.disabled && button.dataset.drop === drop;
    button.classList.toggle('selected', chosen);
    button.setAttribute('aria-pressed', String(chosen));
  }
  if (selected !== -1 || drop) {
    const piece = drop || st.b[selected].t;
    const from = drop ? '持駒の' : square(selected);
    const action = drop ? '打てます' : '指せます';
    const next = moves.length
      ? moves.length + 'か所に' + action
      : drop
        ? '打てるマスがありません'
        : 'この駒は動かせません';
    note(from + name(piece, st.turn) + '　' + next);
    return;
  }
  const last = current();
  if (!last) return;
  const prior = last.desc ? last.desc.code + '　' : '';
  const guide = opponent()
    ? 'CPUが思考中…'
    : last.check
      ? '王手を防いでください'
      : ply() === 0
        ? '駒を選び、次に行き先を選びます'
        : human(st.turn) + 'の駒か持駒を選択';
  note(prior + guide);
}
function clear() {
  drop = null;
  selected = -1;
  aim(-1);
  if (playing && !busy) selection();
}
function controls() {
  $('undo').disabled = busy || !ply();
  $('resign').disabled = $('record').disabled = $('view').disabled = $('letters').disabled = busy;
  $('menu').disabled = busy;
}
function state() {
  $('turn').textContent = mark(st.turn) + ' ' + player(st.turn) + '番';
  $('moves').textContent = ply() + '手';
  $('check').hidden = !current().check;
  refreshHands();
  controls();
}
function advance() {
  options = legal(st);
  if (!options.length) {
    finish(-st.turn, current().check ? '詰み' : '合法手なし');
    return;
  }
  const rep = repetition(positions);
  if (rep) {
    finish(rep.winner, rep.reason);
    return;
  }
  state();
  viewer.update({ last: current().m, check: king(current()) });
  selection();
  think();
}
function cancelThink() {
  ++epoch;
  playClock.clearTimeout(timer);
  worker?.terminate();
  worker = null;
}
function think() {
  if (!active() || !opponent()) return;
  playClock.clearTimeout(timer);
  const id = ++epoch;
  const valid = () => id === epoch && active() && opponent();
  timer = playClock.setTimeout(() => {
    if (!valid()) return;
    function fallback() {
      if (!valid()) return;
      worker?.terminate();
      worker = null;
      const m = cpuChoose(st, level);
      if (m) play(m);
    }
    try {
      worker ??= new Worker(new URL('./thinker.js?v=20261220', import.meta.url), { type: 'module' });
      worker.onmessage = function receive({ data }) {
        if (playClock.paused) {
          timer = playClock.setTimeout(() => receive({ data }), 0);
          return;
        }
        if (data.id !== id || !valid()) return;
        const m = data.move;
        const choice =
          m &&
          options.find((x) => x.to === m.to && x.from === m.from && x.drop === m.drop && x.promote === m.promote);
        if (choice) play(choice);
        else fallback();
      };
      worker.onerror = function unavailable(e) {
        e.preventDefault();
        if (playClock.paused) {
          timer = playClock.setTimeout(() => unavailable(e), 0);
          return;
        }
        fallback();
      };
      worker.postMessage({ id, position: st, level });
    } catch {
      fallback();
    }
  }, 420);
}
function start(retry = false) {
  if (busy || (playing && !paused)) return;
  cancelThink();
  release();
  audio.stop();
  audio.unlock();
  if (!retry) {
    mode = document.querySelector('[name=mode]:checked').value;
    side = document.querySelector('[name=side]:checked').value;
    level = +$('level').value;
  }
  near = mode === 'local' ? 1 : side === 'random' ? (Math.random() < 0.5 ? 1 : -1) : +side;
  st = initial();
  positions = [{ st, check: false, mover: 0, m: null }];
  playing = true;
  paused = busy = false;
  selected = target = -1;
  drop = null;
  panel('play');
  viewer.reset(st.b);
  viewer.view(near, top ? 'top' : 'play');
  host.focus({ preventScroll: true });
  advance();
  audio.phrase('start');
  window.asobiActivity?.play('shogi');
}
function settings() {
  if (busy || paused) return;
  cancelThink();
  release();
  audio.stop();
  clear();
  paused = playing;
  panel('settings');
  if (!playing) {
    st = initial();
    positions = [];
    viewer.reset(st.b);
  }
  viewer.view(playing ? near : 1, 'title');
  $(paused ? 'resume' : 'start').focus({ preventScroll: true });
}
function resume() {
  if (!paused || !playing) return;
  paused = false;
  panel('play');
  viewer.view(near, top ? 'top' : 'play');
  host.focus({ preventScroll: true });
  advance();
}
function undo() {
  if (!active() || !ply()) return;
  cancelThink();
  release();
  audio.stop();
  audio.unlock();
  do {
    positions.pop();
  } while (ply() && mode === 'cpu' && current().st.turn !== near);
  st = current().st;
  drop = null;
  selected = target = -1;
  viewer.reset(st.b);
  advance();
  audio.phrase('undo');
}
function carry(animation) {
  if (!animation.gone || reduced.matches || !document.body.animate) return;
  const { x, y, size } = viewer.center(animation.m.to);
  const rack = $(animation.side === near ? 'bottomHand' : 'topHand').getBoundingClientRect();
  const ghost = document.createElement('i');
  ghost.className = 'flying';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.setProperty('--size', Math.min(49, size * 0.8) + 'px');
  ghost.textContent = name(base(animation.gone.t), animation.side, true);
  document.body.append(ghost);
  const at = (u, v, a, k) =>
    'translate(' + u + 'px,' + v + 'px) translate(-50%,-50%) rotate(' + a + 'deg) scale(' + k + ')';
  const cx = rack.x + rack.width * 0.5,
    cy = rack.y + rack.height * 0.5;
  const flight = ghost.animate(
    [
      { transform: at(x, y, 0, 1), opacity: 1 },
      { transform: at((x + cx) * 0.5, (y + cy) * 0.5 - 39, 14, 1.15), opacity: 1, offset: 0.48 },
      { transform: at(cx, cy, -3, 0.52), opacity: 0.1 },
    ],
    { duration: animation.contact, easing: 'cubic-bezier(.24,.55,.35,1)' },
  );
  flight.finished.then(
    () => ghost.remove(),
    () => ghost.remove(),
  );
}
function stamp() {
  if (reduced.matches) return;
  $('check').animate?.(
    [
      { transform: 'scale(1.6) rotate(-14deg)', opacity: 0.35 },
      { transform: 'scale(.96) rotate(-6deg)', offset: 0.78 },
      { transform: 'scale(1) rotate(-6deg)' },
    ],
    { duration: 218 },
  );
}
function play(m) {
  if (!active()) return;
  release();
  const prior = st;
  const desc = describe(prior, m);
  st = apply(prior, m);
  const check = inCheck(st.b, st.turn);
  const anim = plan(prior, m, check, reduced.matches);
  positions.push({ st, m, desc, check, mover: prior.turn, gone: anim.gone });
  selected = target = -1;
  drop = null;
  busy = true;
  controls();
  note(desc.code);
  $('check').hidden = true;
  carry(anim);
  let hit = false,
    turned = false;
  viewer.play(
    st.b,
    anim,
    (t) => {
      if (m.promote && !turned && t >= anim.contact * 0.23 && t < anim.contact) {
        audio.phrase('turn');
        turned = true;
      }
      if (hit || t < anim.contact) return;
      hit = true;
      audio.strike(anim, dimensions[base(desc.type)]);
      state();
      if (check) stamp();
    },
    () => {
      busy = false;
      advance();
    },
  );
}
function aim(i) {
  if (i === target) return;
  target = i;
  viewer.update({ target });
  if (i < 0) {
    $('readout').textContent = '';
    host.style.cursor = '';
    return;
  }
  const q = st.b[i],
    legal = options.some((m) => used(m) && m.to === i);
  host.style.cursor = legal || q?.s === st.turn ? 'pointer' : '';
  $('readout').textContent =
    square(i) + ' ' + (q ? player(q.s) + 'の' + name(q.t, q.s) : '空き') + (legal ? '、移動可能' : '');
}
function reject(message) {
  audio.phrase('invalid');
  note(message);
}
function explain(i) {
  if (drop) {
    if (st.b[i]) return '持駒は空いているマスに打ちます';
    if (forced(drop, Math.floor(i / 9), st.turn)) return '次に動けない段には打てません';
    if (drop === 'P') {
      if (st.b.some((p, j) => p?.s === st.turn && p.t === 'P' && j % 9 === i % 9))
        return '二歩です。同じ筋には打てません';
      const next = apply(st, { to: i, drop });
      if (!inCheck(next.b, st.turn) && inCheck(next.b, next.turn)) return '打ち歩詰めになる手は指せません';
    }
  }
  if (current().check) return '王手を防ぐ手を選んでください';
  if (!drop && selected < 0) return '手番の駒か持駒を選んでください';
  return 'そこには指せません。印のマスを選択';
}
function select(from, type = null) {
  if (!canAct()) return;
  selected = from;
  drop = type;
  audio.phrase('select');
  aim(-1);
  selection();
}
function pick(i) {
  if (!canAct() || i < 0) return;
  if (st.b[i]?.s === st.turn) {
    if (i === selected) clear();
    else select(i);
    return;
  }
  const choices = options.filter((m) => used(m) && m.to === i);
  if (!choices.length) {
    reject(explain(i));
    return;
  }
  if (choices.length === 1) {
    play(choices[0]);
    return;
  }
  pending = choices;
  const t = st.b[selected].t;
  $('promotionInfo').textContent = square(i) + '　' + name(t, st.turn) + ' → ' + name('+' + t, st.turn);
  aim(i);
  $('promotion').showModal();
}
function promotion(yes) {
  const m = pending.find((x) => x.promote === yes);
  pending = [];
  $('promotion').close();
  if (m) play(m);
  else aim(-1);
}
function release() {
  const active = pointer;
  pointer = null;
  if (active?.node.hasPointerCapture(active.id)) active.node.releasePointerCapture(active.id);
  $('drag').hidden = true;
}
function down(e) {
  if (!canAct() || pointer || !e.isPrimary || e.button !== 0) return;
  const node = e.currentTarget;
  const button = e.target.closest('button[data-drop]:enabled');
  const type = button?.dataset.drop;
  if (node !== host && !type) return;
  audio.unlock();
  const i = type ? -1 : viewer.pointer(e);
  if (i < 0 && !type) {
    clear();
    return;
  }
  const ours = !!type || st.b[i]?.s === st.turn;
  const same = type ? type === drop : i === selected;
  pointer = { node, id: e.pointerId, x: e.clientX, y: e.clientY, i, ours, same, drag: false };
  node.setPointerCapture(e.pointerId);
  host.focus({ preventScroll: true });
  if (ours && !same) select(i, type || null);
  else aim(i);
}
function moving(e) {
  if (!canAct()) return;
  if (!pointer) {
    if (e.pointerType === 'mouse' && e.currentTarget === host) aim(viewer.pointer(e));
    return;
  }
  if (e.pointerId !== pointer.id) return;
  const i = viewer.pointer(e);
  aim(i);
  if (!pointer.ours) return;
  if (!pointer.drag && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 8) {
    pointer.drag = true;
    const size = Math.min(63, Math.max(31, viewer.center(40).size * 0.845));
    $('drag').style.setProperty('--size', size + 'px');
    const type = drop || st.b[selected].t;
    $('drag').textContent = name(type, st.turn, true);
    $('drag').style.color = type.startsWith('+') ? '#b12816' : '';
    $('drag').hidden = false;
  }
  if (pointer.drag) {
    const y = e.clientY - (e.pointerType === 'touch' ? 34 : 8);
    const angle = st.turn === near ? 0 : 180;
    $('drag').style.transform =
      'translate(' + e.clientX + 'px,' + y + 'px) translate(-50%,-50%) rotate(' + angle + 'deg)';
  }
}
function up(e) {
  if (e.pointerId !== pointer?.id) return;
  const start = pointer,
    i = viewer.pointer(e);
  release();
  if (!canAct()) return;
  aim(-1);
  if (start.ours) {
    if (start.drag) {
      if (i >= 0 && i !== start.i) pick(i);
    } else if (start.same) clear();
    return;
  }
  if (i === start.i) pick(i);
}
for (const node of [host, $('topHand'), $('bottomHand')]) {
  node.onpointerdown = down;
  node.onpointermove = moving;
  node.onpointerup = up;
  node.onpointercancel = node.onlostpointercapture = (e) => {
    if (pointer?.id === e.pointerId) {
      release();
      aim(-1);
    }
  };
  if (node === host) continue;
  node.onclick = (e) => {
    const type = e.target.closest('button[data-drop]:enabled')?.dataset.drop;
    if (!type || e.detail !== 0 || !canAct()) return;
    audio.unlock();
    if (drop === type) clear();
    else select(-1, type);
    host.focus({ preventScroll: true });
    aim(targets()[0] ?? 40);
  };
}
host.onpointerleave = () => {
  if (!pointer) aim(-1);
};
host.oncontextmenu = (e) => e.preventDefault();
host.onkeydown = (e) => {
  if (!canAct() || pointer || e.altKey || e.ctrlKey || e.metaKey) return;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!(e.key in arrows) && ![' ', 'Enter', 'Escape'].includes(e.key)) return;
  e.preventDefault();
  if (e.key === 'Escape') {
    clear();
    return;
  }
  audio.unlock();
  if (target === -1) {
    aim(selected !== -1 ? selected : st.turn === 1 ? 58 : 22);
  }
  if (arrows[e.key]) {
    const [dx, dy] = arrows[e.key],
      c = (target % 9) + near * dx,
      r = Math.floor(target / 9) + near * dy;
    if (c >= 0 && r >= 0 && c < 9 && r < 9) aim(c + r * 9);
  } else if (!e.repeat) {
    const i = target;
    pick(i);
    if (!busy && canAct()) aim(i);
  }
};
host.onfocus = () => {
  if (!pointer && canAct() && host.matches(':focus-visible')) aim(st.turn === 1 ? 58 : 22);
};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && active() && e.target !== host) {
    release();
    clear();
  }
});
function log() {
  if (!active()) return;
  cancelThink();
  release();
  const list = $('lines');
  list.replaceChildren();
  positions.forEach((p, i) => {
    const line = document.createElement('li');
    const n = document.createElement('span'),
      move = document.createElement('b'),
      extra = document.createElement('small');
    n.textContent = i + '手';
    move.textContent = p.desc?.code || '開始局面';
    const capture = p.gone ? name(p.gone.t, p.gone.s, true) + '取り' : '';
    extra.textContent = [p.desc?.from, capture, p.check ? '王手' : ''].filter(Boolean).join(' · ');
    line.append(n, move, extra);
    list.append(line);
  });
  $('log').showModal();
  list.scrollTop = list.scrollHeight;
}
function holdings(st, s) {
  const stash = st.h[signIndex(s)];
  const list = types.filter((t) => stash[t]).map((t) => name(t, s, true) + (stash[t] > 1 ? '×' + stash[t] : ''));
  return player(s) + '　' + (list.join('  ') || '持駒なし');
}
function review() {
  const r = $('cursor'),
    i = Number(r.value),
    p = positions[i];
  if (!p || playing) return;
  r.setAttribute('aria-valuetext', i + '手目');
  $('prev').disabled = i === 0;
  $('next').disabled = i === ply();
  showRange(r);
  $('reviewMove').textContent = i === 0 ? '開始局面' : i + '手目　' + p.desc.code + (p.check ? '　王手' : '');
  $('reviewHands').textContent = holdings(p.st, -near) + '\n' + holdings(p.st, near);
  viewer.update({ b: p.st.b, last: p.m, check: king(p) });
}
function finish(winner, reason) {
  cancelThink();
  release();
  clear();
  playing = paused = busy = false;
  if (mode === 'cpu' && winner === near) window.asobiPlayer?.result?.('shogi', { level, clear: 1 });
  $('winner').textContent = winner === 0 ? '引き分け' : human(winner) + 'の勝利';
  $('resultReason').textContent = reason + ' · ' + ply() + '手';
  window.asobiShare?.mount($('review'), 'shogi', [
    $('winner').textContent, $('resultReason').textContent, mode === 'cpu' ? 'CPU Lv.' + level : '2人対戦',
  ]);
  $('cursor').max = String(ply());
  $('cursor').value = String(ply());
  $('cursor').disabled = ply() === 0;
  panel('result');
  $('winner').focus({ preventScroll: true });
  review();
  audio.phrase(winner === 0 ? 'draw' : winner !== near && mode === 'cpu' ? 'loss' : 'win');
}
$('start').onclick = () => start();
$('retry').onclick = () => start(true);
$('back').onclick = $('menu').onclick = settings;
$('resume').onclick = resume;
$('record').onclick = log;
$('close').onclick = () => $('log').close();
$('log').onclose = $('giveUp').onclose = think;
$('resign').onclick = () => {
  if (!active()) return;
  cancelThink();
  release();
  $('consequence').textContent = human(mode === 'cpu' ? near : st.turn) + 'の投了で対局を終了します。';
  $('giveUp').showModal();
};
$('stay').onclick = () => $('giveUp').close();
$('confirmResign').onclick = () => {
  $('giveUp').close();
  finish(-(mode === 'cpu' ? near : st.turn), '投了');
};
$('promoteYes').onclick = () => promotion(true);
$('promoteNo').onclick = () => promotion(false);
$('promoteCancel').onclick = () => promotion(null);
$('promotion').oncancel = () => {
  pending = [];
  aim(-1);
};
$('undo').onclick = undo;
$('view').onclick = () => {
  top = !top;
  $('view').textContent = top ? '斜め' : '真上';
  $('view').setAttribute('aria-pressed', String(top));
  viewer.view(near, top ? 'top' : 'play');
};
$('letters').onclick = () => {
  single = !single;
  viewer.lettering(single);
  save('single', single ? '1' : '0');
  lettering();
};
$('cursor').oninput = review;
for (const [id, d] of [
  ['prev', -1],
  ['next', 1],
]) {
  $(id).onclick = () => {
    if (playing) return;
    $('cursor').value = String(+$('cursor').value + d);
    review();
    audio.unlock();
    audio.phrase('select');
  };
}
$('mode').onchange = refreshMode;
$('level').oninput = refreshLevel;
for (const [id, d] of [
  ['levelMinus', -1],
  ['levelPlus', 1],
]) {
  $(id).onclick = () => {
    $('level').value = String(+$('level').value + d);
    refreshLevel();
  };
}
const saved = +get('level');
if (saved >= 1 && saved <= 20) $('level').value = String(saved);
refreshLevel();
lettering();
const favKey = 'asobiroom.catalog.favorites.v1';
let savedFavorites = new Set();
function preferences() {
  let theme = 'system';
  try {
    theme = localStorage.getItem('asobiroom-theme');
    const items = JSON.parse(localStorage.getItem(favKey) || '[]');
    if (Array.isArray(items)) savedFavorites = new Set(items);
  } catch {}
  document.documentElement.dataset.asobiTheme = ['light', 'dark'].includes(theme)
    ? theme
    : matchMedia('(prefers-color-scheme:dark)').matches
      ? 'dark'
      : 'light';
  favorite();
}
function favorite() {
  const has = savedFavorites.has('shogi');
  $('favorite').textContent = has ? '♥' : '♡';
  $('favorite').setAttribute('aria-pressed', String(has));
}
$('favorite').onclick = () => {
  if (savedFavorites.has('shogi')) savedFavorites.delete('shogi');
  else savedFavorites.add('shogi');
  try {
    localStorage.setItem(favKey, JSON.stringify([...savedFavorites]));
  } catch {}
  favorite();
};
addEventListener('storage', preferences);
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', preferences);
function interrupt() {
  cancelThink();
  release();
  audio.stop();
  aim(-1);
}
document.addEventListener('visibilitychange', () => (document.hidden ? interrupt() : think()));
addEventListener('pagehide', (e) => {
  interrupt();
  if (!e.persisted) viewer.dispose();
});
addEventListener('pageshow', (e) => {
  if (e.persisted) think();
});
addEventListener('resize', () => {
  release();
  aim(-1);
});
preferences();
refreshMode();
$('start').disabled = false;

globalThis.AsobiRoom?.connect({ active: () => playing });
document.addEventListener('asobi:pause', release);
