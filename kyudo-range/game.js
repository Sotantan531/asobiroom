const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { T, clamp, lerp, smooth, vec } from './engine.js?v=20261220';
import {
  DEFAULTS,
  BOWS,
  ARROWS,
  FEATHERS,
  THREADS,
  GRIPS,
  STAGES,
  STEPS,
  LANES,
  POSITIONS,
  STRENGTHS,
  COLLEGE_PRESETS,
  COLLEGES,
  TSUNOMI,
  TEMPO,
  TARGETS,
  TARGET,
  ORIGIN,
  equipmentStats,
  flightAt,
  solveShot,
  swayAt,
  chargeStep,
  shotVerdict,
} from './flight.js?v=20261220';
import { buildGear, FORWARD, LENGTH } from './gear.js?v=20261220b';
import { buildArchers, dress, poseHuman, poseOther } from './archers.js?v=20261220b';
import { createRange, printTarget } from './range.js?v=20261220';
import { CompatibilityRenderer } from './software.js?v=20261220b';
import { cameraRig, aimAngle, intoDraw } from './lens.js?v=20261220b';
import { shootingForm, carryForm } from './form.js?v=20261220b';
import { soundscape } from './sound.js?v=20261220room';
import { makeInk } from './ink.js?v=20261220';
import { stationFrame, namePlate } from './signs.js?v=20261220';
import { disposeModel } from '../asobi-mesh.js?v=20261220';
import { timeline } from './pacing.js?v=20261220';
const $ = (id) => document.getElementById(id);
const systemTheme = matchMedia('(prefers-color-scheme:dark)');
function matchTheme() {
  let option;
  try {
    option = localStorage.getItem('asobiroom-theme');
  } catch {}
  document.documentElement.dataset.asobiTheme =
    option === 'dark' || (option !== 'light' && systemTheme.matches) ? 'dark' : 'light';
}
matchTheme();
systemTheme.addEventListener('change', matchTheme);
window.addEventListener('storage', (e) => {
  if (e.key === 'asobiroom-theme') matchTheme();
});
function shuffled(values) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const patchColors = new Map();
try {
  for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('asobiroom-kyudo-patches-v1') || '{}')))
    if (/^[A-Z]{1,2}$/.test(k) && /^#[0-9a-f]{6}$/i.test(v)) patchColors.set(k, v);
} catch {}
function collegePatch(college) {
  const override = cfg?.patchOverrides?.[college];
  if (/^#[0-9a-f]{6}$/i.test(override || '')) return override;
  if (COLLEGE_PRESETS[college]) return COLLEGE_PRESETS[college].patch;
  if (!patchColors.has(college)) {
    const used = new Set([...patchColors.values(), ...Object.values(COLLEGE_PRESETS).map((p) => p.patch)]);
    let color;
    do {
      color = new T.Color()
        .setHSL(Math.random(), 0.5 + Math.random() * 0.24, 0.37 + Math.random() * 0.2)
        .getHexString();
      color = '#' + color;
    } while (used.has(color));
    patchColors.set(college, color);
    try {
      localStorage.setItem('asobiroom-kyudo-patches-v1', JSON.stringify(Object.fromEntries(patchColors)));
    } catch {}
  }
  return patchColors.get(college);
}
function profilePlayerName() {
  try {
    const profile = window.asobiPlayer?.get?.() || JSON.parse(localStorage.getItem('asobiroom-player-v1') || '{}');
    return typeof profile.name === 'string' && profile.name.trim() ? profile.name : 'ゲスト';
  } catch {
    return 'ゲスト';
  }
}
function playerIdentity() {
  return {
    college: cfg.college,
    initial: profilePlayerName(),
    name: cfg.college + '大学 ' + profilePlayerName() + '選手',
  };
}
let cpuSerial = 0;
function cpuIdentity(college, initial = COLLEGES[Math.floor(Math.random() * 26)]) {
  return { uid: ++cpuSerial, college, initial, name: college + '大学 ' + initial + '選手' };
}
function uniformFor(college) {
  const preset = COLLEGE_PRESETS[college] || { top: '#f0eee5', hakama: '#171c23', inner: '#20252b' };
  return {
    ...preset,
    patch: collegePatch(college),
    ...(cfg.customUniform && college === cfg.college
      ? { top: cfg.uniformTop, hakama: cfg.uniformHakama, inner: cfg.uniformInner, skin: false }
      : {}),
  };
}
function collegeFieldCount(mode = cfg.mode) {
  return mode === 'arena' ? 4 : 2;
}
function qualStandSize() {
  return collegeFieldCount() * 6;
}
function fieldLabel(field) {
  return cfg.mode === 'arena' ? '第' + (field + 1) + '射場' : field === 0 ? '前射場' : '後ろ射場';
}
function opponentField() {
  return cfg.mode === 'arena' ? (playerField() + 1) % 4 : 1 - playerField();
}
function sharedTargetField() {
  return cfg.mode === 'arena' ? 1 : 0;
}
function layerForField(field) {
  return field === playerField() ? 'home' : field === opponentField() ? 'rear' : 'field-' + field;
}
function boardPosition(field) {
  return cfg.mode === 'arena' ? [29, 2.05, -2.05, -29][field] : [11.8, -11.8, 0, 0][field];
}
function personForSlot(field, lane) {
  if (!session) return { ...playerIdentity(), id: 0 };
  if (cfg.battle === 'individual') {
    for (const [id, slot] of session.finalSlots || [])
      if (slot.field === field && slot.lane === lane)
        return (
          (match?.roundRoster || session.entrants || []).find((r) => r.id === id) ||
          session.entrants?.find((r) => r.id === id) ||
          playerIdentity()
        );
    return session.qualGroup?.find((r) => r.slot.field === field && r.slot.lane === lane) || playerIdentity();
  }
  const own = liveHomeTeam();
  if (field === playerField()) return own.members[lane];
  const others = [
    ...(match?.opponent ? [match.opponent] : []),
    ...session.rivals.filter((r) => r.id !== match?.opponent?.id),
  ];
  const fields = Array.from({ length: collegeFieldCount() }, (_, i) => i).filter((f) => f !== playerField());
  return others[fields.indexOf(field)]?.members[lane] || own.members[lane];
}
function activePerson() {
  return cfg.battle === 'individual'
    ? session?.entrants?.find((r) => r.id === 0) || playerIdentity()
    : liveHomeTeam()?.members[activeLane] || playerIdentity();
}
function playerLane() {
  return cfg.battle === 'individual' && session?.placement ? session.placement.lane : cfg.position - 1;
}
function playerField() {
  return cfg.battle === 'individual' && session?.placement
    ? session.placement.field
    : ['back', 'dual-back'].includes(cfg.field)
      ? 1
      : 0;
}
function individualScene() {
  return (
    cfg.battle === 'individual' &&
    cfg.format === 'tournament' &&
    session &&
    ['qualifier', 'izume', 'enkin'].includes(match?.phase)
  );
}
function dualField() {
  if (cfg.battle === 'individual' && cfg.format === 'tournament' && session) return true;
  return ['dual', 'dual-back'].includes(cfg.field) && cfg.mode !== 'school';
}
function laneX(lane, field = playerField(), mode = cfg.mode) {
  return LANES[lane] + (mode === 'arena' ? [20.4, 8.4, -8.4, -20.4][field] : field === 0 ? 5.1 : -5.1);
}
function floorHeight() {
  return cfg.mode === 'arena' ? 0.16 : 0;
}
function fieldActive(field) {
  if (field >= collegeFieldCount()) return false;
  if (individualScene() && ['izume', 'enkin'].includes(match.phase)) {
    for (const slot of session.finalSlots.values()) if (slot.field === field) return true;
    return session.departures.some((d) => d.field === field && clock - d.started < 1.15);
  }
  return cfg.mode === 'arena' || dualField() || field === playerField();
}

function targetType() {
  return match?.phase === 'enkin'
    ? 'line'
    : match?.phase === 'izume'
      ? match.izume >= (cfg.izumeSmallAt || 5)
        ? 'small'
        : 'standard'
      : cfg.target;
}

let cfg = { ...DEFAULTS };
try {
  const v = JSON.parse(localStorage.getItem('asobiroom-kyudo-equipment-v1') || '{}');
  for (const k of [
    'bow',
    'finish',
    'arrow',
    'feather',
    'thread',
    'grip',
    'mode',
    'quality',
    'battle',
    'control',
    'format',
    'target',
    'strength',
    'tsunomi',
    'field',
  ])
    if (typeof v[k] === 'string') cfg[k] = v[k];
  if ([10, 13, 16, 20].includes(+v.weight)) cfg.weight = +v.weight;
  if ([2, 4, 12, 20, 24, 100].includes(+v.arrows)) cfg.arrows = +v.arrows;
  if ([4, 5, 6, 9].includes(+v.izumeSmallAt)) cfg.izumeSmallAt = +v.izumeSmallAt;
  if (+v.position >= 1 && +v.position <= 6) cfg.position = Math.floor(+v.position);
} catch {}
try {
  const v = JSON.parse(localStorage.getItem('asobiroom-kyudo-equipment-v1') || '{}');
  if (/^[A-Z]$/.test(v.college)) cfg.college = v.college;
  cfg.customUniform = v.customUniform === true;
  for (const k of ['uniformTop', 'uniformHakama', 'uniformInner']) if (/^#[0-9a-f]{6}$/i.test(v[k])) cfg[k] = v[k];
  if (Number.isFinite(+v.torque)) cfg.torque = clamp(+v.torque, 0, 1);
} catch {}
for (const [key, values] of Object.entries({
  bow: BOWS,
  arrow: ARROWS,
  feather: FEATHERS,
  thread: THREADS,
  grip: GRIPS,
  mode: STAGES,
  finish: { urushi: 1, smoked: 1, natural: 1 },
  quality: { auto: 1, low: 1, high: 1 },
  battle: { individual: 1, team: 1 },
  control: { solo: 1, all: 1, coach: 1 },
  format: { normal: 1, tournament: 1, league: 1 },
  target: TARGETS,
  strength: STRENGTHS,
  tsunomi: TSUNOMI,
  field: { front: 1, back: 1, dual: 1, 'dual-back': 1 },
}))
  if (!Object.hasOwn(values, cfg[key])) cfg[key] = DEFAULTS[key];
const persist = () => {
  try {
    localStorage.setItem('asobiroom-kyudo-equipment-v1', JSON.stringify(cfg));
  } catch {}
};
let impactReview = null,
  impactHistory = new Map(),
  impactStand = '';
try {
  const v = JSON.parse(localStorage.getItem('asobiroom-kyudo-equipment-v1') || '{}');
  if (v.patchOverrides && typeof v.patchOverrides === 'object')
    cfg.patchOverrides = Object.fromEntries(
      Object.entries(v.patchOverrides).filter(
        ([c, color]) => /^[A-Z]{1,2}$/.test(c) && /^#[0-9a-f]{6}$/i.test(color),
      ),
    );
} catch {}
let state = 'menu',
  stateAge = 0,
  clock = 0,
  kai = 0,
  charge = 0,
  focus = 0.5,
  records = [],
  held = null,
  aim = { x: 0, y: 0 },
  aimSpeed = 0,
  paused = false,
  custom = false,
  customYaw = 0,
  flight = null,
  draw = 0,
  shotIndex = 0,
  wind = 0,
  last = 0,
  noticeTimer = 0,
  popTimer = 0,
  flash = 0,
  gameSerial = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let match = null,
  session = null,
  activeLane = 0,
  npcQueue = [],
  npcFlights = [],
  npcPool = [],
  npcPoolIndex = 0,
  npcNext = [0, 0, 0, 0],
  boardView = false,
  turnClock = 0,
  mentalPulse = 0;
const minds = Array.from({ length: 6 }, () => ({ base: 0, anxiety: 0, branch: 'normal', streak: 0 }));
function mentalState() {
  if (cfg.mode === 'school') return { label: '稽古 / 自分の呼吸', sway: 1, fill: 1, breath: 1, pressure: false };
  const m = minds[activeLane],
    zone = m.branch === 'zone',
    pressure = m.branch === 'pressure';
  return {
    label: zone
      ? '無心・ゾーン'
      : pressure
        ? '重圧'
        : m.anxiety > 0.7
          ? '早気・動揺'
          : m.anxiety > 0.1
            ? '焦り・動揺'
            : m.base > 0.65
              ? '緊張'
              : m.base < 0.2
                ? '冷静'
                : '平常心',
    sway: zone ? 0.72 : 1 + m.base * 0.45 + m.anxiety * 0.75 + (pressure ? 0.65 : 0),
    fill: zone ? 1.12 : Math.max(0.62, 1 - m.anxiety * 0.22 - (pressure ? 0.08 : 0)),
    breath: 1 + m.anxiety * 0.32 + m.base * 0.07,
    pressure,
  };
}
function rollMental() {
  for (const m of minds) {
    const n = Math.random();
    m.base = n < 0.32 ? 0.05 : n < 0.78 ? 0.35 : 0.9;
    m.anxiety = 0;
    m.branch = 'normal';
  }
}
function prepareMental() {
  const m = minds[activeLane];
  m.branch = 'normal';
  if (
    cfg.mode !== 'school' &&
    (m.streak % 4 === 3 || match?.phase === 'izume' || ['team', 'teamTie'].includes(match?.phase))
  ) {
    m.branch = Math.random() < 0.55 - m.base * 0.18 ? 'zone' : 'pressure';
    notify(m.branch === 'zone' ? '不思議と静かだ。無心で一射。' : '勝負の一射。呼吸から、整える。');
  }
}
function afterMental(hit) {
  const m = minds[activeLane];
  if (hit) {
    m.streak++;
    m.anxiety = 0;
    m.base *= 0.55;
  } else {
    m.streak = 0;
    if (cfg.mode !== 'school' && Math.random() < 0.18 + m.base * 0.6) m.anxiety = clamp(m.anxiety + 0.45, 0, 1);
  }
  m.branch = 'normal';
}

function notify(text) {
  $('notice').textContent = text;
  $('notice').classList.add('show');
  noticeTimer = 2.6;
}
function popup(title, copy, kicker = '') {
  const p = $('popup');
  p.querySelector('strong').textContent = title;
  p.querySelector('p').textContent = copy;
  p.querySelector('small').textContent = kicker;
  p.classList.add('show');
  popTimer = 3.6;
}
let mustRehold = false;
let scene,
  camera,
  renderer,
  software = false,
  contextLost = false;
let gear,
  actors,
  range,
  compose,
  ink,
  inspector = 'bow';
let bow,
  archer,
  arrowPool = [],
  activeArrow,
  stageGroups = {},
  windSock,
  lineup = [];
const viewport = { w: 1, h: 1, tray: 1, poster: 1, zoom: 21, resize: true, dpr: 0 };
let recovery;
let firstBlend = 0;
let boardCells = [],
  boardBatches = [],
  boardBatchDirty = true,
  boardBatchMask = '',
  boardStations = [],
  boardSide = 'home',
  boardLayers = { home: Array(24).fill(null) };
const materials = new Map(),
  geos = new Map();
const audio = soundscape(cfg);
function applyEquipment() {
  gear?.set(cfg);
  refreshEquipmentUI();
}
function visibleFields() {
  let mask = 0;
  for (let i = 0; i < collegeFieldCount(); i++) if (fieldActive(i)) mask |= 1 << i;
  return mask;
}
function refreshTargets() {
  range?.reset(targetType());
  updateTargets(0);
}
function updateTargets(dt) {
  range?.update(visibleFields(), match?.phase === 'enkin' ? sharedTargetField() : -1, dt);
}
function initScene() {
  scene = new T.Scene();
  scene.background = new T.Color('#d2e4dc');
  scene.fog = new T.Fog('#d2e4dc', 32, 82);
  camera = new T.PerspectiveCamera(43, 1, 0.03, 145);
  compose = cameraRig(camera);
  const old = $('world');
  try {
    const options = { canvas: old, antialias: true, powerPreference: 'high-performance', alpha: false };
    const context = old.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!context) throw Error('WebGL2 unavailable');
    renderer = new T.WebGLRenderer({ ...options, context });
    renderer.setPixelRatio(pixelRatio());
    renderer.outputColorSpace = T.SRGBColorSpace;
  } catch {
    software = true;
    const fresh = old.cloneNode();
    old.replaceWith(fresh);
    renderer = new CompatibilityRenderer(fresh);
  }
  if (!software) {
    old.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (software || contextLost) return;
      contextLost = true;
      if (held?.preview) letGo();
      else setPaused('context');
      $('resume').disabled = true;
      notify('描画を復元しています');
      // If the driver never returns the context, continue the *same* match
      // and its elapsed time on a fresh 2D surface. The old canvas is bound
      // to WebGL for life. Pointer handlers belong to the replacement.
      recovery = playClock.setTimeout(() => {
        if (!contextLost || software) return;
        const fresh = old.cloneNode();
        const fallback = new CompatibilityRenderer(fresh);
        renderer.dispose();
        old.replaceWith(fresh);
        bindSurface(fresh);
        renderer = fallback;
        software = true;
        restoreDisplay('互換3Dで競技を再開できます');
      }, 2400);
    });
    old.addEventListener('webglcontextrestored', () => {
      if (!contextLost || software) return;
      restoreDisplay('描画を復元しました');
    });
  }
  const sky = new T.HemisphereLight(0xfffaf4, 0xc7c1c9, 1.7);
  const key = new T.DirectionalLight(0xfff0de, 2.06);
  key.position.set(-5, 12, -5);
  const rim = new T.DirectionalLight(0xfff3d2, 1.06);
  rim.position.set(10, 2, 2);
  scene.add(sky, key, rim);
  range = createRange(scene, software, laneX);
  stageGroups = range.stages;
  gear = buildGear(scene, software);
  ({ bow, arrowPool, npcPool } = gear);
  actors = buildArchers(scene, software);
  archer = actors.human.g;
  lineup = actors.lineup;
  buildSign();
  windSock = group();
  windSock.position.set(-2.5, 1.1, -15);
  box(0.025, 1.1, 0.025, 0, -0.5, 0, mat('#797c6b'), windSock);
  const streamer = mesh(
    new T.PlaneGeometry(0.52, 0.08),
    new T.MeshBasicMaterial({ color: '#d37c49', side: T.DoubleSide }),
    0.25,
    0,
    0,
    windSock,
  );
  streamer.name = 'streamer';
  ink = makeInk($('ink'), reduced);
  switchStage();
  applyEquipment();
  resize();
  sizing.observe($('stage'));
}
function pixelRatio() {
  return cfg.quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, cfg.quality === 'high' ? 2 : 1.5);
}
function switchStage() {
  if (!range) return;
  boardBatchDirty = true;
  for (const st of boardStations) st.g.position.x = boardPosition(st.field);
  range.switchTo(cfg.mode);
  document.body.dataset.venue = cfg.mode;
  updateModeUI();
  setBoardHeading();
}
function measure() {
  const w = viewport.w,
    h = viewport.h,
    narrow = w / h < 0.91;
  const tray = custom ? $('custom') : spectator.active ? $('spectatorPanel') : null;
  viewport.tray = tray ? (narrow ? tray.offsetHeight : tray.offsetWidth) : 0;
  viewport.poster = clamp(h - $('menuControls').offsetHeight, Math.min(h, 0.27 * h), 0.68 * h);
}
function restoreDisplay(message) {
  playClock.clearTimeout(recovery);
  contextLost = false;
  $('resume').disabled = false;
  if (paused) put('pauseCopy', message + (mustRehold ? '。再開後にもう一度押し続けてください。' : '。'));
  else notify(message);
  restartClock();
  viewport.resize = true;
  viewport.dpr = software ? 1 : pixelRatio();
  resize();
  redraw();
}
function resize() {
  if (!renderer || contextLost) return;
  const w = $('stage').clientWidth,
    h = $('stage').clientHeight;
  if (!w || !h) return;
  if (w !== viewport.w || h !== viewport.h) viewport.resize = true;
  viewport.w = w;
  viewport.h = h;
  viewport.zoom = aimAngle(w, h);
  measure();
  if (viewport.resize) redraw();
}
// Any change in drawing buffer size erases its contents. Commit a resize
// and the frame it belongs to together, never after renderer.render().
function sizeBuffers() {
  const { w, h, dpr } = viewport;
  if (!viewport.resize && !dpr) return;
  if (software) renderer.setSize(w, h, false);
  else renderer.setDrawingBufferSize(w, h, dpr || renderer.getPixelRatio());
  if (viewport.resize) ink.resize(w, h);
  viewport.dpr = 0;
  viewport.resize = false;
}
const sizing = new ResizeObserver(resize);
document.fonts?.ready.then(() => {
  if (renderer) {
    measure();
    redraw();
  }
});

function liveForm() {
  const sway = state === 'kai' ? swayAt(cfg, clock, kai, focus, mentalState()) : { x: 0, y: 0 };
  const form = shootingForm(cfg, state, stateAge, renderPlayerX(), floorHeight(), aim, sway, wind, charge);
  return { form, sway };
}
function drawPose(human, x, height) {
  const after = flight && ['flight', 'aftermath', 'review'].includes(state);
  const lower = state === 'aftermath' ? smooth((stateAge - 1.05) / 1.05) : state === 'review' ? 1 : 0;
  const atHome = state === 'menu' || state === 'result';
  const pose = after
    ? flight.form
    : atHome
      ? shootingForm(cfg, 'kai', 0, x, height, { x: 0, y: 0 }, { x: 0, y: 0 }, 0, 100)
      : carryForm(liveForm().form, state, stateAge, x, height);
  const { grip, nock, rotation, dir } = pose;
  let stretch = pose.stretch,
    snap = 0;
  const palm = nock.clone();
  bow.position.copy(grip);
  bow.quaternion.copy(rotation);
  if (after) {
    const t = Math.max(0, clock - flight.releasedAt);
    const move = smooth(t / 0.167);
    palm.x -= 0.068 * move * pose.stretch;
    palm.z += 0.299 * move * pose.stretch;
    palm.lerp(vec(x + 0.032, 0.954 + height, 0.274), lower);
    bow.position.lerp(vec(x + 0.073, 0.948 + height, -0.365), lower);
    const turn = smooth(Math.max(0, t - 0.022) / flight.snap) * flight.turn * (1 - lower);
    bow.rotateY(turn);
    bow.rotateX(lower * 0.18);
    stretch *= 1 - smooth(t / 0.026);
    if (!reduced) snap = Math.sin(t * 169) * Math.exp(-t * 12) * 0.03;
  }
  gear.draw(stretch, snap, after ? 1 - smooth((clock - flight.releasedAt) / 0.026) : 1);
  gear.fade(smooth((firstBlend - 0.36) / 0.49));
  archer.position.set(x, height, 0);
  if (archer.visible) {
    const step = state === 'prep' ? smooth(stateAge / 0.65) : 1;
    const turn = state === 'prep' ? smooth((stateAge - 0.3) / 1.1) : 1;
    poseHuman(
      human,
      bow,
      rotation,
      palm,
      clock,
      after ? pose.stretch * (1 - lower) : stretch,
      lower,
      turn,
      step,
      firstBlend > 0.74,
    );
  }
  if (!after && ['menu', 'prep', 'breathe', 'uchi', 'hiki', 'kai'].includes(state)) {
    activeArrow = arrowPool[shotIndex % arrowPool.length];
    activeArrow.visible = true;
    activeArrow.position.copy(nock);
    activeArrow.quaternion.setFromUnitVectors(FORWARD, dir);
  }
}
function preparation(lane, field, watch) {
  const queued = npcQueue.some((n) => n.lane === lane && n.field === field);
  if (queued) return 1;
  if (watch) {
    const pending = spectator.window;
    return pending && lane === pending.lane && field === pending.field
      ? smooth(1 - (pending.ready - clock) / 1.4)
      : 0;
  }
  if (!match) return 0;
  if (match.phase === 'qualifier' && cfg.battle === 'individual') {
    const here = session.qualGroup.findIndex((r) => r.slot.lane === lane && r.slot.field === field);
    const delta = here - (match.cursor % qualStandSize());
    return delta < 0 ? 0 : clamp(1 - (delta - 1) * 0.19, 0, 1);
  }
  if (match.phase === 'izume' || match.phase === 'enkin') {
    const here = match.roundRoster[match.finalCursor]?.slot;
    return here?.field === field && here.lane === lane ? 1 : 0;
  }
  if (field === playerField() && match.cursor < match.goal * 6) {
    const offset = lane - (match.cursor % 6);
    if (offset === 0) return 1;
    if (offset === 1) return state === 'npc' ? 0.96 : 0.47;
  }
  return 0;
}
function pose(dt) {
  if (!bow) return;
  const { w, h, tray, poster, zoom } = viewport;
  const height = floorHeight(),
    x = renderPlayerX();
  const finals = individualScene(),
    watch = spectator.active && session && !session.finished;
  const roof = stageGroups[cfg.mode]?.userData.roof;
  if (roof) roof.visible = !watch || spectator.camera !== 'wide';
  const participants = finals ? new Set(finalParticipants().map((p) => p.id)) : null;
  const active =
    !watch &&
    !['npc', 'process', 'intermission', 'eliminated'].includes(state) &&
    (!finals || (participants.has(0) && session.finalSlots?.has(0)));
  const atHome = state === 'menu' || state === 'result';
  const chase = state === 'flight' && !flight.early;
  firstBlend = chase ? 1 : intoDraw(state, stateAge);
  const inspecting = !!impactReview && state === 'aftermath' && stateAge < 0.55;
  const board = boardView || (state === 'aftermath' && stateAge >= 0.55 && stateAge < 1.55);
  $('stage').classList.toggle('impact-inspect', inspecting);
  $('stage').classList.toggle('board-focus', board && !watch);
  if (!atHome) $('stage').classList.toggle('board-open', boardView);
  const behind = inspecting || board || (state === 'flight' && !flight.early && flight.age > 0.1);
  archer.visible = active && !behind && (!custom || inspector === 'uniform');
  bow.visible = active && !behind;
  if (archer.visible) {
    dress(actors.human, activePerson(), uniformFor);
  }
  if (active) drawPose(actors.human, x, height);
  if (state === 'aftermath' && flight?.rest) {
    // Flex around the contact. If this was a fan, the paper and the shaft
    // follow the same pivot throughout the fall and recovery.
    const { dir, tip, mount, offset } = flight.rest,
      t = stateAge;
    const flex = dir.clone();
    if (mount) {
      tip.copy(offset).applyQuaternion(mount.quaternion).add(mount.position);
      flex.applyQuaternion(mount.quaternion);
    }
    if (!reduced) {
      flex.x += Math.sin(81 * t) * Math.exp(-10 * t) * 0.026;
      flex.y += Math.sin(97 * t) * Math.exp(-13 * t) * 0.017;
    }
    plant(flight.arrow, tip, flex.normalize());
  }
  for (const o of lineup) {
    const { lane, field } = o;
    o.g.visible =
      !atHome &&
      !behind &&
      firstBlend < 0.83 &&
      fieldActive(field) &&
      !(active && field === playerField() && lane === activeLane);
    if (!o.g.visible) continue;
    o.g.position.set(laneX(lane, field), height, 0);
    o.g.rotation.y = 0;
    if (finals) {
      const assigned = [...session.finalSlots].find(
        ([id, slot]) => participants.has(id) && slot.lane === lane && slot.field === field,
      );
      const depart = session.departures.find(
        (d) => d.lane === lane && d.field === field && clock - d.started < 1.15 && !participants.has(d.id),
      );
      o.g.visible = !!assigned && !(active && assigned[0] === 0);
      if (assigned) o.g.position.x = renderSlotX(...assigned);
      if (depart && !assigned) {
        o.g.visible = true;
        const u = clock - depart.started;
        o.g.position.z = u * 1.8;
        o.g.position.y += Math.sin(u * 18) * 0.025;
        o.g.rotation.y = -u * 0.8;
      }
      if (!o.g.visible) continue;
    }
    dress(o, personForSlot(field, lane), uniformFor);
    poseOther(o, clock, preparation(lane, field, watch));
  }
  const f = boardView && boardSide !== 'home' ? opponentField() : playerField();
  const result = spectator.allyLast;
  const c = result && clock <= result.expires ? result : spectator.current;
  const following =
    finals && !participants.has(0) ? [...session.finalSlots].find(([id]) => participants.has(id))?.[1] : null;
  const viewX = following ? laneX(following.lane, following.field) : x;
  const spot = c ? laneX(c.lane, c.field) : viewX;
  compose({
    dt,
    mode: cfg.mode,
    state,
    age: stateAge,
    x,
    height,
    viewX,
    width: w,
    screenHeight: h,
    custom,
    customYaw,
    inspect: inspector,
    flight,
    impact: impactReview,
    board: board ? boardStations[f].g.position.x : null,
    spectator: watch ? spectator.camera : null,
    slot: { x: spot, impact: c?.impact },
    blend: firstBlend,
    quiet: reduced,
    aimAngle: zoom,
    tray,
    poster,
  });
  if (watch) {
    const p = vec(spot, 2.15 + height, 0).project(camera),
      allied = c?.person?.college === cfg.college;
    const marker = $('supportMarker');
    marker.hidden = !allied || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
    if (!marker.hidden) {
      const cheering = spectator.cheerLabel?.until > clock;
      put(marker, cheering ? spectator.cheerLabel.text : '応援対象');
      marker.classList.toggle('cheered', cheering);
      const right = w / h < 0.91 ? w : w - tray;
      marker.style.left = clamp((p.x + 1) * w * 0.5, 48, right - 48) + 'px';
      marker.style.top = clamp((1 - p.y) * h * 0.5, 36, h - 6) + 'px';
    }
  }
  range.air(clock, wind, software || reduced || firstBlend > 0.63 || behind || custom);
  actors.sync(camera);
  gear.sync();
}

function mat(color, roughness = 0.85) {
  const key = color + ':' + roughness;
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, roughness, flatShading: true }));
  return materials.get(key);
}
function boxGeo(w, h, d) {
  const key = [w, h, d].join(':');
  if (!geos.has(key)) geos.set(key, new T.BoxGeometry(w, h, d));
  return geos.get(key);
}
function mesh(g, m, x = 0, y = 0, z = 0, parent = scene) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function box(w, h, d, x, y, z, m, parent = scene) {
  return mesh(boxGeo(w, h, d), m, x, y, z, parent);
}
function group(parent = scene) {
  const g = new T.Group();
  parent.add(g);
  return g;
}

function sharedGeo(key, build) {
  if (!geos.has(key)) geos.set(key, build());
  return geos.get(key);
}
function buildSign() {
  for (let field = 0; field < 4; field++) {
    const station = group();
    station.position.set(boardPosition(field), 0, -24.3);
    station.name = field === 0 ? 'front-right-kanteki' : 'back-left-kanteki';
    const dark = mat('#172932'),
      blank = basicMat('#142f33'),
      faceMat = basicMat('#203d42'),
      white = basicMat('#fffdf0');
    const title = stationFrame(station, fieldLabel(field), POSITIONS);
    boardStations.push({ g: station, title, field });
    for (let row = 0; row < 4; row++)
      for (let lane = 0; lane < 6; lane++) {
        const pivot = group(station),
          x = (2.5 - lane) * 0.5;
        pivot.position.set(x, 0.48 + row * 0.49, 0);
        const body = mesh(
          sharedGeo(
            'prism',
            () => new T.CylinderGeometry(0.259807621, 0.259807621, 0.45, 3, 1, false, -Math.PI / 3),
          ),
          dark,
          0,
          0,
          0,
          pivot,
        );
        body.name = 'three-face-prism';
        const faces = [];
        for (let face = 0; face < 3; face++) {
          const angle = (face * Math.PI * 2) / 3,
            fg = group(pivot);
          fg.position.set(Math.sin(angle) * 0.131, 0, Math.cos(angle) * 0.131);
          fg.rotation.y = angle;
          mesh(
            sharedGeo('prism-face', () => new T.PlaneGeometry(0.45, 0.45)),
            face === 0 ? blank : faceMat,
            0,
            0,
            0,
            fg,
          );
          if (face === 1)
            mesh(
              sharedGeo('prism-hit', () => new T.RingGeometry(0.122, 0.148, 40)),
              white,
              0,
              0,
              0.005,
              fg,
            );
          if (face === 2)
            for (const rot of [-Math.PI / 4, Math.PI / 4])
              box(0.028, 0.34, 0.012, 0, 0, 0.008, white, fg).rotation.z = rot;
          faces.push(fg);
        }
        boardCells.push({
          g: pivot,
          faces,
          field,
          lane,
          row,
          result: null,
          angle: 0,
          start: 0,
          target: 0,
          age: -1,
        });
      }
  }

  initBoardBatch();
}
function basicMat(color) {
  const key = 'basic:' + color;
  if (!materials.has(key)) materials.set(key, new T.MeshBasicMaterial({ color }));
  return materials.get(key);
}
function initBoardBatch() {
  const buckets = new Map();
  for (const cell of boardCells)
    cell.g.traverse((o) => {
      if (!o.isMesh) return;
      const key = o.geometry.uuid + ':' + o.material.uuid;
      if (!buckets.has(key)) buckets.set(key, { geo: o.geometry, mat: o.material, items: [] });
      buckets.get(key).items.push({ mesh: o, field: cell.field });
      o.visible = false;
    });
  for (const b of buckets.values()) {
    b.batch = new T.InstancedMesh(b.geo, b.mat, b.items.length);
    b.batch.userData.boardBatch = true;
    b.batch.frustumCulled = false;
    b.batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(b.batch);
    boardBatches.push(b);
  }
}
function syncBoardBatch() {
  if (!scene) return;
  const enabled = visibleBoards();
  const mask = cfg.mode + ':' + enabled;
  if (!boardBatchDirty && mask === boardBatchMask) return;
  boardBatchDirty = false;
  boardBatchMask = mask;
  for (const station of boardStations) {
    station.g.visible = !!(enabled & (1 << station.field));
    station.g.updateMatrixWorld(true);
  }
  for (const b of boardBatches) {
    let n = 0;
    for (const o of b.items) if (enabled & (1 << o.field)) b.batch.setMatrixAt(n++, o.mesh.matrixWorld);
    b.batch.count = n;
    b.batch.instanceMatrix.needsUpdate = true;
  }
}
function fieldForLayer(side) {
  return side.startsWith('field-') ? +side.slice(6) : side === 'home' ? playerField() : opponentField();
}
function panel(field, lane, row = 0) {
  return boardCells[field * 24 + (row % 4) * 6 + lane];
}
function turnPanel(c, result, instant = false, reveal = false) {
  boardBatchDirty = true;
  // Record at impact. Hold the visible prism until the cut to the board.
  c.delay = reveal ? 0.55 : 0;
  c.click = !instant && result !== null && (reveal || boardView);
  const face = result === null ? 0 : result ? 1 : 2,
    desired = (-face * Math.PI * 2) / 3,
    delta = Math.atan2(Math.sin(desired - c.g.rotation.y), Math.cos(desired - c.g.rotation.y));
  c.result = result;
  c.start = c.g.rotation.y;
  c.target = c.start + delta;
  c.age = instant ? -1 : 0;
  if (instant) c.g.rotation.y = c.target;
}
function setBoardHeading() {
  for (const station of boardStations) {
    const other =
      $('boardSide').value === 'home'
        ? match?.opponent?.name || '別射場'
        : $('boardSide').selectedOptions?.[0]?.textContent || '別射場';
    const who =
      cfg.battle === 'team' && session
        ? personForSlot(station.field, 0).college + '大学'
        : station.field === playerField()
          ? '自射場'
          : other;
    const label = fieldLabel(station.field) + ' / ' + who;
    if (station.label === label) continue;
    station.label = label;
    const old = station.title.material.map;
    station.title.material.map = namePlate(label);
    station.title.material.map.colorSpace = T.SRGBColorSpace;
    old?.dispose();
  }
}
function clearBoard() {
  resetImpactHistory();
  for (const key of Object.keys(boardLayers)) boardLayers[key] = Array(24).fill(null);
  for (const c of boardCells) turnPanel(c, null);
}
function preparePanel(field, lane, row = Math.floor((match?.cursor || 0) / 6) % 4) {
  turnPanel(panel(field, lane, row), null);
}
function markBoard(row, lane, hit, side = 'home', reveal = false) {
  boardLayers[side] ??= Array(24).fill(null);
  boardLayers[side][(row % 4) * 6 + lane] = hit;
  const visible =
    side === 'home' ||
    side === boardSide ||
    (side === 'away' && match?.opponent) ||
    (side === 'rival-1' && boardSide === 'home') ||
    side === 'rear' ||
    side.startsWith('field-');
  if (visible) {
    const field = fieldForLayer(side);
    turnPanel(panel(field, lane, row), hit, false, reveal);
    checkKaichu(field, row, side);
  }
}
function setBoardSide(side) {
  boardSide = side;
  const field = opponentField(),
    layer = side === 'home' ? (match?.opponent ? 'away' : match?.phase === 'normal' ? 'rear' : 'rival-1') : side;
  for (let row = 0; row < 4; row++)
    for (let lane = 0; lane < 6; lane++)
      turnPanel(panel(field, lane, row), boardLayers[layer]?.[row * 6 + lane] ?? null, true);
  setBoardHeading();
  boardView = true;
}
function checkKaichu(field, row, side) {
  if (!session) return;
  session.applause ??= new Set();
  const layer = boardLayers[side],
    block = match ? Math.floor(shotRow() / 4) : 0,
    key = match.id + ':' + block + ':' + side;
  for (let lane = 0; lane < 6; lane++) {
    const k = key + ':vertical:' + lane;
    if (row === 3 && !session.applause.has(k) && [0, 1, 2, 3].every((r) => layer[r * 6 + lane] === true)) {
      session.applause.add(k);
      audio.applause();
      notify(lane + 1 + '番 四射皆中！');
    }
  }
  const k = key + ':horizontal:' + row;
  if (
    cfg.battle === 'team' &&
    !session.applause.has(k) &&
    [0, 1, 2, 3, 4, 5].every((l) => layer[row * 6 + l] === true)
  ) {
    session.applause.add(k);
    audio.applause();
    notify(row + 1 + '射目 六人皆中！');
  }
}
function updateBoard(dt) {
  for (const c of boardCells) {
    if (c.age < 0) continue;
    c.age += dt;
    if (c.age < c.delay) continue;
    boardBatchDirty = true;
    const t = reduced ? 1 : smooth((c.age - c.delay) / 0.48);
    c.g.rotation.y = lerp(c.start, c.target, t);
    if (t >= 1) {
      c.age = -1;
      if (c.click && !spectator.skipping) audio.board();
    }
  }
}
function visibleBoards() {
  // A selected opponent's board also exists in a single-field match.
  // It does not add any extra targets or shooters to that match.
  return visibleFields() | (boardView && boardSide !== 'home' ? 1 << opponentField() : 0);
}
function npcImpact(lane, field, hit, skill = STRENGTHS[cfg.strength].rate) {
  const type = targetType(),
    center = laneX(lane, field),
    r = TARGETS[type].radius;
  let dx, dy;
  if (hit) {
    if (type === 'fan') {
      const a = Math.PI / 9 + (Math.random() * 7 * Math.PI) / 9,
        rho = 0.06 + Math.random() * 0.24;
      dx = Math.cos(a) * rho;
      dy = Math.sin(a) * rho - 0.15;
    } else {
      const a = Math.random() * Math.PI * 2,
        rho = Math.sqrt(Math.random()) * r * 0.93;
      dx = Math.cos(a) * rho;
      dy = Math.sin(a) * rho;
    }
  } else {
    const beginner = skill < 0.45,
      a = Math.random() * Math.PI * 2,
      margin = beginner ? 0.045 + Math.random() * 0.3 : 0.008 + Math.pow(Math.random(), 2) * 0.075;
    if (type === 'fan') {
      const rho = 0.32 + margin;
      dx = Math.cos(a) * rho;
      dy = Math.sin(a) * rho - 0.15;
    } else {
      const rho = r + margin;
      dx = Math.cos(a) * rho;
      dy = Math.sin(a) * rho;
    }
  }
  const y = Math.max(0.025, 0.27 + dy),
    back = cfg.mode === 'arena' ? -28.85 : -29.6 + 0.55 / Math.cos(0.22) - Math.tan(0.22) * (y - 0.45) - 0.025;
  return { x: center + dx, y, z: hit ? -28 : back };
}
function npcBallistic(origin, impact, speed = 50) {
  const k = 0.055,
    t = Math.abs(impact.z - origin.z) / speed,
    e = Math.exp(-k * t),
    a = (1 - e) / k;
  return {
    origin: { ...origin },
    vx: (impact.x - origin.x) / a,
    vy: (impact.y - origin.y + (9.81 * (t - a)) / k) / a,
    vz: (impact.z - origin.z) / a,
    ax: 0,
    drag: k,
    time: t,
    impact,
    speed,
  };
}
function queueShot(
  lane,
  field,
  hit,
  done,
  side = 'home',
  rowOverride = null,
  skill = STRENGTHS[cfg.strength].rate,
) {
  npcQueue.push({
    lane,
    field,
    hit,
    done,
    side,
    skill,
    row:
      rowOverride ??
      (side === 'away'
        ? Math.floor((match.opponentScheduled - 1) / 6) % 4
        : side === 'home'
          ? Math.floor((match?.cursor || 0) / 6) % 4
          : Math.max(0, (match?.rivalRows || match?.rearRows || 1) - 1) % 4),
    matchId: match?.id,
    serial: gameSerial,
  });
}
function updateNPC(dt) {
  for (let field = 0; field < collegeFieldCount(); field++) {
    const i = npcQueue.findIndex((n) => n.field === field);
    if (i < 0 || clock < npcNext[field]) continue;
    const n = npcQueue.splice(i, 1)[0];
    if (n.serial !== gameSerial || n.matchId !== match?.id) continue;
    npcNext[field] = clock + 0.16;
    if (
      n.side === 'home' ||
      n.side === 'away' ||
      n.side === 'rear' ||
      n.side.startsWith('field-') ||
      n.side === boardSide ||
      (n.side === 'rival-1' && boardSide === 'home')
    )
      preparePanel(field, n.lane, n.row);
    const ar = npcPool[npcPoolIndex++ % npcPool.length];
    ar.visible = true;
    spectator.current = { person: n.person, lane: n.lane, field, impact: null };
    const origin = { x: laneX(n.lane, field) - 0.01, y: 1.52 + floorHeight(), z: -0.8 },
      impact = cpuVisualImpact(n),
      shot = npcBallistic(
        origin,
        impact,
        equipmentStats(cfg).speed * (1 - clamp(Math.abs(statusFor(n.person).releaseError || 0), 0, 0.12)),
      );
    npcFlights.push({ ...n, shot, age: 0, arrow: ar });
    const model = lineup[field * 6 + n.lane];
    model.releasedAt = clock;
    audio.release(cfg, 0.5, false);
  }
  for (let i = npcFlights.length - 1; i >= 0; i--) {
    const n = npcFlights[i];
    if (n.serial !== gameSerial || n.matchId !== match?.id) {
      n.arrow.visible = false;
      npcFlights.splice(i, 1);
      continue;
    }
    n.age = Math.min(n.shot.time, n.age + dt);
    const p = flightAt(n.shot, n.age),
      dir = new T.Vector3(p.vx, p.vy, p.vz).normalize();
    n.arrow.position.set(p.x - dir.x * LENGTH, p.y - dir.y * LENGTH, p.z - dir.z * LENGTH);
    n.arrow.quaternion.setFromUnitVectors(FORWARD, dir);
    if (n.age >= n.shot.time) {
      npcFlights.splice(i, 1);
      if (!n.hit && !spectator.skipping) {
        // NPC simulation also retains its original time, error and endpoint.
        const tip = range.backstop(vec(p.x, p.y, p.z), dir);
        if (tip) plant(n.arrow, tip, dir);
        else n.arrow.visible = false;
      }
      audio.hit(cfg, n.hit, 0.55);
      n.done?.(n.hit, n.shot.impact, n.shot);
      cpuLanded(n);
    }
  }
}
function plant(arrow, tip, dir) {
  arrow.quaternion.setFromUnitVectors(FORWARD, dir);
  arrow.position.copy(tip).addScaledVector(dir, -LENGTH);
}
function updateFlight(dt) {
  if (!flight) return;
  flight.age = Math.min(flight.shot.time, flight.age + dt);
  const s = flight.shot,
    t = flight.age,
    p = flightAt(s, t),
    v = new T.Vector3(p.vx, p.vy, p.vz).normalize(),
    a = flight.arrow;
  // Position is always the arrow tip; its tail stays one arrow-length behind.
  // Only an early release starts in the raised carry pose. Match its
  // initial shaft and tip continuously, without moving the simulated
  // trajectory, flight time or adjudicated point of impact.
  a.position.set(p.x, p.y, p.z);
  if (flight.early && t < 0.136) {
    const blend = 1 - smooth(t / 0.136);
    const start = flight.form;
    a.position.x += (start.origin.x - s.origin.x) * blend;
    a.position.y += (start.origin.y - s.origin.y) * blend;
    a.position.z += (start.origin.z - s.origin.z) * blend;
    v.lerp(start.dir, blend).normalize();
  }
  a.position.addScaledVector(v, -LENGTH);
  a.quaternion.setFromUnitVectors(FORWARD, v);
  const ground = p.y <= -0.065,
    arrived = t >= s.time - 1e-7;
  if (ground || arrived) {
    const verdict = shotVerdict(
      s,
      flight.kai,
      flight.charge,
      flight.focus,
      cfg,
      flight.early,
      ground,
      targetType(),
      mentalState(),
    );
    flight.verdict = verdict;
    const point = vec(p.x, p.y, p.z);
    const tip = verdict.hit ? point : range.backstop(point, v);
    if (tip) {
      flight.rest = { tip, dir: v };
      if (verdict.hit && verdict.target === 'fan') {
        const mount = stageGroups[cfg.mode].userData.targets[playerField() * 6 + activeLane];
        flight.rest.mount = mount;
        flight.rest.offset = tip.clone().sub(mount.position);
      }
      plant(a, tip, v);
    } else {
      // The shot cleared the backstop. Never pin an arrow to empty sky.
      a.visible = false;
    }
    finishShot(verdict, p);
  }
}
function gaussian() {
  return Math.sqrt(-2 * Math.log(Math.max(1e-12, Math.random()))) * Math.cos(2 * Math.PI * Math.random());
}
function centeredSkills(raw, mean, low = 0.08, high = 0.97) {
  let a = -2,
    b = 2;
  for (let i = 0; i < 48; i++) {
    const shift = (a + b) / 2,
      avg = raw.reduce((n, x) => n + clamp(x + shift, low, high), 0) / raw.length;
    if (avg < mean) a = shift;
    else b = shift;
  }
  return raw.map((x) => clamp(x + (a + b) / 2, low, high));
}
function individualSkills(n, mean = STRENGTHS[cfg.strength].rate) {
  return centeredSkills(
    Array.from({ length: n }, () => mean + gaussian() * 0.13),
    mean,
  );
}
function individualColleges() {
  const low = shuffled(COLLEGES.filter((c) => !COLLEGE_PRESETS[c])).slice(0, 2),
    counts = Object.fromEntries(COLLEGES.map((c) => [c, 1])),
    weights = Object.fromEntries(COLLEGES.map((c) => [c, COLLEGE_PRESETS[c] ? 2.7 : 0.35 + Math.random() * 1.2]));
  let left = 94;
  while (left--) {
    const options = COLLEGES.filter((c) => counts[c] < (c === low[0] ? 1 : c === low[1] ? 2 : 8)),
      sum = total(options.map((c) => weights[c]));
    let r = Math.random() * sum,
      chosen = options.at(-1);
    for (const c of options) {
      r -= weights[c];
      if (r <= 0) {
        chosen = c;
        break;
      }
    }
    counts[chosen]++;
  }
  return shuffled(COLLEGES).flatMap((c) => Array(counts[c]).fill(c));
}
function teamColleges() {
  const names = [...COLLEGES],
    two = [];
  for (const a of COLLEGES) for (const b of COLLEGES) two.push(a + b);
  names.push(...shuffled(two).slice(0, 38));
  return [cfg.college, ...shuffled(names.filter((c) => c !== cfg.college))];
}
function nationalTeams(mean = opponentMean()) {
  const teams = teamColleges().map((college, i) => ({
    id: i,
    college,
    name: college + '大学',
    members: shuffled(COLLEGES)
      .slice(0, 6)
      .map((initial) => ({ ...cpuIdentity(college, initial), skill: 0 })),
    score: 0,
  }));
  if (!cfg.coach) teams[0].members[playerLane()] = { ...playerIdentity(), uid: ++cpuSerial, skill: 0 };
  assignAbilities(
    teams.flatMap((t) => t.members),
    mean,
  );
  for (const t of teams) t.skill = total(t.members.map((m) => m.skill)) / 6;
  return teams;
}
function cpuHit(skill, type = targetType()) {
  return (
    Math.random() <
    clamp(skill * ({ standard: 1, line: 1, small: 0.73, gold: 0.23, fan: 1.03 }[type] || 1), 0.02, 0.98)
  );
}
function total(a) {
  return a.reduce((n, v) => n + v, 0);
}
function setLane(lane) {
  activeLane = lane;
  TARGET.x = laneX(lane);
  ORIGIN.x = laneX(lane) - 0.015;
  ORIGIN.y = 1.52 + floorHeight();
}
function prepareMatch(phase, goal, extra = {}) {
  session.matchSerial = (session.matchSerial || 0) + 1;
  match = {
    id: session.matchSerial,
    phase,
    goal,
    cursor: 0,
    hits: Array(6).fill(0),
    fired: Array(6).fill(0),
    rivalRows: 0,
    ...extra,
  };
  boardSide = 'home';
  boardLayers = { home: Array(24).fill(null) };
  if (extra.opponent) boardLayers.away = Array(24).fill(null);
  if (phase === 'qualifier' && cfg.battle === 'team')
    for (const r of session.rivals) boardLayers['rival-' + r.id] = Array(24).fill(null);
  clearBoard();
  refreshBoardOptions();
  if (extra.opponent) {
    if (extra.opponentPlan) match.opponentPlan = [...extra.opponentPlan];
    else {
      match.opponentPlan = Array.from(
        { length: cfg.battle === 'individual' ? goal : goal * 6 },
        (_, i) => i < extra.opponentScore,
      );
      for (let i = match.opponentPlan.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [match.opponentPlan[i], match.opponentPlan[j]] = [match.opponentPlan[j], match.opponentPlan[i]];
      }
    }
    if (cfg.battle === 'individual') {
      const compact = match.opponentPlan;
      match.opponentPlan = Array.from(
        { length: goal * 6 },
        (_, i) => i % 6 === playerLane() && Boolean(compact[Math.floor(i / 6)]),
      );
    }
    match.opponentCursor = 0;
    match.awayHits = 0;
  }
  if (phase === 'qualifier' && cfg.battle === 'individual') {
    match.qualRowsDone = 0;
    for (const r of session.rivals) r.qualPlan = Array.from({ length: goal }, () => cpuAttempt(r));
    session.finalSlots = new Map(session.qualGroup.map((r) => [r.id, { ...r.slot }]));
  }
  refreshTargets();
  for (const a of [...arrowPool, ...npcPool]) a.visible = false;
  npcQueue = [];
  npcFlights = [];
  rollMental();
  turnClock = 1.4;
  state = 'process';
  stateAge = 0;
  setBoardHeading();
  boardView = false;
  updateRecords();
}
function setUpRound() {
  gameSerial++;
  npcQueue = [];
  npcFlights = [];
  for (const a of npcPool) a.visible = false;
  records = [];
  for (const o of lineup) {
    o.draw = 0;
    o.releasedAt = -10;
    o.lastPose = null;
  }
  shotIndex = 0;
  held = null;
  flight = null;

  paused = false;
  mustRehold = false;
  boardView = false;
  session = {
    events: [],
    rivals: [],
    skills: [],
    history: [],
    outcome: '',
    finished: false,
    controlled: 0,
    departures: [],
    formationMoves: new Map(),
  };
  const mean = opponentMean();
  if (cfg.battle === 'team') {
    const teams = nationalTeams(mean);
    session.homeTeam = teams[0];
    session.rivals = teams.slice(1);
    session.skills = teams[0].members.map((m) => m.skill);
  } else {
    const colleges = individualColleges(),
      myGroup = colleges.map((c, i) => (c === cfg.college ? i : -1)).filter((i) => i >= 0),
      draw = myGroup[Math.floor(Math.random() * myGroup.length)],
      abilities = individualSkills(119, mean),
      span = qualStandSize();
    session.initialPlacement = {
      number: draw + 1,
      lane: draw % 6,
      field: Math.floor((draw % span) / 6),
      block: Math.floor(draw / span),
    };
    session.placement = { ...session.initialPlacement };
    let n = 0;
    session.entrants = colleges.map((college, i) => ({
      id: i === draw ? 0 : i + 1,
      number: i + 1,
      ...(i === draw ? playerIdentity() : cpuIdentity(college)),
      skill: i === draw ? mean : abilities[n++],
      score: 0,
      slot: { lane: i % 6, field: Math.floor((i % span) / 6), block: Math.floor(i / span) },
    }));
    assignAbilities(session.entrants, mean);
    session.rivals = session.entrants.filter((r) => r.id !== 0);
    session.roundSlots = new Map(session.entrants.map((r) => [r.id, r.slot]));
    session.qualGroup = session.entrants.filter((r) => r.slot.block === session.placement.block);
    session.skills = Array.from(
      { length: 6 },
      (_, lane) =>
        session.qualGroup.find((r) => r.slot.field === playerField() && r.slot.lane === lane)?.skill || mean,
    );
    session.finalSlots = new Map(session.qualGroup.map((r) => [r.id, { ...r.slot }]));
  }
  for (const m of minds) m.streak = 0;
  $('menu').hidden = true;
  $('result').hidden = true;
  $('hud').hidden = false;
  $('pauseButton').hidden = false;
  $('boardButton').hidden = false;
  $('boardButton').setAttribute('aria-pressed', 'false');
  $('custom').hidden = true;
  $('inspector').hidden = true;
  custom = false;
  $('roundDialog').close();
  audio.init();
  audio.pause(false);
  $('result').scrollTop = 0;
  $('stage').classList.remove('full');
  $('popup').classList.remove('show');
  restartClock();
  hintAt = -1;
  firstBlend = 0;
  setLane(playerLane());
  window.asobiActivity?.play?.('kyudo');
  if (cfg.format === 'league') startLeague();
  else startMatch(cfg.format === 'tournament' ? 'qualifier' : 'normal', cfg.arrows);
  if (cfg.battle === 'individual')
    notify(
      '抽選 ' +
        session.initialPlacement.number +
        '番 / 第' +
        (session.placement.block + 1) +
        '立 ' +
        fieldLabel(playerField()) +
        ' ' +
        (playerLane() + 1) +
        '番的',
    );
  $('world').focus({ preventScroll: true });
}
function controlledLane(lane) {
  if (cfg.coach || spectator.active) return false;
  return (cfg.battle === 'team' && cfg.control === 'all') || lane === playerLane();
}
// The same row is cleared, written, and later read on the paper history.
// A qualifier uses every lane in the block, not just our six archers.
function shotRow() {
  return ['izume', 'enkin'].includes(match.phase)
    ? 0
    : Math.floor(
        match.cursor / (cfg.battle === 'individual' && match.phase === 'qualifier' ? qualStandSize() : 6),
      );
}
function pushEvent(lane, hit, human, verdict = null) {
  const row = shotRow();
  markBoard(row % 4, lane, hit, 'home', human);
  match.hits[lane] += hit ? 1 : 0;
  match.fired[lane]++;
  const e = {
    matchId: match.id,
    personName: activePerson().name,
    lane,
    field: playerField(),
    number: session.initialPlacement?.number,
    hit,
    human,
    phase: match.phase,
    tachi:
      cfg.battle === 'individual' && match.phase === 'qualifier'
        ? session.placement.block + 1
        : Math.floor(row / 4) + 1,
    series: Math.floor(row / 4),
    row: row % 4,
    izume: match.izume || 0,
    ...verdict,
  };
  session.events.push(e);
  if (human) {
    records.push(e);
    session.controlled++;
    afterMental(hit);
    if (['izume', 'enkin'].includes(match.phase))
      match.roundResults.set(0, {
        ...match.roundRoster.find((r) => r.id === 0),
        hit,
        distance: e.distance ?? e.error,
        slot: { ...session.placement },
      });
  }
  advanceOpponent(match.cursor + 1);
  return e;
}
function finishShot(verdict, p) {
  if (state !== 'flight') return;
  if (match.phase === 'enkin') verdict.distance = Math.hypot(p.x - TARGET.x, p.y - TARGET.y, p.z + 28);
  recordImpact(p, verdict);
  pushEvent(activeLane, verdict.hit, true, {
    ...verdict,
    impactX: p.x - TARGET.x,
    impactY: p.y - TARGET.y,
    impactZ: p.z,
  });
  state = 'aftermath';
  stateAge = 0;
  boardView = false;
  audio.hit(cfg, verdict.hit);
  const streak = minds[activeLane].streak;
  if (verdict.hit) audio.paper(verdict.perfect, Math.max(0, streak - 1));
  $('popup').dataset.outcome = verdict.hit ? (verdict.perfect ? 'perfect' : 'hit') : 'miss';
  $('popup').classList.remove('show');
  $('notice').classList.remove('show');
  $('stage').dataset.impact = verdict.hit ? 'hit' : 'miss';
  if (verdict.hit && verdict.target === 'gold') {
    audio.celebrate();
    popup('的中', '特別加点 +300　' + verdict.points + ' pt', '祝　金的奉納');
    flash = 0.26;
  } else if (verdict.hit && verdict.target === 'fan') {
    const mount = stageGroups[cfg.mode].userData.targets[playerField() * 6 + activeLane];
    mount.userData.effect = 0;
    audio.celebrate();
    popup('的中', verdict.label + '　+' + verdict.points + ' pt', '祝　扇的');
    flash = 0.14;
  } else {
    popup(
      verdict.hit ? (streak > 1 ? streak + '連中' : '的中') : '外れ',
      (verdict.perfect ? '会 ' + verdict.kai.toFixed(1) + '秒' : verdict.label) + '　+' + verdict.points + ' pt',
      verdict.perfect ? '会心の離れ' : TARGETS[verdict.target].name,
    );
    if (verdict.hit) flash = 0.08;
  }
  updateRecords();
}
function prepShot() {
  impactReview = null;
  syncImpactStand();
  renderImpactHistory();
  preparePanel(playerField(), activeLane, shotRow() % 4);
  state = 'prep';
  stateAge = 0;
  kai = 0;
  draw = 0;
  charge = 0;
  aim = { x: 0.03 + Math.random() * 0.008, y: -(0.006 + Math.random() * 0.009) };
  aimSpeed = 0;
  focus = 0.5;

  flight = null;

  boardView = false;
  prepareMental();
  $('nextArrow').hidden = true;
  $('popup').classList.remove('show');
  popTimer = 0;
  audio.step();
  updateRecords();
  renderHUD();
}
function beginHold(id, x = 0, y = 0) {
  if (paused || state !== 'breathe' || held) return false;
  audio.init();
  held = { id, x, y };
  boardView = false;
  const phase = Math.cos(((stateAge * Math.PI * 2) / 2.6) * mentalState().breath);
  focus = clamp(1 - Math.abs(phase), 0, 1);
  if (focus > 0.85 && cfg.mode !== 'school') {
    minds[activeLane].anxiety = 0;
    minds[activeLane].base *= 0.55;
    if (minds[activeLane].branch === 'pressure') minds[activeLane].branch = 'normal';
  }
  state = 'uchi';
  stateAge = 0;
  $('hold').classList.add('held');
  if (focus > 0.85) {
    notify('呼吸が合った。心を整えて。');
    audio.focus();
  } else notify('集中 ' + Math.round(focus * 100) + '% · 静かに引き分ける');
  return true;
}
function releasedShot(form, sway) {
  const late = Math.max(0, kai - 10) * 0.25 + Math.max(0, kai - 12) * 0.75,
    lax = 1 - charge / 100,
    gripScatter = 0.00015 + Math.pow((cfg.torque ?? 0.5) - 0.55, 2) * 0.002,
    adjusted = {
      x: aim.x + (Math.random() * 2 - 1) * gripScatter + (Math.random() * 2 - 1) * late * 0.0055,
      y:
        aim.y +
        (Math.random() * 2 - 1) * gripScatter * 0.75 -
        lax * lax * 0.0045 +
        (Math.random() * 2 - 1) * late * 0.0028,
    };
  const origin = form.origin;
  return solveShot(cfg, adjusted, wind, Math.max(0.08, draw), charge, sway, origin);
}
function release() {
  if (paused || !held) return;
  letGo();
  if (!['uchi', 'hiki', 'kai'].includes(state)) return;
  const early = state !== 'kai',
    { form, sway } = liveForm(),
    s = releasedShot(form, sway),
    a = arrowPool[shotIndex % arrowPool.length];
  a.visible = true;
  const heldForm = carryForm(form, state, stateAge, renderPlayerX(), floorHeight());
  flight = {
    form: heldForm,
    clean: !early && kai >= 3 && kai <= 9 && charge >= 99.5,
    shot: s,
    age: 0,
    arrow: a,
    kai,
    charge,
    focus,
    early,
    releasedAt: clock,
    turn:
      Math.PI *
      TSUNOMI[cfg.tsunomi].turn *
      (0.8 + 0.4 * (cfg.torque ?? 0.5)) *
      (0.18 + (0.82 * charge) / 100) *
      (early ? 0.16 : 1),
    snap: 0.19 - (0.09 * charge) / 100,
  };
  state = 'flight';
  stateAge = 0;
  firstBlend = Math.min(firstBlend, 1);
  audio.release(
    cfg,
    Math.max(0.3, Math.sqrt(s.speed / equipmentStats(cfg).speed)),
    !early && kai >= 3 && kai <= 9 && charge >= 99.5,
  );
  if (!early && kai >= 3 && kai <= 9 && charge >= 99.5) {
    flash = 0.16;
    $('notice').classList.remove('show');
  }
  renderHUD();
}

function resetImpactHistory() {
  impactHistory.clear();
  impactStand = '';
  if ($('impactMap')) renderImpactHistory();
}
function syncImpactStand() {
  if (!match) return;
  const key = match.id + ':' + Math.floor(shotRow() / 4);
  if (key !== impactStand) {
    impactHistory.clear();
    impactStand = key;
  }
}
function recordImpact(p, verdict) {
  syncImpactStand();
  const key = playerField() + ':' + activeLane,
    list = impactHistory.get(key) || [];
  const sample = {
    x: p.x - TARGET.x,
    y: p.y - TARGET.y,
    z: p.z,
    hit: verdict.hit,
    type: verdict.target,
    short: p.z > -27.95,
  };
  list.push(sample);
  impactHistory.set(key, list.slice(-4));
  impactReview = flight.rest?.tip ?? null;
  renderImpactHistory();
}
function renderImpactHistory() {
  const canvas = $('impactMap');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const list = impactHistory.get(playerField() + ':' + activeLane) || [],
    type = list.at(-1)?.type || targetType(),
    radius = TARGETS[type].radius,
    extent = Math.max(0.27, radius * 1.6, ...list.map((r) => Math.max(Math.abs(r.x), Math.abs(r.y)) * 1.14)),
    scale = 55 / extent,
    C = 64;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#ece8d8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#c3c8b7';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(0, C);
  ctx.lineTo(128, C);
  ctx.moveTo(C, 0);
  ctx.lineTo(C, 128);
  ctx.stroke();
  ctx.save();
  ctx.translate(C, C);
  printTarget(ctx, type, radius * scale);
  ctx.restore();
  list.forEach((r, i) => {
    const x = C + r.x * scale,
      y = C - r.y * scale;
    ctx.fillStyle = r.hit ? '#386e55' : '#b34b3b';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf3';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), x, y);
  });
  $('impactHistoryLabel').textContent = '矢所・' + (activeLane + 1) + '番的';
  $('impactHistoryText').textContent = list.length
    ? list
        .map(
          (r, i) =>
            i +
            1 +
            ' ' +
            (r.hit ? '○' : '×') +
            ' ' +
            (r.short
              ? '手前' + Math.max(0, 28 + r.z).toFixed(1) + 'm'
              : Math.hypot(r.x, r.y) * 100 < 100
                ? (Math.hypot(r.x, r.y) * 100).toFixed(1) + 'cm'
                : Math.hypot(r.x, r.y).toFixed(2) + 'm'),
        )
        .join(' / ')
    : '射後に矢所を表示';
  canvas.setAttribute(
    'aria-label',
    list.length ? '今の立の矢所：' + $('impactHistoryText').textContent : '今の立の矢所。未射',
  );
}

function updateRecords() {
  if (!match) return;
  const host = $('shotRecords');
  host.replaceChildren();
  const label = document.createElement('small');
  const n =
    match.phase === 'izume'
      ? match.izume
      : Math.floor(
          match.cursor / (cfg.battle === 'individual' && match.phase === 'qualifier' ? qualStandSize() : 6),
        ) + 1;
  label.textContent =
    match.phase === 'enkin'
      ? '遠近競射'
      : match.phase === 'izume'
        ? '射詰 ' + n + '本目'
        : Math.min(n, match.goal) + ' / ' + match.goal + '射 · ' + (activeLane + 1) + '番';
  host.append(label);
  const current = [],
    series = Math.floor(shotRow() / 4);
  for (let i = records.length - 1; i >= 0; i--) {
    const event = records[i];
    if (event.matchId !== match.id || event.series !== series) break;
    if (event.lane === activeLane) current.unshift(event);
  }
  for (let i = 0; i < (['izume', 'enkin'].includes(match.phase) ? 1 : Math.min(4, match.goal)); i++) {
    const icon = document.createElement('i'),
      r = current[i];
    icon.className = r ? (r.hit ? 'hit' : 'miss') : i === current.length ? 'current' : '';
    icon.textContent = r ? (r.hit ? '○' : '×') : '·';
    icon.setAttribute('aria-label', r ? (r.hit ? '的中' : '外れ') : '未射');
    host.append(icon);
  }
  renderMatchInfo();
}
function phaseName() {
  return (
    {
      normal: '記録会',
      qualifier: '予選',
      teamWatch: match?.teamLabel || '団体観戦',
      team: match?.teamLabel || '団体決勝',
      teamTie: '団体同中競射',
      enkin: '個人2〜8位 遠近競射',
      qualTie: '予選通過 一手競射',
      league: match?.teamLabel || 'リーグ戦',
      leagueTie: 'リーグ同中競射',
      izume: '個人決勝 射詰め',
    }[match?.phase] || '道場'
  );
}
function renderMatchInfo() {
  if (!match) return;
  $('matchInfo').textContent =
    phaseName() +
    (match?.phase === 'izume'
      ? ' / 残り' + session.survivors.length + '人'
      : match?.phase === 'qualifier' && cfg.battle === 'individual'
        ? ' / 120人・' +
          cfg.arrows +
          '射皆中通過 / 第' +
          (session.placement.block + 1) +
          '立・出場' +
          session.initialPlacement.number +
          '番'
        : '') +
    ' / ' +
    (cfg.battle === 'team' ? '6人団体' : '個人') +
    ' / ' +
    fieldLabel(playerField()) +
    ' ' +
    (activeLane + 1) +
    '番 ' +
    POSITIONS[activeLane] +
    ' / ' +
    TARGETS[targetType()].name +
    ' / ' +
    activePerson().name;
  $('mentalInfo').textContent = mentalState().label;
  $('liveScore').textContent =
    cfg.battle === 'team'
      ? '自チーム ' +
        total(match.hits) +
        '中 / ' +
        total(match.fired) +
        '射' +
        (match.opponent ? '　相手 ' + (match.awayHits || 0) + '中 / ' + (match.opponentCursor || 0) + '射' : '')
      : '自分 ' + match.hits[playerLane()] + '中 / ' + match.fired[playerLane()] + '射';
}
function advanceOpponent(limit) {
  if (!match.opponentPlan) return;
  match.opponentScheduled ??= 0;
  while (match.opponentScheduled < Math.min(limit, match.opponentPlan.length)) {
    const i = match.opponentScheduled++,
      hit = match.opponentPlan[i],
      row = Math.floor(i / 6) % 4,
      lane = i % 6;
    if (dualField()) {
      enqueueNPC(
        lane,
        opponentField(),
        hit,
        () => {
          match.awayHits += hit ? 1 : 0;
          match.opponentCursor++;
          markBoard(row, lane, hit, 'away');
        },
        'away',
        row,
        match.opponent.members?.[lane]?.skill ?? match.opponent.skill,
      );
    } else {
      match.awayHits += hit ? 1 : 0;
      match.opponentCursor++;
      boardLayers.away[row * 6 + lane] = hit;
    }
  }
}
function refreshBoardOptions() {
  const select = $('boardSide');
  select.replaceChildren();
  for (const [value, label] of [
    ['home', cfg.battle === 'team' ? '自チーム' : '自射場'],
    ...(match.opponent ? [['away', match.opponent.name]] : []),
    ...(match.phase === 'qualifier' && cfg.battle === 'team'
      ? session.rivals.map((r) => ['rival-' + r.id, r.name])
      : []),
  ]) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
  select.value = 'home';
  select.hidden = select.children.length < 2;
}
function advanceRivals() {
  if (cfg.battle === 'individual' && match.phase === 'qualifier') return;
  advanceOpponent(match.cursor);
  if (match.phase === 'normal' && dualField()) {
    match.rearRows ??= 0;
    const rows = Math.floor(match.cursor / 6);
    while (match.rearRows < rows) {
      const row = match.rearRows++;
      for (let lane = 0; lane < 6; lane++) {
        const hit = cpuHit(session.skills[lane]);
        enqueueNPC(lane, opponentField(), hit, () => markBoard(row % 4, lane, hit, 'rear'), 'rear', row % 4);
      }
    }
  }
  if (match.phase !== 'qualifier') return;
  const rows = Math.floor(match.cursor / 6);
  while (match.rivalRows < rows) {
    const row = match.rivalRows;
    for (const r of session.rivals)
      for (let lane = 0; lane < 6; lane++) {
        const hit = cpuAttempt(r.members[lane]),
          side = 'rival-' + r.id,
          visible = dualField() && r.id === (boardSide.startsWith('rival-') ? +boardSide.slice(6) : 1);
        if (visible)
          enqueueNPC(
            lane,
            opponentField(),
            hit,
            () => {
              r.score += hit ? 1 : 0;
              markBoard(row % 4, lane, hit, side);
              renderMatchInfo();
            },
            side,
            row % 4,
            r.members[lane].skill,
          );
        else {
          r.score += hit ? 1 : 0;
          markBoard(row % 4, lane, hit, side);
        }
      }
    match.rivalRows++;
  }
  $('rivalInfo').textContent =
    '64チーム / 他射場 ' +
    session.rivals
      .slice(0, 3)
      .map((r) => r.name + ' ' + r.score + '中')
      .join(' / ');
}
function processIndividualQualifier() {
  const row = Math.floor(match.cursor / qualStandSize());
  if (row > match.qualRowsDone) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    const done = match.qualRowsDone++;
    for (const r of session.rivals)
      if (r.slot.block !== session.placement.block) r.score += r.qualPlan[done] ? 1 : 0;
  }
  if (match.cursor >= match.goal * qualStandSize()) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    session.entrants.find((r) => r.id === 0).score = match.hits[playerLane()];
    endMatch();
    return;
  }
  if (match.cursor > 0 && match.cursor % (qualStandSize() * 4) === 0 && !match.blockPrepared) {
    clearBoard();
    for (const a of [...arrowPool, ...npcPool]) a.visible = false;
    match.blockPrepared = true;
  }
  if (match.cursor % (qualStandSize() * 4) !== 0) match.blockPrepared = false;
  const r = session.qualGroup[match.cursor % qualStandSize()];
  if (r.id === 0) {
    setLane(playerLane());
    shotIndex = records.length;
    prepShot();
    return;
  }
  const hit = r.qualPlan[row],
    slot = r.slot;
  match.cursor++;
  state = 'process';
  turnClock = 0.16;
  enqueueNPC(
    slot.lane,
    slot.field,
    hit,
    () => {
      r.score += hit ? 1 : 0;
      markBoard(row % 4, slot.lane, hit, layerForField(slot.field));
    },
    layerForField(slot.field),
    row % 4,
    r.skill,
  );
}
function advanceTurn(dt) {
  turnClock -= dt;
  if (turnClock > 0) return;
  if (['izume', 'enkin'].includes(match.phase)) {
    processIndividualFinal();
    return;
  }
  if (cfg.battle === 'individual' && match.phase === 'qualifier') {
    processIndividualQualifier();
    return;
  }
  if (match.cursor >= match.goal * 6) {
    advanceRivals();
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    endMatch();
    return;
  }
  const lane = match.cursor % 6,
    row = Math.floor(match.cursor / 6);
  if (match.cursor > 0 && match.cursor % 24 === 0 && !match.blockPrepared) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    clearBoard();
    for (const a of [...arrowPool, ...npcPool]) a.visible = false;
    npcQueue = [];
    npcFlights = [];
    rollMental();
    setBoardHeading();
    match.blockPrepared = true;
    notify(Math.floor(row / 4) + 1 + '立目 / 次の立。矢を取り替え、呼吸を整える');
    turnClock = 1.4;
    return;
  }
  if (match.cursor % 24 !== 0) match.blockPrepared = false;
  setLane(lane);
  if (controlledLane(lane)) {
    shotIndex = records.length;
    prepShot();
    return;
  }
  const member = liveHomeTeam()?.members[lane],
    hit = member ? cpuAttempt(member) : cpuHit(session.skills[lane]);
  state = 'npc';
  stateAge = 0;
  enqueueNPC(
    lane,
    playerField(),
    hit,
    () => {
      pushEvent(lane, hit, false);
      notify(lane + 1 + '番 ' + POSITIONS[lane] + ' ' + (hit ? '〇' : '×'));
      match.cursor++;
      advanceRivals();
      state = 'process';
      stateAge = 0;
      turnClock = 0.1;
      updateRecords();
    },
    'home',
    row % 4,
    session.skills[lane],
  );
}
function nextShot() {
  if (state !== 'review' || paused) return;
  boardView = false;
  $('nextArrow').hidden = true;
  match.cursor++;
  if (['izume', 'enkin'].includes(match.phase)) match.finalCursor++;
  shotIndex = records.length;
  state = 'process';
  stateAge = 0;
  turnClock = 0.25;
  advanceRivals();
  $('world').focus({ preventScroll: true });
}
function showStandings(title, copy, next) {
  state = 'intermission';
  held = null;
  firstBlend = 0;
  $('roundTitle').textContent = title;
  $('roundCopy').textContent = copy;
  $('roundRows').replaceChildren();
  const rows = session.standings || [];
  for (const r of rows) {
    const li = document.createElement('li');
    li.textContent =
      (r.id === 0 ? '▶ ' : '') +
      (r.rank ? r.rank + '位 ' : '') +
      r.name +
      (session.league
        ? '　' + r.score + '点 / ' + r.hits + '中'
        : r.distance !== undefined
          ? '　' + (r.distance * 100).toFixed(1) + 'cm'
          : '　' + r.score + '中');
    $('roundRows').append(li);
  }
  $('roundDialog').scrollTop = 0;
  $('roundRows').scrollTop = 0;
  $('roundRows').hidden = !rows.length;
  $('roundNext').onclick = () => {
    $('roundDialog').close();
    next();
    $('world').focus({ preventScroll: true });
  };
  if (!$('roundDialog').open) $('roundDialog').showModal();
}
function resolveMatch() {
  session.history.push({ phase: phaseName(), hits: [...match.hits], fired: [...match.fired] });
  if (match.phase === 'normal') {
    session.outcome = '記録会 終了';
    finishRound();
    return;
  }
  if (match.phase === 'qualifier') {
    finishQualifier();
    return;
  }
  if (match.phase === 'qualTie') {
    finishQualTie();
    return;
  }
  if (['league', 'leagueTie'].includes(match.phase)) {
    finishLeagueMatch();
    return;
  }
  if (['team', 'teamTie'].includes(match.phase)) {
    const own = total(match.hits),
      op = match.awayHits;
    session.bracketLog.push(phaseName() + ' 自チーム ' + own + ' — ' + op + ' ' + match.opponent.name);
    if (own === op) {
      const opponent = match.opponent,
        label = match.teamLabel,
        winners = match.roundWinners;
      intermission(
        '同中 — 各自一射の競射',
        own + '対' + op + '。6人が一本ずつ射ち、同中なら決着まで続けます。',
        () => startMatch('teamTie', 1, { ...opponentMatch(opponent, 1), teamLabel: label, roundWinners: winners }),
      );
      return;
    }
    if (own < op) {
      session.outcome = match.teamLabel + ' 敗退';
      session.placementLabel =
        match.teamLabel === '決勝'
          ? '準優勝'
          : match.teamLabel === '準決勝'
            ? 'ベスト4'
            : match.teamLabel === '準々決勝'
              ? 'ベスト8'
              : 'ベスト16';
      offerElimination(() => startWatchedTeamRound([...match.roundWinners, match.opponent]));
      return;
    }
    const winners = [...match.roundWinners, session.homeTeam];
    session.field = winners;
    if (winners.length === 1) {
      session.outcome = '団体戦 優勝';
      finishRound();
      return;
    }
    intermission(match.teamLabel + ' 突破', own + '対' + op + '。次の対戦へ進みます。', startTeamRound);
  }
}
function finishQualifier() {
  if (cfg.battle === 'individual') {
    finishIndividualQualifier();
    return;
  }
  const own = { ...session.homeTeam, score: total(match.hits) };
  session.standings = [own, ...session.rivals].sort((a, b) => b.score - a.score || a.id - b.id);
  const cap = 16,
    cutoff = session.standings[cap - 1].score,
    above = session.standings.filter((r) => r.score > cutoff),
    tied = session.standings.filter((r) => r.score === cutoff),
    slots = cap - above.length;
  session.qualified = above;
  if (tied.length > slots && cfg.battle === 'team') {
    session.qualRace = { teams: tied, slots, round: 1 };
    intermission(
      '予選通過線が同中',
      cutoff + '中で' + tied.length + 'チーム。残り' + slots + '枠を、チーム各自2射（一手競射）で決めます。',
      startQualTie,
    );
    return;
  }
  session.qualified.push(...tied);
  enterFinals();
}
function startQualTie() {
  const race = session.qualRace;
  race.scores = race.teams.filter((r) => r.id !== 0).map((r) => ({ ...r, plan: teamShotPlan(r, 2) }));
  race.scores.forEach((r) => (r.score = total(r.plan.map(Number))));
  if (!race.teams.some((r) => r.id === 0)) {
    resolveQualRace(race.scores);
    return;
  }
  const opponent = race.scores[0];
  startMatch('qualTie', 2, {
    opponent,
    opponentPlan: opponent?.plan,
    opponentScore: opponent?.score || 0,
    teamLabel: '予選 一手競射',
  });
  notify('予選 一手競射 第' + race.round + '回 / 各自2射');
}
function finishQualTie() {
  resolveQualRace([{ ...session.homeTeam, score: total(match.hits) }, ...session.qualRace.scores]);
}
function resolveQualRace(scores) {
  const race = session.qualRace;
  session.bracketLog ??= [];
  session.bracketLog.push(
    '予選一手競射 ' + race.round + '回: ' + scores.map((r) => r.name + ' ' + r.score + '中').join(' / '),
  );
  scores.sort((a, b) => b.score - a.score || a.id - b.id);
  const cut = scores[race.slots - 1].score,
    above = scores.filter((r) => r.score > cut),
    tied = scores.filter((r) => r.score === cut);
  session.qualified.push(...above);
  race.slots -= above.length;
  session.standings = scores;
  if (tied.length > race.slots) {
    race.teams = tied;
    race.round++;
    intermission(
      '通過枠の同中 — 一手競射を続行',
      '残り' + race.slots + '枠を' + tied.length + 'チームで争います。各自2射で、通過数が決まるまで続行します。',
      startQualTie,
    );
  } else {
    session.qualified.push(...tied);
    enterFinals();
  }
}
function bracketSeeds(size) {
  let order = [1, 2];
  while (order.length < size) {
    const sum = order.length * 2 + 1;
    order = order.flatMap((n) => [n, sum - n]);
  }
  return order;
}
function enterFinals() {
  const qualified = session.qualified;
  if (!qualified.some((r) => r.id === 0)) {
    session.outcome = '予選敗退';
    session.placementLabel = '予選敗退';
    offerElimination(() => startWatchedTeamRound(bracketSeeds(16).map((i) => qualified[i - 1])));
    return;
  }
  session.field = qualified;
  intermission(
    '予選通過',
    '64チームから16チームが決定。決勝トーナメントへ。同中なら各自一本ずつ、決着まで続行します。',
    () => {
      session.bracketLog ??= [];
      session.field = bracketSeeds(16).map((i) => qualified[i - 1]);
      startTeamRound();
    },
  );
}
function startLeague() {
  session.bracketLog = [];
  const own = cfg.battle === 'team' ? session.homeTeam : session.entrants.find((r) => r.id === 0);
  session.league = {
    teams: [own, ...session.rivals].map((r) => ({ ...r, wins: 0, losses: 0, draws: 0, hits: 0, score: 0 })),
    round: 0,
    pairs: [],
    logs: [],
  };
  let ring = [...session.league.teams];
  for (let round = 0; round < ring.length - 1; round++) {
    const pairs = [];
    for (let i = 0; i < ring.length / 2; i++) pairs.push([ring[i].id, ring[ring.length - 1 - i].id]);
    session.league.pairs.push(pairs);
    ring = [ring[0], ring.at(-1), ...ring.slice(1, -1)];
  }
  startLeagueRound();
}
function leagueScore(team, arrows) {
  if (cfg.battle === 'team') return cpuTeamScore(team, arrows);
  let n = 0;
  for (let i = 0; i < arrows; i++) n += cpuAttempt(team) ? 1 : 0;
  return n;
}
function recordLeague(a, b, sa, sb) {
  a.hits += sa;
  b.hits += sb;
  if (sa > sb) {
    a.wins++;
    b.losses++;
  } else if (sb > sa) {
    b.wins++;
    a.losses++;
  } else {
    a.draws++;
    b.draws++;
  }
  a.score = a.wins * 2 + a.draws;
  b.score = b.wins * 2 + b.draws;
  session.league.logs.push({ a: a.id, b: b.id, sa, sb });
  session.bracketLog.push(a.name + ' ' + sa + ' — ' + sb + ' ' + b.name);
}
function leagueStandings() {
  return [...session.league.teams].sort((a, b) => b.score - a.score || b.hits - a.hits || a.id - b.id);
}
function startLeagueRound() {
  const l = session.league;
  if (l.round >= l.pairs.length) {
    const standings = leagueStandings(),
      own = standings.find((r) => r.id === 0),
      rank =
        1 + standings.filter((r) => r.score > own.score || (r.score === own.score && r.hits > own.hits)).length;
    session.standings = standings;
    session.outcome =
      'リーグ戦 ' +
      (rank === 1 ? '優勝' : rank + '位') +
      ' / ' +
      own.wins +
      '勝' +
      own.draws +
      '分' +
      own.losses +
      '敗';
    finishRound();
    return;
  }
  let opponent;
  for (const [aid, bid] of l.pairs[l.round]) {
    const a = l.teams.find((r) => r.id === aid),
      b = l.teams.find((r) => r.id === bid);
    if (a.id === 0 || b.id === 0) opponent = a.id === 0 ? b : a;
    else recordLeague(a, b, leagueScore(a, cfg.arrows), leagueScore(b, cfg.arrows));
  }
  startMatch('league', cfg.arrows, {
    ...opponentMatch(opponent, cfg.arrows),
    teamLabel: 'リーグ 第' + (l.round + 1) + '戦',
  });
  notify('総当たりリーグ 第' + (l.round + 1) + '戦 / 対 ' + opponent.name);
}
function finishLeagueMatch() {
  const l = session.league,
    own = l.teams.find((r) => r.id === 0),
    sa = cfg.battle === 'team' ? total(match.hits) : match.hits[playerLane()],
    sb = match.awayHits;
  recordLeague(own, match.opponent, sa, sb);
  l.round++;
  session.standings = leagueStandings();
  intermission(
    'リーグ 第' + l.round + '戦 ' + (sa > sb ? '勝利' : sa < sb ? '敗戦' : '引き分け'),
    sa +
      '対' +
      sb +
      '。勝ち2点・引き分け1点。同勝点は総的中数、そこも同じなら同順位です。　現在 ' +
      own.score +
      '点 / ' +
      own.hits +
      '中',
    startLeagueRound,
  );
}
function teamShotPlan(team, arrows) {
  const members = team.members || Array.from({ length: 6 }, () => ({ skill: team.skill }));
  return Array.from({ length: arrows * 6 }, (_, i) => cpuAttempt(members[i % 6]));
}
function opponentMatch(team, arrows) {
  const plan =
    cfg.battle === 'team' ? teamShotPlan(team, arrows) : Array.from({ length: arrows }, () => cpuAttempt(team));
  return { opponent: team, opponentPlan: plan, opponentScore: total(plan.map(Number)) };
}
function cpuTeamScore(team, arrows) {
  return total(teamShotPlan(team, arrows).map(Number));
}
function cpuTeamWinner(a, b) {
  if (!a) return b;
  if (!b) return a;
  let sa = cpuTeamScore(a, 4),
    sb = cpuTeamScore(b, 4);
  while (sa === sb) {
    sa = cpuTeamScore(a, 1);
    sb = cpuTeamScore(b, 1);
  }
  session.bracketLog.push(a.name + ' ' + sa + ' — ' + sb + ' ' + b.name);
  return sa > sb ? a : b;
}
function startTeamRound() {
  const field = session.field,
    label =
      field.length <= 2 ? '決勝' : field.length <= 4 ? '準決勝' : field.length <= 8 ? '準々決勝' : '決勝一回戦',
    winners = [];
  let opponent = null;
  for (let i = 0; i < field.length; i += 2) {
    const a = field[i],
      b = field[i + 1];
    if (a?.id === 0 || b?.id === 0) opponent = a?.id === 0 ? b : a;
    else {
      const w = cpuTeamWinner(a, b);
      if (w) winners.push(w);
    }
  }
  if (!opponent) {
    winners.push(session.homeTeam);
    session.field = winners;
    if (winners.length === 1) {
      session.outcome = '団体戦 優勝';
      finishRound();
    } else intermission(label + ' 不戦勝', '次の対戦へ進みます。', startTeamRound);
    return;
  }
  startMatch('team', 4, { ...opponentMatch(opponent, 4), teamLabel: label, roundWinners: winners });
  notify(label + ' / 自チーム 対 ' + opponent.name);
}
function finishIndividualQualifier() {
  const own = session.entrants.find((r) => r.id === 0);
  own.score = match.hits[playerLane()];
  session.standings = [...session.entrants].sort((a, b) => b.score - a.score || a.number - b.number);
  session.qualified = session.entrants.filter((r) => r.score === cfg.arrows).sort((a, b) => a.number - b.number);
  session.finalists = session.qualified.map((r) => ({ ...r, finalHits: 0 }));
  session.eliminated = [];
  session.survivors = [...session.finalists];
  session.survivalHistory = [];
  if (!session.finalists.length) {
    session.outcome = '予選終了 / 決勝進出者なし';
    finishRound();
    return;
  }
  if (own.score < cfg.arrows) {
    session.outcome = '個人予選敗退 / ' + cfg.arrows + '射皆中に届かず';
    session.ownEliminated = true;
    offerElimination(() => startIzume(1));
    return;
  }
  session.standings = session.finalists;
  intermission(
    '個人予選 皆中通過',
    '120人中' + session.finalists.length + '人が全射的中。決勝は一人一本ずつ、全員失中の場合だけ全員続行します。',
    () => startIzume(1),
  );
}
function finalParticipants() {
  return match?.phase === 'qualifier'
    ? session?.qualGroup || []
    : match?.phase === 'enkin'
      ? match.visiblePeople || []
      : session?.survivors || [];
}
function packedRoster(candidates) {
  const ordered = [...candidates].sort((a, b) => a.number - b.number);
  if (cfg.mode === 'arena' && (ordered.length <= 12 || session?.arenaSecondOnly)) {
    if (session) session.arenaSecondOnly = true;
    return ordered.map((r, i) => ({ ...r, slot: { lane: i % 6, field: 1, block: Math.floor(i / 6) } }));
  }
  const span = qualStandSize();
  return ordered.map((r, i) => ({
    ...r,
    slot: { lane: i % 6, field: Math.floor((i % span) / 6), block: Math.floor(i / span) },
  }));
}
function assignFinalSlots(candidates) {
  const roster = packedRoster(candidates);
  session.roundSlots = new Map(roster.map((r) => [r.id, r.slot]));
  const own = roster.find((r) => r.id === 0);
  if (own) session.placement = { ...own.slot, number: own.number };
  return roster;
}
function renderSlotX(id, slot) {
  const move = session?.formationMoves?.get(id),
    to = laneX(slot.lane, slot.field);
  return move ? lerp(move.from, to, smooth((clock - move.started) / 0.85)) : to;
}
function renderPlayerX() {
  return session?.finalSlots?.has(0) ? renderSlotX(0, session.finalSlots.get(0)) : laneX(activeLane);
}
function showIndividualBlock(block) {
  const roster = match.roundRoster,
    visible = match.phase === 'enkin' ? [roster[match.finalCursor]] : roster.filter((r) => r.slot.block === block);
  session.finalSlots = new Map(visible.map((r) => [r.id, r.slot]));
  match.visiblePeople = visible;
  match.shownBlock = block;
  boardBatchDirty = true;
  clearBoard();
  if (match.phase !== 'enkin') for (const a of [...arrowPool, ...npcPool]) a.visible = false;
  for (const r of visible) {
    const old = session.previousSlots?.get(r.id);
    if (old) session.formationMoves.set(r.id, { from: laneX(old.lane, old.field), started: clock });
  }
  setBoardHeading();
  refreshTargets();
  updateBoard(0);
}
function startIzume(n) {
  if (session.survivors.length === 1) {
    finishChampion(session.survivors[0]);
    return;
  }
  session.previousSlots = new Map(session.roundSlots || []);
  const roster = assignFinalSlots(session.survivors);
  startMatch('izume', 1, {
    izume: n,
    roundRoster: roster,
    roundResults: new Map(),
    finalCursor: 0,
    shownBlock: -1,
  });
  showIndividualBlock(0);
  setLane(playerLane());
  notify('射詰 ' + n + '本目 / ' + roster.length + '人。大前側へ前詰め。');
  if (n === (cfg.izumeSmallAt || 5))
    popup('八寸的へ', 'ここから直径24cm。各自一本ずつ続行。', '個人決勝 射詰め ' + n + '本目');
}
function processIndividualFinal() {
  if (match.finalCursor >= match.roundRoster.length) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    if (match.phase === 'enkin') resolveEnkin();
    else resolveIzume();
    return;
  }
  const r = match.roundRoster[match.finalCursor],
    slot = r.slot,
    needsPage = match.phase === 'enkin' ? match.visiblePeople?.[0]?.id !== r.id : match.shownBlock !== slot.block;
  if (needsPage) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    showIndividualBlock(slot.block);
    turnClock = 0.55;
    return;
  }
  if (r.id === 0 && !spectator.active) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    session.placement = { ...slot, number: r.number };
    setLane(slot.lane);
    shotIndex = records.length;
    prepShot();
    return;
  }
  const hit = cpuAttempt(r);
  match.finalCursor++;
  match.cursor++;
  state = 'process';
  turnClock = match.phase === 'enkin' ? 0.12 : 0.16;
  enqueueNPC(
    slot.lane,
    slot.field,
    hit,
    (_, impact, shot) => {
      const k = shot.drag,
        t = -Math.log(1 - ((-28 - shot.origin.z) * k) / shot.vz) / k,
        p = flightAt(shot, t),
        distance = Math.hypot(p.x - laneX(slot.lane, slot.field), p.y - 0.27),
        actualHit = match.phase === 'enkin' ? distance <= TARGETS.line.radius : hit;
      match.roundResults.set(r.id, { ...r, hit: actualHit, distance });
      markBoard(0, slot.lane, actualHit, layerForField(slot.field));
      notify(
        r.name +
          (match.phase === 'enkin'
            ? ' 線的 ' + (distance * 100).toFixed(1) + 'cm'
            : actualHit
              ? ' 〇 的中'
              : ' × 失中'),
      );
    },
    layerForField(slot.field),
    0,
    r.skill,
  );
  if (match.phase === 'enkin') turnClock = 0.12;
}
function beginDepartures(losers) {
  session.departures ??= [];
  for (const r of losers) {
    const slot = session.finalSlots?.get(r.id);
    if (slot) session.departures.push({ ...slot, id: r.id, started: clock });
  }
}
function scoreIzume() {
  if (match.roundResults.size !== match.roundRoster.length)
    throw Error('射詰めは全員の一本を確認してから判定します');
  const before = [...session.survivors],
    survived = before
      .filter((r) => match.roundResults.get(r.id)?.hit)
      .map((r) => ({ ...r, finalHits: r.finalHits + 1 }));
  session.bracketLog ??= [];
  session.survivalHistory.push({
    arrow: match.izume,
    before: before.length,
    after: survived.length || before.length,
    allMiss: survived.length === 0,
    results: [...match.roundResults.values()],
  });
  if (!survived.length) {
    session.standings = before;
    session.bracketLog.push('射詰 ' + match.izume + '本目 全員失中 — 全員続行');
    intermission('全員失中 — 全員でもう一本', before.length + '人全員が続行します。次も各自一本ずつ。', () =>
      startIzume(match.izume + 1),
    );
    return;
  }
  const ids = new Set(survived.map((r) => r.id)),
    losers = before.filter((r) => !ids.has(r.id));
  session.eliminated.push(...losers.map((r) => ({ ...r, eliminatedAt: match.izume })));
  beginDepartures(losers);
  session.survivors = survived.sort((a, b) => a.number - b.number);
  session.standings = session.survivors;
  session.bracketLog.push('射詰 ' + match.izume + '本目 ' + before.length + '人 → ' + survived.length + '人');
  if (survived.length === 1) {
    finishChampion(survived[0]);
    return;
  }
  intermission(
    '射詰 ' + match.izume + '本目 — 残り' + survived.length + '人',
    '失中した射手はここで脱落。次の一本の前に、通過番号順で前射場の大前から前詰めします。' +
      (before.some((r) => r.id === 0) && !ids.has(0)
        ? 'あなたの順位は勝ち残り射数を優先し、同じ射で脱落した人がいる場合だけ線的の遠近競射で決めます。'
        : ''),
    () => startIzume(match.izume + 1),
  );
}
function finishChampion(champion) {
  session.champion = champion;
  session.bracketLog ??= [];
  session.bracketLog.push('個人優勝 ' + champion.name);
  const sorted = [...session.eliminated].sort((a, b) => b.eliminatedAt - a.eliminatedAt || a.number - b.number),
    groups = [];
  for (const r of sorted) {
    const g = groups.at(-1);
    if (g && g[0].eliminatedAt === r.eliminatedAt) g.push(r);
    else groups.push([r]);
  }
  session.enkinGroups = groups;
  intermission(
    '個人優勝 — ' + champion.name,
    '2〜8位は射詰めで後の射まで勝ち残った順。同じ一本で脱落した同順位グループだけが、同一射場1番の共通の線的で遠近競射を行います。',
    proceedPlacements,
  );
}
function proceedPlacements() {
  let offset = 0,
    index = -1;
  for (let i = 0; i < session.enkinGroups.length; i++) {
    const g = session.enkinGroups[i];
    if (offset < 7 && g.length > 1) {
      index = i;
      break;
    }
    offset += g.length;
  }
  if (index < 0) {
    finishIndividualRanks();
    return;
  }
  const candidates = session.enkinGroups[index],
    label =
      candidates[0].distance === undefined
        ? '同じ射で脱落した' + candidates.length + '人'
        : '同距離の' + candidates.length + '人';
  intermission(
    '同順位グループの線的・遠近競射',
    label +
      'が、同一射場1番の同じ線的へ順番に一本ずつ射ちます。的中者を優先し、的心に近い順。同距離は再競射します。',
    () => startEnkin(candidates, index),
  );
}
function startEnkin(candidates, groupIndex) {
  const roster = [...candidates]
    .sort((a, b) => a.number - b.number)
    .map((r) => ({ ...r, slot: { lane: 0, field: sharedTargetField(), block: 0 } }));
  session.previousSlots = new Map(session.roundSlots || []);
  session.placement = { lane: 0, field: sharedTargetField(), block: 0, number: session.initialPlacement.number };
  startMatch('enkin', 1, {
    candidates,
    groupIndex,
    roundRoster: roster,
    roundResults: new Map(),
    finalCursor: 0,
    shownBlock: -1,
  });
  showIndividualBlock(0);
  setLane(0);
  notify('遠近競射 / 共通の線的・1番的 / 各自一本');
}
function distanceGroups(results) {
  const sorted = [...results].sort((a, b) => Number(b.hit) - Number(a.hit) || a.distance - b.distance),
    groups = [];
  for (const r of sorted) {
    const g = groups.at(-1);
    if (g && g[0].hit === r.hit && Math.abs(g[0].distance - r.distance) < 0.0005) g.push(r);
    else groups.push([r]);
  }
  return groups;
}
function resolveEnkin() {
  if (match.roundResults.size !== match.roundRoster.length) throw Error('線的の一本が未完了');
  const groups = distanceGroups([...match.roundResults.values()]);
  session.enkinGroups.splice(match.groupIndex, 1, ...groups);
  proceedPlacements();
}
function finishIndividualRanks() {
  const places = [
    { ...session.champion, rank: 1 },
    ...(session.enkinGroups || []).flat().map((r, i) => ({ ...r, rank: i + 2 })),
  ];
  session.individualRanks = places.slice(0, 8);
  session.standings = session.individualRanks.map((r) => ({ ...r, score: r.score || 0 }));
  const self = places.find((r) => r.id === 0);
  session.outcome = '個人戦 ' + (self?.rank === 1 ? '優勝' : self?.rank <= 8 ? self.rank + '位' : '8位圏外');
  (session.bracketLog ??= []).push(
    '最終順位 ' +
      session.individualRanks
        .map(
          (r) =>
            r.rank +
            '位 ' +
            r.name +
            (r.rank > 1
              ? ' 第' +
                r.eliminatedAt +
                '射' +
                (r.distance !== undefined ? ' / ' + (r.distance * 100).toFixed(1) + 'cm' : '')
              : ''),
        )
        .join(' / '),
  );
  finishRound();
}
function renderFinalStandings() {
  const rows = session.individualRanks || [];
  $('finalStandings').hidden = !rows.length;
  const host = $('finalRankRows');
  host.replaceChildren();
  for (const r of rows) {
    const tr = document.createElement('tr'),
      detail =
        r.rank === 1
          ? '射詰め優勝'
          : '第' +
            r.eliminatedAt +
            '射で脱落' +
            (r.distance !== undefined
              ? ' / 線的 ' + (r.hit ? '的中 ' : '失中 ') + (r.distance * 100).toFixed(1) + 'cm'
              : ' / 単独順位');
    for (const text of [r.rank + '位', r.name, detail]) {
      const td = document.createElement('td');
      td.textContent = text;
      tr.append(td);
    }
    host.append(tr);
  }
}
// Long all-player leagues can contain thousands of shots. Keep only a
// single score sheet in the DOM, retaining every shot in the session.
const PAGE_SIZE = 24;
let pageStart = 0;
function renderLedger(start) {
  const end = Math.min(records.length, start + PAGE_SIZE);
  pageStart = start;
  $('ledger').hidden = records.length <= PAGE_SIZE;
  $('priorPage').disabled = start === 0;
  $('laterPage').disabled = end >= records.length;
  put('pageRange', start + 1 + '〜' + end + '射 / 全' + records.length + '射');
  const host = $('resultRows');
  host.replaceChildren();
  for (const r of records.slice(start, end)) {
    const tr = document.createElement('tr');
    for (const val of [
      (r.phase === 'league' ? '第' + r.matchId + '戦　' : '') +
        (r.personName || playerIdentity().name) +
        ' / ' +
        (r.phase === 'enkin'
          ? '遠近'
          : r.phase === 'izume'
            ? '詰' + r.izume + '本目'
            : r.tachi + '立' + (r.row + 1) + '射') +
        ' / ' +
        (r.lane + 1) +
        '番 ' +
        (r.hit ? '○' : '×'),
      r.kai.toFixed(1) + '秒',
      Math.round(r.charge) + '%',
      r.impactZ > -27.95
        ? '手前 ' + (28 + r.impactZ).toFixed(1) + 'm'
        : r.target === 'fan'
          ? '扇'
          : (r.error * 100).toFixed(1) + 'cm',
      r.points + 'pt',
    ]) {
      const td = document.createElement('td');
      td.textContent = val;
      tr.append(td);
    }
    tr.className = r.hit ? 'hit' : 'miss';
    host.append(tr);
  }
}
$('priorPage').onclick = () => renderLedger(Math.max(0, pageStart - PAGE_SIZE));
$('laterPage').onclick = () => {
  if (pageStart + PAGE_SIZE < records.length) renderLedger(pageStart + PAGE_SIZE);
};
function recordResults() {
  session.finished = true;
  state = 'result';
  $('result').scrollTop = 0;
  $('resultRows').closest('table').hidden = !records.length;
  $('notice').classList.remove('show');
  $('popup').classList.remove('show');
  $('resultAim').hidden = !records.length;
  if (records.length) {
    const best = records.reduce(
      (top, r) => (r.impactZ <= -27.95 && (!top || r.error < top.error) ? r : top),
      null,
    );
    put(
      'resultAim',
      best
        ? '的心まで最短 ' +
            (best.error * 100).toFixed(1) +
            ' cm　・　的中率 ' +
            Math.round((records.filter((v) => v.hit).length / records.length) * 100) +
            ' %'
        : '矢が的の手前に落ちました。充実を待ってから離してみましょう。',
    );
  }
  stateAge = 0;
  $('roundDialog').close();
  $('hud').hidden = true;
  $('result').hidden = false;
  $('pauseButton').hidden = true;
  $('boardButton').hidden = true;
  // Coaches have no manual records. Use the selected squad's completed
  // shots for the result slip, share, and the existing coach-only best key.
  const players = cfg.coach ? session.coachRoster.map(statusFor) : [];
  const hits = cfg.coach ? total(players.map((m) => m.hits)) : records.filter((r) => r.hit).length,
    shots = cfg.coach ? total(players.map((m) => m.shots)) : records.length,
    points = records.reduce((n, r) => n + r.points, 0),
    perfect = records.filter((r) => r.perfect).length;
  $('resultTitle').textContent = session.outcome;
  renderFinalStandings();
  $('resultStage').textContent =
    STAGES[cfg.mode].name +
    (session.initialPlacement
      ? ' / 出場' +
        session.initialPlacement.number +
        '番・第' +
        (session.initialPlacement.block + 1) +
        '立 ' +
        fieldLabel(session.initialPlacement.field) +
        (session.initialPlacement.lane + 1) +
        '番的'
      : '') +
    ' / ' +
    (cfg.battle === 'team' ? '6人団体' : '個人') +
    ' / ' +
    (cfg.control === 'all' && cfg.battle === 'team' ? '全員操作' : '自分のみ') +
    ' / ' +
    cfg.weight +
    'kg ' +
    BOWS[cfg.bow].name +
    ' / ' +
    ARROWS[cfg.arrow].name;
  $('resultHits').textContent = hits + ' / ' + shots;
  if (cfg.coach) $('resultStage').textContent = STAGES[cfg.mode].name + ' / 監督モード / ' + cfg.college + '大学';
  $('resultHits').nextElementSibling.textContent = cfg.coach ? 'チームの的中 / 行射数' : '的中 / 操作した射';
  $('resultPoints').parentNode.hidden = $('resultQuality').parentNode.hidden = cfg.coach;
  $('resultPoints').textContent = points;
  $('resultQuality').textContent = perfect + '射';
  window.asobiShare?.mount($('resultStage'), 'kyudo', [
    session.outcome,
    hits + '/' + shots + '中',
    cfg.coach ? cfg.college + '大学 / 監督モード' : points + ' pt',
  ]);
  renderLedger(0);
  $('competitionLog').textContent =
    (session.league
      ? leagueStandings()
          .map(
            (r) =>
              r.name +
              ' ' +
              r.score +
              '点（' +
              r.wins +
              '勝' +
              r.draws +
              '分' +
              r.losses +
              '敗 / ' +
              r.hits +
              '中）',
          )
          .join(' ／ ') + ' — 対戦結果：'
      : '') + (session.bracketLog || []).join(' ／ ');
  try {
    const key = bestKey(),
      old = JSON.parse(localStorage.getItem(key) || 'null');
    if (shots > 0 && (!old?.total || hits > old.hits || (hits === old.hits && points > old.points)))
      localStorage.setItem(key, JSON.stringify({ hits, total: shots, points, date: new Date().toISOString() }));
  } catch {}
  window.asobiPlayer?.record?.('kyudo', 'clear');
  audio.win();
  updateBest();
}
function bestKey() {
  return (
    'asobiroom-kyudo-best-v7-' +
    [
      cfg.mode,
      cfg.battle,
      cfg.control,
      cfg.format,
      cfg.arrows,
      cfg.target,
      cfg.strength,
      cfg.tsunomi,
      cfg.field,
      cfg.izumeSmallAt,
    ].join('-')
  );
}
function resetRange() {
  letGo();
  audio.pause(false);
  restartClock();
  resetImpactHistory();
  impactReview = null;
  gameSerial++;
  npcQueue = [];
  npcFlights = [];
  for (const a of npcPool) a.visible = false;
  state = 'menu';
  stateAge = 0;
  paused = false;
  held = null;
  flight = null;
  records = [];
  session = null;
  match = null;
  shotIndex = 0;
  firstBlend = 0;
  mustRehold = false;
  boardView = false;
  for (const a of arrowPool) a.visible = false;
  clearBoard();
  setLane(playerLane());
  refreshTargets();
  $('pauseDialog').close();
  $('roundDialog').close();
  $('menu').hidden = false;
  $('notice').classList.remove('show');
  $('hud').hidden = true;
  $('result').hidden = true;
  $('pauseButton').hidden = true;
  $('boardButton').hidden = true;
  $('popup').classList.remove('show');
  $('custom').hidden = true;
  $('inspector').hidden = true;
  custom = false;
  updateBest();
}
function updateBest() {
  let best;
  try {
    best = JSON.parse(localStorage.getItem(bestKey()) || 'null');
  } catch {}
  $('bestText').textContent = best?.total ? best.hits + ' / ' + best.total : '—';
}
function updateModeUI() {
  document
    .querySelectorAll('[data-mode]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === cfg.mode)));
  $('stageName').textContent =
    STAGES[cfg.mode].name +
    ' / ' +
    STAGES[cfg.mode].mode +
    (cfg.mode === 'arena' ? ' / 4射場・24的' : ' / 前後2射場');
  updateBest();
}
const PHASE_INFO = {
  prep: ['足踏み', 'ASHIBUMI', '足を開き、体の軸を整える。'],
  breathe: ['弓構え', 'YUGAMAE', '環が重なる時に長押し。'],
  uchi: ['打起し', 'UCHIOKOSHI', '押したまま。両拳を、静かに上げる。'],
  hiki: ['引分け', 'HIKIWAKE', '押したままドラッグ。的へ狙いを整える。'],
  kai: ['会', 'KAI', '籐の右縁を的に重ねる。'],
  flight: ['離れ', 'HANARE', '弦を離し、矢所を見届ける。'],
  aftermath: ['残心', 'ZANSHIN', '姿勢を残して、一射を振り返る。'],
  npc: ['他射手の離れ', 'HANARE', '弦音、矢の軌道、矢所を見届ける。'],
  process: ['立順', 'TACHI', '射手が順に行射します。看的板で結果を見届ける。'],
  intermission: ['次の立へ', 'TACHI', '記録を確認し、次の勝負へ。'],
  review: ['残心', 'ZANSHIN', '自分のペースで、次の一射へ。'],
};
let transition = '',
  previousStep = -1,
  matchKey = '',
  hintAt = -1;
function put(id, text) {
  const item = typeof id === 'string' ? $(id) : id;
  if (item && item.textContent !== String(text)) item.textContent = String(text);
}
function transitionTo(phase) {
  transition = phase;
  $('stage').dataset.phase = phase;
  $('stage').classList.toggle('aiming', ['uchi', 'hiki', 'kai'].includes(phase));
  $('hold').hidden = !['breathe', 'uchi', 'hiki', 'kai'].includes(phase);
  $('boardButton').disabled = ['uchi', 'hiki', 'kai', 'flight', 'aftermath'].includes(phase);
  if (phase === 'breathe' || phase === 'uchi') $('conditions').open = false;
  if (phase === 'review' || phase === 'result') {
    const v = records.at(-1);
    if (v) {
      const dx = v.impactX,
        dy = v.impactY;
      const distance =
        v.impactZ > -27.95
          ? '手前 ' + (28 + v.impactZ).toFixed(1) + ' m'
          : Math.hypot(dx, dy) < 0.005
            ? '的心'
            : (dx < 0 ? '左 ' : '右 ') +
              (Math.abs(dx) * 100).toFixed(1) +
              '　' +
              (dy < 0 ? '下 ' : '上 ') +
              (Math.abs(dy) * 100).toFixed(1) +
              ' cm';
      put('reviewAim', distance);
    }
  }
  if (phase === 'prep' || phase === 'process') {
    $('popup').classList.remove('show');
    $('stage').classList.remove('full');
    put('reviewAim', '');
  }
}
function showStep(index, info) {
  if (index === previousStep && $('phaseName').textContent === info[0]) return;
  previousStep = index;
  put('phaseName', info[0]);
  put('phaseEnglish', info[1]);
  [...$('steps').children].forEach((el, i) => {
    el.classList.toggle('active', i === index);
    el.classList.toggle('past', i < index);
  });
}
function renderHUD() {
  if ($('hud').hidden || !match) return;
  const isWatch = spectator.active;
  if (isWatch) {
    renderSpectator();
    return;
  }
  const first = state === 'hiki' && stateAge < TEMPO.daisan,
    second = state === 'prep' && stateAge >= TEMPO.prep / 2;
  const info = first
    ? ['大三', 'DAISAN', '馬手を額の斜め上へ。押したまま待つ。']
    : second
      ? ['胴造り', 'DOZUKURI', '重心を整え、呼吸を落ち着ける。']
      : PHASE_INFO[state] || PHASE_INFO.prep;
  const index =
    state === 'prep'
      ? second
        ? 1
        : 0
      : { breathe: 2, uchi: 3, hiki: 4, kai: 5, flight: 6, aftermath: 7, review: 7 }[state];
  showStep(index, info);
  const ready = state === 'kai' && kai >= 3 && kai <= 9 && charge >= 99.5;
  $('stage').classList.toggle('full', ready);
  if ($('boardButton').getAttribute('aria-pressed') !== String(boardView))
    $('boardButton').setAttribute('aria-pressed', String(boardView));
  put(
    'instruction',
    mustRehold
      ? 'もう一度押し続けて会を再開'
      : state === 'kai' && kai < 3 && minds[activeLane].anxiety > 0.4
        ? '焦らず呼吸を保つ。'
        : state === 'kai' && kai >= 12
          ? 'もたれ。次の一射は短めに。'
          : state === 'kai' && kai > 10
            ? '疲れが出ています。静かに離そう。'
            : state === 'review'
              ? records.at(-1)?.label
              : info[2],
  );
  const breath = state === 'breathe',
    charging = ['kai', 'hiki'].includes(state);
  if ($('breathRing').hidden === breath) $('breathRing').hidden = !breath;
  if ($('chargePanel').hidden === charging) $('chargePanel').hidden = !charging;
  if (charging) {
    const c = clamp(charge, 0, 100);
    put('chargeValue', Math.floor(c + 0.00001));
    $('chargeBar').style.transform = 'scaleX(' + (c / 100).toFixed(4) + ')';
    $('chargeBar').parentElement.classList.toggle('tired', kai >= 12);
    put('kaiTime', kai.toFixed(1) + '秒');
    const type = kai >= 12 ? 'late' : kai >= 3 && kai <= 9 ? 'ideal' : '';
    if ($('kaiTime').className !== type) $('kaiTime').className = type;
    put(
      'clockNote',
      kai >= 12
        ? 'もたれで充実が低下'
        : ready
          ? '会心の間　静かに離す'
          : kai > 9
            ? '会心の間は9秒まで'
            : '会 3〜9秒 ＋ 充実最大で会心',
    );
  }
  const can = breath || charging || state === 'uchi';
  if ($('hold').disabled === can) $('hold').disabled = !can;
  put('holdLabel', mustRehold ? '押して再開' : breath ? '長押し' : state === 'kai' ? '離して射る' : 'そのまま');
  put(
    'holdNote',
    state === 'kai' ? 'ドラッグで調整' : breath ? '環を合わせる' : charging ? 'ドラッグで狙う' : '押し続ける',
  );
  $('hold').classList.toggle('held', !!held);
  if (breath) {
    const val = Math.cos(((stateAge * Math.PI * 2) / 2.6) * mentalState().breath);
    $('movingRing').setAttribute('r', (31 + 19 * val).toFixed(2));
    $('breathRing').classList.toggle('aligned', Math.abs(val) < 0.15);
  }
  if (clock >= hintAt) {
    hintAt = clock + 0.09;
    put('windSpeed', Math.abs(wind).toFixed(1));
    put('windArrow', wind < 0 ? '←' : '→');
    put('gearTag', cfg.weight + 'kg ' + BOWS[cfg.bow].name + ' / ' + ARROWS[cfg.arrow].name);
    put('mentalInfo', mentalState().label);
    const key = [match.id, match.cursor, match.opponentCursor, activeLane, state].join('/');
    if (key !== matchKey) {
      matchKey = key;
      renderMatchInfo();
    }
  }
  $('phaseTrack').style.transform =
    'scaleX(' +
    clamp(
      (state === 'uchi' ? stateAge : state === 'hiki' ? TEMPO.uchi + stateAge : charging ? 4 : 0) / 4,
      0,
      1,
    ).toFixed(3) +
    ')';
}
for (const b of document.querySelectorAll('[data-inspect]'))
  b.onclick = () => {
    inspector = b.dataset.inspect;
    customYaw = inspector === 'uniform' ? 0.58 : 0;
    for (const tab of document.querySelectorAll('[data-inspect]'))
      tab.setAttribute('aria-pressed', String(b === tab));
    redraw();
  };
function setSound() {
  put('sound', audio.enabled ? '音 ON' : '音 OFF');
  $('sound').setAttribute('aria-pressed', String(audio.enabled));
}
$('closeDrawer').onclick = closeCustom;

function refreshEquipmentUI() {
  if (!bow) return;
  redraw();
  $('patchColor').value = collegePatch(cfg.college);
  $('collegeLetter').value = cfg.college;
  $('uniformEnabled').checked = cfg.customUniform;
  for (const k of ['uniformTop', 'uniformHakama', 'uniformInner']) $(k).value = cfg[k];
  $('torque').value = String(cfg.torque);
  $('identityNote').textContent = playerIdentity().name + ' / ワッペン ' + collegePatch(cfg.college);
  $('torqueValue').textContent = Math.round(cfg.torque * 100) + '%';
  const stats = equipmentStats(cfg);
  $('drawWeight').value = String(cfg.weight);
  $('bowMaterial').value = cfg.bow;
  $('finish').value = cfg.finish;
  $('arrowMaterial').value = cfg.arrow;
  $('tsunomi').value = cfg.tsunomi;
  for (const [key, data] of Object.entries({ feather: FEATHERS, thread: THREADS, grip: GRIPS })) {
    $(key + 'Label').textContent = data[cfg[key]].name;
    $(key + 'Choices')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === cfg[key])));
  }
  $('speedStat').textContent = stats.speed.toFixed(1) + ' m/s';
  $('stabilityStat').textContent = Math.round(100 / stats.sway) + '%';
  $('speedStatBar').style.setProperty('--amount', clamp((stats.speed / 80) * 100, 0, 100) + '%');
  $('stabilityStatBar').style.setProperty('--amount', clamp(100 / stats.sway, 0, 100) + '%');
  $('equipmentNote').textContent =
    (cfg.bow === 'bamboo'
      ? '竹弓：射品＋35pt。澄んだ倍音、強い矢勢。会の揺れが大きめ。'
      : cfg.bow === 'carbon'
        ? 'カーボン弓：高い反発で初速アップ。会はグラスより少しシビア。'
        : 'グラス弓：会の揺れが少なく、最初の一立にも。') +
    (cfg.arrow === 'bamboo'
      ? ' 竹矢は風の影響を抑え、重い的中音に。'
      : cfg.arrow === 'carbon'
        ? ' カーボン矢は軽く、速い矢飛び。横風には注意。'
        : ' ジュラルミン矢は標準バランス。');
}
function fillSwatches() {
  for (const [key, data] of Object.entries({ feather: FEATHERS, thread: THREADS, grip: GRIPS })) {
    const host = $(key + 'Choices');
    for (const [value, item] of Object.entries(data)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = item.color;
      if (value === 'hawk')
        b.style.background = 'repeating-linear-gradient(110deg,#b39c73 0 7px,#4e4638 7px 10px)';
      if (value === 'eagle')
        b.style.background = 'repeating-linear-gradient(110deg,#403e37 0 8px,#8d8772 8px 10px)';
      b.dataset.value = value;
      b.title = item.name;
      b.setAttribute('aria-label', item.name);
      b.setAttribute('aria-pressed', String(cfg[key] === value));
      b.onclick = () => {
        cfg[key] = value;
        persist();
        applyEquipment();
      };
      host.append(b);
    }
  }
}
function openCustom() {
  if (state !== 'menu') return;
  custom = true;
  customYaw = inspector === 'uniform' ? 0.58 : 0;
  $('custom').hidden = false;
  $('inspector').hidden = false;
  measure();
  $('custom').scrollTop = 0;
  $('menu').hidden = true;
  refreshEquipmentUI();
  $('closeDrawer').focus({ preventScroll: true });
}
function closeCustom() {
  letGo();
  custom = false;
  $('custom').hidden = true;
  $('inspector').hidden = true;
  $('menu').hidden = false;
  persist();
  measure();
  redraw();
  $('customOpen').focus({ preventScroll: true });
}
const arrows = new Map();
function atInput(e) {
  if (!paused && !mustRehold && !contextLost && session && !session.finished) syncTime(playClock.stamp?.(e.timeStamp) ?? e.timeStamp);
}
function letGo() {
  const pointer = held?.id;
  held = null;
  arrows.clear();
  if (typeof pointer === 'number') {
    for (const el of [$('world'), $('hold')]) if (el.hasPointerCapture(pointer)) el.releasePointerCapture(pointer);
  }
  $('hold').classList.remove('held');
}
function setPaused(reason = 'button') {
  if (paused || ['menu', 'result', 'intermission', 'eliminated', 'order'].includes(state)) return;
  paused = true;
  mustRehold = ['uchi', 'hiki', 'kai'].includes(state);
  letGo();
  put(
    'pauseCopy',
    mustRehold
      ? '会の時間を止めました。再開したら、もう一度押し続けてください。'
      : '時間・会・風の変化は止まっています。',
  );
  audio.pause(true);
  if (!$('pauseDialog').open) $('pauseDialog').showModal();
}
function resume() {
  if (!paused || contextLost) return;
  paused = false;
  restartClock();
  audio.init();
  audio.pause(false);
  $('pauseDialog').close();
  $('world').focus({ preventScroll: true });
  renderHUD();
  redraw();
}
function take(id, x = 0, y = 0) {
  if (held || paused || contextLost) return false;
  if (mustRehold && ['uchi', 'hiki', 'kai'].includes(state)) {
    held = { id, x, y };
    mustRehold = false;
    restartClock();
    redraw();
    renderHUD();
    return true;
  }
  return beginHold(id, x, y);
}
function pointerDown(e) {
  if (e.button !== 0 || e.isPrimary === false || held) return;
  e.preventDefault();
  if (custom) {
    if (e.currentTarget !== $('world')) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, preview: true };
  } else {
    atInput(e);
    if (!take(e.pointerId, e.clientX, e.clientY)) return;
  }
  if (e.currentTarget.setPointerCapture)
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  renderHUD();
  redraw();
}
function moveAim(dx, dy, gain, speed) {
  aim.x = clamp(aim.x + dx * gain, -0.1, 0.1);
  aim.y = clamp(aim.y - dy * gain, -0.12, 0.1);
  aimSpeed = speed;
}
function pointerMove(e) {
  if (!held || held.id !== e.pointerId || paused) return;
  const dx = e.clientX - held.x,
    dy = e.clientY - held.y;
  if (!dx && !dy) return;
  held.x = e.clientX;
  held.y = e.clientY;
  if (held.preview) {
    customYaw += dx * 0.012;
    redraw();
    return;
  }
  atInput(e);
  if (!['uchi', 'hiki', 'kai'].includes(state)) return;
  const gain = (1.35 * 0.06) / Math.max(300, viewport.w);
  moveAim(dx, dy, gain, Math.min(5, Math.hypot(dx, dy) * gain * 1200));
}
function nudge(code) {
  moveAim(
    Number(code === 'ArrowRight') - Number(code === 'ArrowLeft'),
    Number(code === 'ArrowDown') - Number(code === 'ArrowUp'),
    0.0004,
    0.5,
  );
}
function repeatKeys() {
  for (const [code, t] of arrows)
    if (clock >= t) {
      nudge(code);
      arrows.set(code, clock + 1 / 30);
    }
}
function bindSurface(el) {
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('selectstart', (e) => e.preventDefault());
  el.addEventListener('pointerdown', pointerDown);
  el.addEventListener('lostpointercapture', (e) => {
    if (held?.id === e.pointerId) {
      if (held.preview) letGo();
      else setPaused('cancel');
    }
  });
}
function installInput() {
  bindSurface($('world'));
  bindSurface($('hold'));
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', (e) => {
    if (held?.id !== e.pointerId) return;
    if (held.preview) {
      letGo();
      return;
    }
    pointerMove(e);
    atInput(e);
    release();
  });
  window.addEventListener('pointercancel', (e) => {
    if (held?.id !== e.pointerId) return;
    if (held.preview) letGo();
    else setPaused('cancel');
  });
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.code === 'Escape' || (e.code === 'KeyP' && !custom)) {
      if (custom) closeCustom();
      else setPaused();
      return;
    }
    if (e.target.matches?.('input,select,textarea,a,summary,button:not(#hold)')) return;
    if (state === 'review' && ['Enter', 'Space'].includes(e.code)) {
      e.preventDefault();
      nextShot();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      atInput(e);
      if (take('keyboard')) renderHUD();
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code) && held && !held.preview && !paused) {
      e.preventDefault();
      atInput(e);
      if (state === 'kai' || state === 'hiki') {
        nudge(e.code);
        arrows.set(e.code, clock + 0.16);
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (arrows.has(e.code)) {
      atInput(e);
      arrows.delete(e.code);
    }
    if (e.code === 'Space' && held?.id === 'keyboard') {
      e.preventDefault();
      atInput(e);
      release();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!playClock.paused) setPaused('hidden');
      audio.pause(true);
    } else {
      restartClock();
      if (!paused) audio.pause(false);
      redraw();
    }
  });
  window.addEventListener('blur', () => {
    if (held?.preview) letGo();
    else if (held) setPaused('blur');
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      restartClock();
      audio.pause(paused);
      redraw();
    }
  });
  window.addEventListener('pagehide', (event) => {
    if (paintRequest) playClock.cancelAnimationFrame(paintRequest);
    paintRequest = 0;
    if (event.persisted) {
      audio.pause(true);
      return;
    }
    playClock.clearTimeout(recovery);
    sizing.disconnect();
    audio.close();
    disposeModel(scene);
    renderer.dispose?.();
  });
}

function stepMatch(dt) {
  if (paused || mustRehold) return;
  clock += dt;
  stateAge += dt;
  aimSpeed *= Math.exp(-dt * 9);
  const breeze = Math.sin(clock * 0.45 + 0.9) * 0.65 + Math.sin(clock * 0.19 + 2) * 0.35;
  wind = STAGES[cfg.mode].wind * breeze;
  repeatKeys();
  updateBoard(dt);
  updateTargets(dt);
  updateNPC(dt);
  if (state === 'process') processTurns(dt);
  else if (state === 'prep' && stateAge + 1e-9 >= TEMPO.prep) {
    state = 'breathe';
    stateAge = 0;
  } else if (state === 'uchi') {
    draw = lerp(0.08, 0.26, smooth(stateAge / TEMPO.uchi));
    if (stateAge + 1e-9 >= TEMPO.uchi) {
      state = 'hiki';
      stateAge = 0;
    }
  } else if (state === 'hiki') {
    draw = lerp(0.26, 1, smooth(stateAge / TEMPO.hiki));
    if (stateAge + 1e-9 >= TEMPO.hiki) {
      state = 'kai';
      stateAge = 0;
      kai = 0;
      draw = 1;
    }
  } else if (state === 'kai') {
    kai = Math.round(stateAge * 1e9) / 1e9;
    const previous = charge;
    charge = chargeStep(charge, dt, aimSpeed, kai, mentalState());
    if (charge >= 99.5 && previous < 99.5) audio.full();
    if (mentalState().pressure) {
      mentalPulse -= dt;
      if (mentalPulse <= 0) {
        audio.heartbeat();
        mentalPulse = 0.82;
      }
    }
  } else if (state === 'flight') updateFlight(dt);
  else if (state === 'aftermath' && stateAge + 1e-9 >= 2.2) {
    state = 'review';
    stateAge = 0;
    impactReview = null;
    $('nextArrow').hidden = false;
    put(
      'nextArrow',
      match.phase === 'normal' && match.cursor >= match.goal * 6 - 1 ? '成績を見る　→' : '次の射手へ　→',
    );
  }
  if (windSock) {
    windSock.rotation.y = wind < 0 ? Math.PI : 0;
    windSock.children[1].rotation.y = Math.sin(clock * 4) * Math.min(0.2, Math.abs(wind) * 0.1);
  }
  if (noticeTimer > 0) {
    noticeTimer -= dt;
    if (noticeTimer <= 0) $('notice').classList.remove('show');
  }
  if (popTimer > 0) {
    popTimer -= dt;
    if (popTimer <= 0) $('popup').classList.remove('show');
  }
  flash = Math.max(0, flash - dt);
}

let paintRequest = 0,
  fpsStart = 0,
  frameCount = 0,
  slowFPS = 0,
  forcePaint = true;
function redraw() {
  forcePaint = true;
  if (!paintRequest && !document.hidden && !contextLost) paintRequest = playClock.requestAnimationFrame(frame);
}
const pacing = timeline((dt) => {
  if (
    paused ||
    mustRehold ||
    session?.finished ||
    $('orderDialog').open ||
    $('roundDialog').open ||
    $('eliminationDialog').open
  )
    return false;
  runUpdate(dt);
});
function syncTime(now) {
  if (!Number.isFinite(now) || now < 0 || now > 1e11) now = playClock.performance.now();
  if (paused || mustRehold || contextLost || document.hidden) {
    pacing.restart(now);
    return;
  }
  pacing.advance(now, spectator.active ? spectator.speed : 1, spectator.skipping && state !== 'result');
}
function restartClock(now = playClock.performance.now()) {
  last = now;
  fpsStart = 0;
  frameCount = 0;
  pacing.restart(now);
}
function measureRate(now) {
  if (!fpsStart) fpsStart = now;
  frameCount++;
  if (now - fpsStart < 1000) return;
  const fps = Math.round((frameCount * 1000) / (now - fpsStart));
  put('performance', (software ? '互換3D · ' : '') + fps + ' FPS');
  const representative = !['menu', 'result', 'review'].includes(state) && !paused && !spectator.skipping;
  if (!software && cfg.quality === 'auto' && representative) {
    slowFPS = fps < 48 ? slowFPS + 1 : 0;
    if (slowFPS >= 3 && renderer.getPixelRatio() > 1) {
      viewport.dpr = Math.max(1, renderer.getPixelRatio() - 0.2);
      slowFPS = 0;
    }
  }
  fpsStart = now;
  frameCount = 0;
}
function staticLayer() {
  return (
    paused ||
    mustRehold ||
    state === 'result' ||
    $('roundDialog').open ||
    $('orderDialog').open ||
    $('eliminationDialog').open ||
    $('guide').open ||
    $('rulesDialog').open ||
    (custom && !held) ||
    (state === 'menu' && reduced)
  );
}
function frame(now) {
  paintRequest = 0;
  if (contextLost || document.hidden || !renderer) return;
  const still = staticLayer();
  if (!still) paintRequest = playClock.requestAnimationFrame(frame);
  const idle = (state === 'menu' && !custom) || (state === 'review' && !spectator.active && stateAge > 0.55);
  if (!forcePaint && (still || (idle && now - last < 1000 / 24))) return;
  const elapsed = last ? Math.max(0, (now - last) / 1000) : 0;
  if (now >= last) last = now;
  syncTime(now);
  if (spectator.skipping && state !== 'result') {
    renderSpectator();
    return;
  }
  sizeBuffers();
  if (transition !== state) transitionTo(state);
  if (!paused && !mustRehold) audio.ambience(wind, state, kai);
  syncBoardBatch();
  pose(Math.min(0.25, elapsed) || 1 / 60);
  renderHUD();
  if (forcePaint && software) renderer.last = -1;
  const painted = renderer.render(scene, camera, now / 1000);
  if (flash > 0 || $('flash').style.opacity !== '0')
    $('flash').style.opacity = reduced ? '0' : String(flash * 0.7);
  if (painted !== false) {
    ink.draw(camera, state, stateAge, flight, impactReview);
    measureRate(now);
  }
  forcePaint = false;
}
// When a dialog is closed, recompute wall time before resuming. No hidden
// portion of the opening animation contributes to a subsequent shot.
for (const modal of document.querySelectorAll('dialog')) {
  modal.addEventListener('close', () => {
    restartClock();
    measure();
    redraw();
  });
}
document.addEventListener('click', () => {
  if (state === 'menu' || paused || mustRehold || state === 'result') measure();
  redraw();
});

// Competition support: fixed abilities, spectating, cheering and six-person coaching.
const spectator = {
  active: false,
  speed: 1,
  camera: 'wide',
  skipping: false,
  current: null,
  window: null,
  last: null,
  allyLast: null,
  cooldown: 0,
  supported: new Set(),
  next: null,
  delay: 0,
  eliminated: false,
};
let orderContinuation = null,
  orderSelection = [],
  coachOrder = [],
  cpuStatus = new Map(),
  spectatorPaintAt = -1;
try {
  const saved = JSON.parse(localStorage.getItem('asobiroom-kyudo-equipment-v1') || '{}');
  for (const key of ['allyMean', 'opponentMean'])
    if (Number.isFinite(saved[key]) && saved[key] >= 0.2 && saved[key] <= 0.95) cfg[key] = saved[key];
  cfg.strongCollege = saved.strongCollege === true;
} catch {}
function allyMean() {
  return cfg.allyMean ?? STRENGTHS[cfg.strength].rate;
}
function opponentMean() {
  return cfg.opponentMean ?? STRENGTHS[cfg.strength].rate;
}
function collegeBias(college) {
  const strong = college === cfg.college ? cfg.strongCollege : !!COLLEGE_PRESETS[college];
  let h = 0;
  for (const c of college) h = h * 31 + c.charCodeAt(0);
  return strong ? 0.06 : -0.03 + (h % 31) / 1000;
}
function assignAbilities(people, mean = opponentMean()) {
  for (const p of people) {
    const base = p.college === cfg.college ? allyMean() : mean;
    p.collegeMean = clamp(base + collegeBias(p.college), 0.08, 0.97);
    p.skill = clamp(p.collegeMean + gaussian() * 0.085, 0.08, 0.97);
    p.resilience = clamp(0.22 + p.skill * 0.65 + gaussian() * 0.07, 0.12, 0.95);
    p.condition = gaussian() * 0.018;
    p.trait = ['大前適性', '勝負強い', '安定型', '緊張しやすい'][Math.floor(Math.random() * 4)];
    p.uid ??= ++cpuSerial;
  }
  return people;
}
function statusFor(person) {
  const key = person?.uid ?? person?.name ?? 'unknown';
  if (!cpuStatus.has(key))
    cpuStatus.set(key, {
      tension: cfg.mode === 'school' ? 0 : Math.random() * 0.25 * (person?.trait === '緊張しやすい' ? 1.5 : 1),
      anxiety: 0,
      boost: 0,
      biasX: gaussian() * 0.014,
      biasY: gaussian() * 0.018,
      correction: 0,
      hits: 0,
      shots: 0,
      history: [],
      lastImpact: null,
    });
  return cpuStatus.get(key);
}
function cpuAttempt(person, type = targetType()) {
  const m = statusFor(person),
    skill = person.skill ?? opponentMean(),
    pressure = cfg.mode === 'school' ? 0 : m.anxiety * 0.035 + m.tension * 0.025;
  const traitBonus =
    person.trait === '勝負強い' && ['team', 'teamTie', 'izume'].includes(match?.phase)
      ? 0.018
      : person.trait === '大前適性' && activeLane === 0
        ? 0.012
        : 0;
  const chance = clamp(skill + (person.condition || 0) + traitBonus + m.boost - pressure, 0.04, 0.98);
  const hit = cpuHit(chance, type);
  m.releaseError = gaussian() * (1 - skill) * 0.075 * (1 + pressure * 5);
  m.lastAttempt = hit;
  return hit;
}
function liveHomeTeam() {
  return session?.watchHome || session?.homeTeam;
}
function newRound() {
  cpuStatus = new Map();
  Object.assign(spectator, {
    active: !!cfg.coach,
    speed: 1,
    camera: 'wide',
    skipping: false,
    current: null,
    window: null,
    last: null,
    allyLast: null,
    cooldown: 0,
    next: null,
    delay: 0,
    eliminated: false,
    cheerLabel: null,
    supported: new Set(),
  });
  coachOrder = [];

  spectatorPaintAt = -1;
  document
    .querySelectorAll('[data-view]')
    .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.view === 'wide')));
  setUpRound();
  updateSpectatorVisibility();
}
function startMatch(phase, goal, extra = {}) {
  if (cfg.coach && session?.homeTeam && !session.coachRoster) {
    session.coachRoster = assignAbilities(
      shuffled(COLLEGES)
        .slice(0, 8)
        .map((initial) => ({ ...cpuIdentity(cfg.college, initial), skill: 0 })),
    );
    session.homeTeam.members = session.coachRoster.slice(0, 6);
    session.skills = session.homeTeam.members.map((p) => p.skill);
    coachOrder = session.homeTeam.members.map((p) => p.uid);
  }
  prepareMatch(phase, goal, extra);
  spectator.window = null;
  spectator.last = null;
  spectator.current = null;
  session.commandStand = '';
  session.commandsLeft = 3;
  if (
    cfg.coach &&
    !spectator.eliminated &&
    !spectator.skipping &&
    !['teamTie', 'qualTie', 'teamWatch'].includes(phase)
  )
    openOrder(() => {
      state = 'process';
      turnClock = 1.2;
    });
  updateSpectatorVisibility();
}
function openOrder(next) {
  orderContinuation = next;
  orderSelection = coachOrder.length ? [...coachOrder] : session.homeTeam.members.map((p) => p.uid);
  const host = $('orderRows');
  host.replaceChildren();
  POSITIONS.forEach((name, lane) => {
    const label = document.createElement('label');
    label.textContent = lane + 1 + '番 ' + name;
    const select = document.createElement('select');
    select.setAttribute('aria-label', lane + 1 + '番 ' + name + 'の選手');
    for (const p of session.coachRoster) {
      const option = document.createElement('option');
      option.value = String(p.uid);
      option.textContent =
        p.name +
        ' / 実力' +
        Math.round(p.skill * 100) +
        '% / ' +
        (p.condition > 0.01 ? '好調' : p.condition < -0.01 ? '不調' : '普通') +
        ' / ' +
        p.trait;
      select.append(option);
    }
    select.value = String(orderSelection[lane]);
    select.onchange = () => {
      orderSelection[lane] = +select.value;
      validateOrder();
    };
    label.append(select);
    host.append(label);
  });
  state = 'order';
  $('orderError').textContent = '';
  validateOrder();
  $('orderDialog').showModal();
}
function validateOrder() {
  const ok =
    orderSelection.length === 6 &&
    new Set(orderSelection).size === 6 &&
    orderSelection.every((id) => session.coachRoster.some((p) => p.uid === id));
  $('orderConfirm').disabled = !ok;
  $('orderError').textContent = ok
    ? '控え2人。的中記録・調子は交代後も保持します。'
    : '同じ部員が重複しています。6人それぞれ別の選手を選んでください。';
  return ok;
}
function confirmOrder() {
  if (!validateOrder()) return false;
  coachOrder = [...orderSelection];
  session.homeTeam.members = coachOrder.map((id) => session.coachRoster.find((p) => p.uid === id));
  session.homeTeam.skill = total(session.homeTeam.members.map((p) => p.skill)) / 6;
  session.skills = session.homeTeam.members.map((p) => p.skill);
  $('orderDialog').close();
  fillCoachTargets();
  const next = orderContinuation;
  orderContinuation = null;
  next?.();
  return true;
}
function fillCoachTargets() {
  const select = $('coachTarget'),
    old = select.value;
  select.replaceChildren();
  for (const p of session?.homeTeam?.members || []) {
    const o = document.createElement('option');
    o.value = String(p.uid);
    o.textContent = p.name;
    select.append(o);
  }
  if (session?.homeTeam?.members.some((p) => String(p.uid) === old)) select.value = old;
}
function intermission(title, copy, next) {
  spectator.next = next;
  if (spectator.active && !$('eliminationDialog').open) {
    state = 'intermission';
    held = null;
    firstBlend = 0;
    spectator.delay = spectator.skipping ? 0 : 1.4;
    $('roundDialog').close();
    notify(title);
    return;
  }
  showStandings(title, copy, next);
}
function offerElimination(next) {
  if (spectator.skipping) {
    spectator.active = true;
    spectator.eliminated = true;
    spectator.next = next;
    state = 'intermission';
    spectator.delay = 0;
    return;
  }
  if (spectator.eliminated) {
    spectator.next = next;
    state = 'intermission';
    spectator.delay = 0.8;
    return;
  }
  state = 'eliminated';
  held = null;
  firstBlend = 0;
  spectator.next = next;
  $('roundDialog').close();
  $('eliminationCopy').textContent =
    session.outcome + '。残りの大会は一本ずつ進みます。同大学の選手が残っていれば応援できます。';
  $('eliminationDialog').showModal();
  updateSpectatorVisibility();
}
function beginSpectating(skip = false) {
  $('eliminationDialog').close();
  spectator.active = true;
  spectator.eliminated = true;
  spectator.skipping = skip;
  state = 'intermission';
  spectator.delay = 0;
  updateSpectatorVisibility();
}
function resolveIzume() {
  const alive = session.survivors.some((p) => p.id === 0);
  scoreIzume();
  if (alive && !session.survivors.some((p) => p.id === 0) && !spectator.eliminated) {
    session.ownEliminated = true;
    session.outcome = '個人決勝 第' + match.izume + '射で敗退';
    offerElimination(spectator.next);
  }
}
function startWatchedTeamRound(field) {
  session.watchField = field.filter(Boolean);
  session.watchWinners = [];
  session.watchIndex = 0;
  nextWatchedTeamMatch();
}
function nextWatchedTeamMatch() {
  const field = session.watchField;
  if (field.length === 1) {
    session.teamChampion = field[0];
    session.bracketLog ??= [];
    session.bracketLog.push('団体優勝 ' + field[0].name);
    session.outcome = (session.placementLabel || session.outcome) + ' / 優勝 ' + field[0].name;
    finishRound();
    return;
  }
  if (session.watchIndex >= field.length) {
    startWatchedTeamRound(session.watchWinners);
    return;
  }
  const a = field[session.watchIndex++],
    b = field[session.watchIndex++];
  if (!b) {
    session.watchWinners.push(a);
    nextWatchedTeamMatch();
    return;
  }
  session.watchHome = a;
  session.skills = a.members.map((p) => p.skill);
  const label =
    field.length === 2 ? '団体決勝' : field.length === 4 ? '団体準決勝' : '団体決勝 / 残り' + field.length + '校';
  startMatch('teamWatch', 4, { ...opponentMatch(b, 4), teamLabel: label });
  notify(a.name + ' 対 ' + b.name);
}
function endMatch() {
  if (match.phase !== 'teamWatch') {
    resolveMatch();
    return;
  }
  const own = total(match.hits),
    away = match.awayHits;
  if (own === away) {
    const opponent = match.opponent,
      label = match.teamLabel;
    intermission('同中 / 各自一本ずつ', own + '対' + away, () =>
      startMatch('teamWatch', 1, { ...opponentMatch(opponent, 1), teamLabel: label }),
    );
    return;
  }
  const winner = own > away ? session.watchHome : match.opponent;
  session.watchWinners.push(winner);
  (session.bracketLog ??= []).push(session.watchHome.name + ' ' + own + ' — ' + away + ' ' + match.opponent.name);
  intermission(winner.name + ' 勝利', '次の対戦へ', nextWatchedTeamMatch);
}
function nextCPU() {
  if (!match) return null;
  if (['izume', 'enkin'].includes(match.phase)) {
    const p = match.roundRoster[match.finalCursor];
    return p
      ? { person: p, lane: p.slot.lane, field: p.slot.field, key: match.id + ':' + match.finalCursor }
      : null;
  }
  if (cfg.battle === 'individual') return null;
  if (match.cursor >= match.goal * 6) return null;
  const lane = match.cursor % 6;
  return { person: liveHomeTeam().members[lane], lane, field: playerField(), key: match.id + ':' + match.cursor };
}
function processTurns(dt) {
  if (spectator.active) {
    const upcoming = nextCPU();
    if (upcoming && spectator.window?.key !== upcoming.key) {
      spectator.window = { ...upcoming, used: false, ready: clock + (spectator.skipping ? 0 : 1.5) };
      spectator.current = { ...upcoming, impact: null };
      if (cfg.coach) {
        const stand = match.id + ':' + Math.floor(match.cursor / 24);
        if (session.commandStand !== stand) {
          session.commandStand = stand;
          session.commandsLeft = 3;
        }
      }
      return;
    }
    if (spectator.window && clock < spectator.window.ready) return;
  }
  advanceTurn(dt);
}
function enqueueNPC(lane, field, hit, done, side = 'home', row = null, skill = opponentMean()) {
  const person = personForSlot(field, lane);
  queueShot(lane, field, hit, done, side, row, skill);
  const n = npcQueue.at(-1);
  n.person = person;
  n.cheerKey =
    spectator.window?.person?.uid === person?.uid
      ? spectator.window.key
      : match.id + ':' + field + ':' + lane + ':' + match.cursor;
  n.cheerUsed = spectator.window?.key === n.cheerKey && spectator.window.used;
}
function cpuVisualImpact(n) {
  const m = statusFor(n.person),
    skill = n.person?.skill ?? n.skill,
    p = npcImpact(n.lane, n.field, n.hit, skill),
    center = laneX(n.lane, n.field),
    r = TARGETS[targetType()].radius;
  const correction = 1 - m.correction,
    dx = m.biasX * correction + Math.sin(m.releaseError || 0) * 0.3,
    dy = m.biasY * correction;
  if (targetType() !== 'fan') {
    let x = p.x - center + dx,
      y = p.y - 0.27 + dy;
    let d = Math.hypot(x, y);
    if (n.hit) {
      const limit = r * (0.9 - 0.2 * skill);
      if (d > limit) {
        x *= limit / d;
        y *= limit / d;
      }
    } else if (d < r + 0.003) {
      const k = (r + 0.003) / Math.max(d, 1e-8);
      x *= k;
      y *= k;
    }
    p.x = center + x;
    p.y = Math.max(0.025, 0.27 + y);
  }
  return p;
}
function cpuLanded(n) {
  const p = n.person;
  if (!p) return;
  const m = statusFor(p),
    res = p.resilience ?? 0.6;
  m.hits += n.hit ? 1 : 0;
  m.shots++;
  m.history.push(n.hit);
  m.lastImpact = { x: n.shot.impact.x - laneX(n.lane, n.field), y: n.shot.impact.y - 0.27 };
  if (cfg.mode !== 'school') {
    m.anxiety = clamp(m.anxiety + (n.hit ? -0.22 : (1 - res) * 0.3), 0, 1);
    m.tension = clamp(m.tension + (n.hit ? -0.12 : 0.07) * (1 - res), 0, 1);
  }
  m.boost *= 0.35;
  m.correction *= 0.2;
  if (spectator.active) {
    spectator.current = { person: p, lane: n.lane, field: n.field, impact: n.shot.impact };
    spectator.last = {
      person: p,
      lane: n.lane,
      field: n.field,
      impact: n.shot.impact,
      hit: n.hit,
      key: n.cheerKey,
      used: n.cheerUsed,
      expires: clock + 0.95,
    };
    if (p.college === cfg.college) spectator.allyLast = spectator.last;
    const w = spectator.window;
    if (w?.key === n.cheerKey) w.ready = Math.max(w.ready, clock + 1.15);
    turnClock = Math.max(turnClock, 1.1);
  }
  spectatorPaintAt = -1;
}
function cheer(kind) {
  if (!spectator.active || spectator.skipping || clock < spectator.cooldown) return false;
  const w = spectator.window,
    last = spectator.allyLast,
    pre = kind === 'focus',
    event = pre ? w : last,
    p = event?.person;
  if (
    !p ||
    p.college !== cfg.college ||
    event.used ||
    (pre && clock >= w.ready) ||
    (!pre && (clock > last.expires || (kind === 'nice' && !last.hit) || (kind === 'calm' && last.hit)))
  )
    return false;
  if (pre && last && last.expires > clock) return false;
  event.used = true;
  if (w?.key === event.key) w.used = true;
  if (last?.key === event.key) last.used = true;
  const m = statusFor(p);
  if (kind === 'focus') {
    m.boost += 0.025;
    m.tension = Math.max(0, m.tension - 0.12);
    m.correction = Math.max(m.correction, 0.25);
  }
  if (kind === 'nice') {
    m.boost += 0.035;
    m.tension = Math.max(0, m.tension - 0.12);
  }
  if (kind === 'calm') m.anxiety = Math.max(0, m.anxiety - 0.35);
  spectator.cheerLabel = {
    text: { focus: '一本いこう！', nice: 'よし！', calm: '次いこう！' }[kind],
    until: clock + 1,
  };
  spectator.cooldown = clock + 0.6;
  spectator.supported.add(p.uid);
  notify(p.name + '「' + { focus: '一本いこう！', nice: 'よし！', calm: '次いこう！' }[kind] + '」');
  spectatorPaintAt = -1;
  return true;
}
function coachCommand(kind) {
  if (
    !cfg.coach ||
    spectator.eliminated ||
    spectator.skipping ||
    !spectator.window ||
    clock >= spectator.window.ready ||
    session.commandsLeft <= 0
  )
    return false;
  const p = session.coachRoster.find((p) => String(p.uid) === $('coachTarget').value);
  if (!p) return false;
  const m = statusFor(p);
  if (kind === 'relax') {
    m.anxiety = Math.max(0, m.anxiety - 0.65);
    m.tension = Math.max(0, m.tension - 0.6);
  }
  if (kind === 'aim') {
    m.correction = 0.9;
    m.boost += 0.045;
  }
  if (kind === 'rally') {
    m.boost += 0.075;
    m.tension = Math.max(0, m.tension - 0.15);
  }
  session.commandsLeft--;
  notify(p.name + 'へ ' + { relax: 'リラックス指示', aim: '狙い修正アドバイス', rally: '勝負指示' }[kind]);
  spectatorPaintAt = -1;
  return true;
}
function updateSpectatorVisibility() {
  const on = spectator.active && !!session && !session.finished;
  const changed = $('spectatorPanel').hidden === on;
  if (changed) $('spectatorPanel').hidden = !on;
  $('stage').classList.toggle('spectating', on);
  if (on && !$('boardButton').hidden) $('boardButton').hidden = true;
  const hideCommands = !cfg.coach || spectator.eliminated;
  if ($('coachCommands').hidden !== hideCommands) $('coachCommands').hidden = hideCommands;
  if (on) {
    if (!$('nextArrow').hidden) $('nextArrow').hidden = true;
    if ($('hud').hidden) $('hud').hidden = false;
    put(
      'spectatorTitle',
      spectator.skipping
        ? '結果を集計中…'
        : cfg.coach && !spectator.eliminated
          ? '監督 / ' + cfg.college + '大学'
          : '観戦・応援',
    );
  } else $('supportMarker').hidden = true;
  if (changed) measure();
}
function renderSpectator() {
  updateSpectatorVisibility();
  if (!spectator.active || !session || session.finished) return;
  if (clock - spectatorPaintAt < 0.15) return;
  spectatorPaintAt = clock;
  put('spectatorSpeed', spectator.speed + '倍速');
  let lines = [phaseName() + ' / ' + TARGETS[targetType()].name];
  if (cfg.battle === 'individual') {
    if (match.phase === 'izume')
      lines.push(
        '射詰 ' +
          match.izume +
          '本目 / 残り' +
          session.survivors.length +
          '人 / ' +
          (match.izume >= (cfg.izumeSmallAt || 5) ? '八寸的' : '尺二寸的'),
      );
    if (match.phase === 'enkin')
      lines.push(
        '距離暫定順位：' +
          [...(match.roundResults?.values() || [])]
            .sort((a, b) => Number(b.hit) - Number(a.hit) || a.distance - b.distance)
            .map((r, i) => i + 1 + '位 ' + r.name + ' ' + (r.distance * 100).toFixed(1) + 'cm')
            .join(' / '),
      );
    const people = match.roundRoster || session.survivors || [];
    for (const p of people) {
      const r = match.roundResults?.get(p.id),
        m = statusFor(p);
      lines.push(
        p.name +
          (p.college === cfg.college ? ' [自大学]' : '') +
          ' ' +
          m.history
            .slice(-8)
            .map((x) => (x ? '〇' : '×'))
            .join('') +
          (r?.distance !== undefined ? ' ' + (r.distance * 100).toFixed(1) + 'cm' : ''),
      );
    }
  } else {
    lines.push(
      liveHomeTeam().name +
        ' ' +
        total(match.hits) +
        '中 / ' +
        (match.opponent?.name || '他校') +
        ' ' +
        (match.awayHits || 0) +
        '中' +
        (!match.opponent && match.phase === 'qualifier' ? ' / 予選64校・上位16校通過' : ''),
    );
    liveHomeTeam().members.forEach((p, l) => {
      const m = statusFor(p),
        bias = m.lastImpact;
      lines.push(
        l +
          1 +
          '番 ' +
          p.name +
          ' ' +
          m.history
            .slice(-4)
            .map((x) => (x ? '〇' : '×'))
            .join('') +
          ' ' +
          match.hits[l] +
          '/' +
          match.fired[l] +
          (cfg.coach
            ? ' 緊張' +
              Math.round(m.tension * 100) +
              ' 動揺' +
              Math.round(m.anxiety * 100) +
              (bias
                ? ' / ' +
                  (Math.abs(bias.y) > Math.abs(bias.x)
                    ? bias.y > 0
                      ? '上寄り'
                      : '下寄り'
                    : bias.x > 0
                      ? '右寄り'
                      : '左寄り')
                : '')
            : ''),
      );
    });
  }
  if (cfg.battle === 'team' && match.opponent) {
    lines.push('相手の立順');
    for (let l = 0; l < 6; l++) {
      const list = (match.opponentPlan || []).slice(0, match.opponentCursor || 0).filter((_, i) => i % 6 === l);
      lines.push(
        l +
          1 +
          '番 ' +
          (match.opponent.members?.[l]?.name || match.opponent.name) +
          ' ' +
          list
            .slice(-4)
            .map((h) => (h ? '〇' : '×'))
            .join(''),
      );
    }
  }
  put('battleBoard', lines.join('\n'));
  const last = spectator.allyLast,
    w = spectator.window,
    post = last && clock <= last.expires,
    p = (post ? last : w)?.person,
    allied = p?.college === cfg.college;
  put('supportTarget', allied ? '[応援対象] ' + p.name : p ? '注目：' + p.name : '次の射手を待っています');
  const used = (post ? last : w)?.used,
    cool = clock < spectator.cooldown;
  $('cheerFocus').disabled = !allied || post || !w || clock >= w.ready || used || cool;
  $('cheerNice').disabled = !allied || !post || !last.hit || used || cool;
  $('cheerCalm').disabled = !allied || !post || last.hit || used || cool;
  put('commandCount', '指示　残り' + (session.commandsLeft ?? 3) + '回');
  for (const id of ['commandRelax', 'commandAim', 'commandRally'])
    $(id).disabled = spectator.eliminated || !w || clock >= w.ready || session.commandsLeft <= 0;
}
function runUpdate(dt) {
  stepMatch(dt);
  if (spectator.active && state === 'intermission' && spectator.next) {
    spectator.delay -= dt;
    if (spectator.delay <= 0) {
      const next = spectator.next;
      spectator.next = null;
      next();
    }
  }
}
function finishRound() {
  if (session?.finished) return;
  recordResults();
  updateSpectatorVisibility();
  const placed = session.individualRanks?.find((p) => p.college === cfg.college && spectator.supported.has(p.uid));
  $('supportResult').textContent = placed
    ? '自大学の' +
      placed.name +
      'が' +
      (placed.rank === 1 ? '優勝！' : placed.rank + '位入賞！') +
      '（応援サポート成功）'
    : '';
  $('coachResult').hidden = !cfg.coach;
  if (cfg.coach) {
    const roster = session.coachRoster || [],
      ranked = roster
        .filter((p) => statusFor(p).shots > 0)
        .sort(
          (a, b) =>
            statusFor(b).hits / statusFor(b).shots - statusFor(a).hits / statusFor(a).shots ||
            statusFor(b).hits - statusFor(a).hits,
        ),
      mvp = ranked[0];
    $('coachMVP').textContent =
      '監督成績：' +
      (session.placementLabel || session.outcome) +
      (mvp ? ' / MVP ' + mvp.name + ' ' + statusFor(mvp).hits + '/' + statusFor(mvp).shots + '中' : '');
    $('coachTotals').textContent = roster
      .map((p) => {
        const m = statusFor(p);
        return p.name + ' ' + m.hits + '/' + m.shots + '中';
      })
      .join(' ／ ');
  }
}
function home() {
  Object.assign(spectator, {
    active: false,
    skipping: false,
    current: null,
    window: null,
    last: null,
    allyLast: null,
    next: null,
  });
  $('eliminationDialog').close();
  $('orderDialog').close();
  resetRange();
  updateSpectatorVisibility();
}
for (const key of ['release', 'hit', 'ambience', 'step', 'heartbeat', 'focus', 'celebrate', 'applause']) {
  const fn = audio[key];
  audio[key] = function (...args) {
    if (!spectator.skipping) return fn.apply(audio, args);
  };
}
function refreshCPUSettings() {
  for (const key of ['ally', 'opponent']) {
    $(key + 'Mean').value = String(Math.round((key === 'ally' ? allyMean() : opponentMean()) * 100));
    $(key + 'MeanValue').textContent = $(key + 'Mean').value + '%';
  }
  $('strongCollege').checked = cfg.strongCollege;
}
for (const key of ['ally', 'opponent'])
  $(key + 'Mean').oninput = () => {
    cfg[key + 'Mean'] = clamp(+$(key + 'Mean').value / 100, 0.2, 0.95);
    persist();
    refreshCPUSettings();
  };
$('strongCollege').onchange = () => {
  cfg.strongCollege = $('strongCollege').checked;
  persist();
};
$('coachStart').onclick = () => {
  cfg.coach = true;
  cfg.battle = 'team';
  cfg.control = 'coach';
  if (cfg.format === 'normal') cfg.format = 'tournament';
  refreshRulesUI();
  newRound();
};
$('orderConfirm').onclick = confirmOrder;
$('orderExit').onclick = home;
$('orderDialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  home();
});
$('watchContinue').onclick = () => beginSpectating(false);
$('watchSkip').onclick = () => beginSpectating(true);
$('eliminationDialog').addEventListener('cancel', (e) => e.preventDefault());
$('spectatorSkip').onclick = () => {
  spectator.skipping = true;
  if (state === 'intermission') spectator.delay = 0;
};
$('spectatorSpeed').onclick = () => {
  spectator.speed = spectator.speed === 1 ? 2 : spectator.speed === 2 ? 4 : 1;
  spectatorPaintAt = -1;
};
for (const b of document.querySelectorAll('[data-view]'))
  b.onclick = () => {
    spectator.camera = b.dataset.view;
    document.querySelectorAll('[data-view]').forEach((n) => n.setAttribute('aria-pressed', String(n === b)));
  };
for (const [id, kind] of [
  ['cheerFocus', 'focus'],
  ['cheerNice', 'nice'],
  ['cheerCalm', 'calm'],
])
  $(id).onclick = () => cheer(kind);
for (const [id, kind] of [
  ['commandRelax', 'relax'],
  ['commandAim', 'aim'],
  ['commandRally', 'rally'],
])
  $(id).onclick = () => coachCommand(kind);
refreshCPUSettings();

$('start').onclick = () => {
  cfg.coach = cfg.battle === 'team' && cfg.control === 'coach';
  newRound();
};
$('again').onclick = newRound;
$('backMenu').onclick = home;
$('pauseHome').onclick = home;
$('nextArrow').onclick = nextShot;
$('customOpen').onclick = openCustom;
$('customClose').onclick = closeCustom;
$('pauseButton').onclick = () => setPaused();
$('resume').onclick = resume;
setSound();
$('sound').onclick = () => {
  audio.toggle();
  setSound();
  audio.select();
};
let guidePaused = false;
$('firstFourOpen').onclick = () => $('guideOpen').click();
$('guideOpen').onclick = () => {
  guidePaused = !paused && !['menu', 'result', 'intermission'].includes(state);
  if (guidePaused) {
    setPaused('guide');
    $('pauseDialog').close();
  }
  $('guide').showModal();
};
for (const id of ['guideClose', 'guideBottom']) $(id).onclick = () => $('guide').close();
$('guide').addEventListener('close', () => {
  if (guidePaused) {
    guidePaused = false;
    resume();
  }
});
$('pauseDialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  resume();
});
for (const b of document.querySelectorAll('[data-mode]'))
  b.onclick = () => {
    if (state !== 'menu') return;
    cfg.mode = b.dataset.mode;
    audio.init();
    audio.select();
    persist();
    switchStage();
    setLane(playerLane());
    refreshTargets();
    updateBoard(0);
  };
for (const [id, key] of [
  ['drawWeight', 'weight'],
  ['bowMaterial', 'bow'],
  ['finish', 'finish'],
  ['arrowMaterial', 'arrow'],
  ['tsunomi', 'tsunomi'],
])
  $(id).onchange = () => {
    cfg[key] = key === 'weight' ? +$(id).value : $(id).value;
    persist();
    applyEquipment();
  };
$('quality').value = cfg.quality;
$('quality').onchange = () => {
  cfg.quality = $('quality').value;
  persist();
  if (!software) {
    viewport.dpr = pixelRatio();
    slowFPS = 0;
    redraw();
  }
};

for (const letter of COLLEGES) {
  const option = document.createElement('option');
  option.value = letter;
  option.textContent = letter + '大学';
  $('collegeLetter').append(option);
}
$('collegeLetter').onchange = () => {
  cfg.college = $('collegeLetter').value;
  persist();
  refreshEquipmentUI();
};
$('uniformEnabled').onchange = () => {
  cfg.customUniform = $('uniformEnabled').checked;
  persist();
  refreshEquipmentUI();
};
for (const key of ['uniformTop', 'uniformHakama', 'uniformInner'])
  $(key).onchange = () => {
    if (/^#[0-9a-f]{6}$/i.test($(key).value)) {
      cfg[key] = $(key).value;
      cfg.customUniform = true;
      persist();
      refreshEquipmentUI();
    }
  };
$('patchColor').onchange = () => {
  if (/^#[0-9a-f]{6}$/i.test($('patchColor').value)) {
    cfg.patchOverrides = { ...cfg.patchOverrides, [cfg.college]: $('patchColor').value };
    persist();
    refreshEquipmentUI();
  }
};
$('patchReset').onclick = () => {
  delete cfg.patchOverrides[cfg.college];
  persist();
  refreshEquipmentUI();
};
$('torque').oninput = () => {
  cfg.torque = clamp(+$('torque').value, 0, 1);
  persist();
  refreshEquipmentUI();
};

fillSwatches();
for (const label of STEPS) {
  const el = document.createElement('span');
  el.textContent = label;
  $('steps').append(el);
}
try {
  initScene();
  installInput();
  $('coachStart').disabled = false;
  $('customOpen').disabled = false;
  $('start').disabled = false;
  $('start').textContent = '行射を始める　↗';
  $('loadMessage').textContent = software
    ? '互換3D描画で起動中。WebGL対応端末では標準描画になります。'
    : '画面を長押し → ドラッグで狙う → 離して射る';
  redraw();
} catch (error) {
  console.error(error);
  $('loadMessage').textContent = '道場を読み込めませんでした。再読み込みをお試しください。';
  $('start').textContent = '再読み込み';
  $('start').disabled = false;
  $('start').onclick = () => location.reload();
}

function refreshRulesUI() {
  refreshCPUSettings();
  for (const [id, key] of [
    ['ruleArrows', 'arrows'],
    ['ruleBattle', 'battle'],
    ['ruleControl', 'control'],
    ['rulePosition', 'position'],
    ['ruleFormat', 'format'],
    ['ruleTarget', 'target'],
    ['ruleStrength', 'strength'],
    ['ruleField', 'field'],
    ['ruleIzume', 'izumeSmallAt'],
  ])
    $(id).value = String(cfg[key]);
  $('ruleControl').disabled = cfg.battle === 'individual';
  $('rulePosition').disabled = cfg.battle === 'individual';
  $('ruleField').disabled = cfg.battle === 'individual';
  $('positionRuleGroup').hidden = cfg.battle === 'individual';
  $('fieldRuleGroup').hidden = cfg.battle === 'individual';
  $('rulesSummary').textContent =
    (cfg.battle === 'team' ? '6人団体' : '個人') +
    ' / ' +
    cfg.arrows +
    '射' +
    (cfg.battle === 'team' ? ' ×6人' : '') +
    ' / ' +
    { tournament: '予選→決勝', league: '総当たりリーグ', normal: '記録会' }[cfg.format] +
    ' / ' +
    TARGETS[cfg.target].name;
  $('ruleNote').textContent =
    cfg.format === 'league'
      ? '全参加者との総当たり。勝利2点、引き分け1点。同勝点は総的中数で比較し、それも同じなら同順位です。'
      : cfg.format === 'tournament'
        ? '個人は120人出場・' +
          cfg.arrows +
          '射皆中で決勝進出。立ち位置は毎回抽選。決勝は各自一本ずつの射詰めで、全員失中なら続行し、毎射ごとに前詰め。アリーナは4射場24的を使い、12人以下になったら第2射場の6的だけを入れ替えて使用。以後も第2射場1番（全体7番）から詰めます。2〜8位は勝ち残り射数順。同じ射で脱落した人だけが共通の線的で遠近競射します。団体は64チーム・上位16チーム。通過線同中は各自2射、決勝同中は各自1射で決着まで続行。NPC設定は集団の平均で、個々の実力は異なります。'
        : (cfg.arrows === 2 ? '一手は各自2射。' : '一立は各自4射。') +
          '団体は自分のみ／6人操作。個人の立順と射場・持ち的は毎回ランダムです。NPC設定は全体の平均的中率で、選手ごとに実力差があります。';
  updateBest();
}
$('rulesOpen').onclick = () => {
  refreshRulesUI();
  $('rulesDialog').showModal();
};
$('rulesClose').onclick = () => $('rulesDialog').close();
$('boardButton').onclick = () => {
  if (['uchi', 'hiki', 'kai', 'flight', 'aftermath'].includes(state)) return;
  boardView = !boardView;
  $('boardButton').setAttribute('aria-pressed', String(boardView));
};
for (const [id, key] of [
  ['ruleArrows', 'arrows'],
  ['ruleBattle', 'battle'],
  ['ruleControl', 'control'],
  ['rulePosition', 'position'],
  ['ruleFormat', 'format'],
  ['ruleTarget', 'target'],
  ['ruleStrength', 'strength'],
  ['ruleField', 'field'],
  ['ruleIzume', 'izumeSmallAt'],
])
  $(id).onchange = () => {
    cfg[key] = ['arrows', 'position', 'izumeSmallAt'].includes(key) ? +$(id).value : $(id).value;
    if (cfg.battle === 'individual') cfg.control = 'solo';
    cfg.coach = cfg.battle === 'team' && cfg.control === 'coach';
    if (key === 'strength') {
      cfg.allyMean = null;
      cfg.opponentMean = null;
      refreshCPUSettings();
    }
    persist();
    setLane(playerLane());
    refreshTargets();
    refreshRulesUI();
    updateBoard(0);
  };
refreshRulesUI();
setLane(playerLane());
refreshTargets();

$('roundDialog').addEventListener('cancel', (e) => e.preventDefault());
$('roundAbort').onclick = home;

$('boardSide').onchange = () => setBoardSide($('boardSide').value);

globalThis.AsobiRoom?.connect({ active: () => !!session && !session.finished });
// A live press can end inside the common dialog. Never interpret that release
// as a shot. Continue from exactly the same draw when the archer holds again.
document.addEventListener('asobi:pause', () => {
  if (!held) return;
  if (!held.preview && ['uchi', 'hiki', 'kai'].includes(state)) mustRehold = true;
  letGo();
  renderHUD();
});
document.addEventListener('asobi:resume', () => {
  restartClock();
  if (mustRehold) renderHUD();
  redraw();
});
