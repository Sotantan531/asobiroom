const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { createImpactFX } from '../homerun-fx.js?v=20261220c';
import { BALL_TYPES, createBallDeck, scoreShot } from '../homerun-records.js?v=20261118sports';
import {
  planDefense,
  groundResult,
  integrateBall,
  fenceCrossing,
  reboundAtFence,
  canCatch,
  reboundAtStadium,
} from '../homerun-fielding.js?v=stands20261211';
import {
  DELAY,
  STEP,
  ranks,
  clamp,
  drawPitch,
  settingsFor,
  pitchPosition,
  releaseTime,
  contact,
  playbackRate,
  advice,
} from './atbat.js?v=20261220';
import { openPark, VENUES, dimensions } from './park.js?v=20261220c';
import { createClub } from './club.js?v=20261220';
import { display } from './display.js?v=20261220c';
import { director } from './lens.js?v=20261220';
import { ballparkAudio } from './organ.js?v=20261220room';
import { highlights } from './highlights.js?v=20261220';
import { scorebook, drawShotReview, contactFeedback } from './scorebook.js?v=20261220';
// Prefer the game's original Three build. The site's vendored Three copy
// can run the same scene if that module is unavailable.
const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').catch(
  () => import('../billiards/vendor/three.module.min.js'),
);
const $ = (id) => document.getElementById(id);
const input = $('field'),
  stage = $('stage');
const key = 'asobiroom-impact-settings',
  bestKey = 'asobiroom-impact-best-v2',
  favKey = 'asobiroom.catalog.favorites.v1';
const read = (k, fallback = {}) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
};
const store = (k, data) => {
  try {
    localStorage.setItem(k, JSON.stringify(data));
  } catch {}
};
const prefs = read(key),
  options = {
    muted: prefs.muted === true,
    volume: Number.isFinite(prefs.volume) ? clamp(prefs.volume, 0, 1) : 0.65,
    music: prefs.music !== false,
    gentle:
      typeof prefs.gentle === 'boolean' ? prefs.gentle : matchMedia('(prefers-reduced-motion:reduce)').matches,
  };
const soundtrack = ballparkAudio(options),
  sound = soundtrack.play;
let saveBest = read(bestKey, { score: 0 });
if (!Number.isFinite(saveBest.score)) saveBest = { score: 0 };
function personalBest() {
  $('best').textContent = '自己ベスト ' + saveBest.score.toLocaleString() + ' pt';
}
personalBest();
const systemTheme = matchMedia('(prefers-color-scheme:dark)');
function catalog() {
  let name;
  try {
    name = localStorage.getItem('asobiroom-theme');
  } catch {}
  document.documentElement.dataset.asobiTheme =
    name === 'dark' || (name !== 'light' && systemTheme.matches) ? 'dark' : 'light';
  const saved = read(favKey, []);
  const set = new Set(Array.isArray(saved) ? saved : []);
  const active = set.has('homerun-impact');
  $('favorite').textContent = active ? '♥' : '♡';
  $('favorite').setAttribute('aria-pressed', String(active));
  return set;
}
$('favorite').onclick = () => {
  const set = catalog(),
    id = 'homerun-impact';
  if (set.has(id)) set.delete(id);
  else set.add(id);
  store(favKey, [...set]);
  catalog();
};
catalog();
systemTheme.addEventListener?.('change', catalog);
addEventListener('storage', catalog);
let style = prefs.style === 'strong' ? 'strong' : 'contact';
const practicePrefs = {
  meet: ranks.includes(prefs.practice?.meet) ? prefs.practice.meet : ranks.includes(prefs.meet) ? prefs.meet : 'S',
  power: ranks.includes(prefs.practice?.power)
    ? prefs.practice.power
    : ranks.includes(prefs.power)
      ? prefs.power
      : 'S',
};
if (prefs.hand === '-1') $('hand').value = prefs.hand;
if (Object.hasOwn(VENUES, prefs.stadium)) $('stadiumSelect').value = prefs.stadium;
const hand = () => (Number($('hand').value) === -1 ? -1 : 1);
function settings() {
  return settingsFor($('meet').value, $('power').value, style === 'strong');
}
function save() {
  if ($('mode').value === 'practice') {
    practicePrefs.meet = $('meet').value;
    practicePrefs.power = $('power').value;
  }
  store(key, {
    meet: $('meet').value,
    power: $('power').value,
    hand: $('hand').value,
    style,
    stadium: $('stadiumSelect').value,
    practice: practicePrefs,
    ...options,
  });
}
let runMode = 'normal',
  state = 'menu',
  paused = false,
  drag = null,
  raf = 0,
  clock = 0,
  last = 0,
  waitTime = 0,
  returnClock = 0,
  hitStop = 0,
  shake = 0,
  popTimer = 0,
  flightAccumulator = 0,
  celebration = -1,
  shots = 0,
  hrs = 0,
  total = 0,
  score = 0,
  maxSpeed = 0,
  maxDistance = 0,
  combo = 0,
  deck = [],
  ballResults = [],
  shotHistory = [],
  pitch = null,
  flight = null,
  replay = null,
  swingAt = null,
  swingAim = null,
  aim = { x: 0, y: 1 },
  lastShot = null;
function live() {
  return state !== 'menu' && state !== 'result';
}
function phase(next) {
  state = stage.dataset.phase = next;
}
function schedule() {
  if (!raf && !document.hidden && !paused) raf = playClock.requestAnimationFrame(frame);
}
function releaseDrag() {
  if (drag && input.hasPointerCapture?.(drag.id)) input.releasePointerCapture(drag.id);
  drag = null;
}
function pause() {
  paused = true;
  if (raf) {
    playClock.cancelAnimationFrame(raf);
    raf = 0;
  }
  releaseDrag();
  soundtrack.gate(false);
}
function resume() {
  if (document.hidden || document.querySelector('dialog[open]')) return;
  paused = false;
  last = 0;
  if (live()) {
    soundtrack.gate(true);
    input.focus({ preventScroll: true });
  }
  schedule();
}
const records = scorebook(pause, resume);
function dialog(node) {
  pause();
  node.showModal();
  node.scrollTop = 0;
}
function openOptions() {
  if ($('options').open) return;
  $('coachSlot').replaceChildren();
  const practice = live() && runMode === 'practice';
  $('optionsTitle').textContent = live() ? '一時停止' : 'サウンド・表示';
  if (practice) $('coachSlot').append($('kit'));
  $('leavePractice').hidden = !practice;
  $('leave').hidden = !live() || practice;
  $('confirmQuit').hidden = true;
  $('resume').textContent = live() ? '打席へ戻る' : '閉じる';
  dialog($('options'));
}
$('pause').onclick = $('train').onclick = openOptions;
$('help').onclick = () => dialog($('guide'));
$('closeHelp').onclick = () => $('guide').close();
$('guide').addEventListener('close', resume);
$('resume').onclick = () => $('options').close();
$('options').addEventListener('close', () => {
  $('kitSlot').append($('kit'));
  save();
  resume();
});
$('leavePractice').onclick = () => {
  $('options').close();
  title();
};
$('leave').onclick = () => {
  if ($('confirmQuit').hidden) {
    $('confirmQuit').hidden = false;
    $('confirmQuit').scrollIntoView({ block: 'nearest' });
    return;
  }
  $('options').close();
  title();
};
function interrupt() {
  if (live() && !playClock.paused && !document.querySelector('dialog[open]')) openOptions();
  else pause();
}
document.addEventListener('visibilitychange', () => (document.hidden ? interrupt() : resume()));
addEventListener('pagehide', (e) => {
  pause();
  if (!e.persisted) {
    park?.close();
    renderer.close();
    soundtrack.dispose();
  }
});
addEventListener('pageshow', (e) => {
  if (e.persisted) resume();
});
$('sound').onclick = () => {
  options.muted = !options.muted;
  if (!options.muted && !options.volume) options.volume = 0.65;
  soundtrack.unlock();
  syncAudio();
  sound('tick');
};
$('volume').oninput = () => {
  options.volume = Number($('volume').value) / 100;
  options.muted = !options.volume;
  soundtrack.unlock();
  syncAudio();
};
$('music').onchange = () => {
  options.music = $('music').checked;
  syncAudio();
};
$('gentle').onchange = () => {
  options.gentle = $('gentle').checked;
  syncAudio();
};
$('showFps').onchange = () => {
  $('fps').hidden = !$('showFps').checked;
};
function syncAudio() {
  $('music').checked = options.music;
  $('gentle').checked = options.gentle;
  document.documentElement.dataset.gentle = String(options.gentle);
  $('sound').setAttribute('aria-pressed', String(!options.muted && options.volume > 0));
  $('volume').value = options.volume * 100;
  $('volumeNumber').textContent = Math.round(options.volume * 100) + '%';
  soundtrack.setup();
  save();
}
const scene = new T.Scene();
scene.background = new T.Color(0xa5cee5);
scene.fog = new T.Fog(0xe7f6fb, 160, 340);
const skyLight = new T.HemisphereLight(0xe6faff, 0x959d87, 1.85);
const sun = new T.DirectionalLight(0xffefd3, 2.5);
const fill = new T.DirectionalLight(0xfff5e6, 1.2);
fill.position.set(1, 3, 5);
scene.add(skyLight, sun, fill);
const camera = new T.PerspectiveCamera(48, 1, 0.16, 420);
const lens = director(T, camera, options);
const { screen } = lens;
let park = null,
  parkKey = '',
  width = 0,
  height = 0,
  pixelRatio = Math.min(1.5, devicePixelRatio || 1);
const renderer = display(
  T,
  scene,
  camera,
  () => {
    interrupt();
    // Populate the software buffers while the pitch clock is stopped.
    if (park && live()) renderer.render(park, club, fx.layers);
    if (!live() && !document.hidden) resume();
  },
  () => {
    resize();
    if (!live()) resume();
  },
);
const fx = createImpactFX(T, scene, camera, options),
  highlightsFX = highlights($('show'), options);
const club = createClub(T, scene, fx);
const { ball, ballMaterial, fielders, resetDefense, updateDefense } = club;
function applyStadium() {
  const id = $('stadiumSelect').value,
    practice = $('mode').value === 'practice';
  const k = id + ':' + practice;
  if (k === parkKey) return;
  park?.close();
  park = openPark(T, scene, renderer, skyLight, sun, id, practice);
  const { left, right, center, height } = dimensions(id, practice);
  const side = left === right ? '両翼' + left : '左' + left + ' / 右' + right;
  $('stadiumNote').textContent = side + 'm・中堅' + center + 'm・高さ' + height + 'm';
  $('stadiumSelect').title =
    VENUES[id].name + ' · ' + { classic: '屋外天然芝', bay: '海沿いの球場', dome: '大型ドーム' }[id];
  parkKey = k;
}
function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  renderer.resize(width, height, pixelRatio);
  lens.resize(width, height);
  highlightsFX.resize(width, height, Math.min(devicePixelRatio || 1, 1.7));
  releaseDrag();
  if (state === 'menu') lens.closeup();
  else if (['windup', 'waiting', 'pitch', 'result'].includes(state)) lens.batting();
  if (!live() || paused) render(0, 0);
  else schedule();
}
new ResizeObserver(() => {
  if (width !== stage.clientWidth || height !== stage.clientHeight) resize();
}).observe(stage);
function mode() {
  const m = $('mode').value,
    practice = m === 'practice',
    hard = m === 'hard';
  records.select(m);
  $('modeLabel').textContent = practice ? 'FREE' : hard ? 'HARD' : 'NORMAL';
  $('modeNote').textContent = practice
    ? '練習専用・能力変更可'
    : hard
      ? 'ミート E / パワー E'
      : 'ミート S / パワー S';
  $('kit').classList.toggle('free', practice);
  for (const id of ['meet', 'power']) {
    $(id).disabled = !practice;
    $(id).value = practice ? practicePrefs[id] : hard ? 'E' : 'S';
  }
  $('privacyLabel').textContent = practice ? '練習はランキング対象外です' : '本番はプロフィール名と成績を自動公開';
  applyStadium();
}
function styleUI() {
  for (const id of ['contact', 'strong']) $(id).setAttribute('aria-pressed', String(style === id));
  $('cursor').classList.toggle('strongSwing', style === 'strong');
}
$('mode').onchange = () => {
  if (!live()) {
    mode();
    save();
    schedule();
  }
};
$('stadiumSelect').onchange = () => {
  if (!live()) {
    applyStadium();
    save();
    schedule();
  }
};
for (const id of ['meet', 'power', 'hand'])
  $(id).onchange = () => {
    save();
    schedule();
  };
for (const id of ['contact', 'strong'])
  $(id).onclick = () => {
    if (state === 'menu' || runMode === 'practice') {
      style = id;
      styleUI();
      save();
      schedule();
    }
  };
function lock(on) {
  $('stadiumSelect').disabled = $('mode').disabled = on;
  for (const id of ['hand', 'contact', 'strong']) $(id).disabled = on && runMode !== 'practice';
  $('train').hidden = !on || runMode !== 'practice';
}
function drawIndicators() {
  const host = $('ballIndicator');
  host.replaceChildren();
  deck.forEach((rarity, i) => {
    const d = document.createElement('span'),
      r = ballResults[i];
    d.className =
      'ballDot ' +
      rarity +
      (r
        ? ' done ' + (r.code === '×' ? 'out' : r.code.includes('HR') ? 'hr' : 'hit') + (r.largeHR ? ' large' : '')
        : pitch && pitch.index === i && ['windup', 'pitch', 'flight'].includes(state)
          ? ' current'
          : '');
    d.textContent = r ? r.code : String(i + 1);
    d.setAttribute('role', 'img');
    d.setAttribute(
      'aria-label',
      `${i + 1}球目 ${BALL_TYPES[rarity].name} ×${BALL_TYPES[rarity].multiplier} ${r ? r.code : '未確定'}`,
    );
    host.append(d);
  });
}
function write(id, value) {
  const node = $(id),
    text = String(value);
  if (node.textContent !== text) node.textContent = text;
}
function hud() {
  drawIndicators();
  write('left', runMode === 'practice' ? '∞' : Math.max(0, 10 - shots));
  write('hr', hrs);
  write('distance', Math.round(total) + 'm');
  write('score', score.toLocaleString());
  write('maxSpeed', Math.round(maxSpeed) + ' km/h');
  write('chain', combo > 1 ? combo + ' 連続ヒット' : '');
  $('progress').style.width = (runMode === 'practice' ? (shots % 10) * 10 : shots * 10) + '%';
}
function announce(title, detail = '', rating = '', win = false, lifetime = 1.34) {
  const o = $('popup');
  o.querySelector('strong').textContent = title;
  o.querySelector('p').textContent = detail;
  o.querySelector('small').textContent = rating;
  o.classList.toggle('win', win);
  o.classList.add('show');
  popTimer = lifetime;
}
function hidePop() {
  popTimer = 0;
  $('popup').classList.remove('show');
}
function clearRound() {
  soundtrack.reset();
  fx.reset();
  highlightsFX.reset();
  last = 0;
  clock = 0;
  hitStop = 0;
  celebration = -1;
  shake = 0;
  releaseDrag();
  shotHistory = Array(10).fill(null);
  ballResults = Array(10).fill(null);
  shots = hrs = total = score = maxSpeed = combo = maxDistance = 0;
  flightAccumulator = 0;
  resetDefense();
  aim = { x: 0, y: 1 };
  lastShot = pitch = flight = swingAim = swingAt = replay = null;
  ball.visible = false;
  $('replayHud').hidden = $('telemetry').hidden = $('timing').hidden = true;
  write('lastDistance', '—');
  write('lastContact', '球の少し下を狙って長打へ');
  $('result').hidden = true;
  $('result').scrollTop = 0;
  hidePop();
  records.reset();
}
function title() {
  clearRound();
  phase('menu');
  lock(false);
  $('play').hidden = true;
  $('menu').hidden = false;
  park.board();
  mode();
  resume();
}
function begin() {
  if (live() || document.querySelector('dialog[open]')) return;
  clearRound();
  mode();
  save();
  runMode = $('mode').value;
  deck = createBallDeck();
  $('menu').hidden = true;
  $('play').hidden = false;
  $('target').hidden = true;
  lock(true);
  lens.batting();
  phase('waiting');
  waitTime = 2.2;
  park.board();
  hud();
  soundtrack.unlock();
  sound('start');
  write('hint', 'ドラッグで狙い、輪が重なるときに離そう');
  write('pitchLabel', '投球まで 2.2秒');
  if (window.asobiActivity?.play) window.asobiActivity.play('homerun-impact');
  else window.asobiPlayer?.record('homerun-impact', 'start');
  resume();
}
$('start').onclick = $('again').onclick = begin;
$('settings').onclick = title;
function nextPitch() {
  if (runMode !== 'practice' && shots >= 10) {
    finish();
    return;
  }
  if (runMode === 'practice' && shots && shots % 10 === 0) {
    deck = createBallDeck();
    ballResults = Array(10).fill(null);
    shotHistory = Array(10).fill(null);
  }
  fx.reset();
  highlightsFX.reset();
  hidePop();
  $('timing').hidden = true;
  const index = shots % 10;
  pitch = drawPitch(clock, index, deck[index]);
  const rarity = BALL_TYPES[pitch.rarity];
  ballMaterial.color.setHex(rarity.color);
  ballMaterial.metalness = pitch.rarity === 'normal' ? 0 : 0.45;
  ballMaterial.roughness = pitch.rarity === 'normal' ? 0.7 : 0.22;
  ballMaterial.emissive.setHex(pitch.rarity === 'diamond' ? 0x16788c : pitch.rarity === 'gold' ? 0x664000 : 0);
  fx.rarity(pitch.rarity);
  phase('windup');
  swingAim = swingAt = flight = null;
  if (rarity.multiplier > 1) sound('bonus');
  write('pitchLabel', rarity.name + ' ×' + rarity.multiplier + ' · 投球準備');
  write('hint', '水色の輪が点線に重なったら離す');
  drawIndicators();
}
function swing(stamp) {
  if (!['pitch', 'windup'].includes(state) || swingAt !== null || paused) return;
  swingAim = { ...aim, cfg: settings(), hand: hand(), strong: style === 'strong' };
  swingAt = releaseTime(clock, stamp, last);
  fx.swing(swingAim.strong);
  sound('swing', 1, -swingAim.hand * 0.47);
}
function adjust(x, y) {
  aim.x = clamp(aim.x + x, -0.85, 0.85);
  aim.y = clamp(aim.y + y, 0.25, 1.95);
}
const ready = () => ['returning', 'waiting', 'windup', 'pitch'].includes(state) && !paused && swingAt === null;
input.addEventListener('pointerdown', (e) => {
  if (!ready() || drag || e.button !== 0 || e.isPrimary === false) return;
  e.preventDefault();
  input.focus({ preventScroll: true });
  try {
    input.setPointerCapture(e.pointerId);
  } catch {}
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  soundtrack.unlock();
  sound('tick', 0.39);
});
function move(e) {
  if (e.pointerId !== drag?.id || !ready()) return;
  const scale = ((2 * Math.tan((camera.fov * Math.PI) / 360) * 5.5) / height) * 1.35;
  adjust((e.clientX - drag.x) * scale, -(e.clientY - drag.y) * scale);
  drag.x = e.clientX;
  drag.y = e.clientY;
}
input.addEventListener('pointermove', move);
input.addEventListener('pointerup', (e) => {
  if (e.pointerId !== drag?.id) return;
  move(e);
  drag = null;
  swing(playClock.stamp?.(e.timeStamp) ?? e.timeStamp);
});
for (const name of ['pointercancel', 'lostpointercapture'])
  input.addEventListener(name, (e) => {
    if (e.pointerId === drag?.id) drag = null;
  });
input.addEventListener('contextmenu', (e) => e.preventDefault());
$('sound').addEventListener('click', () => {
  if (live()) input.focus({ preventScroll: true });
});
$('favorite').addEventListener('click', () => {
  if (live()) input.focus({ preventScroll: true });
});
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
  if (e.code === 'KeyP' && !e.repeat && live()) {
    if ($('options').open) $('options').close();
    else if (!paused) openOptions();
    return;
  }
  if (paused || !live() || e.target.closest('button,input,select,a,summary')) return;
  if (e.code === 'Space' && state === 'replay') {
    e.preventDefault();
    if (!e.repeat) returnToBox();
    return;
  }
  if (!ready()) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) swing(playClock.stamp?.(e.timeStamp) ?? e.timeStamp);
    return;
  }
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    adjust(
      e.key === 'ArrowLeft' ? -0.035 : e.key === 'ArrowRight' ? 0.035 : 0,
      e.key === 'ArrowDown' ? -0.035 : e.key === 'ArrowUp' ? 0.035 : 0,
    );
  }
});
function miss(rating, timing = null, info = {}) {
  const f = { ...info, index: pitch.index, rarity: pitch.rarity, miss: true, timing };
  shots++;
  settleShot(f, rating);
  sound(timing === null ? 'mitt' : 'miss');
  hud();
  returnToBox();
}
function impact() {
  const info = contact(pitch, swingAt, swingAim, swingAim.cfg, swingAim.hand);
  const { hit, speed, angle, spray, spin, rating, timing, offset, sweetHit, velocity, dx, dy } = info;
  if (info.miss) {
    miss(rating, timing, info);
    return;
  }
  const clean = sweetHit && rating === 'JUST!';
  const estimated = ((speed * speed * Math.max(0, Math.sin((angle * Math.PI) / 90))) / 9.81) * 0.65;
  flight = {
    pos: new T.Vector3(hit.x, Math.max(0.2, hit.y), 0),
    prev: new T.Vector3(),
    vel: new T.Vector3(velocity.x, velocity.y, velocity.z),
    age: 0,
    landed: false,
    hr: false,
    wall: false,
    foul: Math.abs(spray) > Math.PI / 4,
    speed: speed * 3.6,
    spin,
    rating,
    angle,
    timing,
    offset,
    dx,
    dy,
    index: pitch.index,
    rarity: pitch.rarity,
    clean,
    golden: estimated >= 110 || (sweetHit && speed * 3.6 >= 160),
  };
  flight.replayPath = [{ t: 0, x: flight.pos.x, y: flight.pos.y, z: flight.pos.z }];
  flightAccumulator = 0;
  flight.defense = planDefense(flight);
  resetDefense();
  shots++;
  phase('flight');
  maxSpeed = Math.max(maxSpeed, flight.speed);
  ball.visible = true;
  ball.position.copy(flight.pos);
  sound('hit', sweetHit ? 1 : 0.61, hit.x * 0.6);
  hitStop = clean ? 0.082 : 0.028;
  shake = clean ? 0.2 : 0.06;
  fx.hit(flight.pos, sweetHit, rating === 'JUST!', flight.golden);
  highlightsFX.hit(clean, swingAim.strong);
  write('lastContact', contactFeedback(flight));
  write('hint', contactFeedback(flight));
  announce(
    sweetHit ? '芯ヒット！' : 'CONTACT',
    Math.round(flight.speed) + ' km/h · ' + Math.round(angle) + '°',
    rating,
    clean,
    0.95,
  );
  $('telemetry').hidden = false;
  write('speed', Math.round(flight.speed) + ' km/h');
  write('launch', Math.round(angle) + '°');
  write('travel', '飛距離');
  $('target').hidden = true;
  hud();
}
function returnToBox() {
  if (flight?.hr && flight.replayPath.length > 3) {
    replay = { frames: flight.replayPath, elapsed: 0, index: 1, first: true };
    flight = null;
    phase('replay');
    $('replayHud').hidden = false;
    $('telemetry').hidden = true;
    hidePop();
    fx.reset();
    highlightsFX.reset();
    ball.visible = true;
    celebration = -1;
    shake = 0;
    sound('replay');
    return;
  }
  replay = null;
  flight = null;
  ball.visible = false;
  $('replayHud').hidden = $('telemetry').hidden = true;
  shake = 0;
  celebration = -1;
  highlightsFX.reset();
  fx.reset();
  lens.startReturn();
  phase('returning');
  returnClock = 0;
  if (swingAt === null || clock - swingAt > 0.27) swingAt = null;
  releaseDrag();
  write('pitchLabel', shots >= 10 && runMode !== 'practice' ? '集計中' : '打席へ戻ります');
  write('hint', lastShot ? advice(lastShot) : '照準を調整できます');
  if (lastShot?.miss && lastShot.timing === null) write('lastDistance', '—');
}
$('skipReplay').onclick = () => {
  if (state === 'replay' && !paused) {
    returnToBox();
    input.focus({ preventScroll: true });
  }
};
function settleShot(f, rating = '') {
  const index = f.index ?? pitch?.index;
  if (index == null || ballResults[index]) return;
  const bases = f.hr ? 4 : f.verdict?.bases || 0,
    out = Boolean(f.out || f.verdict?.out),
    result = scoreShot({
      distance: f.distance || 0,
      bases,
      out,
      foul: f.foul,
      miss: f.miss,
      combo,
      rarity: f.rarity || deck[index],
    });
  ballResults[index] = result;
  result.submission = {
    rarity: f.rarity || deck[index],
    distance: result.points > 0 ? f.distance || 0 : 0,
    bases:
      result.code === 'H'
        ? 1
        : result.code === '2B'
          ? 2
          : result.code === '3B'
            ? 3
            : result.code.includes('HR')
              ? 4
              : 0,
  };
  shotHistory[index] = {
    code: result.code,
    points: result.points,
    pitchName: pitch.name,
    multiplier: result.multiplier,
    label: f.miss
      ? f.timing === null
        ? '見送り'
        : '空振り'
      : f.foul
        ? 'ファウル'
        : f.verdict?.label || (f.hr ? 'ホームラン' : 'アウト'),
    distance: Math.round(f.distance || 0),
    speed: Math.round(f.speed || 0),
    timingMs: Number.isFinite(f.timing) ? Math.round(f.timing * 1000) : null,
    offset: Number.isFinite(f.offset) ? Math.round(f.offset * 100) : null,
    angle: Number.isFinite(f.angle) ? Math.round(f.angle) : null,
  };
  combo = result.combo;
  score += result.points;
  if (result.points > 0) maxDistance = Math.max(maxDistance, f.distance || 0);
  const name = f.miss
    ? f.timing === null
      ? '見送り'
      : '空振り'
    : f.foul
      ? 'FOUL'
      : out
        ? f.verdict?.label || 'OUT'
        : f.hr
          ? result.largeHR
            ? '特大 HOMERUN!'
            : 'HOMERUN!'
          : f.verdict?.label || 'OUT';
  const type = BALL_TYPES[f.rarity || deck[index]];
  const breakdown = result.points
    ? `+${result.points.toLocaleString()}pt (${result.distance}m / ${f.hr ? 'HR' : result.code} +${result.bonus} / ${result.combo}連続 +${result.comboBonus} / ${type.name} ×${result.multiplier})`
    : '+0pt · コンボリセット';

  const shortName = f.miss || f.foul || out ? contactFeedback(f) + ' · +0pt' : breakdown;
  announce(name, shortName, rating, !!f.hr, f.hr ? 2.1 : 1.62);
  lastShot = { miss: !!f.miss, hr: !!f.hr, angle: f.angle, timing: f.timing, dx: f.dx, dy: f.dy };
  write('lastContact', contactFeedback(f));
  write('lastDistance', f.distance ? Math.round(f.distance) + 'm' : '—');
  write('hint', advice(lastShot));
  if (!f.hr && result.points) sound('hitScore', combo);
  else if (!f.miss && !f.hr) sound('mitt', 0.67);
  if (Number.isFinite(f.timing)) {
    $('timing').querySelector('i').style.left = clamp(50 + (f.timing * 50) / 0.16, 1, 99) + '%';
  }
  if (result.largeHR) {
    highlightsFX.celebration();
    fx.celebrate(f.pos);
    fx.celebrate(new T.Vector3(f.pos.x + 7, 5, f.pos.z - 3));
    shake = 0.35;
    sound('large');
  }
  park.board({ hr: !!f.hr, shots, hrs, score });
}
function registerLanding(f, distance) {
  if (f.landed) return;
  if (f.hr && runMode !== 'practice' && f.defense?.homeRun) {
    distance = Math.hypot(f.defense.landing.x, f.defense.landing.z);
  }
  f.landed = true;
  f.landAge = f.age;
  f.distance = distance;
  if (f.hr && f.distance < 130) fx.celebrate(f.pos);
  if (!f.foul && !f.out) {
    f.verdict = f.hr
      ? { label: 'ホームラン', out: false, bases: 4 }
      : groundResult(
          f,
          fielders.map((g) => g.position),
        );
    if (!f.verdict.out) total += distance;
  }
  $('lastDistance').textContent = Math.round(distance) + 'm';
  settleShot(f, f.rating);
  hud();
}
function flightStep(dt) {
  const f = flight;
  f.age += dt;
  if (f.out) {
    ball.position.lerp(fielders[f.defense.index].userData.mitt, 0.37);
    if (f.age - f.landAge > 1.3) returnToBox();
    return;
  }
  if (!options.gentle && !f.cued && f.defense.wallPoint?.t - f.age < 0.28) {
    f.cued = true;
    sound('rise', 1, f.pos.x / 100);
  }
  f.prev.copy(f.pos);
  if (!f.landed) integrateBall(f.pos, f.vel, f.spin, false, dt);
  else {
    f.vel.y -= 9.81 * dt;
    f.vel.x *= Math.exp(-1.15 * dt);
    f.vel.z *= Math.exp(-1.15 * dt);
    f.pos.addScaledVector(f.vel, dt);
  }
  let distance = Math.hypot(f.pos.x, f.pos.z);
  if (!f.landed && !f.wall && !f.hr) {
    const crossing = fenceCrossing(f.prev, f.pos);
    if (crossing) {
      f.foul = !crossing.fair;
      if (crossing.fair) {
        if (crossing.over) {
          f.hr = true;
          f.defense.catchable = false;
          hrs++;
          sound('hr');
          celebration = 0;
          shake = 0.264;
          highlightsFX.celebration();
          fx.celebrate(f.pos);
          park.board({ hr: true, shots, hrs, score });
          hud();

          announce('HOMERUN!', Math.round(distance) + 'm / ' + Math.round(f.speed) + 'km/h', f.rating, true, 1.84);
        } else {
          f.wall = true;
          sound('wall', 1, f.pos.x / 85);
          shake = 0.14;
          announce('フェンス直撃！', Math.round(distance) + ' m', f.rating);
          f.defense.catchable = false;
          reboundAtFence(f.pos, f.vel, crossing);
          distance = Math.hypot(f.pos.x, f.pos.z);
        }
      }
    }
  }
  if (park.collision && (f.hr || f.foul || Math.abs(Math.atan2(f.pos.x, -f.pos.z)) > Math.PI / 4)) {
    const hit = park.collision.sweep(f.prev, f.pos);
    if (hit) {
      const speed = Math.hypot(f.vel.x, f.vel.y, f.vel.z);
      const bounced = reboundAtStadium(f.pos, f.vel, hit);
      if (bounced && speed > 3 && f.age - (f.lastStadiumSound || -1) > 0.12) {
        sound('wall', Math.min(0.45, speed / 75), f.pos.x / 100);
        f.lastStadiumSound = f.age;
      }
      if (!f.landed) {
        f.stadiumHit = hit.material;
        registerLanding(f, Math.hypot(f.pos.x, f.pos.z));
      }
    }
  }
  if (f.pos.y <= 0.075) {
    f.pos.y = 0.075;
    registerLanding(f, Math.hypot(f.pos.x, f.pos.z));
    f.vel.y = Math.abs(f.vel.y) * 0.28;
    f.vel.x *= 0.78;
    f.vel.z *= 0.78;
    if (f.vel.y < 0.5) f.vel.y = 0;
  }
  updateDefense(f, dt);
  if (!f.hr && !f.wall && !f.foul && !f.landed && f.defense.catchable) {
    const defender = fielders[f.defense.index];
    if (canCatch(f, defender.position)) {
      f.out = true;
      f.landed = true;
      f.landAge = f.age;
      f.vel.set(0, 0, 0);
      f.pos.set(defender.position.x, 1.55, defender.position.z);
      f.verdict = {
        label: f.defense.high
          ? Math.hypot(f.pos.x, f.pos.z) < 48
            ? '内野フライアウト'
            : '外野フライアウト'
          : 'ライナーアウト',
        out: true,
        bases: 0,
      };
      f.distance = distance;
      settleShot(f, f.rating);
      hud();
    }
  }
  ball.position.copy(f.pos);
  ball.rotation.x += dt * 25;
  if (f.replayPath && f.age - f.replayPath[f.replayPath.length - 1].t >= 1 / 30 && f.replayPath.length < 650)
    f.replayPath.push({ t: f.age, x: f.pos.x, y: f.pos.y, z: f.pos.z });
  if ((f.landed && f.age - f.landAge > (f.hr ? 2.4 : 1.3)) || f.age > 18) {
    if (!ballResults[f.index]) settleShot({ ...f, out: true }, f.rating);
    returnToBox();
  }
}

function finish() {
  if (!live() || runMode === 'practice') return;
  phase('result');
  lock(true);
  hidePop();
  ball.visible = false;
  fx.reset();
  highlightsFX.reset();
  $('play').hidden = true;
  $('result').hidden = false;
  $('result').scrollTop = 0;
  soundtrack.gate(false);
  sound('finish', hrs);
  write('finalMode', runMode === 'hard' ? 'HARD  /  E × E' : 'NORMAL  /  S × S');
  write('finalScore', score.toLocaleString());
  write(
    'resultTitle',
    hrs >= 5 ? 'BIG LEAGUE POWER!' : hrs ? 'NICE HOMERUN!' : score ? 'NICE BATTING!' : '次の一振りで決めよう',
  );
  records.save({ runMode, score, hrs, maxDistance, ballResults });
  drawShotReview(shotHistory);
  $('newBest').hidden = score <= saveBest.score;
  window.asobiShare?.mount($('shareTarget'), 'homerun-impact', [
    score.toLocaleString() + ' pt',
    'ホームラン ' + hrs + '/10',
    '最大飛距離 ' + Math.round(maxDistance) + 'm',
  ]);
  $('resultStats').innerHTML =
    `<div><small>ホームラン</small><b>${hrs} / 10</b></div><div><small>トータル飛距離</small><b>${Math.round(total)}m</b></div><div><small>最高打球速度</small><b>${Math.round(maxSpeed)}km/h</b></div><div><small>最大飛距離</small><b>${Math.round(maxDistance)}m</b></div>`;
  if (score > (saveBest.score || 0)) {
    saveBest = { score, total, hrs, maxSpeed };
    try {
      localStorage.setItem('asobiroom-impact-best-v2', JSON.stringify(saveBest));
    } catch {}
  }
  $('best').textContent = '自己ベスト ' + saveBest.score.toLocaleString() + ' pt';
  $('again').focus({ preventScroll: true });
  window.asobiPlayer?.result?.('homerun-impact', {
    hrs, distance: Math.floor(maxDistance), hard: runMode === 'hard' ? hrs : 0,
  });
  window.asobiPlayer?.record('homerun-impact', 'clear');
}
function guides() {
  const visible = ['waiting', 'pitch', 'windup'].includes(state);
  $('zone').hidden = $('cursor').hidden = !visible;
  $('target').hidden = state !== 'pitch' || swingAt !== null;
  if (!visible) return;
  const a = screen(-0.45, 1.55),
    b = screen(0.45, 0.5),
    spot = swingAt !== null ? swingAim : aim;
  const cfg = spot.cfg || settings(),
    c = screen(spot.x, spot.y);
  const scale = Math.abs(screen(spot.x + 1, spot.y).x - c.x);
  const zone = $('zone').style,
    cursor = $('cursor').style;
  zone.left = a.x + 'px';
  zone.top = a.y + 'px';
  zone.width = b.x - a.x + 'px';
  zone.height = b.y - a.y + 'px';
  cursor.width = 0.68 * scale + 'px';
  cursor.height = 0.544 * scale + 'px';
  cursor.left = c.x + 'px';
  cursor.top = c.y + 'px';
  $('cursor').classList.toggle('leftHand', (spot.hand ?? hand()) === -1);
  const dot = $('cursor').querySelector('i');
  dot.style.width = dot.style.height = cfg.radius * 2 * scale + 'px';
  dot.style.setProperty('--sweet-size', cfg.sweet * 2 * scale + 'px');
  if (!$('target').hidden) {
    const t = screen(pitch.x, pitch.y),
      until = pitch.start + pitch.duration - clock - DELAY;
    const mark = clamp(scale * 0.175, 16, 46),
      ring = mark + clamp(until / pitch.duration, -0.3, 1) * clamp(scale * 0.48, 42, 98);
    const style = $('target').style;
    style.left = t.x + 'px';
    style.top = t.y + 'px';
    style.width = style.height = Math.max(6, ring) + 'px';
    fx.target(until, mark);
  }
}
function playReplay(dt) {
  replay.elapsed += dt * 1.25;
  const frames = replay.frames;
  if (replay.elapsed >= frames[frames.length - 1].t) {
    returnToBox();
    return;
  }
  while (replay.index < frames.length - 1 && frames[replay.index].t < replay.elapsed) replay.index++;
  const b = frames[replay.index],
    a = frames[replay.index - 1],
    k = (replay.elapsed - a.t) / (b.t - a.t);
  ball.position.set(T.MathUtils.lerp(a.x, b.x, k), T.MathUtils.lerp(a.y, b.y, k), T.MathUtils.lerp(a.z, b.z, k));
  ball.rotation.x += dt * 20;
  lens.replay(ball.position, replay.elapsed, dt, replay.first);
  replay.first = false;
}
function advance(dt) {
  if (!live()) return 0;
  if (hitStop > 0) {
    const hold = Math.min(dt, hitStop);
    hitStop -= hold;
    dt -= hold;
  }
  clock += dt;
  if (popTimer > 0 && (popTimer -= dt) <= 0) hidePop();
  if (celebration >= 0) celebration += dt;
  if (state === 'returning') {
    returnClock += dt;
    if (lens.returning(returnClock)) {
      resetDefense();
      swingAt = swingAim = null;
      if (runMode !== 'practice' && shots === 10) {
        finish();
        return 0;
      }
      phase('waiting');
      waitTime = 2.2;
      park.board({ shots, score, hrs });
      $('timing').hidden = !Number.isFinite(lastShot?.timing);
    }
  }
  if (state === 'waiting') {
    waitTime -= dt;
    write('pitchLabel', '投球まで ' + Math.max(0, waitTime).toFixed(1) + '秒');
    if (waitTime <= 0) nextPitch();
  }
  if (state === 'windup' && clock >= pitch.start) {
    phase('pitch');
    sound('pitch');
    const r = BALL_TYPES[pitch.rarity];
    write(
      'pitchLabel',
      r.name + ' ×' + r.multiplier + ' · ' + pitch.name + ' ' + Math.round(pitch.speed) + ' km/h',
    );
  }
  if (state === 'pitch' || state === 'windup') {
    if (swingAt !== null && clock >= swingAt) {
      // Present the actual instant of contact. Never advance the ball a
      // second time by the pitch frame that just ended.
      clock = swingAt;
      impact();
      return 0;
    }
    if (state === 'pitch') {
      const progress = (clock - pitch.start) / pitch.duration;
      const pos = pitchPosition(pitch, progress);
      if (swingAt !== null) {
        const k = clamp((clock - swingAt + DELAY) / DELAY, 0, 1);
        pos.z *= 1 - k * k;
      }
      ball.visible = true;
      ball.position.set(pos.x, pos.y, pos.z);
      ball.rotation.x -= dt * 29;
      ball.rotation.y += dt * pitch.bx * 14;
      if (progress > 1 + 0.18 / pitch.duration) miss('見送り');
    }
  } else if (state === 'flight' && flight) {
    flightAccumulator += dt;
    while (flight) {
      const duration = STEP / playbackRate(flight, options.gentle);
      if (flightAccumulator < duration) break;
      flightAccumulator -= duration;
      flightStep(STEP);
    }
  } else if (state === 'replay' && replay) playReplay(dt);
  return dt;
}
function render(dt, visual) {
  const menu = state === 'menu';
  if (menu) lens.closeup();
  else if (flight) {
    lens.chase(flight, dt, shake);
    const distance = flight.distance ?? Math.hypot(flight.pos.x, flight.pos.z);
    write('liveDistance', Math.round(distance) + ' m');
  }
  fill.intensity = menu ? 1.68 : 0.58;
  shake = Math.max(0, shake - dt);
  club.updatePitcher(pitch, clock, state, swingAt);
  const showHitter =
    !['replay', 'flight', 'returning'].includes(state) ||
    (!!flight && flight.age < 0.425) ||
    (state === 'returning' && ((!flight && returnClock > 0.41) || !!lastShot?.miss));
  if (showHitter) {
    const elapsed = swingAt === null ? 0 : clamp(clock - swingAt + DELAY, 0, 0.34);
    const spot = swingAt !== null && swingAim ? swingAim : aim;
    const load = menu
      ? 0.36
      : state === 'windup'
        ? clamp((clock - pitch.start + 0.9) * 1.42, 0, 1)
        : state === 'pitch'
          ? clamp(1 - (clock - pitch.start) / pitch.duration, 0.1, 1)
          : 0;
    club.updateBatter(spot, elapsed, spot.hand ?? hand(), load, menu);
  }
  club.update(showHitter, menu);
  camera.updateMatrixWorld();
  if (live()) {
    guides();
    if (state === 'flight' || state === 'windup' || state === 'pitch' || state === 'replay') {
      const active = Boolean(flight && !flight.landed) || state === 'pitch' || state === 'replay';
      fx.update(dt, ball.position, active, style === 'strong', visual);
      const track = active || (flight?.landed && flight.age - flight.landAge < 1.15);
      const p = track ? screen(ball.position.x, ball.position.y, ball.position.z) : null;
      highlightsFX.update(
        visual,
        p,
        state === 'pitch' ? 0 : Math.hypot(ball.position.x, ball.position.z),
        flight?.golden || state === 'replay',
      );
    }
  }
  park.update(camera, celebration);
  renderer.render(park, club, fx.layers);
}
let fpsTime = 0,
  frameCount = 0,
  qualityTime = 0,
  qualityFrames = 0;
function sample(elapsed) {
  if (elapsed <= 0 || !live()) return;
  fpsTime += elapsed;
  frameCount++;
  if (fpsTime >= 0.6) {
    if (!$('fps').hidden) write('fps', Math.round(frameCount / fpsTime) + ' FPS');
    frameCount = fpsTime = 0;
  }
  if (renderer.software || elapsed > 0.32) return;
  qualityTime += elapsed;
  qualityFrames++;
  if (qualityTime > 5) {
    const rate = qualityFrames / qualityTime,
      old = pixelRatio;
    if (rate < 28) pixelRatio = Math.max(0.85, pixelRatio * 0.86);
    if (rate > 54) pixelRatio = Math.min(1.5, devicePixelRatio, pixelRatio * 1.07);
    if (Math.abs(old - pixelRatio) > 0.01) renderer.resize(width, height, pixelRatio);
    qualityTime = qualityFrames = 0;
  }
}
function frame(t) {
  raf = 0;
  if (paused || document.hidden) return;
  const elapsed = last ? Math.max(0, (t - last) / 1e3) : 0;
  last = t;
  // The pitch uses the input event's time base. Bound inactive gaps and
  // camera work without discarding simulation steps on an ordinary frame.
  const real = Math.min(elapsed, state === 'pitch' || state === 'windup' ? 0.6 : 0.16);
  const dt = advance(real);
  render(dt, Math.min(real, 0.095));
  sample(elapsed);
  if (live()) schedule();
}
styleUI();
mode();
syncAudio();
resetDefense();
resize();
$('start').disabled = false;
write('start', '打席に立つ');

globalThis.AsobiRoom?.connect({ active: live });
document.addEventListener('asobi:pause', releaseDrag);
