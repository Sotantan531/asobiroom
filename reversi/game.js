const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { initial, legal, flips, move, counts, levelLabel, choose } from './rules.js?v=20261220';
import { coord, sideName, sequence } from './motion.js?v=20261220';
import { createViewer } from './viewer.js?v=20261220room';
import { createSound } from './sound.js?v=20261220room';
import { cornerPosition } from './corners.js?v=lesson1';
import { online } from './online.js?v=20261220';

const $ = (id) => document.getElementById(id);
const selected = (name) => document.querySelector('input[name="' + name + '"]:checked').value;
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const touch = matchMedia('(pointer:coarse)');
const audio = createSound($('sound'));
const host = $('scene');
const training = cornerPosition(new URLSearchParams(location.search).get('practice'));
const guide = '/guides/reversi/#practice';
let board = initial(),
  turn = 1,
  player = 1,
  level = 10,
  mode = 'cpu',
  running = false,
  busy = false;
let history = [],
  last = null,
  biggest = 0,
  latest = '',
  pass = '',
  networkStatus = '';
let best = null,
  replaying = false,
  review = '',
  allMoves = true,
  seatChoice = '1';
let hints = true,
  top = false,
  target = -1,
  pointer = null,
  options = [],
  epoch = 0,
  worker = null,
  timer = 0;
const viewer = createViewer(board);
const network = online({
  receive,
  unlock: audio.unlock,
  connection: (text) => {
    networkStatus = text;
    update();
  },
  reopen: () => {
    if (mode === 'online') clearGame();
    page('netPanel');
  },
});
const active = () => running && document.body.dataset.page === 'play' && !$('leave').open;
const canPlay = () => active() && !busy && (mode === 'local' || turn === player) && !network.pending;
const moveNo = () => board.reduce((n, cell) => n + (cell !== 0), 0) - 4;

function page(id) {
  if (replaying) stopReplay();
  for (const name of ['play', 'settings', 'netPanel', 'result']) $(name).hidden = id !== name;
  $('menu').hidden = id !== 'play';
  $('menu').textContent = training ? 'ガイド' : mode === 'online' ? '退出' : '設定';
  $('resume').hidden = !running;
  host.tabIndex = id === 'play' ? 0 : -1;
  document.body.dataset.page = id;
  pointer = null;
  target = -1;
  if (!reduced.matches && id !== 'play')
    $(id).animate(
      [
        { opacity: 0.65, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 156, easing: 'ease-out' },
    );
}
function pulse(node, large = false) {
  if (reduced.matches) return;
  for (const a of node.getAnimations()) a.cancel();
  node.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(' + (large ? 1.21 : 1.1) + ')' }, { transform: 'scale(1)' }],
    { duration: large ? 248 : 170, easing: 'ease-out' },
  );
}
function tally([b, w], punch = 0) {
  $('blackN').textContent = b;
  $('whiteN').textContent = w;
  document.body.style.setProperty('--black', (100 * b) / (b + w) + '%');
  if (punch) pulse($(punch === 1 ? 'blackN' : 'whiteN'));
}
function playerText(side) {
  return mode === 'local'
    ? sideName(side) + (side === 1 ? ' 先手' : ' 後手')
    : side === player
      ? 'あなた'
      : mode === 'online'
        ? '相手'
        : 'CPU Lv.' + level;
}
function positionText() {
  if (!last) return '最初の一手';
  return '第' + moveNo() + '手　' + sideName(last.side) + ' ' + coord(last.i);
}
function update() {
  const show = canPlay();
  $('blackName').textContent = playerText(1);
  $('whiteName').textContent = playerText(-1);
  $('blackScore').classList.toggle('active', turn === 1);
  $('whiteScore').classList.toggle('active', turn === -1);
  $('turn').textContent = sideName(turn) + (busy ? ' 着手' : 'の番');
  $('moves').textContent = positionText();
  $('capture').textContent = last
    ? ([0, 7, 56, 63].includes(last.i) ? '角を確保・' : '') + last.count + '枚返し'
    : '黒が先手';
  $('matchText').textContent =
    mode === 'cpu' ? 'CPU 対戦  ·  Lv.' + level : mode === 'local' ? '2人対戦' : 'オンライン';
  if (training) {
    const back=document.createElement('a');
    back.href=guide;
    back.textContent='ガイドに戻る';
    $('matchText').replaceChildren('角の練習・記録なし　',back);
  }
  $('undo').disabled = mode === 'online' || !running || busy || !history.length;
  $('undo').hidden = mode === 'online';
  $('view').disabled = busy;
  $('hints').textContent = hints ? '印 ON' : '印 OFF';
  $('hints').setAttribute('aria-pressed', String(hints));
  $('note').textContent = hints
    ? touch.matches
      ? '長押しで確認、離して着手。外へ動かすと取消'
      : '矢印で移動　H で候補へ　Enter で着手'
    : '印をオンにすると、置けるマスを表示します';
  options = show ? legal(board, turn).map((m) => m.i) : [];
  const name = sideName(turn),
    mine = mode === 'local' ? name : 'あなた';
  latest =
    networkStatus ||
    (busy
      ? name + 'の石を置きました'
      : !show
        ? mode === 'cpu'
          ? 'CPU Lv.' + level + ' が考えています…'
          : '相手の手番です'
        : mine + 'の番' + (hints ? '　' + options.length + 'か所に置けます' : '　石を挟みましょう'));
  if (pass && !busy && !networkStatus)
    latest = pass + '。' + (show ? mine : mode === 'cpu' ? 'CPU' : '相手') + 'の番です';
  if (training && !busy && show) {
    if (!history.length) latest = '黒の番。白に A1 を渡さない一手は？';
    else if (history.length===2) latest = board[0]===-1 ? '白が A1 を確保。「待った」で再挑戦' : 'A1 を守れました。続けて黒の番です';
  }
  $('status').textContent = latest;
  target = -1;
  pointer = null;
  host.style.cursor = '';
  viewer.marks({ last: last?.i ?? -1, legal: options, hints, side: turn, target: -1, captured: [] });
  if (!busy) tally(counts(board));
}
function cancelThink() {
  epoch++;
  playClock.clearTimeout(timer);
  timer = 0;
  if (worker) {
    worker.terminate();
    worker = null;
  }
}
function think() {
  if (!active() || busy || mode !== 'cpu' || turn === player || document.hidden) return;
  playClock.clearTimeout(timer);
  const id = ++epoch;
  const valid = () => epoch === id && active() && !busy && mode === 'cpu' && turn !== player && !document.hidden;
  timer = playClock.setTimeout(() => {
    if (!valid()) return;
    if (training && history.length===1 && valid() && flips(board,0,turn).length) {
      place(0);
      return;
    }
    const sync = () => {
      if (!valid()) return;
      const m = choose(board, turn, level);
      if (m) place(m.i);
    };
    try {
      worker ??= new Worker(new URL('./opponent.js?v=20261220', import.meta.url), { type: 'module' });
      worker.onmessage = function receive({ data }) {
        if (playClock.paused) {
          timer = playClock.setTimeout(() => receive({ data }), 0);
          return;
        }
        if (!valid() || data.id !== id) return;
        if (Number.isInteger(data.i) && flips(board, data.i, turn).length) place(data.i);
        else sync();
      };
      worker.onerror = function unavailable(e) {
        e.preventDefault();
        if (playClock.paused) {
          timer = playClock.setTimeout(() => unavailable(e), 0);
          return;
        }
        if (!valid()) return;
        worker?.terminate();
        worker = null;
        sync();
      };
      worker.postMessage({ id, board, turn, level });
    } catch {
      sync();
    }
  }, 420);
}
function clearGame() {
  cancelThink();
  board = initial();
  turn = 1;
  last = null;
  history = [];
  biggest = 0;
  busy = running = false;
  pass = networkStatus = '';
  viewer.reset(board);
  viewer.marks({ legal: [], last: -1, target: -1 });
  viewer.view('title');
}
function start(modeChoice, side, cpuLevel = Number($('difficulty').value)) {
  if (!training) audio.unlock();
  audio.stop();
  if (!training) audio.phrase('start');
  cancelThink();
  history = [];
  last = null;
  biggest = 0;
  networkStatus = pass = '';
  board = training ? training.board.slice() : initial();
  if (training) last = training.last;
  player = side;
  level = cpuLevel;
  turn = 1;
  best = null;
  allMoves = true;
  mode = modeChoice;
  running = true;
  busy = false;
  try {
    if (!training) window.asobiActivity?.play('reversi');
  } catch {}
  page('play');
  viewer.reset(board);
  viewer.view(top ? 'top' : 'play');
  update();
  think();
}
function setup() {
  const m = selected('mode'),
    side = selected('color');
  if (m === 'online') {
    network.reset();
    page('netPanel');
    return;
  }
  seatChoice = side;
  start(m, resolveSide());
}

function resolveSide() {
  return seatChoice === 'random' ? (Math.random() < 0.5 ? 1 : -1) : Number(seatChoice);
}
function finish(winner, reason = '') {
  cancelThink();
  busy = running = false;
  if ($('leave').open) $('leave').close();
  const [b, w] = counts(board);
  tally([b, w]);
  $('finalBlack').textContent = b;
  $('finalWhite').textContent = w;
  const local = mode === 'local',
    won = winner && (local || winner === player);
  if (!training && mode === 'cpu' && won) window.asobiPlayer?.result?.('reversi', {
    level, stones: player === 1 ? b : w, clear: 1,
  });
  $('winner').textContent = !winner
    ? '引き分け'
    : (local ? sideName(winner) : winner === player ? 'あなた' : mode === 'cpu' ? 'CPU' : '相手') + 'の勝利！';
  review = (reason && reason !== '対局終了' ? reason + '　' : '') + moveNo() + '手で終局';
  showReview();
  if (!training) window.asobiShare?.mount($('resultScore'), 'reversi', [
    $('winner').textContent, '黒 '+b+' 石　白 '+w+' 石', moveNo()+' 手で終局',
  ]);
  $('retry').textContent = training ? '同じ局面でもう一度' : mode === 'online' ? '相手を探す' : 'もう一局';
  viewer.marks({ legal: [], target: -1, last: last?.i ?? -1 });
  afterMove = false;
  page('result');
  audio.phrase(!winner ? 'draw' : won ? 'win' : 'loss');
  if (won) {
    viewer.finale();
    pulse($(winner === 1 ? 'finalBlack' : 'finalWhite'), true);
  }
  $('winner').tabIndex = -1;
  $('winner').focus({ preventScroll: true });
}
// Only immutable move snapshots are replayed. No call to place(), network
// or activity. The final tally remains visible during the slow replay.
function showReview() {
  $('review').textContent = review;
  $('highlight').hidden = !best;
  if (best) $('highlight').textContent = '▶ ' + (allMoves ? '最大' : '') + best.f.length + '枚返しを再生';
}
function stopReplay() {
  if (!replaying) return;
  replaying = false;
  audio.stop();
  viewer.reset(board);
  viewer.marks({ last: last?.i ?? -1 });
  showReview();
}
$('highlight').onclick = () => {
  if (replaying) {
    stopReplay();
    return;
  }
  if (!best || running) return;
  audio.stop();
  audio.unlock();
  replaying = true;
  const { i, side, f, previous, next, n } = best;
  $('review').textContent = '第' + n + '手　' + sideName(side) + ' ' + coord(i) + '　' + f.length + '枚返し';
  $('highlight').textContent = '終局図に戻る';
  viewer.marks({ last: -1 });
  const seq = sequence(i, side, f, reduced.matches);
  viewer.play(
    next,
    seq,
    milestones(seq, previous, true),
    () => {
      viewer.marks({ last: i });
    },
    0.46,
  );
};
function advance() {
  const next = -turn;
  if (legal(board, next).length) turn = next;
  else if (legal(board, turn).length) {
    pass = sideName(next) + 'はパス';
    audio.phrase('pass');
  } else {
    const [b, w] = counts(board);
    finish(Math.sign(b - w));
    return;
  }
  if (afterMove) {
    afterMove = false;
    openSettings();
    return;
  }
  update();
  think();
}

function animateMove(i, side, f, previous, done) {
  const seq = sequence(i, side, f, reduced.matches);
  last = { i, side, count: f.length };
  if (!best || f.length > biggest) best = { i, side, f, previous, next: board, n: moveNo() };
  biggest = Math.max(biggest, f.length);
  busy = true;
  pass = networkStatus = '';
  turn = side;
  update();
  viewer.play(board, seq, milestones(seq, previous, false), () => {
    busy = false;
    done();
  });
}
function milestones(seq, previous, replay) {
  const { side } = seq;
  const numbers = counts(previous),
    mine = side === 1 ? 0 : 1;
  let dropped = false,
    k = 0;
  return (t) => {
    if (!dropped && t >= seq.drop) {
      dropped = true;
      numbers[mine]++;
      audio.place(side);
      if (!replay) tally(numbers, side);
    }
    let beat = null;
    while (k < seq.landings.length && t >= seq.landings[k].at) {
      beat = seq.landings[k++];
      numbers[mine] += beat.items.length;
      numbers[1 - mine] -= beat.items.length;
    }
    // Coalesce ranks on a missed frame, never play a burst of stale notes.
    if (beat) {
      const final = k === seq.landings.length;
      audio.land(beat.rank, beat.items.length, seq.accent, final);
      if (!replay) tally(numbers, side);
      if (final && seq.accent) pulse($(replay ? 'highlight' : 'capture'), true);
    }
  };
}
function place(i) {
  const f = flips(board, i, turn);
  if (!f.length || mode === 'online' || !active() || busy) return;
  const previous = board;
  history.push({ board, turn, last, biggest, best });
  board = move(board, { i, f }, turn);
  animateMove(i, turn, f, previous, advance);
}
function undo() {
  if (!active() || busy || !history.length || mode === 'online') return;
  cancelThink();
  audio.stop();
  audio.phrase('undo');
  let state = history.pop();
  if (mode === 'cpu') while (state.turn !== player && history.length) state = history.pop();
  ({ board, turn, last, biggest, best } = state);
  pass = '';
  viewer.reset(board);
  update();
  think();
}
function receive(s, first, seat) {
  if (first) start('online', seat === 0 ? 1 : -1);
  const previous = board,
    record = s.last;
  const f = record ? flips(previous, record.i, record.side) : [];
  const match = f.length && move(previous, { i: record.i, f }, record.side).every((v, i) => s.board[i] === v);
  board = s.board.slice();
  function settled() {
    turn = s.turn === 0 ? 1 : -1;
    networkStatus = '';
    if (s.phase === 'ended') {
      finish(s.winner === -1 ? 0 : s.winner === 0 ? 1 : -1, s.message);
      return;
    }
    pass = s.message?.includes('パス') ? sideName(-turn) + 'はパス' : '';
    if (pass) audio.phrase('pass');
    update();
  }
  if (match) animateMove(record.i, record.side, f, previous, settled);
  else {
    // A poll can legitimately jump over several moves or end mid-flip.
    // Reconstruct the authoritative position without inventing intermediate moves.
    busy = false;
    last = record ? { i: record.i, side: record.side, count: record.flips.length } : null;
    if (board.some((value, i) => value !== previous[i])) allMoves = false;
    viewer.reset(board);
    settled();
  }
}

function invalid() {
  audio.phrase('invalid');
  $('status').textContent = 'そのマスには置けません。相手の石を挟もう';
  if (!reduced.matches)
    $('status').animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' },
      ],
      165,
    );
}
function attempt(i) {
  if (!canPlay()) return;
  audio.unlock();
  if (!flips(board, i, turn).length) {
    invalid();
    return;
  }
  if (mode === 'online') {
    network.move(i);
    if (network.pending) {
      networkStatus = '着手を送信中…';
      update();
    }
  } else place(i);
}
function aim(i, keyboard = false) {
  if (i === target && !keyboard) return;
  target = i;
  const list = hints ? flips(board, i, turn) : [];
  viewer.marks({ target: i, captured: list });
  const message =
    i < 0 ? latest : coord(i) + (list.length ? '　' + list.length + '枚返せます' : '　' + sideName(turn) + 'の番');
  $('status').textContent = message;
  if (keyboard) {
    const item = board[i] ? sideName(board[i]) + 'の石' : '空きマス';
    $('announcer').textContent = coord(i) + ' ' + item;
  }
}
host.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary || !canPlay()) return;
  const i = viewer.hit(e);
  if (i < 0) return;
  e.preventDefault();
  audio.unlock();
  pointer = { id: e.pointerId, i, x: e.clientX, y: e.clientY };
  host.setPointerCapture(e.pointerId);
  aim(i);
};
host.onpointermove = (e) => {
  if (!canPlay() || !e.isPrimary) return;
  const i = viewer.hit(e);
  if (pointer) {
    if (pointer.id !== e.pointerId) return;
    aim(pointer.i === i && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) <= 15 ? i : -1);
  } else if (e.pointerType !== 'touch') {
    const ok = options.includes(i);
    host.style.cursor = ok ? 'pointer' : 'default';
    aim(ok ? i : -1);
  }
};
host.onpointerup = (e) => {
  if (!pointer || e.pointerId !== pointer.id) return;
  const down = pointer;
  pointer = null;
  aim(-1);
  const drift = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (drift < 4 || (viewer.hit(e) === down.i && drift <= 15)) attempt(down.i);
};
host.onpointercancel = host.onlostpointercapture = (e) => {
  if (e.pointerId === pointer?.id) {
    pointer = null;
    aim(-1);
  }
};
host.onpointerleave = () => {
  if (!pointer) aim(-1);
};
host.onblur = () => {
  if (!pointer) aim(-1);
};
host.onfocus = () => {
  if (canPlay() && host.matches(':focus-visible')) aim(hints ? (options[0] ?? 27) : 27, true);
};
function keyboard(e) {
  if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || $('leave').open) return;
  const inGame = document.body.dataset.page === 'play';
  if (e.key === 'Escape') {
    if (inGame) openSettings();
    else if (!e.repeat && document.body.dataset.page === 'netPanel') backFromNet();
    else if (!e.repeat && running) resume();
    return;
  }
  if (!canPlay() || pointer) return;
  const key = e.key,
    arrow = key.startsWith('Arrow'),
    next = key === 'h' || key === 'H';
  if (next && !hints) return;
  if (arrow || next) {
    e.preventDefault();
    const start = target;
    host.focus({ preventScroll: true });
    let i = start;
    if (next) i = options[(options.indexOf(start) + 1) % options.length];
    else if (i < 0) i = hints ? options[0] : 27;
    else {
      const row = i >> 3,
        col = i % 8;
      if (key === 'ArrowLeft' && col > 0) i--;
      if (key === 'ArrowRight' && col < 7) i++;
      if (key === 'ArrowUp' && row > 0) i -= 8;
      if (key === 'ArrowDown' && row < 7) i += 8;
    }
    aim(i, true);
  } else if ((key === ' ' || key === 'Enter') && (e.target === host || e.target === document.body)) {
    e.preventDefault();
    if (e.repeat) return;
    if (target < 0) {
      host.focus({ preventScroll: true });
      aim(hints ? options[0] : 27, true);
    } else attempt(target);
  }
}
document.addEventListener('keydown', keyboard);

let afterMove = false;
function openSettings() {
  if (training) {location.assign(guide);return;}
  if (!running) return;
  if (mode === 'online') {
    if (!$('leave').open) {
      $('leave').showModal();
      update();
    }
    return;
  }
  if (busy) {
    afterMove = true;
    return;
  }
  cancelThink();
  audio.stop();
  page('settings');
  viewer.marks({ legal: [], target: -1 });
  viewer.view('title');
  refreshMode();
}
function resume() {
  if (!running || mode === 'online') return;
  page('play');
  viewer.view(top ? 'top' : 'play');
  update();
  think();
}
function backFromNet() {
  network.stop();
  page('settings');
  refreshMode();
}
$('leave').onclose = () => {
  if (running && mode === 'online') update();
};
$('stay').onclick = () => $('leave').close();
$('quit').onclick = () => {
  $('leave').close();
  network.stop();
  clearGame();
  page('settings');
  refreshMode();
};
$('netCancel').onclick = backFromNet;
$('start').onclick = setup;
$('retry').onclick = () => {
  stopReplay();
  if (mode === 'online') {
    network.reset();
    page('netPanel');
    return;
  }
  start(mode, resolveSide(), level);
};
$('back').onclick = () => {
  if (training) {location.assign(guide);return;}
  stopReplay();
  clearGame();
  page('settings');
  refreshMode();
};
$('menu').onclick = openSettings;
$('resume').onclick = resume;
$('undo').onclick = undo;
$('hints').onclick = () => {
  hints = !hints;
  update();
};
$('view').onclick = () => {
  top = !top;
  $('view').textContent = top ? '斜め' : '真上';
  $('view').setAttribute('aria-pressed', String(top));
  viewer.view(top ? 'top' : 'play');
  aim(-1);
};
function refreshMode() {
  const m = selected('mode');
  $('difficultyField').hidden = $('colorField').hidden = m !== 'cpu';
  $('localDesc').hidden = m !== 'local';
  $('onlineDesc').hidden = m !== 'online';
  $('start').textContent = m === 'online' ? '対戦相手を探す' : running ? '新しく始める' : '対局開始';
}
$('mode').onchange = refreshMode;
function refreshLevel() {
  const n = Number($('difficulty').value);
  $('difficulty').style.setProperty('--val', ((n - 1) / 19) * 100 + '%');
  $('levelOut').textContent = 'Lv.' + n + ' · ' + levelLabel(n);
  $('levelMinus').disabled = n === 1;
  $('levelPlus').disabled = n === 20;
  $('levelDesc').textContent =
    n === 1
      ? 'ランダムな合法手。練習向け。'
      : n <= 4
        ? 'ミスをしやすいCPU。'
        : n <= 8
          ? '石の配置や角を意識するCPU。'
          : n <= 12
            ? '相手の応手まで読んで判断。'
            : n <= 16
              ? '数手先と終盤を重視するCPU。'
              : '探索時間内で深く先読みするCPU。';
  try {
    localStorage.setItem('asobiroom.reversi.cpuLevel', String(n));
  } catch {}
}
try {
  const saved = Number(localStorage.getItem('asobiroom.reversi.cpuLevel'));
  if (saved >= 1 && saved <= 20) $('difficulty').value = String(saved);
} catch {}
$('difficulty').oninput = refreshLevel;
for (const [id, delta] of [
  ['levelMinus', -1],
  ['levelPlus', 1],
])
  $(id).onclick = () => {
    $('difficulty').value = String(Math.max(1, Math.min(20, Number($('difficulty').value) + delta)));
    refreshLevel();
  };
refreshLevel();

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
  const has = savedFavorites.has('reversi');
  $('fav').textContent = has ? '♥' : '♡';
  $('fav').setAttribute('aria-pressed', String(has));
}
$('fav').onclick = () => {
  if (savedFavorites.has('reversi')) savedFavorites.delete('reversi');
  else savedFavorites.add('reversi');
  try {
    localStorage.setItem(favKey, JSON.stringify([...savedFavorites]));
  } catch {}
  favorite();
};
addEventListener('storage', preferences);
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', preferences);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelThink();
    audio.stop();
    pointer = null;
    aim(-1);
  } else think();
});
addEventListener('pagehide', (e) => {
  audio.stop();
  cancelThink();
  if (e.persisted) return;
  network.stop();
  viewer.dispose();
});
preferences();
refreshMode();
$('start').disabled = false;
if (training) {
  $('hud').classList.add('training');
  $('back').textContent='ガイドに戻る';
  const link=document.querySelector('header .guide');
  link.href=guide;
  link.removeAttribute('target');
  link.style.display='none';
  $('menu').setAttribute('aria-label','ガイドに戻る');
  start('cpu',1,6);
}

globalThis.AsobiRoom?.connect({
  active: () => running || replaying,
  online: () => (mode === 'online' && running) || document.body.dataset.page === 'netPanel',
});
document.addEventListener('asobi:menuopen', () => {
  if (!pointer) return;
  const { id } = pointer;
  pointer = null;
  if (host.hasPointerCapture(id)) host.releasePointerCapture(id);
  aim(-1);
});
