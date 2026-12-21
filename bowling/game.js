const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { LanePhysics, oilGrip, BALLS, OILS } from './physics.js?v=20261220';
import { Pinsetter } from './pinsetter.js?v=20261220';
import { swipeShot } from './score.js?v=20261220';
import { Match, rankedRules } from './match.js?v=20261220';
import { Delivery } from './delivery.js?v=20261220';
import { BowlingAudio } from './audio.js?v=20261220room';
import { CameraRig } from './camera.js?v=20261220';
import { LaneDiagram } from './fallback.js?v=20261220';
import { Ink } from './ink.js?v=20261220';
import {
  $,
  loadOptions,
  saveOptions,
  setup,
  score,
  fullScore,
  challengeLog,
  pinMap,
  catalog,
} from './panel.js?v=20261220';
import { bestLabel, results, ranks } from './results.js?v=20261220';

const opts = loadOptions();
const motion = matchMedia('(prefers-reduced-motion:reduce)');
const wrap = $('viewport'),
  modal = $('modal'),
  stage = document.querySelector('main'),
  hud = document.querySelector('.hud');
const audio = new BowlingAudio();
const physics = new LanePhysics((v, info) => audio.hit(v, info));
const machine = new Pinsetter(physics, (kind) => audio.machine(kind));
const film = new Delivery(),
  rig = new CameraRig(),
  ink = new Ink($('ink'));
const map = pinMap();
const diagram = new LaneDiagram();
let view = diagram,
  three = null,
  gl;
let match = null,
  rankedId,
  session;
let state = 'menu',
  age = 0,
  lane = 0,
  position = 0,
  gesture = null,
  oil = false;
let shotWeight = 15,
  shotLane = 0,
  distance = 0,
  down = 0,
  flash = 0,
  kick = 0,
  hold = 0;
let ids = [],
  replay = null,
  reviewEnd = null;
let raf = 0,
  timer = 0,
  previous = 0,
  exitDialog = null;
let sizeChanged = true,
  dpr;
const status = (text) => {
  $('status').textContent = text;
};
const paused = () => modal.open || document.hidden;
const ready = () => state === 'ready' && !replay && !paused();
const waiting = () => ['settling', 'machine', 'returning'].includes(state);
const ambient = (speed) => audio.hit(speed, { ambient: true });

function wake() {
  if (!raf && !paused()) {
    playClock.clearTimeout(timer);
    timer = 0;
    raf = playClock.requestAnimationFrame(frame);
  }
}
function queueResize() {
  sizeChanged = true;
  gesture = null;
  wake();
}
function resize() {
  const w = wrap.clientWidth,
    h = wrap.clientHeight;
  if (!w || !h) return false;
  dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2600000 / (w * h)));
  rig.resize(w, h);
  ink.resize(w, h, dpr);
  if (view === three) view.resize(w, h, dpr);
  sizeChanged = false;
  return true;
}
function drawing() {
  if (ids.length !== opts.laneCount)
    ids = Array.from({ length: opts.laneCount }, (_, i) => i - Math.floor((opts.laneCount - 1) / 2));
  return {
    opts,
    state,
    machine,
    ids,
    distance,
    ambient,
    oil,
    replay,
    flash,
    kick,
    down,
    returning: age,
    x: position,
    pose: replay ? film.sample(replay.time) : film.live,
    weight: replay ? shotWeight : opts.weight,
    lane: replay ? shotLane : lane,
    reduced: motion.matches,
    oilLength: OILS[opts.oil].length,
  };
}
function frame(now) {
  raf = 0;
  if (paused()) return;
  if (gesture && rig.current && !sizeChanged && view === three) {
    // A swipe changes only the overlay. Keep the existing framebuffer
    // and stay off the GPU while the pointer path is being sampled.
    ink.draw(drawing(), rig, gesture, (+$('manualAim').value * Math.PI) / 180, physics.trail);
    return;
  }
  if (sizeChanged && !resize()) return;
  const elapsed = previous ? Math.max(0, (now - previous) / 1000) : 0;
  previous = now;
  const dt = Math.min(0.14, elapsed);
  ink.advance(dt);
  kick = Math.max(0, kick - dt / 0.235);
  flash = Math.max(0, flash - dt / 0.6);
  if (replay) tickReview(dt);
  else tick(dt);
  const data = drawing();
  const moving = rig.update(data, dt);
  const until = view.render(data, rig, elapsed);
  ink.draw(
    data,
    rig,
    gesture,
    (+$('manualAim').value * Math.PI) / 180,
    physics.trail,
    view === diagram ? diagram : null,
  );
  if (paused()) return;
  if (replay || waiting() || state === 'rolling' || moving || ink.notes.length || flash || kick || until === 0)
    wake();
  else if (Number.isFinite(until)) timer = playClock.setTimeout(wake, Math.max(20, until * 1000));
}
function switchRenderer(renderer) {
  view = renderer;
  $('scene').hidden = view === diagram || !!view.flat;
  $('surface').hidden = !view.flat;
  $('engine').hidden = view !== diagram;
  queueResize();
}
async function init3D() {
  const canvas = $('scene');
  try {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  } catch {
    gl = null;
  }
  try {
    const { LaneView } = await import('./view.js?v=20261220b');
    three = new LaneView(canvas, gl, $('surface'));
    if (three.renderer) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        try {
          three.useSurface(true);
          switchRenderer(three);
        } catch {
          switchRenderer(diagram);
        }
      });
      canvas.addEventListener('webglcontextrestored', () => {
        three.useSurface(false);
        switchRenderer(three);
      });
    }
    switchRenderer(three);
  } catch {
    // Even when both copies of the scene library are unavailable, the
    // independent diagram on the HUD can still complete a full match.
    switchRenderer(diagram);
  }
}
function sound() {
  audio.playing = state !== 'menu' && state !== 'ended' && !replay;
  audio.apply(opts, paused());
  if (audio.audible && state === 'rolling' && !replay && physics.hitTime === null && !audio.rolling)
    audio.startRoll();
  $('sound').setAttribute('aria-pressed', opts.enabled);
}
function suspend() {
  gesture = null;
  playClock.cancelAnimationFrame(raf);
  raf = 0;
  playClock.clearTimeout(timer);
  timer = 0;
  previous = 0;
  sound();
  wake();
}
function show(content, onBack = close) {
  const host = $('modalContent');
  if (Array.isArray(content)) host.replaceChildren(...content);
  else host.innerHTML = content;
  exitDialog = onBack;
  if (!modal.open) modal.showModal();
  const heading = $('heading');
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  modal.scrollTop = 0;
  suspend();
}
function close() {
  modal.close();
  exitDialog = null;
  $('modalContent').replaceChildren();
  suspend();
}
function ui() {
  const menu = state === 'menu',
    busy = state !== 'ready' || !!replay;
  stage.dataset.screen = state;
  $('cover').hidden = $('setup').hidden = !menu;
  $('controls').hidden = menu;
  hud.hidden = menu || !!replay;
  $('reviewBar').hidden = !replay;
  $('settings').setAttribute('aria-label', menu ? '設定' : '一時停止と設定');
  $('settings').lastElementChild.textContent = menu ? '設定' : '一時停止';
  if (!menu) {
    if (!replay) score(match);
    for (const id of ['position', 'manualAim', 'manualSpeed', 'manualSpin', 'straight', 'rollButton'])
      $(id).disabled = busy;
    $('ballWeight').disabled = busy || opts.mode === 'ranked';
    $('ballWeight').value = opts.weight;
    $('scoreDetails').disabled = !!replay;
    $('phaseLabel').textContent = {
      ready: 'READY',
      rolling: 'ON LANE',
      settling: 'PIN ACTION',
      machine: 'PINSETTER',
      returning: 'BALL RETURN',
      ended: 'RESULT',
    }[state];
    $('laneNumber').textContent = String(Math.floor((opts.laneCount - 1) / 2) + 1 + lane).padStart(2, '0');
    $('skipWait').hidden = !waiting();
    $('replay').hidden = busy || film.length < 2;
    $('shotMetrics').hidden = state === 'ready' && !match.last;
    if (state === 'ready') map(film.live);
  }
  wake();
}
function transition(next) {
  state = next;
  age = 0;
  ui();
}
function move(v) {
  position = Math.round(Math.min(35, Math.max(-35, v))) / 100;
  $('position').value = Math.round(position * 100);
  $('positionValue').textContent =
    position === 0 ? '中央' : (position < 0 ? '左 ' : '右 ') + Math.abs(Math.round(position * 100)) + ' cm';
  wake();
}
function manual() {
  const degrees = +$('manualAim').value,
    spin = +$('manualSpin').value,
    speed = +$('manualSpeed').value;
  $('aimValue').textContent = (degrees > 0 ? '+' : '') + degrees + '°';
  $('spinValue').textContent = (spin > 0 ? '右 ' : spin < 0 ? '左 ' : '') + Math.round(Math.abs(spin) * 100) + '%';
  $('powerValue').textContent = speed.toFixed(1) + ' m/s';
  wake();
  return { angle: (degrees * Math.PI) / 180, spin, speed };
}
function reset() {
  session?.abort();
  session = new AbortController();
  gesture = replay = reviewEnd = null;
  audio.reset();
  ink.reset();
  film.reset();
  distance = down = flash = kick = lane = 0;
  machine.active = false;
  machine.returnT = -1;
  machine.onDone = null;
  $('award').classList.remove('show');
  $('grip').textContent = 'OILED';
  move(0);
}
function title() {
  reset();
  physics.removeBall();
  match = null;
  transition('menu');
  updateSetup();
  bestLabel();
  close();
}
function attemptId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  return Array.from(b, (n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0')).join(
    '',
  );
}
function newGame() {
  reset();
  rankedRules(opts);
  saveOptions(opts);
  match = new Match(opts);
  rankedId = opts.mode === 'ranked' ? attemptId() : null;
  physics.rack(match.challenge?.current.pins);
  film.align(physics);
  close();
  audio.unlock();
  prepare();
  sound();
  audio.tone(392, 0, 0.13, 0.055);
  audio.tone(587.33, 0.074, 0.19, 0.051);
  window.asobiActivity?.play('bowling');
}
function prepare() {
  $('award').classList.remove('show');
  ink.reset();
  flash = kick = down = 0;
  lane = match.lane(opts);
  film.align(physics);
  transition('ready');
  const c = match.challenge;
  if (c) status(c.current.tip);
  else if (opts.mode === 'local') status('プレイヤー' + (match.turn + 1) + 'の投球です。上にスワイプ。');
  else if (match.last?.split && !match.last.fresh) status('スプリット。離れたピンをまとめて狙おう。');
  else if (!match.practice && match.last?.kind === 'strike') status('ストライク！ 次の2投の本数も加算されます。');
  else if (!match.practice && match.last?.kind === 'spare') status('スペア！ 次の1投の本数も加算されます。');
  else if (match.practiceRolls) status('練習中。設定から記録を見て終了できます。');
  else status('立ち位置を決めて、レーンを上にスワイプ。');
}
function bowl(shot) {
  if (!ready()) return;
  gesture = null;
  rankedRules(opts);
  shotWeight = opts.weight;
  shotLane = lane;
  const speed = shot.speed * BALLS[shotWeight].speed;
  if (!physics.throw({ ...shot, x: position, weight: shotWeight, oil: opts.oil, bumpers: opts.bumpers, speed }))
    return;
  match.usedBumpers ||= opts.bumpers;
  film.reset();
  film.align(physics);
  distance = down = 0;
  previous = playClock.performance.now();
  transition('rolling');
  $('speed').textContent = (speed * 3.6).toFixed(1) + ' km/h';
  $('curve').textContent =
    Math.abs(shot.spin) < 0.08
      ? '直球'
      : (shot.spin < 0 ? '左 ' : '右 ') + Math.round(Math.abs(shot.spin) * 100) + '%';
  $('grip').textContent = 'OILED';
  status('オイルの先で回転が効きます。');
  audio.unlock();
  audio.send();
}
function impact(hit) {
  kick = motion.matches ? 0 : Math.min(1, hit.strength / 6);
  flash = motion.matches ? 0 : 1;
  ink.emit(hit, 'impact');
  $('phaseLabel').textContent = 'IMPACT';
}
function fall(id, p) {
  audio.fall(++down);
  ink.emit(p, 'pin', id);
  if (!motion.matches) flash = Math.max(flash, 0.47);
  $('phaseLabel').textContent = down + (down === 1 ? ' PIN' : ' PINS');
}
function tick(dt) {
  age += dt;
  if (state === 'rolling') {
    const old = down;
    const done = film.advance(physics, dt, motion.matches, impact, fall);
    const b = physics.ball;
    distance = Math.max(distance, 0.1 - b.position.z);
    if (old !== down) map(film.live, true);
    const g = oilGrip(b.position.z, b.position.x, opts.oil);
    const label = physics.gutter ? 'GUTTER' : g < 0.2 ? 'OILED' : g < 0.8 ? 'GRIP' : 'HOOK';
    if ($('grip').textContent !== label) $('grip').textContent = label;
    if (physics.gutter && !physics.gutterHeard) {
      physics.gutterHeard = true;
      audio.gutter();
      status('ガター。次は方向を少し中央に寄せよう。');
    }
    if (physics.hitTime !== null) audio.stopRoll();
    else audio.updateRoll(b.velocity.length());
    if (done) settle();
  } else if (state === 'settling' && age >= hold) exchange();
  else if (state === 'machine') {
    machine.step(dt);
    film.align(physics);
  } else if (state === 'returning' && age >= 0.66) prepare();
}
function settle() {
  audio.stopRoll();
  const ids = physics.knocked().map((p) => p.id);
  const up = physics.pins.filter((p) => !p.removed && !p.fallen).map((p) => p.id);
  const r = match.count(ids, up);
  const best = ['strike', 'cover', 'spare'].includes(r.kind);
  const title = {
    strike: r.run >= 4 ? r.run + ' IN A ROW' : r.run === 3 ? 'TURKEY!' : r.run === 2 ? 'DOUBLE!' : 'STRIKE!',
    spare: 'SPARE!',
    split: 'SPLIT',
    cover: 'CLEAR!',
    miss: 'MISS',
    pins: physics.gutter ? 'GUTTER' : r.pins + ' PINS',
  }[r.kind];
  const label =
    r.title ||
    (r.kind === 'strike'
      ? '10本すべて倒しました'
      : r.kind === 'spare'
        ? '残りのピンを一掃！'
        : '残り ' + r.remaining + ' 本');
  const banner = $('award');
  banner.querySelector('small').textContent = best ? 'POCKET BOWLING' : 'PIN COUNT';
  banner.querySelector('strong').textContent = title;
  banner.querySelector('span').textContent = label;
  banner.classList.add('show');
  status(title + '　' + label);
  hold = best ? 1.19 : 0.74;
  if (best) {
    flash = motion.matches ? 0 : 1;
    ink.emit({ x: 0, z: -18.51 }, 'prize');
    audio.fanfare(r.kind === 'strike' ? 'strike' : 'spare');
  }
  transition('settling');
}
function exchange() {
  $('award').classList.remove('show');
  if (match.done) return end();
  ink.reset();
  machine.start(
    match.last.fresh,
    () => {
      film.align(physics);
      lane = match.lane(opts);
      down = 0;
      if (match.challenge) return prepare();
      transition('returning');
      audio.tone(115, 0, 0.36, 0.043, 'triangle', 57);
      status('返球中。次のレーンは ' + $('laneNumber').textContent + ' 番です。');
    },
    match.challenge?.current.pins,
  );
  transition('machine');
}
function skip() {
  if (paused() || replay) return;
  if (state === 'settling') exchange();
  if (state === 'machine') machine.finishNow();
  if (state === 'returning') prepare();
}
function end() {
  transition('ended');
  results(match, opts, {
    show,
    title,
    again: newGame,
    replay: film.length >= 2 ? review : null,
    rankedId,
    signal: session.signal,
  });
}
function review(restore = null) {
  if (replay || !['ready', 'ended'].includes(state) || film.length < 2) return;
  reviewEnd = restore;
  replay = { time: 0, x: film.hit?.x || 0, heard: false };
  ink.reset();
  $('award').classList.remove('show');
  close();
  audio.unlock();
  ui();
}
function tickReview(dt) {
  replay.time += dt * 0.4;
  if (!replay.heard && film.hit && replay.time >= film.hit.sample / 60) {
    replay.heard = true;
    ink.emit(film.hit, 'impact');
    audio.hit(film.hit.strength, { kind: 'ball' });
  }
  if (replay.time >= Math.min((film.length - 1) / 60, 1.75)) stopReview();
}
function stopReview() {
  if (!replay) return;
  replay = null;
  ink.reset();
  const restore = reviewEnd;
  reviewEnd = null;
  ui();
  if (restore) restore();
  sound();
}
function settings() {
  const menu = state === 'menu',
    locked = opts.mode === 'ranked';
  show($('config').innerHTML);
  $('heading').textContent = menu ? 'レーン設定' : '一時停止';
  for (const key of ['laneCount', 'camera', 'laneMethod', 'volume']) $(key + 'Setting').value = opts[key];
  for (const key of ['assist', 'bumpers', 'adjacent', 'music'])
    $(key === 'bumpers' ? 'bumperSetting' : key + 'Setting').checked = opts[key];
  $('assistSetting').disabled = $('bumperSetting').disabled = locked;
  $('laneMethodSetting').disabled = !menu;
  $('conditions').textContent =
    (locked ? 'ランキング戦は13 lb・ハウス・補助なし。' : 'バンパーを使ったゲームは自己ベスト対象外です。') +
    (menu ? '' : 'レーン方式・モード・オイルはタイトルで変更できます。');
  $('backToTitle').hidden = menu;
  $('resume').textContent = menu ? '決定' : 'プレイ再開';
  $('resume').onclick = () => {
    opts.camera = $('cameraSetting').value;
    opts.laneCount = +$('laneCountSetting').value;
    if (menu) opts.laneMethod = $('laneMethodSetting').value;
    opts.assist = $('assistSetting').checked;
    opts.bumpers = $('bumperSetting').checked;
    opts.adjacent = $('adjacentSetting').checked;
    opts.music = $('musicSetting').checked;
    opts.volume = +$('volumeSetting').value;
    if (opts.volume > 0 && audio.volume === 0) opts.enabled = true;
    saveOptions(rankedRules(opts));
    close();
    audio.unlock();
    ui();
  };
  $('backToTitle').onclick = () => {
    if (match.practice && state === 'ready' && !replay) {
      end();
      return;
    }
    show(
      '<h2 id="heading">タイトルへ戻りますか？</h2><p>進行中のゲームは終了し、成績は記録されません。</p><div class="actions"><button id="leave">終了する</button><button class="primary" id="keep">続ける</button></div>',
    );
    $('leave').onclick = title;
    $('keep').onclick = close;
  };
  if (match?.practice && state === 'ready' && !replay) $('backToTitle').textContent = '練習を終了';
  $('onlineRanking').onclick = () => ranks(show, settings);
}
function help() {
  show(
    '<div class="kicker">HOW TO ROLL</div><h2 id="heading">指で球筋を描こう</h2>' +
      '<ol><li>スライダーで立ち位置を決めます。</li><li>レーンを下から上へスワイプ。前半の向きが狙い、指を離す直前の速さが球速になります。</li><li>後半を左へ曲げると左カーブ、右なら右カーブ。オイルが切れる奥で曲がります。OIL MAP で範囲を確認できます。</li></ol>' +
      '<p>ドラッグやボタン投球にも対応。方向・回転・球速はボタン投球用です。球速の設定値は13ポンドが基準です。左右キーで立ち位置を変え、スペースで投球。結果表示・ピン交換・返球中はタップかスペースで待ち時間を短縮できます。</p>' +
      '<details><summary>ルール・オイル・チャレンジ</summary><p>ストライクは次の2投、スペアは次の1投も加点。10フレーム目は条件に応じて追加投球できます。練習では残ったピンを続けて狙えます。アメリカン方式はフレームごとに2レーンを交替し、2人戦は別レーンから始めます。</p>' +
      '<p>10・13・15ポンドで速度と衝突の質量が変わります。オイルはハウス38 ft、ショート32 ft、ロング44 ftから選べます。</p>' +
      '<p>スペア攻略は8段階で各3投、ランダムは5問で各1投。配置を毎回立て直し、1投で全ピンを倒せば成功。連続ストライクはミスで終了。チャレンジは通常ランキングの対象外です。</p></details>' +
      '<details><summary>レーンとピンの寸法</summary><p>レーン幅1.0541 m、ファウルラインから1番ピンまで18.288 m、ピン間隔0.3048 m。15 lb球は約6.80 kg、ピンは約1.59 kg。ガターは幅0.23495 m・深さ0.0889 mで、ピンデッキ横は平底です。<a href="https://bowl.com/getmedia/08ef148d-c0e4-4e00-9e0d-855ba4729ad5/equipment-specs-manual.pdf" target="_blank" rel="noopener">USBC寸法資料</a>を参考にしています。衝突・オイル・機械の動作はゲーム用の近似です。</p></details>' +
      '<div class="actions"><a class="asobi-guide-link" href="/guides/bowling/" target="_blank" rel="noopener">詳しい遊び方 ↗</a><button id="closeHelp" class="primary">わかった</button></div>',
  );
  $('closeHelp').onclick = close;
}
$('scoreDetails').onclick = () => {
  const c = match.challenge;
  const html = c
    ? '<p>' + c.progress + '</p>' + challengeLog(c)
    : match.practice
      ? '<p>投球 ' +
        match.practiceRolls +
        '回 ／ ストライク ' +
        match.stats[0].strikes +
        '回 ／ スペア ' +
        match.stats[0].spares +
        '回</p>'
      : fullScore(match) + '<p>— は未確定のフレーム。丸印はスプリットです。</p>';
  show(
    '<h2 id="heading">' +
      $('scoreDetails').textContent +
      '</h2>' +
      html +
      '<div class="actions"><button id="closeScore" class="primary">戻る</button></div>',
  );
  $('closeScore').onclick = close;
};
$('ballWeight').onchange = (e) => {
  if (ready() && opts.mode !== 'ranked') {
    opts.weight = +e.target.value;
    saveOptions(opts);
    updateSetup();
  }
};
$('sound').onclick = () => {
  if (opts.volume === 0) {
    opts.volume = 0.42;
    opts.enabled = true;
  } else opts.enabled = !opts.enabled;
  saveOptions(opts);
  sound();
  audio.unlock();
  if (audio.enabled) audio.tone(586);
};
$('oil').onclick = () => {
  oil = !oil;
  $('oil').setAttribute('aria-pressed', oil);
  wake();
};
$('help').onclick = help;
$('newGame').onclick = newGame;
$('settings').onclick = $('venueSettings').onclick = settings;
$('setupRanking').onclick = () => ranks(show, close);
$('position').oninput = (e) => move(+e.target.value);
$('tune').onclick = () => {
  const open = $('controls').classList.toggle('expanded');
  $('tune').setAttribute('aria-expanded', open);
  $('tune').textContent = open ? '閉じる' : '球筋調整';
};
$('straight').onclick = () => {
  move(0);
  for (const k of ['manualAim', 'manualSpin', 'manualSpeed']) $(k).value = $(k).defaultValue;
  manual();
};
for (const k of ['manualAim', 'manualSpin', 'manualSpeed']) $(k).oninput = manual;
$('rollButton').onclick = () => bowl(manual());
$('skipWait').onclick = skip;
$('replay').onclick = () => review();
$('stopReplay').onclick = stopReview;
modal.addEventListener('cancel', (e) => {
  e.preventDefault();
  exitDialog?.();
});
document.addEventListener('keydown', (e) => {
  if (paused() || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (replay) stopReview();
    else if (state !== 'menu') settings();
    return;
  }
  if (replay || state === 'menu' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space' && !e.target.closest('button,a')) {
    e.preventDefault();
    if (!e.repeat) {
      if (waiting()) skip();
      else if (ready()) bowl(manual());
    }
  } else if (ready() && e.target.tagName !== 'INPUT' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    move(position * 100 + (e.key === 'ArrowLeft' ? -2 : 2));
  }
});
function point(e) {
  const { left, top } = gesture.rect;
  const samples = gesture.samples;
  samples.push({ x: e.clientX - left, y: e.clientY - top, t: e.timeStamp });
  if (samples.length > 240) {
    // Decimate the older section, retaining its trajectory and the
    // densely sampled final 120 ms that determine launch speed.
    gesture.samples = samples.filter((_, i) => i >= 120 || i % 2 === 0);
  }
}
wrap.onpointerdown = (e) => {
  if (e.target.closest('button') || e.button !== 0 || !e.isPrimary || gesture || replay || paused()) return;
  if (waiting()) {
    skip();
    e.preventDefault();
    return;
  }
  if (!ready()) return;
  e.preventDefault();
  document.activeElement?.blur();
  audio.unlock();
  gesture = { id: e.pointerId, rect: wrap.getBoundingClientRect(), samples: [] };
  wrap.setPointerCapture(e.pointerId);
  point(e);
  wake();
};
wrap.onpointermove = (e) => {
  if (gesture?.id !== e.pointerId) return;
  const batch = e.getCoalescedEvents?.();
  if (batch?.length) batch.forEach(point);
  else point(e);
  wake();
};
wrap.onpointerup = (e) => {
  if (gesture?.id !== e.pointerId) return;
  point(e);
  const shot = swipeShot(gesture.samples, gesture.rect.width, gesture.rect.height);
  gesture = null;
  if (shot) bowl(shot);
  else status('投球キャンセル。下から上へ、少し速くスワイプ。');
  wake();
};
wrap.onpointercancel = wrap.onlostpointercapture = (e) => {
  if (gesture?.id === e.pointerId) {
    gesture = null;
    wake();
  }
};
addEventListener('pagehide', () => {
  playClock.clearTimeout(timer);
  playClock.cancelAnimationFrame(raf);
  timer = raf = 0;
  previous = 0;
  audio.reset();
  gesture = null;
});
addEventListener('pageshow', suspend);
document.addEventListener('visibilitychange', suspend);
motion.addEventListener?.('change', wake);
new ResizeObserver(queueResize).observe(wrap);
addEventListener('resize', queueResize);
catalog();
bestLabel();
const updateSetup = setup(opts, wake);
film.align(physics);
sound();
ui();
$('newGame').disabled = false;
window.asobiBootWait?.(init3D());

globalThis.AsobiRoom?.connect({ active: () => !['menu', 'ended'].includes(state) || !!replay });
document.addEventListener('asobi:pause', () => {
  if (!gesture) return;
  const { id } = gesture;
  gesture = null;
  if (wrap.hasPointerCapture(id)) wrap.releasePointerCapture(id);
  wake();
});
