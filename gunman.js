const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { frontier } from './gunman-scene.js?v=drawroom';
const $ = (id) => document.getElementById(id),
  API = 'https://asobiroom-gunman.aza106302.workers.dev',
  WSS = API.replace('https:', 'wss:');
const grandPrix = globalThis.AsobiGrandPrix;
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('gunman-' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    if (grandPrix && k !== 'mute') return;
    try {
      localStorage.setItem('gunman-' + k, JSON.stringify(v));
    } catch {}
  },
};
let client = store.get('client', null);
if (!client) {
  client = crypto.randomUUID();
  store.set('client', client);
}
$('playerName').value = window.asobiPlayer?.get()?.name || 'ゲスト';
$('playerName').readOnly = true;
window.addEventListener('asobi:player-updated', () => {
  $('playerName').value = window.asobiPlayer.get().name;
});
const canvas = $('world'),
  arena = $('arena');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = frontier(canvas, motion);
let w = 1,
  h = 1,
  visualTime = 0,
  last = 0,
  flash = 0,
  slow = 0,
  poses = ['idle', 'idle'];
let frameId = 0,
  lastPaint = -Infinity,
  hotUntil = 0;
let resultTimer,
  boardRequest = 0,
  activeFeint = null;
const fired = new Set();
let onlineCounted = false;
let pendingMatch = null,
  queueRelease = Promise.resolve();
let mode = 'menu',
  phase = 'menu',
  level = 0,
  wins = [0, 0],
  count = 0,
  streak = 0,
  samples = [],
  attempts = [],
  goAt = 0,
  cueAt = 0,
  feints = [],
  enemyMs = 600,
  shots = [null, null],
  target = { x: 0.5, y: 0.5 },
  roundSerial = 0,
  afterResult = null,
  runToken = null,
  submission = null,
  muted = store.get('mute', false),
  ws = null,
  slot = 0,
  netRound = null,
  matchTimer = null,
  heartbeat = null,
  bot = false,
  mock = false,
  netName = '相手';
const rivals = [
  ['ダスティ・ジョー', '慎重な旅人', 620],
  ['レッド・ベル', '気まぐれな賞金稼ぎ', 470],
  ['レイヴン', 'カラスの使い手', 360],
  ['アイアン・ローズ', '冷静な女保安官', 280],
  ['ミッドナイト', '荒野の伝説', 220],
];
const names = {
  practice: '一人練習',
  cpu: '賞金首に挑む',
  aim: '狙い撃ち',
  survival: 'サバイバル',
  local: 'ローカル2人',
  online: 'オンライン決闘',
};
let audio, master, windGain, strings;
const track = (role) => globalThis.AsobiRoom?.output(audio, role, master) ?? master;
const noiseCache = {};
function initAudio() {
  if (audio) {
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return;
  }
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    master = audio.createGain();
    master.gain.value = muted ? 0 : 0.65;
    master.connect((globalThis.AsobiRoom?.output(audio, 'master') ?? audio.destination));
    const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate),
      data = buf.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * 0.025) / 1.02;
      data[i] = brown * 4;
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 550;
    windGain = audio.createGain();
    windGain.gain.value = 0.1;
    src.connect(filter).connect(windGain).connect(track('music'));
    src.start();
  } catch {}
}
function tone(f, t, d, g, type = 'sine') {
  if (!audio) return;
  const o = audio.createOscillator(),
    a = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f * 0.7), t + d);
  a.gain.setValueAtTime(g, t);
  a.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(a).connect(track('effects'));
  o.start(t);
  o.stop(t + d + 0.02);
}
function sound(type) {
  if (!audio || muted || document.hidden) return;
  const t = audio.currentTime;
  if (type === 'bell') {
    [880, 1760, 2640].forEach((f, i) => tone(f, t, 1.1, 0.16 / (i + 1)));
  } else if (type === 'empty') {
    tone(280, t, 0.07, 0.12, 'square');
    tone(130, t + 0.03, 0.08, 0.06);
  } else if (type === 'gun') {
    let buf = noiseCache.gun;
    if (!buf) {
      buf = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.5), audio.sampleRate);
      const a = buf.getChannelData(0);
      for (let i = 0; i < a.length; i++)
        a[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.065));
      noiseCache.gun = buf;
    }
    const s = audio.createBufferSource(),
      g = audio.createGain(),
      f = audio.createBiquadFilter();
    s.buffer = buf;
    f.type = 'lowpass';
    f.frequency.value = 2300;
    g.gain.value = 0.65;
    s.connect(f).connect(g).connect(track('effects'));
    s.start(t);
    tone(85, t, 0.22, 0.4, 'triangle');
    // The second, distant report is the canyon reflection.
    const echo = audio.createBufferSource(),
      damp = audio.createGain();
    echo.buffer = buf;
    damp.gain.value = 0.078;
    echo.connect(damp).connect(track('effects'));
    echo.start(t + 0.115);
  }
}
// Distant low guitar, in a short phrase that never cues the start time.
function stopPhrase() {
  if (!strings) return;
  const bus = strings;
  strings = null;
  bus.gain.setTargetAtTime(0, audio.currentTime, 0.028);
  playClock.setTimeout(() => bus.disconnect(), 175);
}
function phrase(ending = false) {
  stopPhrase();
  if (!audio || muted || document.hidden) return;
  const bus = (strings = audio.createGain());
  bus.gain.value = 0.073;
  bus.connect(track('music'));
  const notes = ending
    ? [
        [0, 146.83],
        [0.07, 220],
        [0.14, 293.66],
        [0.21, 369.99],
        [0.24, 440],
      ]
    : [
        [0, 110],
        [0.06, 164.81],
        [0.19, 220],
        [0.56, 261.63],
        [0.92, 246.94],
        [1.22, 164.81],
      ];
  for (const [delay, f] of notes) {
    for (const harmonic of [1, 2]) {
      const o = audio.createOscillator(),
        g = audio.createGain();
      const t = audio.currentTime + delay;
      o.type = harmonic === 1 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f * harmonic * 1.015, t);
      o.frequency.exponentialRampToValueAtTime(f * harmonic, t + 0.032);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.8 / harmonic, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35 / harmonic);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + 1.4);
    }
  }
}
function ambience() {
  if (!audio) return;
  const quiet = document.hidden || phase === 'menu' || phase === 'matching' || muted;
  windGain?.gain.setTargetAtTime(quiet ? 0 : 0.08, audio.currentTime, 0.05);
}
$('mute').textContent = muted ? '♪ 音OFF' : '♪ 音ON';
$('mute').setAttribute('aria-pressed', String(muted));
$('mute').onclick = () => {
  initAudio();
  muted = !muted;
  master?.gain.setTargetAtTime(muted ? 0 : 0.65, audio.currentTime, 0.03);
  $('mute').textContent = muted ? '♪ 音OFF' : '♪ 音ON';
  $('mute').setAttribute('aria-pressed', String(muted));
  store.set('mute', muted);
  if (muted) stopPhrase();
  ambience();
  if (['wait', 'fake', 'go'].includes(phase)) canvas.focus({ preventScroll: true });
};
function signal(big, small = '', sub = '') {
  arena.dataset.phase = phase;
  arena.dataset.mode = mode;
  $('rankOpen').disabled = ['wait', 'fake', 'go', 'sent'].includes(phase);
  $('signalBig').textContent = big;
  $('signalSmall').textContent = small;
  $('signalSub').textContent = sub;
  if (mode === 'local')
    for (const el of document.querySelectorAll('[data-side] span'))
      el.textContent =
        big === 'FIRE!'
          ? 'FIRE! 今すぐタップ'
          : big === 'WAIT!'
            ? 'WAIT! 撃つな'
            : big === '構えろ。'
              ? '構えろ。まだ撃つな'
              : big;
}
function saveName() {
  const name = window.asobiPlayer?.get()?.name || $('playerName').value.trim().slice(0, 16) || 'ゲスト';
  $('playerName').value = name;
  store.set('name', name);
  return name;
}
async function request(path, data) {
  const r = await fetch(API + path, {
    method: data ? 'POST' : 'GET',
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const b = await r.json();
  if (!r.ok) throw Error(b.error || '通信に失敗しました');
  return b;
}
// Remove our own queue entry on both pairing and cancellation. The room
// WebSocket remains authoritative after pairing. Serialize rapid retries
// so a delayed cancel cannot delete the next search for the same client.
function leaveQueue() {
  if (!pendingMatch) return;
  queueRelease = pendingMatch
    .catch(() => {})
    .then(() => request('/cancel', { client }))
    .catch(() => {});
  pendingMatch = null;
}
function closeNetwork() {
  leaveQueue();
  clearTimeout(matchTimer);
  clearInterval(heartbeat);
  if (ws) {
    const old = ws;
    ws = null;
    old.close(1000, 'Left');
  }
  netRound = null;
}
function menu() {
  roundSerial++;
  closeNetwork();
  playClock.clearTimeout(resultTimer);
  mode = phase = 'menu';
  activeFeint = null;
  fired.clear();
  scene.reset();
  flash = slow = 0;
  $('flash').style.opacity = 0;
  afterResult = null;
  stopPhrase();
  ambience();
  runToken = null;
  submission = null;
  poses = ['idle', 'idle'];
  $('menu').hidden = false;
  $('menu').scrollTop = 0;
  $('home').hidden = true;
  $('playHint').textContent = '';
  $('signal').hidden = true;
  $('result').hidden =
    $('onlinePanel').hidden =
    $('localPads').hidden =
    $('aimCursor').hidden =
    $('aimTarget').hidden =
    $('playHint').hidden =
      true;
  $('modeLabel').textContent = 'ASOBIROOM ORIGINAL / No.09';
  $('roundLabel').textContent = 'SUNSET DUEL';
  signal('', '', '');
  resize();
}
$('home').onclick = menu;
$('resultHome').onclick = menu;
$('cancelOnline').onclick = menu;
for (const btn of document.querySelectorAll('[data-mode]')) btn.onclick = () => start(btn.dataset.mode);
function start(m) {
  initAudio();
  saveName();
  roundSerial++;
  closeNetwork();
  mode = m;
  level = 0;
  wins = [0, 0];
  count = streak = 0;
  samples = [];
  attempts = [];
  submission = null;
  runToken = null;
  bot = mock = false;
  $('menu').hidden = true;
  $('menuNotice').textContent = '「FIRE!」でタップかSPACE。先に撃つとおてつき！';
  $('home').hidden = false;
  $('signal').hidden = false;
  arena.dataset.mode = m;
  $('result').hidden = true;
  $('playHint').hidden = false;
  $('modeLabel').textContent = grandPrix ? '一発勝負' : names[m];
  $('localPads').hidden = m !== 'local';
  onlineCounted = false;
  if (m !== 'online') window.asobiActivity?.play('gunman');
  if (m === 'online') {
    phase = 'matching';
    $('onlinePanel').hidden = false;
    $('signal').hidden = true;
    $('playHint').hidden = true;
    $('onlinePanel').scrollTop = 0;
    signal('');
    ambience();
    refresh();
    $('networkStatus').textContent = '同じ4桁を入力すると友だちと対戦できます。';
    return;
  }
  if (!grandPrix && (m === 'practice' || m === 'survival')) {
    const serial = roundSerial;
    request('/runs', { client, mode: m === 'practice' ? 'reaction' : 'survival' })
      .then((r) => {
        if (roundSerial === serial) runToken = r.token;
      })
      .catch(() => {});
  }
  newRound();
}
function newRound(plan = null) {
  if (mode === 'online' && !onlineCounted) {
    window.asobiActivity?.play('gunman');
    onlineCounted = true;
  }
  playClock.clearTimeout(resultTimer);
  afterResult = null;
  $('signal').hidden = false;
  $('impactTime').textContent = '';
  $('playHint').hidden = false;
  $('rankOpen').disabled = true;
  $('result').hidden = true;
  activeFeint = null;
  fired.clear();
  scene.reset();
  $('aimCursor').hidden = true;
  if ($('leaderboard').open) $('leaderboard').close();
  slow = 0;
  phase = 'wait';
  canvas.focus({ preventScroll: true });
  $('flash').style.opacity = 0;
  for (const pad of document.querySelectorAll('[data-side]')) pad.classList.remove('fired');
  ambience();
  phrase();
  refresh();
  poses = ['idle', 'idle'];
  shots = [null, null];
  cueAt = 0;
  flash = 0;
  const delay = plan?.delay ?? 2200 + (grandPrix?.daily ? grandPrix.random() : Math.random()) * 2800;
  goAt = playClock.performance.now() + delay;
  let hard = mode === 'cpu' ? level : mode === 'survival' ? Math.min(6, streak / 2) : mode === 'online' ? 2 : 0;
  feints =
    plan?.feints ||
    (hard >= 2 && Math.random() < Math.min(0.85, 0.3 + hard * 0.13)
      ? [
          {
            at: delay * (0.35 + Math.random() * 0.15),
            duration: 420,
            kind: Math.random() < 0.5 ? 'WAIT!' : 'crow',
          },
        ]
      : []);
  feints = feints.map((x) => ({ ...x, time: goAt - delay + x.at }));
  enemyMs =
    mode === 'cpu'
      ? rivals[level][2] + (Math.random() - 0.5) * 110
      : mode === 'survival'
        ? Math.max(160, 620 - streak * 22) + (Math.random() - 0.5) * 140
        : 300 + Math.random() * 220;
  $('aimTarget').hidden = true;
  $('playHint').hidden = false;
  $('playHint').textContent =
    mode === 'aim'
      ? 'FIRE! で的をタップ。矢印で照準、SPACE で発砲'
      : mode === 'local'
        ? 'FIRE! で自分側をタップ　F / J'
        : 'FIRE! だけが合図。画面タップ / SPACE で撃つ';
  const enemy =
    mode === 'cpu'
      ? rivals[level][0]
      : mode === 'survival'
        ? `賞金首 ${streak + 1}人目`
        : mode === 'online'
          ? netName
          : '';
  $('roundLabel').textContent =
    mode === 'practice' || mode === 'aim'
      ? grandPrix ? '1 / 1' : `${count + 1} / 5`
      : mode === 'survival'
        ? `${streak} 連勝`
        : `${wins[0]} — ${wins[1]} / BO3`;
  signal(
    '構えろ。',
    enemy || 'HOLD YOUR FIRE',
    mode === 'cpu' ? `STAGE ${level + 1}/5 · ${rivals[level][1]}` : 'まだ撃つな',
  );
}
function fire(side = 0, event = null) {
  if (playClock.paused || $('leaderboard').open || !['wait', 'go', 'fake'].includes(phase)) return;
  if (mode === 'local' && shots[side]) return;
  // Sample before resuming audio or reading layout. The visual slowdown
  // never affects the monotonic clock used for reaction times.
  const at = playClock.performance.now();
  const early = phase !== 'go',
    ms = early ? null : Math.round((at - cueAt) * 10) / 10;
  initAudio();
  if (mode === 'aim' && !early) {
    const b = arena.getBoundingClientRect(),
      x = event ? (event.clientX - b.left) / b.width : aimKeyboard.x,
      y = event ? (event.clientY - b.top) / b.height : aimKeyboard.y;
    if (Math.hypot((x - target.x) * b.width, (y - target.y) * b.height) > 32) {
      shotEffect(side, { x, y });
      endAttempt(null, '的を外した！');
      return;
    }
  }
  shots[side] = { ms, falseStart: early };
  if (early) sound('empty');
  else shotEffect(side, mode === 'aim' ? target : null);
  if (mode === 'online' && !bot) {
    phase = 'sent';
    $('aimTarget').hidden = true;
    signal(early ? 'おてつき！' : ms + ' ms', '送信済み', '相手の記録を待っています');
    if (ws?.readyState === WebSocket.OPEN)
      ws.send(JSON.stringify({ type: 'shot', id: netRound, ms, falseStart: early }));
    else showResult('接続が切れました', '—', 'モード選択から再接続できます。', '戻る', menu);
    return;
  }
  if (mode === 'practice' || mode === 'aim') {
    endAttempt(early ? null : ms, early ? 'おてつき！' : ms < 100 ? '予測撃ち — 参考記録' : 'GOOD SHOT!');
    return;
  }
  if (mode === 'local') {
    if (early) {
      duel(1 - side, 'おてつき！');
      return;
    }
    if (shots.every(Boolean)) duel(compareShots(shots), '決着');
    else {
      const pad = document.querySelector('[data-side="' + side + '"]');
      pad.classList.add('fired');
      pad.querySelector('span').textContent = ms.toFixed(1) + ' ms';
    }
    return;
  }
  shots[1] = early ? null : { ms: enemyMs, falseStart: false };
  duel(early ? 1 : ms <= enemyMs ? 0 : 1, early ? 'おてつき！' : '決着');
}
const compareShots = (s) =>
  !s[0] || s[0].falseStart
    ? 1
    : !s[1] || s[1].falseStart
      ? 0
      : Math.abs(s[0].ms - s[1].ms) < 1
        ? -1
        : s[0].ms < s[1].ms
          ? 0
          : 1;
function shotEffect(side, point = null) {
  if (fired.has(side)) return;
  fired.add(side);
  const ms = shots[side]?.ms;
  const quick = ms >= 100 && ms < 250;
  poses[side] = 'shoot';
  scene.fire(side, point, quick);
  flash = motion.matches || mode === 'local' ? 0 : quick ? 0.27 : 0.17;
  slow = quick ? 0.17 : 0.11;
  hotUntil = playClock.performance.now() + 590;
  if (side === 0 && mode !== 'local' && ms != null) {
    $('impactTime').textContent = (quick ? '★ ' : '') + ms.toFixed(1) + ' ms';
    $('impactTime').classList.toggle('quick', quick);
  }
  sound('gun');
  refresh();
}
function compare(s) {
  $('compare').replaceChildren();
  for (let i = 0; i < 2; i++) {
    const row = document.createElement('div');
    row.className = 'barRow';
    const label = document.createElement('span');
    label.textContent = mode === 'local' ? `PLAYER ${i + 1}` : i ? '相手' : 'あなた';
    const bar = document.createElement('i'),
      fill = document.createElement('b'),
      v = document.createElement('span');
    fill.style.width = (s[i]?.ms != null ? Math.min(100, s[i].ms / 10) : 0) + '%';
    bar.append(fill);
    v.textContent = s[i]?.falseStart ? 'おてつき' : s[i]?.ms != null ? s[i].ms.toFixed(1) + 'ms' : '—';
    row.append(label, bar, v);
    $('compare').append(row);
  }
}
function showResult(title, value, text, nextLabel, next) {
  phase = 'result';
  activeFeint = null;
  playClock.clearTimeout(resultTimer);
  arena.dataset.phase = phase;
  $('rankOpen').disabled = false;
  $('resultEyebrow').textContent =
    mode === 'cpu' ? 'STAGE ' + (level + 1) + ' / 5　·　' + rivals[level][0] : names[mode];
  $('signal').hidden = true;
  $('resultTitle').textContent = title;
  $('resultValue').textContent = value;
  $('resultText').textContent = text;
  window.asobiShare?.mount($('resultText'), 'gunman', [title, value, text]);
  const serial = roundSerial;
  resultTimer = playClock.setTimeout(() => {
    if (phase !== 'result' || serial !== roundSerial) return;
    $('impactTime').textContent = '';
    $('result').hidden = false;
    $('result').scrollTop = 0;
    if (!$('next').disabled && !$('leaderboard').open) $('next').focus({ preventScroll: true });
    refresh();
  }, 300);
  refresh();
  $('aimTarget').hidden = true;
  $('aimCursor').hidden = true;
  $('playHint').hidden = true;
  $('submitArea').hidden = true;
  $('times').replaceChildren();
  $('compare').replaceChildren();
  $('next').textContent = nextLabel;
  $('next').disabled = false;
  afterResult = next;
}
$('next').onclick = () => {
  if (phase !== 'result' || $('result').hidden || !afterResult) return;
  const action = afterResult;
  afterResult = null;
  action();
};
function endAttempt(ms, title) {
  if (grandPrix) {
    phase = 'result';
    stopPhrase();
    grandPrix.finish(ms >= 100 && ms < 5000 ? Math.round(ms * 10) : null);
    return;
  }
  count++;
  attempts.push(ms);
  if (ms !== null && ms >= 100) samples.push(ms);
  if (count < 5) {
    showResult(title, ms === null ? 'MISS' : ms.toFixed(1) + ' ms', `${count} / 5 回計測`, '次の計測', newRound);
    return;
  }
  const valid = attempts.filter((x) => x !== null && x >= 100),
    avg = valid.length ? valid.reduce((a, b) => a + b) / valid.length : 0,
    best = valid.length ? Math.min(...valid) : 0;
  let rank =
    avg && avg < 230
      ? '伝説のガンマン'
      : avg && avg < 310
        ? '荒野の保安官'
        : avg && avg < 420
          ? '賞金稼ぎ'
          : '見習いガンマン';
  showResult(
    rank,
    best ? best.toFixed(1) + ' ms' : '—',
    `有効 ${valid.length}/5回 · 平均 ${avg ? avg.toFixed(1) + ' ms' : '—'} · 最速 ${best ? best.toFixed(1) + ' ms' : '—'}`,
    'もう一度',
    () => start(mode),
  );
  for (const x of attempts) {
    const el = document.createElement('span');
    el.textContent = x == null ? 'MISS' : x.toFixed(1) + 'ms';
    if (x === best && best) el.className = 'fastest';
    $('times').append(el);
  }
  window.asobiPlayer?.record('gunman', 'clear');
  window.asobiPlayer?.result?.('gunman', {
    valid: valid.length, speed: valid.length === 5 ? Math.max(0,600 - Math.round(avg)) : undefined,
  });
  if (valid.length === 5) phrase(true);
  if (mode === 'practice' && valid.length === 5) offerRecord('reaction', best, valid);
}
function duel(winner, reason) {
  phase = 'result';
  if (winner >= 0) {
    wins[winner]++;
    poses[winner] = 'shoot';
    poses[1 - winner] = 'hit';
    if (winner === 0) phrase(true);
    else if (!shots[0]?.falseStart) shotEffect(1);
  }
  const difference =
    shots[0]?.ms != null && shots[1]?.ms != null
      ? Math.abs(shots[0].ms - shots[1].ms).toFixed(1) + ' ms 差'
      : reason;
  if (mode === 'survival') {
    if (winner === 0) {
      streak++;
      if (shots[0]?.ms >= 100) samples.push(shots[0].ms);
      showResult('賞金首を撃破', streak + ' 連勝', difference, '次の賞金首', newRound);
    } else {
      showResult('旅は、ここまで。', streak + ' 連勝', reason, 'もう一度挑む', () => start('survival'));
      window.asobiPlayer?.result?.('gunman', { survival: streak });
      if (samples.length === streak && streak > 0) offerRecord('survival', streak, samples);
      window.asobiPlayer?.record('gunman', 'clear');
    }
    compare(shots);
    return;
  }
  if (mode === 'cpu' && wins[0] >= 2) {
    const completed = level === 4;
    showResult(
      completed ? '荒野の伝説、誕生。' : 'STAGE CLEAR',
      `${wins[0]} — ${wins[1]}`,
      rivals[level][0] + 'を撃破！',
      completed ? 'もう一度挑む' : '次のライバル',
      () => {
        if (completed) start('cpu');
        else {
          level++;
          wins = [0, 0];
          newRound();
        }
      },
    );
    window.asobiPlayer?.result?.('gunman', { cpu: level + 1 });
    if (completed) window.asobiPlayer?.record('gunman', 'clear');
  } else if (wins.some((x) => x >= 2)) {
    showResult(
      mode === 'local' ? `PLAYER ${winner + 1} WIN!` : winner === 0 ? 'YOU WIN!' : 'YOU LOSE',
      `${wins[0]} — ${wins[1]}`,
      difference,
      '再戦する',
      () => {
        if (mode === 'online') {
          wins = [0, 0];
          newRound();
        } else start(mode);
      },
    );
  } else
    showResult(
      winner < 0
        ? 'DRAW'
        : mode === 'local'
          ? `PLAYER ${winner + 1} の勝ち`
          : winner === 0
            ? 'YOU WIN!'
            : 'YOU LOSE',
      `${wins[0]} — ${wins[1]}`,
      difference,
      '次のラウンド',
      newRound,
    );
  compare(shots);
}
function offerRecord(category, value, data) {
  const old = store.get('best-' + category, null),
    improved = old === null || (category === 'reaction' ? value < old : value > old);
  if (!improved) return;
  store.set('best-' + category, value);
  if (!runToken) {
    $('submitArea').hidden = false;
    $('submitStatus').textContent =
      '自己ベストをこの端末に保存しました。通信できなかったためランキング登録はできません。';
    $('submit').hidden = true;
    $('rankName').hidden = true;
    $('submitArea').querySelector('p').hidden = true;
    return;
  }
  $('submit').hidden = false;
  $('rankName').hidden = false;
  $('submitArea').querySelector('p').hidden = false;
  submission = { token: runToken, client, value, samples: [...data] };
  $('rankName').value = saveName();
  $('rankName').readOnly = true;
  $('submitArea').hidden = false;
  $('submit').disabled = false;
  $('submitStatus').textContent = '自動登録します…';
  void submitRecord();
}
async function submitRecord() {
  if (!submission) return;
  const current = submission;
  $('submit').disabled = true;
  try {
    await window.asobiPlayer?.ready?.();
    const profile = window.asobiPlayer?.get?.();
    const r = await request('/records', {
      ...current,
      ...window.asobiPlayer?.credentials?.(),
      name: profile?.name || saveName(),
    });
    if (submission !== current) return;
    $('submitStatus').textContent = r.improved
      ? 'ランキングに自動登録しました！'
      : '記録を受け付けました（最高記録を保持）。';
    $('submit').hidden = true;
    submission = null;
  } catch (e) {
    if (submission !== current) return;
    $('submitStatus').textContent =
      e instanceof TypeError ? '通信できませんでした。接続後に再試行してください。' : e.message;
    $('submit').disabled = false;
  }
}
$('submit').onclick = submitRecord;
let aimKeyboard = { x: 0.5, y: 0.5 };
canvas.addEventListener(
  'pointerdown',
  (e) => {
    if (e.button !== 0 || mode === 'local') return;
    e.preventDefault();
    fire(0, e);
  },
  { passive: false },
);
for (const el of document.querySelectorAll('[data-side]'))
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      fire(Number(el.dataset.side), e);
    },
    { passive: false },
  );
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || $('leaderboard').open) return;
  if (e.repeat && ['Space', 'Enter', 'KeyJ', 'KeyF'].includes(e.code)) {
    e.preventDefault();
    return;
  }
  if (!['wait', 'fake', 'go'].includes(phase) || e.target.closest?.('input,select,textarea,a,button')) return;
  if (e.code === 'Space' || (mode === 'local' && ['KeyF', 'KeyJ'].includes(e.code))) {
    e.preventDefault();
    fire(mode === 'local' && e.code === 'KeyJ' ? 1 : 0);
  }
  if (mode === 'aim' && phase === 'go' && e.key.startsWith('Arrow')) {
    e.preventDefault();
    $('aimCursor').hidden = false;
    // Keep the furthest point between two cursor positions inside a 32px target.
    const dx = Math.min(0.04, 32 / w),
      dy = Math.min(0.04, 32 / h);
    aimKeyboard.x = Math.max(
      0.1,
      Math.min(0.9, aimKeyboard.x + (e.key === 'ArrowRight' ? dx : e.key === 'ArrowLeft' ? -dx : 0)),
    );
    aimKeyboard.y = Math.max(
      0.2,
      Math.min(0.8, aimKeyboard.y + (e.key === 'ArrowDown' ? dy : e.key === 'ArrowUp' ? -dy : 0)),
    );
    $('aimCursor').style.left = aimKeyboard.x * 100 + '%';
    $('aimCursor').style.top = aimKeyboard.y * 100 + '%';
  }
});
document.addEventListener('visibilitychange', () => {
  ambience();
  if (document.hidden) {
    stopPhrase();
    if (!playClock.paused && ['wait', 'go', 'fake'].includes(phase)) {
      if (mode === 'online' && !bot) {
        if (ws?.readyState === WebSocket.OPEN)
          ws.send(JSON.stringify({ type: 'shot', id: netRound, ms: null, falseStart: true }));
        phase = 'sent';
        signal('中断しました', '結果待ち', '');
      } else {
        menu();
        $('menuNotice').textContent = '画面を離れたため中断しました。モードを選んで再開できます。';
      }
    }
    audio?.suspend().catch(() => {});
  } else {
    if (!muted) audio?.resume().catch(() => {});
    last = 0;
    refresh();
  }
});
window.addEventListener('pagehide', () => {
  if (ws || phase === 'matching') menu();
  playClock.cancelAnimationFrame(frameId);
  frameId = 0;
  audio?.suspend().catch(() => {});
});
window.addEventListener('pageshow', refresh);
$('joinRoom').onclick = () => {
  if (!/^\d{4}$/.test($('roomCode').value)) {
    $('networkStatus').textContent = '4桁の数字を入力してください。';
    return;
  }
  connect(false);
};
$('random').onclick = () => connect(true);
async function connect(random) {
  initAudio();
  closeNetwork();
  bot = false;
  mock = $('transport').value === 'mock';
  phase = 'matching';
  $('networkStatus').textContent = mock ? 'モック接続中…（相手はBot）' : '相手を探しています…';
  const serial = ++roundSerial;
  if (mock) {
    matchTimer = setTimeout(() => {
      if (serial === roundSerial) startBot(true);
    }, 900);
    return;
  }
  try {
    let room = $('roomCode').value;
    if (random) {
      await queueRelease;
      if (serial !== roundSerial) return;
      pendingMatch = request('/match', { client });
      room = (await pendingMatch).room;
    }
    if (serial !== roundSerial) return;
    const socket = new WebSocket(
      WSS + '/ws?room=' + encodeURIComponent(room) + '&name=' + encodeURIComponent(saveName()),
    );
    ws = socket;
    socket.onmessage = (e) => {
      if (ws !== socket) return;
      if (e.data === 'pong') return;
      try {
        onMessage(JSON.parse(e.data));
      } catch {}
    };
    socket.onopen = () => {
      if (ws !== socket) return;
      heartbeat = setInterval(() => {
        if (socket.readyState === 1) socket.send('ping');
      }, 20000);
    };
    socket.onerror = () => {
      if (ws !== socket) return;
      $('networkStatus').textContent = '接続できません。再試行するかモックで操作を試せます。';
    };
    socket.onclose = () => {
      if (ws !== socket) return;
      clearInterval(heartbeat);
      clearTimeout(matchTimer);
      ws = null;
      leaveQueue();
      if (phase === 'result') {
        $('rankOpen').disabled = false;
        $('next').textContent = 'モード選択へ';
        $('next').disabled = false;
        afterResult = menu;
        $('resultText').textContent += '　接続は終了しました。';
      } else if (phase !== 'matching') {
        showResult('接続が切れました', '—', 'モード選択から再接続できます。', '戻る', menu);
      } else if (phase === 'matching')
        $('networkStatus').textContent = '部屋が満員、期限切れ、または接続が切れました。';
    };
    if (random && $('botFallback').checked)
      matchTimer = setTimeout(() => {
        if (ws === socket && phase === 'matching') startBot(false);
      }, 20000);
  } catch (e) {
    if (serial === roundSerial) $('networkStatus').textContent = e.message;
  }
}
function startBot(isMock) {
  closeNetwork();
  bot = true;
  mock = isMock;
  netName = isMock ? 'MOCK BOT' : 'BOT（対戦相手が見つからないため）';
  $('modeLabel').textContent = isMock ? 'モック通信 / BOT戦' : 'オンライン待機 → BOT戦';
  $('onlinePanel').hidden = true;
  wins = [0, 0];
  newRound();
}
function onMessage(b) {
  if (b.type === 'hello') {
    slot = b.slot;
    ws.send(JSON.stringify({ type: 'ready' }));
  }
  if (b.type === 'lobby') {
    $('networkStatus').textContent =
      b.players.length < 2 ? '入室しました。相手を待っています…' : '相手が見つかりました。決闘準備中…';
    const other = b.players.find((p) => p.slot !== slot);
    if (other) netName = other.name;
  }
  if (b.type === 'round') {
    leaveQueue();
    clearTimeout(matchTimer);
    netRound = b.id;

    wins = [b.wins[slot], b.wins[1 - slot]];
    $('onlinePanel').hidden = true;
    $('modeLabel').textContent = 'LIVE ONLINE · vs ' + netName;
    newRound(b);
  }
  if (b.type === 'result') {
    if (b.id !== netRound || phase === 'result') return;
    const localShots = [b.shots[slot], b.shots[1 - slot]],
      winner = b.winner === -1 ? -1 : b.winner === slot ? 0 : 1;
    shots = localShots;
    wins = [b.wins[slot], b.wins[1 - slot]];
    if (winner >= 0) {
      shotEffect(winner);
      poses[1 - winner] = 'hit';
      hotUntil = playClock.performance.now() + 560;
      if (winner === 0) phrase(true);
    }
    showResult(
      winner < 0 ? 'DRAW' : winner === 0 ? 'YOU WIN!' : 'YOU LOSE',
      wins.join(' — '),
      b.done ? '決闘終了。双方が再戦を選ぶと始まります。' : '次のラウンドが間もなく始まります。',
      b.done ? '再戦を申し込む' : '次のラウンド待ち',
      () => {
        if (ws?.readyState !== WebSocket.OPEN) {
          menu();
          return;
        }
        ws.send(JSON.stringify({ type: 'rematch' }));
        $('next').disabled = true;
        $('next').textContent = '相手の再戦を待っています';
      },
    );
    $('next').disabled = !b.done;
    $('rankOpen').disabled = !b.done;
    compare(localShots);
  }
  if (b.type === 'rematch') {
    $('resultText').textContent = `再戦の準備 ${b.count}/2人`;
  }
  if (b.type === 'forfeit') {
    wins = [b.wins[slot], b.wins[1 - slot]];
    showResult(
      b.winner === slot ? '不戦勝' : '接続終了',
      wins.join(' — '),
      '相手が切断しました。',
      'モード選択へ',
      menu,
    );
  }
}
async function loadBoard(category) {
  const requestId = ++boardRequest;
  $('reactionBoard').setAttribute('aria-pressed', String(category === 'reaction'));
  $('survivalBoard').setAttribute('aria-pressed', String(category === 'survival'));
  $('rankList').replaceChildren();
  $('rankStatus').textContent = '記録を読み込み中…';
  try {
    const b = await request('/rankings?mode=' + category);
    if (!$('leaderboard').open || requestId !== boardRequest) return;
    $('rankStatus').textContent = b.rows.length ? '' : 'まだ記録がありません。最初の名手になろう。';
    for (const r of b.rows) {
      const li = document.createElement('li'),
        n = document.createElement('span'),
        v = document.createElement('b');
      n.textContent = r.name + (r.role === 'admin' ? '【運営者】' : '');
      v.textContent = r.value + (category === 'reaction' ? ' ms' : ' 人');
      li.append(n, v);
      $('rankList').append(li);
    }
  } catch (e) {
    if (requestId === boardRequest)
      $('rankStatus').textContent = '記録を取得できません。タブを押して再試行してください。';
  }
}
$('rankOpen').onclick = () => {
  if (['wait', 'go', 'fake', 'sent'].includes(phase)) return;
  $('leaderboard').showModal();
  loadBoard('reaction');
};
$('rankClose').onclick = () => $('leaderboard').close();
$('reactionBoard').onclick = () => loadBoard('reaction');
$('survivalBoard').onclick = () => loadBoard('survival');
function update(now, dt) {
  if (['wait', 'fake'].includes(phase)) {
    const fake = feints.find((f) => now >= f.time && now < f.time + f.duration);
    if (fake && activeFeint !== fake) {
      activeFeint = fake;
      refresh();
      phase = 'fake';
      signal(fake.kind === 'crow' ? '…' : 'WAIT!', 'まだ撃つな', 'これは合図ではない');
      poses[1] = 'feint';
    } else if (!fake && phase === 'fake') {
      activeFeint = null;
      phase = 'wait';
      signal('構えろ。', 'HOLD YOUR FIRE', 'まだ撃つな');
      poses[1] = 'idle';
    }
    if (now >= goAt) {
      activeFeint = null;
      phase = 'go';
      stopPhrase();
      cueAt = playClock.performance.now();
      signal('FIRE!', 'DRAW NOW', mode === 'aim' ? '的を狙え！' : '今だ！');
      sound('bell');
      if (mode === 'aim') {
        target = { x: 0.16 + Math.random() * 0.68, y: 0.38 + Math.random() * 0.32 };
        $('aimTarget').style.left = target.x * 100 + '%';
        $('aimTarget').style.top = target.y * 100 + '%';
        $('aimTarget').hidden = false;
        aimKeyboard = { x: 0.5, y: 0.5 };
      }
    }
  }
  if (phase === 'go') {
    const elapsed = now - cueAt;
    if ((mode === 'cpu' || mode === 'survival' || (mode === 'online' && bot)) && elapsed >= enemyMs) {
      shots = [
        { ms: null, falseStart: false },
        { ms: enemyMs, falseStart: false },
      ];
      shotEffect(1);
      duel(1, '相手に先を越された！');
    } else if ((mode === 'practice' || mode === 'aim') && elapsed >= 5000) endAttempt(null, 'TIME OUT');
    else if (mode === 'local' && elapsed > 3000) {
      duel(shots[0] ? 0 : shots[1] ? 1 : -1, '時間切れ');
    } else if (mode === 'online' && !bot && elapsed >= 5000) {
      phase = 'sent';
      if (ws?.readyState === WebSocket.OPEN)
        ws.send(JSON.stringify({ type: 'shot', id: netRound, ms: null, falseStart: true }));
      signal('TIME OUT', '結果待ち', '');
    }
  }
  if (flash > 0) {
    flash = Math.max(0, flash - dt * 2.1);
    $('flash').style.opacity = flash;
  }
  slow = Math.max(0, slow - dt);
}
function resize() {
  const bounds = arena.getBoundingClientRect();
  w = bounds.width;
  h = bounds.height;
  let title = null;
  if (!$('menu').hidden) {
    const panel = $('menu').querySelector('.modePanel');
    const heading = $('menu').querySelector('.intro');
    const stacked = panel.offsetLeft < w * 0.25;
    title = {
      width: stacked ? w : panel.offsetLeft,
      height: stacked ? panel.offsetTop : h,
      text: heading.offsetTop + heading.offsetHeight,
    };
  }
  scene.resize(w, h, Math.min(devicePixelRatio, 2, Math.sqrt(3500000 / (w * h))), title);
  refresh();
}
function refresh() {
  lastPaint = -Infinity;
  if (!frameId && !document.hidden) frameId = playClock.requestAnimationFrame(frame);
}
function frame(t) {
  const dt = Math.min(0.06, (t - (last || t)) / 1000);
  last = t;
  const before = phase;
  update(t, dt);
  const live = ['wait', 'fake', 'go'].includes(phase);
  const settling = t < hotUntil || flash > 0;
  const ambient = !motion.matches && (live || phase === 'menu' || phase === 'matching');
  if (!motion.matches) visualTime += dt * (slow > 0 ? 0.14 : 1);
  if (
    before !== phase ||
    lastPaint === -Infinity ||
    settling ||
    (ambient && t - lastPaint >= (activeFeint ? 0 : 32))
  ) {
    scene.paint(t, visualTime, mode, poses, level, activeFeint);
    lastPaint = t;
  }
  frameId = 0;
  if (!document.hidden && (live || settling || ambient)) frameId = playClock.requestAnimationFrame(frame);
}
const sizes = new ResizeObserver(resize);
for (const part of [arena, ...$('menu').children]) sizes.observe(part);
motion.addEventListener('change', refresh);
menu();
grandPrix?.ready(() => start('practice'));

// A cue the player saw before pausing cannot measure reaction time.
// Re-arm only that cue, retaining the run, opponent, stage, attempts and
// scores. Never replay another player's accepted shot.
const needsCue = () => phase === 'go' && !shots.some(Boolean);
globalThis.AsobiRoom?.connect({
  active: () => mode !== 'menu' && (phase !== 'result' || level > 0 || count < 5),
  online: () => mode === 'online' && !bot && (phase === 'matching' || !!ws || !!pendingMatch),
  notice: () => needsCue() ? '反応時間を正しく測るため、再開後はもう一度「構えろ」から始まります。' : '',
});
document.addEventListener('asobi:resume', () => {
  if (!needsCue()) return;
  const previousOpponent = enemyMs;
  $('aimTarget').hidden = true;
  newRound();
  enemyMs = previousOpponent;
});
