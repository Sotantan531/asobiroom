const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { BilliardsPhysics, POCKETS, TABLE } from './physics.js?v=20261220';
import { MatchRules } from './rules.js';
import { PoolAudio } from './audio.js?v=20261220room';
import { cpuPlan, choosePocketForBall, targetCueAngle } from './planner.js?v=20261220';
import { ShotFilm } from './motion.js?v=20261220';
import { controls } from './controls.js?v=20261220room';
import { PoolView } from './view.js?v=20261220b';
import {
  $,
  cameras,
  showSpin,
  showPower,
  showChoices,
  prepareRack,
  markCall,
  choices,
  playerName,
  score,
  lock,
  preferences,
  catalog,
} from './panel.js?v=20261220';

const audio = new PoolAudio(),
  film = new ShotFilm(),
  reduce = matchMedia('(prefers-reduced-motion: reduce)');
const selection = { mode: '9', opponent: 'cpu', difficulty: 'normal', assist: false, camera: 'player' };
let phase = 'title',
  physics,
  rules,
  coin,
  online,
  onlineShot,
  waiting = false;
let aim = 0,
  power = 0,
  spin = { x: 0, y: 0 },
  target,
  call,
  stroke,
  cpu,
  replay,
  flash = 0;
let frame = 0,
  previous = 0,
  snap = true,
  notice = 0;

const view = new PoolView($('gameCanvas'), $('poolInk'), wake);
const controller = controls({
  allowed: human,
  state: () => ({ spin, power }),
  tick: () => audio.tick(),
  aim: (delta) => {
    setAim(aim + delta);
    snap = true;
  },
  power: setPower,
  spin: setSpin,
  place,
  shoot,
  escape,
});
const player = (i) => playerName(i, selection, online);
const computer = () => !online?.active && selection.opponent === 'cpu' && rules?.turn === 1;
const paused = () => $('pauseOverlay').open || (!online?.active && $('rulesOverlay').open);
function human() {
  return (
    phase === 'game' &&
    !document.hidden &&
    !physics.inShot &&
    !computer() &&
    !coin &&
    !stroke &&
    !replay &&
    !waiting &&
    !paused() &&
    !$('rulesOverlay').open &&
    (!online?.active || online.canPlay())
  );
}

function setAim(angle) {
  aim = Math.atan2(Math.sin(angle), Math.cos(angle));
  $('aimAngle').textContent = ((aim * 180) / Math.PI).toFixed(1) + '°';
  wake();
}
function setPower(n) {
  power = Math.min(1, Math.max(n, 0));
  showPower(power);
  wake();
}
function setSpin(x, y) {
  const d = Math.max(1, Math.hypot(x, y) / 0.92);
  spin = { x: x / d, y: y / d };
  showSpin(spin);
  wake();
}
function place(x, y) {
  if (!rules.ballInHand) return;
  const hit = view.lens.hit(x, y);
  if (!hit) return;
  if (rules.ballInHand === 'kitchen' && hit[1] < TABLE.headString) {
    info('手球はヘッドラインの手前に置けます。');
    return;
  }
  if (!physics.placeCue(...hit)) {
    info('球やクッションから少し離してください。');
    return;
  }
  film.align(physics.balls);
  setAim(targetCueAngle(physics, rules));
  audio.tick();
  info('手球を配置しました。左右にドラッグして狙います。');
}
function info(text, seconds = 2.55) {
  playClock.clearTimeout(notice);
  $('statusMessage').textContent = text;
  if (seconds) notice = playClock.setTimeout(status, seconds * 1000);
}
function status() {
  playClock.clearTimeout(notice);
  if (phase === 'title') return;
  const active = online?.active && online.seat === rules.turn ? 'あなた' : player(rules.turn);
  let heading = active + 'の番';
  let help = '台を左右にドラッグ。強さを決めて放す';
  if (replay) {
    heading = 'スローリプレイ';
    help = '直前の一打を再生中';
  } else if (phase === 'end') {
    heading = '試合終了';
    help = rules.lastMessage;
  } else if (waiting || (online?.sending && !physics.inShot)) {
    heading = '判定を確認中';
    help = 'オンライン対戦';
  } else if (physics.inShot || stroke) {
    heading = active + 'のショット';
    help = rules.breaking
      ? 'ブレイク'
      : call
        ? call.ball + '番 → ' + POCKETS[call.pocket].name
        : '球が止まるまでお待ちください';
  } else if (computer()) {
    heading = 'CPU が思考中';
    help = rules.breaking ? 'ブレイク' : rules.mode === '8' ? rules.groupLabel(1) : target + '番を狙っています';
  } else if (online?.active && online.seat !== rules.turn) {
    help = '相手が狙いを定めています';
  } else {
    heading +=
      ' · ' +
      (rules.breaking
        ? 'ブレイク'
        : rules.mode === '9'
          ? target + '番から'
          : call
            ? call.ball + '番をコール'
            : '球を指定');
    if (rules.ballInHand)
      help =
        rules.ballInHand === 'kitchen'
          ? '手球はライン手前をタップして移動できます'
          : 'フリーボール。台をタップして手球を置けます';
  }
  $('turnTag').textContent = heading;
  $('statusMessage').textContent = help;
}
function refresh() {
  if (phase === 'title') return;
  const busy = physics.inShot || !!stroke || waiting;
  $('viewModeLabel').textContent = cameras[busy ? 'overhead' : selection.camera];
  $('view').disabled = busy;
  $('view').hidden = !!replay;
  $('pauseButton').hidden = !!online?.active || phase !== 'game' || !!replay;
  $('replay').hidden = !!online?.active || !!replay || busy || !film.highlight();
  $('stopReplay').hidden = !replay;
  $('stopReplay').textContent = phase === 'end' ? '結果に戻る' : '対戦に戻る';
  $('replayBanner').hidden = !replay;
  lock(!human());
  score(physics, rules, selection, online, call);
  status();
  wake();
}
function arrange() {
  film.align(physics.balls);
  cpu = null;
  stroke = null;
  waiting = false;
  setPower(0);
  setSpin(0, 0);
  setAim(targetCueAngle(physics, rules));
  const legal = rules.targets(physics.balls);
  target = rules.mode === '9' ? legal[0] : null;
  const selected = legal.includes(call?.ball) ? call.ball : legal[0];
  call =
    rules.mode === '8' && !rules.breaking && selected !== undefined
      ? { ball: selected, pocket: choosePocketForBall(physics, selected) }
      : null;
  choices(legal, call);
  if (computer()) cpu = { remaining: 0.55 + Math.random() * 0.4, plan: null };
  refresh();
}
function reset() {
  controller.cancel();
  for (const id of ['coinOverlay', 'endOverlay', 'pauseOverlay', 'rulesOverlay']) $(id).close();
  window.asobiShare?.remove($('endDetail'));
  playClock.clearTimeout(notice);
  replay = cpu = stroke = coin = call = null;
  onlineShot = -1;
  waiting = false;
  flash = 0;
  $('pocketFlash').hidden = true;
  view.effects.length = 0;
  film.reset();
  previous = 0;
  snap = true;
}
function stage(next) {
  phase = next;
  $('app').dataset.phase = next;
  for (const id of ['mast', 'startOverlay']) $(id).hidden = next !== 'title';
  for (const id of ['playBar', 'controls']) $(id).hidden = next === 'title';
  if (next === 'title') $('pauseButton').hidden = true;
  wake();
}
function title() {
  reset();
  stage('title');
  showChoices(selection);
  physics = new BilliardsPhysics(selection.mode);
  rules = null;
  film.align(physics.balls, true);
}

function match(breaker, mode = selection.mode) {
  reset();
  stage('game');
  physics = new BilliardsPhysics(mode, {
    onStrike: ({ speed }) => audio.cue(speed),
    onCollide: ({ a, b, speed }) => {
      if (!film.contact) {
        film.collision(a, b, physics);
        view.impact(film.contact, false);
      }
      audio.collide(speed);
    },
    onRail: ({ speed }) => audio.rail(speed),
    onPocket: ({ id, pocket }) => {
      film.pocket(id, pocket, physics);
      const chain = film.pots.filter((p) => p.id !== 0).length;
      view.impact(film.pots.at(-1), true);
      audio.pocket(chain, id === 0);
      flash = 0.87;
      const card = $('pocketFlash');
      $('pocketTitle').textContent = id === 0 ? 'SCRATCH' : chain > 1 ? 'POCKET × ' + chain : 'POCKET';
      $('pocketText').textContent = (id === 0 ? '手球' : id + ' 番') + '　·　' + POCKETS[pocket].name;
      card.classList.toggle('scratch', id === 0);
      card.hidden = false;
      for (const animation of card.getAnimations()) {
        animation.currentTime = 0;
        animation.play();
      }
      $('ball' + id)?.classList.add('gone');
    },
  });
  rules = new MatchRules(mode, breaker);
  prepareRack(mode);
  film.align(physics.balls, true);
  arrange();
  if (!online?.active) $('gameCanvas').focus({ preventScroll: true });
  if (window.asobiActivity?.play) window.asobiActivity.play('billiards');
  else window.asobiPlayer?.record('billiards', 'start');
}
function toss() {
  if (coin || online?.active) return;
  reset();
  audio.unlock();
  coin = { time: 0, breaker: Math.random() < 0.5 ? 0 : 1, landed: false };
  $('coinResult').textContent = '表なら' + player(0) + '、裏なら' + player(1) + 'が先攻';
  $('coinObject').style.transform = '';
  $('coinOverlay').showModal();
  audio.coin();
  wake();
}
function flip(dt) {
  const duration = reduce.matches ? 0.12 : 1.3;
  coin.time += dt;
  const f = Math.min(1, coin.time / duration);
  const turn = 180 * coin.breaker;
  if (!reduce.matches) {
    $('coinObject').style.transform =
      'translateY(' +
      -Math.sin(f * Math.PI) * 38 +
      'px) rotateY(' +
      (2160 + turn) * (1 - (1 - f) ** 1.56) +
      'deg)';
  }
  if (f === 1 && !coin.landed) {
    coin.landed = true;
    audio.tick();
    $('coinObject').style.transform = 'rotateY(' + turn + 'deg)';
    $('coinResult').textContent = (coin.breaker ? '裏　' : '表　') + player(coin.breaker) + 'が先攻！';
  }
  if (coin.time > duration + 0.75) match(coin.breaker);
}
function finish(winner, reason) {
  stage('end');
  const remote = online?.active;
  const headline = winner >= 0 ? player(winner) + 'の勝ち！' : '試合終了';
  $('endBadge').textContent = rules.mode + '-BALL　/　' + rules.moves + (rules.moves === 1 ? ' SHOT' : ' SHOTS');
  if (winner >= 0 && reason.endsWith('敗北')) {
    const loser = player(1 - winner);
    reason =
      rules.mode === '9'
        ? loser + 'が3回連続でファウルしました。'
        : loser + 'が規定外のショットで8番を落としました。';
  }
  $('endTitle').textContent = headline;
  $('endDetail').textContent = reason;
  $('endReplay').hidden = remote || !film.highlight();
  $('rematchButton').textContent = remote ? 'オンラインで再戦' : 'もう一戦 →';
  if (!remote) {
    if (winner === 0 && selection.opponent === 'cpu')
      window.asobiPlayer?.result?.('billiards', { cpu: 1, [rules.mode === '8' ? 'eight' : 'nine']: 1 });
    if (winner === 0) window.asobiPlayer?.record('billiards', 'clear');
    window.asobiShare?.mount($('endDetail'), 'billiards', [headline, reason]);
  } else {
    // The server's free-form description and headline may include a name.
    window.asobiShare?.mount($('endDetail'), 'billiards', [
      winner < 0 ? '試合終了' : winner === online.seat ? 'あなたの勝利！' : '相手の勝利',
      rules.mode + '-BALL', rules.moves + ' ショット',
    ]);
  }
  if ((!remote && selection.opponent !== 'cpu') || winner === (remote ? online.seat : 0)) audio.win();
  else audio.foul();
  refresh();
  $('endOverlay').showModal();
}

let before, shotCall;
function shoot(amount) {
  if (!human()) return;
  if (amount < 0.09 || physics.cue.pocketed) {
    setPower(0);
    info(physics.cue.pocketed ? '手球を置いてください。' : '9%以上引いて放してください。');
    return;
  }
  if (rules.mode === '8' && !rules.breaking && !rules.targets(physics.balls).includes(call?.ball)) {
    setPower(0);
    info('狙う球を指定してください。');
    return;
  }
  setPower(amount);
  if (online?.active) {
    const { x, z } = physics.cue;
    const pending = online.move({ angle: aim, power, spinX: spin.x, spinY: spin.y, x, z, call });
    const generation = online.generation;
    refresh();
    pending.then((ok) => {
      if (!online.active || generation !== online.generation) return;
      if (!ok) setPower(0);
      refresh();
    });
  } else beginStroke();
}
function beginStroke() {
  stroke = { elapsed: 0 };
  if (reduce.matches) strike();
  refresh();
}
function strike() {
  stroke = null;
  before = physics.active.filter((b) => b.id).map((b) => b.id);
  shotCall = call ? { ...call } : null;
  if (physics.shoot(aim, power, spin.x, spin.y)) {
    rules.ballInHand = null;
    view.effects.length = 0;
    film.begin(physics.balls);
  }
  setPower(0);
  refresh();
}
function settled() {
  if (online?.active) {
    waiting = true;
    refresh();
    return;
  }
  const result = rules.finishShot(physics.log, before, shotCall);
  for (const id of result.spot) physics.spotBall(id);
  if (result.winner !== null) {
    film.align(physics.balls);
    finish(result.winner, result.reason);
    return;
  }
  if (result.ballInHand) {
    const kitchen = result.ballInHand === 'kitchen';
    physics.cue.pocketed = false;
    physics.placeClosest(0, kitchen ? 1.63 : 1.35, kitchen);
    audio.foul();
  }
  arrange();
  info(result.reason);
}
function think(dt) {
  cpu.remaining -= dt;
  if (cpu.remaining > 0) return;
  if (!cpu.plan) {
    const plan = (cpu.plan = cpuPlan(physics, rules, selection.difficulty));
    cpu.remaining = 0.51;
    film.align(physics.balls);
    if (call) {
      call = plan.call;
      choices(rules.targets(physics.balls), call);
    }
    setAim(plan.angle);
    setSpin(plan.spinX, plan.spinY);
    setPower(plan.power);
    refresh();
  } else {
    cpu = null;
    beginStroke();
  }
}
function playHighlight() {
  if (online?.active || physics.inShot || stroke || replay) return;
  const clip = film.highlight();
  if (!clip) return;
  controller.cancel();
  $('endOverlay').close();
  replay = { ...clip, time: clip.from, played: false };
  view.effects.length = 0;
  $('pocketFlash').hidden = true;
  snap = true;
  refresh();
}
function stopHighlight() {
  if (!replay) return;
  replay = null;
  view.effects.length = 0;
  snap = true;
  refresh();
  if (phase === 'end') $('endOverlay').showModal();
}
function watch(dt) {
  replay.time += dt * 0.4;
  const { time, hit, from, to } = replay;
  $('replayBanner').querySelector('i').style.transform =
    'scaleX(' + Math.min(1, (time - from) / (to - from)) + ')';
  if (!replay.played && time >= hit.time) {
    replay.played = true;
    const pot = hit.index !== undefined;
    view.impact(hit, pot);
    if (pot) audio.pocket(1, hit.id === 0);
    else audio.collide(2);
  }
  if (time > to + 0.06) stopHighlight();
}

function receive(s) {
  if (s.pending && onlineShot === s.pending.id) return;
  controller.cancel();
  physics.inShot = false;
  physics.balls = structuredClone(s.pending?.balls || s.balls);
  Object.assign(rules, s.rules);
  film.align(physics.balls);
  if (s.pending) {
    onlineShot = s.pending.id;
    const m = s.pending.move;
    call = m.call || null;
    choices(rules.targets(physics.balls), call);
    setAim(m.angle);
    setSpin(m.spinX, m.spinY);
    setPower(m.power);
    strike();
    return;
  }
  arrange();
  if (s.phase === 'ended') {
    $('rulesOverlay').close();
    finish(s.winner, s.message || '対戦終了');
  } else if (s.message) info(s.message);
}
if (window.AsobiOnline && window.crypto?.randomUUID) {
  online = new window.AsobiOnline('billiards', {
    menu(open) {
      if (open) controller.cancel();
      refresh();
    },
    start: (s) => match(s.turn, s.options.mode),
    state: receive,
    leave: title,
  });
  $('netAnchor').append(online.bar);
} else {
  $('onlineButton').disabled = true;
  $('onlineButton').textContent = 'オンライン対戦を利用できません';
}
function lobby() {
  if (online.active) online.leave();
  online.find('.net-mode').value = selection.mode;
  online.open();
}

// All match clocks stop when a local dialog opens. The authoritative
// multiplayer clock is independent and reconciles each final state.
function wake() {
  if (!frame && !document.hidden && !paused()) frame = playClock.requestAnimationFrame(paint);
}
function sleep() {
  playClock.cancelAnimationFrame(frame);
  frame = previous = 0;
  controller.cancel();
}
function paint(now) {
  const dt = previous ? Math.max(0, Math.min(0.35, (now - previous) * 0.001)) : 0;
  previous = now;
  if (coin) flip(dt);
  if (!coin) {
    if (flash > 0) {
      flash -= dt;
      if (flash <= 0) $('pocketFlash').hidden = true;
    }
    if (replay) watch(dt);
    else if (phase === 'game') {
      if (stroke) {
        stroke.elapsed += dt;
        if (stroke.elapsed >= 0.072) strike();
      } else if (physics.inShot) {
        if (film.advance(physics, dt)) settled();
      } else if (cpu) think(dt);
    }
  }
  const reduced = reduce.matches;
  const data = {
    phase,
    mode: rules?.mode ?? selection.mode,
    physics,
    pose: replay ? film.sample(replay.time) : physics.inShot ? film.interpolate() : film.live,
    replay,
    moving: physics.inShot || waiting || phase === 'end',
    view: selection.camera,
    aim,
    spin,
    power,
    stroke: stroke ? (stroke.elapsed / 0.072) ** 2 : undefined,
    reduced,
    assist: selection.assist,
    hand: human() ? rules.ballInHand : null,
    call,
    target,
    waiting,
  };
  // The coin is an independent DOM animation. Its backdrop is static.
  const moving = coin && !snap ? false : view.render(data, dt, snap);
  snap = false;
  frame = 0;
  if (coin || moving || replay || cpu || stroke || flash > 0 || physics.inShot) wake();
  if (!frame) previous = 0;
}
function pause(id) {
  controller.cancel();
  if (!online?.active) sleep();
  $(id).showModal();
  if (online?.active) refresh();
}
function escape() {
  if (document.querySelector('dialog[open]')) return;
  if (replay) stopHighlight();
  else if (phase === 'game') {
    if (online?.active) online.open();
    else pause('pauseOverlay');
  }
}
for (const button of document.querySelectorAll('[data-mode],[data-player]')) {
  button.onclick = () => {
    if (button.dataset.mode) {
      selection.mode = button.dataset.mode;
      title();
    } else {
      selection.opponent = button.dataset.player;
      showChoices(selection);
    }
    audio.tick();
  };
}
$('difficulty').onchange = (e) => (selection.difficulty = e.target.value);
$('aimAssistSetting').onchange = (e) => (selection.assist = e.target.checked);
$('shotCameraSetting').onchange = (e) => (selection.camera = e.target.value);
$('view').onclick = () => {
  controller.cancel();
  const options = Object.keys(cameras);
  selection.camera = options[(options.indexOf(selection.camera) + 1) % options.length];
  $('shotCameraSetting').value = selection.camera;
  audio.tick();
  refresh();
};
$('callBall').onchange = (e) => {
  if (!human() || !call) return;
  call.ball = Number(e.target.value);
  call.pocket = choosePocketForBall(physics, call.ball);
  $('callPocket').value = call.pocket;
  markCall(call.ball);
  audio.tick();
  status();
  wake();
};
$('callPocket').onchange = (e) => {
  if (!human() || !call) return;
  call.pocket = Number(e.target.value);
  audio.tick();
  wake();
};
$('startButton').onclick = $('restartButton').onclick = toss;
$('onlineButton').onclick = lobby;
$('rematchButton').onclick = () => (online?.active ? lobby() : toss());
$('backToMenu').onclick = $('menuButton').onclick = () => (online?.active ? online.leave() : title());
$('skipCoin').onclick = () => {
  if (coin) match(coin.breaker);
};
for (const id of ['coinOverlay', 'endOverlay']) $(id).oncancel = (e) => e.preventDefault();
$('replay').onclick = $('endReplay').onclick = playHighlight;
$('stopReplay').onclick = stopHighlight;
$('pauseButton').onclick = () => pause('pauseOverlay');
$('resume').onclick = () => $('pauseOverlay').close();
$('rulesButton').onclick = () => pause('rulesOverlay');
$('closeRules').onclick = () => $('rulesOverlay').close();
for (const id of ['pauseOverlay', 'rulesOverlay']) {
  $(id).onclose = () => {
    refresh();
    wake();
  };
}
for (const id of ['soundToggle', 'musicToggle']) {
  $(id).onclick = () => {
    audio.toggle(id === 'soundToggle');
    preferences(audio);
    if (id === 'soundToggle') audio.tick();
  };
}
for (const event of ['pointerdown', 'keydown']) {
  window.addEventListener(
    event,
    (e) => {
      if (!e.target.closest?.('#soundToggle,#musicToggle,#favorite,a')) audio.unlock();
    },
    { capture: true, passive: true },
  );
}
function resize() {
  controller.cancel();
  view.resize();
  snap = true;
  wake();
}
new ResizeObserver(resize).observe($('worldWrap'));
reduce.addEventListener?.('change', wake);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sleep();
  else {
    refresh();
    wake();
  }
  audio.sync();
});
addEventListener('pagehide', () => {
  sleep();
  audio.pause();
});
addEventListener('pageshow', (e) => {
  if (e.persisted) {
    resize();
    audio.sync();
  }
});
preferences(audio);
catalog();
title();

globalThis.AsobiRoom?.connect({
  active: () => phase === 'game' || !!coin || !!replay,
  online: () => !!online?.active && online.started && phase !== 'end',
});
document.addEventListener('asobi:menuopen', controller.cancel);
