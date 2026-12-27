const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { T, clamp, lerp, smooth, vec } from './engine.js?v=kyudo20261227';
import {
  DEFAULTS,
  BOWS,
  ARROWS,
  FEATHERS,
  THREADS,
  GRIPS,
  STAGES,
  STEPS,
  bowFor,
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
  solveRelease,
  swayAt,
  chargeStep,
  shotVerdict,
  targetContains,
} from './flight.js?v=kyudo20261227';
import { buildGear, FORWARD, LENGTH } from './gear.js?v=kyudo20261227';
import { buildArchers, dress, poseOther } from './archers.js?v=kyudo20261227';
import { createRange, printTarget } from './range.js?v=kyudo20261227';
import { sceneryCache } from './scenery-cache.js?v=kyudo20261227';
import { CompatibilityRenderer } from './software.js?v=kyudo20261227';
import { cameraRig, aimAngle, intoDraw, alignSight } from './lens.js?v=kyudo20261227';
import { member, appearance, restoreRoster, editRoster } from './roster.js?v=kyudo20261227';
import { meetBook, archiveMeet } from './records.js?v=kyudo20261227';
import { athlete } from './athletes.js?v=kyudo20261227';
import { tieSize, MAX_LANES, POSITIONS_BY_SIZE, LANE_SPACING, selectTarget, placeRoster, distanceGroups, compareDistance, splitCutoff } from './competition.js?v=kyudo20261227';
import { leagueController } from './league.js?v=kyudo20261227';
import { individualEntries, chooseEntry, qualifyingBlock } from './entries.js?v=kyudo20261227';
import { ENTRY_TIME, LINE_TIME, SALUTE_TIME, SET_FEET, entekiYaw, positionOnLine, lineMotion } from './footwork.js?v=kyudo20261227';
import { arrowKind, nockingCue, readyAt } from './yatsugae.js?v=kyudo20261227';
import { actionAt, recover, tailAt } from './sequence.js?v=kyudo20261227';
import { prepareInterval, hookInterval, liftInterval, prepAge, intervalMotion } from './interval.js?v=kyudo20261227';
import { meetModel, cpuTrajectory, shotContext, orderFor, score, count } from './team.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';
import { replayFrame, slowEnd } from './replay.js?v=kyudo20261227';
import { shootingForm, atMewari } from './form.js?v=kyudo20261227';
import { soundscape } from './sound.js?v=kyudo20261227';
import { LANDING_SECONDS, landingView } from './landing.js?v=kyudo20261227';
import { makeInk } from './ink.js?v=kyudo20261227';
import { stationFrame, namePlate } from './signs.js?v=kyudo20261227';
import { disposeModel } from '../asobi-mesh.js?v=20261220';
import { dropArrow } from './shitsu.js?v=kyudo20261227';
import { startDraw, dragDraw, tickDraw, drawCue, drawForm, paceCue } from './draw-control.js?v=kyudo20261227';
import { timeline } from './pacing.js?v=kyudo20261227';
import { ENTEKI, ENTEKI_RINGS } from './enteki.js?v=kyudo20261227';
import { fixture, speeds, important } from './taikai.js?v=kyudo20261227';
import { localDesk, board as scoreSheet, compact } from './taikai-desk.js?v=kyudo20261227';
import { randomStream } from './athletes.js?v=kyudo20261227';
import { timingFor, presets as styles } from './shooting-profile.js?v=kyudo20261227';
import { entekiLaneX,entekiTargetX } from './targets.js?v=kyudo20261227';
import { enkinPanel } from './mato.js?v=kyudo20261227';
import { distanceLabel as metric,groundMeasurements } from './sen.js?v=kyudo20261227';
import { localView, watchCamera, installViewing, tapeCaption, tapeShot } from './viewing.js?v=kyudo20261227';

let local=null, beforeLocal, manual=null, previousFirst=1, localRules, tape=null;
const skipped=key=>!!local?.rules.skip.includes(key);
const activeSide=()=>manual?.side??0;
const $ = (id) => document.getElementById(id);
// When entry is skipped, the next stand can start before the previous
// anchor's close-up ends. Keep those shafts on the mat until the cut.
const awaitingRetrieval = new Set();
const landing = landingView($('landingView'), () => {
  for (const arrow of awaitingRetrieval) arrow.visible = false;
  awaitingRetrieval.clear();
});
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
let editor;
function playerIdentity(index = 0) {
  const person = member(cfg,index,profilePlayerName());
  return { ...person, key:'player-'+person.slotId+(outdoors()?'-'+cfg.farTarget:'') };
}
function equipment() {
  return { ...cfg, ...activePerson(), target:targetType() };
}
let cpuSerial = 0;
function cpuIdentity(college, index, gender) {
  const key = college+'-'+gender+'-'+index;
  const family = ['石川','前田','草野','宮本','西野','水野','大野','近藤','北村','森','岡田','上田','工藤','松原','岩崎','青木','本田','小川','藤原','赤木','橋口','横山','吉田','今井','村上','朝倉'];
  const names = gender==='female' ? ['葵','澪','結衣','千尋','楓','春香','紬','沙月','美咲','凛','彩','琴音'] : ['悠人','駿','蓮','陸','誠','航','樹','律','拓海','渉','颯太','圭'];
  const code = [...college].reduce((n,c)=>n*31+c.charCodeAt(0),0);
  const initial = family[(code + index*7)%family.length]+' '+names[(code*3+index*5)%names.length];
  return { key, uid:++cpuSerial, college, initial, arrow:cfg.arrow, feather:cfg.feather, thread:cfg.thread, name:college+'大学 '+initial, ...appearance(key,gender,cfg.cpuStyle) };
}
function division(index=0) {
  return cfg.division==='separate' ? (index%2 ? 'female':'male') : cfg.division;
}
function tieDescription(){return cfg.battle==='team' && cfg.tieArrows===2?'一手競射、以後は一本競射':'各自'+cfg.tieArrows+'射の競射'}
function positions(){return POSITIONS_BY_SIZE[cfg.lanes];}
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
  return session?.qualGroup?.length || collegeFieldCount() * cfg.lanes;
}
function fieldLabel(field) {
  if(local)return (field?'後射場':'前射場');
  if (outdoors()) return '遠的射場';
  return cfg.mode === 'arena' ? '第' + (field + 1) + '射場' : field === 0 ? '前射場' : '後ろ射場';
}
function opponentField() {
  if(local)return 1-activeSide();
  return cfg.mode === 'arena' ? (playerField() + 1) % 4 : 1 - playerField();
}
function sharedTargetField() {
  if(local)return 0;
  return cfg.mode === 'arena' ? 1 : 0;
}
function layerForField(field) {
  return field === playerField() ? 'home' : field === opponentField() ? 'rear' : 'field-' + field;
}
function boardPosition(field, mode=cfg.mode) {
  return mode === 'arena' ? [29, 2.05, -2.05, -29][field] : [11.8, -11.8, 0, 0][field];
}
function personForSlot(field,lane) {
  if(local)return local.teams[field]?.members[lane];
  if (!session) return playerIdentity(editor?.idx() || 0);
  if (cfg.battle === 'individual') {
    if (match?.opponent && field===opponentField()) return match.opponent;
    for(const [id,slot] of session.finalSlots || []) {
      if(slot.field===field && slot.lane===lane) return session.entrants.find(p=>p.id===id);
    }
    return session.qualGroup.find(r=>r.slot.field===field && r.slot.lane===lane);
  }
  if (field===playerField()) return liveHomeTeam().members[lane];
  if (field===opponentField() && match?.opponent) return match.opponent.members[lane];
  const fields=Array.from({length:collegeFieldCount()},(_,i)=>i).filter(f=>f!==playerField());
  const other=session.rivals[fields.indexOf(field)];
  return other?.members[lane];
}
function activePerson() {
  if(local)return manual?.person || local.teams[0].members[0];
  if (!session) return playerIdentity(custom ? editor?.idx() || 0 : 0);
  return cfg.battle==='individual' ? session.watchHome || session.entrants.find(p=>p.id===session.activeId)
    : liveHomeTeam()?.members[activeLane] || playerIdentity();
}
function playerLane() {
  if(local)return manual?.lane??0;
  if (outdoors()) return 0;
  return cfg.battle === 'individual' && session?.placement ? session.placement.lane : cfg.position - 1;
}
function playerField() {
  if(local)return activeSide();
  if (outdoors()) return 0;
  return cfg.battle === 'individual' && session?.placement
    ? session.placement.field
    : ['back', 'dual-back'].includes(cfg.field)
      ? 1
      : 0;
}
function individualScene() {
  return (
    cfg.battle === 'individual' &&
    cfg.format !== 'normal' &&
    session &&
    ['qualifier', 'izume', 'enkin'].includes(match?.phase)
  );
}
function dualField() {
  if (cfg.battle === 'individual' && cfg.format !== 'normal' && session) return true;
  return ['dual', 'dual-back'].includes(cfg.field) && cfg.mode !== 'school';
}
function laneX(lane, field = playerField(), mode = cfg.mode, lanes=cfg.lanes) {
  if (mode === 'enteki') return local ? entekiLaneX(lane,field,lanes,lanes>1) : 0;
  if(!tape && local?.round.line)field=0;
  return ((lanes-1)/2-lane)*LANE_SPACING + (mode === 'arena' ? [20.4, 8.4, -8.4, -20.4][field] : field === 0 ? 5.1 : -5.1);
}
function faceX(x,field=playerField()){
  return local && outdoors() && cfg.lanes===3 ? entekiTargetX(field,3,true) : x;
}
function floorHeight() {
  return cfg.mode === 'arena' ? 0.16 : 0;
}
function fieldActive(field) {
  if(local)return field<2;
  if (field >= collegeFieldCount()) return false;
  if (individualScene()) return [...session.finalSlots.values()].some(slot=>slot.field===field);
  if (match?.opponent || match?.phase==='normal') return field===playerField() || (dualField() && field===opponentField());
  return cfg.mode === 'arena' || dualField() || field === playerField();
}

const outdoors = () => cfg.mode === 'enteki';
const pointRound = () => outdoors() && targetType() === 'enteki';
const farRule = () => pointRound() ? '得点制' : '的中制';
const rangeLength = () => outdoors() ? ENTEKI.range : 28;
function targetType() { return local ? local.round.target : outdoors() ? cfg.farTarget : selectTarget(cfg,match); }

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
  if (Number.isInteger(+v.weight) && +v.weight>=10 && +v.weight<=40) cfg.weight = +v.weight;
  if ([2, 4, 12, 20, 24, 100].includes(+v.arrows)) cfg.arrows = +v.arrows;
  if ([0, 4, 5, 6, 9].includes(v.izumeSmallAt)) cfg.izumeSmallAt = +v.izumeSmallAt;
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
  quality: { auto: 1, low: 1, standard: 1, high: 1, ultra:1 },
  battle: { individual: 1, team: 1 },
  control: { solo: 1, all: 1, coach: 1 },
  format: { normal: 1, tournament: 1, league: 1 },
  target: TARGETS,
  strength: STRENGTHS,
  tsunomi: TSUNOMI,
  field: { front: 1, back: 1, dual: 1, 'dual-back': 1 },
}))
  if (!Object.hasOwn(values, cfg[key])) cfg[key] = DEFAULTS[key];
let savedRoster;
try { savedRoster=JSON.parse(localStorage.getItem('asobiroom-kyudo-equipment-v1')); } catch {}
restoreRoster(cfg,savedRoster || {});
cfg.cpuTempo=[1,2,4].includes(savedRoster?.cpuTempo)?savedRoster.cpuTempo:2;
function normalizeControl() {
  if(cfg.battle==='individual' && (cfg.control==='coach' || cfg.format!=='tournament'))cfg.control='solo';
  cfg.coach=cfg.battle==='team' && cfg.control==='coach';
}
normalizeControl();
// Range-specific preferences must not erase a near-range league or roster.
if (cfg.target.startsWith('enteki')) cfg.target = 'standard';
cfg.farTarget = savedRoster?.farTarget === 'entekiKasumi' ? 'entekiKasumi' : 'enteki';
cfg.farArrows = [2,4,12,20].includes(savedRoster?.farArrows) ? savedRoster.farArrows : 4;
cfg.prepareFrom = ['full','torikake','hiki'].includes(savedRoster?.prepareFrom) ? savedRoster.prepareFrom : 'full';
cfg.autoNext = savedRoster?.autoNext !== false;
cfg.sightEnabled = savedRoster?.sightEnabled !== false;
let nearSettings;
function selectVenue(mode) {
  if (nearSettings) Object.assign(cfg, nearSettings);
  cfg.mode = mode;
  nearSettings = null;
  if (outdoors()) {
    const rules = {battle:'individual', control:'solo', coach:false, field:'front', format:'normal', arrows:cfg.farArrows};
    nearSettings = Object.fromEntries(Object.keys(rules).map(key=>[key,cfg[key]]));
    Object.assign(cfg,rules);
  }
}
selectVenue(cfg.mode);
const persist = () => {
  if(local)return;
  try {
    localStorage.setItem('asobiroom-kyudo-equipment-v1', JSON.stringify({...cfg,...nearSettings}));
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
  stroke = null,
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
  actions = new Map(),
  boardView = false,
  turnClock = 0,
  mentalPulse = 0;
const minds = Array.from({ length: MAX_LANES*2 }, () => ({ base: 0, anxiety: 0, branch: 'normal', streak: 0 }));
function mentalIndex(){
  if(manual)return manual.side*MAX_LANES+manual.lane;
  return cfg.battle==='individual' && session ? activePerson().rosterIndex ?? activeLane : activeLane;
}
function mentalState() {
  if (cfg.mode === 'school' || local?.rules.pressure===false) return { label: '稽古 / 自分の呼吸', sway: 1, fill: 1, breath: 1, pressure: false };
  const m = minds[mentalIndex()],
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
    const n = (local?.rng??Math.random)();
    m.base = n < 0.32 ? 0.05 : n < 0.78 ? 0.35 : 0.9;
    m.anxiety = 0;
    m.branch = 'normal';
  }
}
function prepareMental() {
  const m = minds[mentalIndex()];
  m.branch = 'normal';
  if(local?.rules.pressure===false)return;
  if (
    cfg.mode !== 'school' &&
    (m.streak % 4 === 3 || match?.phase === 'izume' || ['team', 'teamTie'].includes(match?.phase))
  ) {
    m.branch = (local?.rng??Math.random)() < 0.55 - m.base * 0.18 ? 'zone' : 'pressure';
    notify(m.branch === 'zone' ? '不思議と静かだ。無心で一射。' : '勝負の一射。呼吸から、整える。');
  }
}
function afterMental(hit) {
  const m = minds[mentalIndex()];
  if (hit) {
    m.streak++;
    m.anxiety = 0;
    m.base *= 0.55;
  } else {
    m.streak = 0;
    if (cfg.mode !== 'school' && (local?.rng??Math.random)() < 0.18 + m.base * 0.6) m.anxiety = clamp(m.anxiety + 0.45, 0, 1);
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
  boardLayers = { home: Array(cfg.lanes*4).fill(null) };
const materials = new Map(),
  geos = new Map();
const audio = soundscape(cfg);
function applyEquipment() {
  gear?.set(equipment());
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
  if (outdoors() && (!local || cfg.lanes===1)) return range?.update(1, 0, dt, 1);
  if(local)return range?.update(3, local.round.line?0:-1, dt, cfg.lanes);
  range?.update(visibleFields(), match?.phase === 'enkin' ? sharedTargetField() : -1, dt, cfg.lanes);
}
let scenery, constrained=false;
function paintWorld(seconds){
  if(software) return renderer.render(scene,camera,seconds);
  const reuse=cfg.quality==='low' || (cfg.quality==='auto' && constrained);
  const roof=stageGroups[cfg.mode]?.userData.roof?.visible;
  return scenery.draw(scene,camera,scene.userData.rangeLayout+':'+roof,reuse);
}
// Render two camera samples of one world. Scissor rectangles share the same
// GPU context, model poses, arrow positions and fixed-step simulation.
function splitView(meet,turns,when,at,height,flights,clip=false){
  const {w,h}=viewport,portrait=w/h<.91;
  const tray=localView.hide||clip?0:viewport.tray;
  const width=Math.max(2,w-(portrait?0:tray)),heightPx=Math.max(2,h-(clip?$('tape').offsetHeight+10:portrait?tray:0));
  const tileW=portrait?width:Math.floor(width/2),tileH=portrait?Math.floor(heightPx/2):heightPx;
  const fields=meet.teams[0].members.length;
  if(software || fields<2)return false;
  const pass=camera.clone();
  try{
    renderer.setScissorTest(true);
    for(let i=0;i<2;i++){
      const x=i&&!portrait?tileW:0,y=h-(portrait?(i+1)*tileH:tileH);
      const focus=turns.get(i)?.lane??Math.floor((fields-1)/2);
      const selected=i+'-'+focus;
      watchCamera(pass,meet,turns,lineup,when,{w:tileW,h:tileH,tray:0},at,height,flights,false,{camera:'focus',selected});
      range.air(when,wind,true,pass);
      actors.sync(pass);gear.sync();
      renderer.setViewport(x,y,tileW,tileH);
      renderer.setScissor(x,y,tileW-Number(!portrait),tileH-Number(portrait));
      renderer.render(scene,pass);
    }
  }finally{
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,w,h);
    renderer.setScissor(0,0,w,h);
  }
  return true;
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
    scenery=sceneryCache(renderer);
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
      scenery?.dispose();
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
  return cfg.quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, cfg.quality === 'ultra' ? 3 : cfg.quality === 'high' ? 2 : cfg.quality === 'standard'?1.35:1.5);
}
function switchStage() {
  if (!range) return;
  boardBatchDirty = true;
  for (const st of boardStations) st.g.position.x = boardPosition(st.field);
  range.switchTo(cfg.mode);
  windSock.visible = !outdoors();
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
  const sway = state === 'kai' ? swayAt(equipment(), clock, kai, focus, mentalState()) : { x: 0, y: 0 };
  const form = shootingForm(equipment(), atDrawStart() ? 'hiki' : state, atDrawStart() ? 0 : stateAge, renderPlayerX(), floorHeight(), aim, sway, wind, charge, faceX(renderPlayerX()));
  return { form, sway };
}
let replayStarted = null;
function setReplay(play) {
  replayStarted = play ? clock : null;
  if (play) {
    boardView = false;
    $('popup').classList.remove('show');
  }
  if (gear) gear.replayArrow.visible = false;
  put('formReplay', play ? '再生を終了' : '離れを再生');
  $('formReplay').setAttribute('aria-pressed', String(play));
}
// Keep the arms extended on screen for a full beat after the close-up.
const inspectTime = () => flight?.inspection ?? 0;
function drawPose(human, x, height, replay) {
  const after = flight && ['flight', 'aftermath', 'review'].includes(state);
  const atHome = state === 'menu' || state === 'result';
  const pose = after
    ? flight.form
    : atHome
      ? shootingForm(equipment(), 'kai', 0, x, height, { x: 0, y: 0 }, { x: 0, y: 0 }, 0, 100)
      : liveForm().form;
  archer.position.set(x, height, 0);
  const kind = atHome ? 'single' : match.kind;
  const { nock, dir } = poseShooter({
    kind, yaw:entekiYaw(x,faceX(x)), row:atHome?0:shotRow(),goal:atHome?1:match.goal,
    priorTurn:atHome?undefined:match.personal?.priorTurn,
    human, gear, pose, phase: atDrawStart() ? 'hiki' : state,
    age: atDrawStart() ? 0 : state === 'aftermath' ? Math.max(0,stateAge-inspectTime()) : stateAge,
    clock, blend: firstBlend,
    flight: after ? flight : null, quiet: reduced, ...replay,
  });
  if (after && flight.fault) dropArrow(flight.arrow,pose,clock-flight.releasedAt);
  if (!after && ['menu', 'prep', 'breathe', 'uchi', 'hiki', 'kai'].includes(state)) {
    activeArrow = manualArrow();
    gear.equip(activeArrow);
    activeArrow.otoya = kind === 'otoya';
    activeArrow.visible = true;
    activeArrow.position.copy(nock);
    activeArrow.quaternion.setFromUnitVectors(FORWARD, dir);
  }
}
// A nocking clock belongs to a position within a field, never to the
// match-wide cursor. The cursor still grants exactly one scoring ticket.
const slotKey=(field,lane)=>field*MAX_LANES+lane;
const managerLine=()=>local ? local.allCPU && !local.alternate : spectator.active;
function cadence(field,lane,row,person) {
  const self=local ? person?.human : field===playerField() && controlledLane(lane);
  const timing=timingFor(person||{},row);
  const speed=self ? 1 : local ? (local.rules.tempo[field]||1) : spectator.active ? 1 : cfg.cpuTempo;
  const rhythm=person?.ability?.tempo??1;
  return {lane,field,speed,timing,rhythm,manager:managerLine()};
}
function slotPlan(field,lane,row,person,commit=false) {
  const key=slotKey(field,lane);
  const saved=match.plans.get(key);
  if(saved?.row===row)return saved;
  const prior=match.tails.get(key)?.plan;
  const start=row%4 ? prior?.end : row ? match.stands.get(field)?.at : match.entered+ENTRY_TIME;
  const plan=prepareInterval({...cadence(field,lane,row,person),start:start??clock,
    row,goal:match.goal,priorTurn:row%4?prior?.turn:undefined});
  if(commit)match.plans.set(key,plan);
  return plan;
}
function orderAt(field){
  if(local)return local.round.fields[field].order;
  if(field===playerField())return match.order;
  if(field===opponentField() && match.opponent)return match.awayOrder;
  return Array.from({length:cfg.lanes},(_,i)=>i);
}
// Notify only the neighbour(s) entitled to move. In a two-person line
// the third position is still holding its first shaft. It will pick up
// the cue once its own bow has been lowered.
function cueLine(field,lane,plan){
  if(cfg.battle!=='team'||cfg.lanes<2||local?.rules.order==='free')return;
  const order=orderAt(field);
  let prior=plan, i=order.indexOf(lane), row=plan.row;
  if(i<0)return;
  for(let depth=1;depth<order.length && depth<=2;depth++) {
    if(++i===order.length){i=0;row++}
    if(row>=match.goal || Math.floor(row/4)!==Math.floor(plan.row/4))return;
    const next=order[i], person=personForSlot(field,next);
    if(!person || (match.laneShots.get(slotKey(field,next))||0)!==row)return;
    const p=slotPlan(field,next,row,person,true);
    const options=cadence(field,next,row,person);
    hookInterval(p,prior,options);
    if(!options.manager || depth>1)return;
    liftInterval(p,prior,options);
    prior=p;
  }
}
// During a long match one field can already be returning with its next
// four arrows while the other is still finishing the preceding stand.
function changeStand(field,lane,shot){
  const row=shot+1;
  if(row>=match.goal || row%4 || match.stands.get(field)?.row===row)return;
  const members=cfg.battle==='team'?orderAt(field):[lane];
  if(members.some(i=>match.laneShots.get(slotKey(field,i))!==row))return;
  const leave=Math.max(clock,...members.map(i=>match.tails.get(slotKey(field,i))?.plan.end||0));
  const omit=key=>local ? !local.allCPU&&skipped(key) : !spectator.active&&cfg.prepareFrom!=='full';
  const enter=leave+(omit('entry')?0:LINE_TIME);
  const at=enter+(omit('entry')?0:SALUTE_TIME)+(omit('feet')?0:LINE_TIME);
  const stand={field,row,leave,enter,at};
  match.stands.set(field,stand);
  if(local){
    (local.round.moves??=[]).push(stand);
    local.round.fields[field].ready=at;
  }
}
function stepBetween(stand,now){
  if(!stand || now<stand.leave || now>=stand.at)return null;
  if(now<stand.enter)return {phase:'exit',kind:'empty',progress:(now-stand.leave)/LINE_TIME};
  return lineMotion({entered:stand.at-ENTRY_TIME},now);
}
function playerMove(){
  return lineMotion(match,clock,session.activeId)||stepBetween(match.stands.get(playerField()),clock);
}
function clearField(field){
  for(const c of boardCells)if(c.field===field)turnPanel(c,null,true);
  const keep = landing.current?.arrow?.localSide === field;
  for(const a of [...npcPool,...arrowPool])if(a.localSide===field){
    if (keep && a.visible) awaitingRetrieval.add(a);
    else a.visible=false;
  }
  if(local){
    boardLayers['field-'+field]=Array(cfg.lanes*4).fill(null);
    return;
  }
  for(const key of Object.keys(boardLayers))
    if(fieldForLayer(key)===field)boardLayers[key].fill(null);
  if(field===playerField()){
    resetImpactHistory();rollMental();setBoardHeading();
  }
}
// Assign a unique physical shaft to each slot in a four-arrow stand.
// The same archer can be human or CPU. Ownership never crosses fields.
function teamArrow(field,lane,row){
  const slot=(row%4)*MAX_LANES+lane;
  const a=field===0?arrowPool[slot]:npcPool[((field-1)*4*MAX_LANES+slot)%npcPool.length];
  awaitingRetrieval.delete(a);
  a.localSide=field;
  return a;
}
function manualArrow(){
  return cfg.battle==='team' && match && state!=='menu' ?
    teamArrow(playerField(),activeLane,shotRow()) : arrowPool[shotIndex%arrowPool.length];
}
function startPlan(field,lane,row,person){
  // Four arrows form one stand. No fifth shaft can appear until the
  // preceding stand is complete, including the last archer's lowering.
  if(row && row%4===0 && match.stands.get(field)?.row!==row) {
    match.stands.set(field,{row,at:clock});
  }
  const plan=slotPlan(field,lane,row,person,true);
  const options=cadence(field,lane,row,person);
  if(plan.hook==null) {
    // A free choice, or a block entered in the middle of a competition,
    // has no preceding lift signal. Never backdate the trigger.
    const already=plan.ready<clock;
    hookInterval(plan,null,options);
    if(already){plan.breath+=clock-plan.hook;plan.hook=clock}
  }
  return plan;
}
function registerTail(field,lane,plan,direction,shot){
  const key=slotKey(field,lane);
  match.tails.set(key,{plan,direction,shot});
  match.laneShots.set(key,plan.row+1);
  match.plans.delete(key);
  // The next shooting position already has its preparation clock. A
  // release unblocks its lift; no need to wait for zanshin or yudaoshi.
  cueLine(field,lane,plan);
}
function manualTail(){
  const plan=match.personal;
  const k={zanshin:skipped('hold')?0:1.05/.94,lower:skipped('lower')?0:1.05/.74};
  recover(plan,clock,k,flight.turn);
  Object.assign(flight,{row:plan.row,goal:plan.goal,priorTurn:plan.priorTurn});
  registerTail(playerField(),activeLane,plan,flight.form.dir,flight.shot);
}
function preparation(lane,field,id) {
  const key=slotKey(field,lane);
  const row=match.laneShots.get(key)||0, goal=match.goal;
  const kind=arrowKind(row,goal);
  const stand=match.stands.get(field);
  const move=lineMotion(match,clock,id)||stepBetween(stand,clock);
  if(move)return {row,goal,kind,...move};
  const turn=actions.get(field);
  const tail=match.tails.get(key);
  if(tail && clock<tail.plan.end)return tailAt(tail.plan,clock,tail.direction,tail.shot);
  if(turn?.lane===lane && turn.releasedAt==null)return actionAt(turn,clock);
  if(row>=goal || row && row%4===0 && (stand?.row!==row||clock<stand.leave))
    return {phase:'done',row,goal,kind:'empty'};
  const plan=slotPlan(field,lane,row,personForSlot(field,lane));
  return intervalMotion(plan,clock);
}
function laneVisible(lane, field) {
  if(local) return lane<cfg.lanes && (!(local.round.line || (outdoors()&&cfg.lanes===1)) ||
    field===(manual?.side??local.round.fields.find(f=>f.turn)?.side??spectator.current?.field??0));
  if (outdoors()) return lane===0 && field===0;
  if (lane >= cfg.lanes) return false;
  if (!match) return true;
  if (cfg.battle === 'individual') {
    if (match.opponent) return lane === playerLane();
    return true;
  }
  const team = field === playerField() ? liveHomeTeam() : match.opponent;
  if (!team || cfg.division!=='separate') return true;
  const turn=actions.get(field);
  const order=field===playerField()?match.order:match.awayOrder;
  const current=turn?.lane ?? order[Math.min(match.cursor,match.goal*cfg.lanes-1)%cfg.lanes];
  return team.members[lane].gender===team.members[current].gender;
}
function pose(dt) {
  if (!bow) return;
  const { w, h, tray, poster, zoom } = viewport;
  const height = floorHeight(),
    x = renderPlayerX();
  const finals = individualScene(),
    watch = spectator.active && session && !session.finished;
  const roof = stageGroups[cfg.mode]?.userData.roof;
  if (roof) roof.visible = !watch || !(local || spectator.camera === 'wide');
  const participants = finals ? new Set(finalParticipants().map((p) => p.id)) : null;
  const active =
    !watch &&
    !(state==='review' && !flight?.fault && !boardView && replayStarted==null && shotRow()+1<match.goal) &&
    !['npc', 'process', 'intermission', 'eliminated'].includes(state) &&
    (!finals || (participants.has(session.activeId) && session.finalSlots?.has(session.activeId)));
  const atHome = state === 'menu' || state === 'result';
  const chase = state === 'flight' && !flight.early;
  firstBlend = chase ? 1 : intoDraw(state, stateAge);
  const inspecting = !!landing.current;
  const board = boardView;
  $('stage').classList.toggle('board-focus', board && !watch);
  if (!atHome) $('stage').classList.toggle('board-open', boardView);
  const behind = inspecting || board || (state === 'flight' && !flight.early && flight.age > 0.1);
  archer.visible = active && !behind && (!custom || inspector === 'uniform');
  bow.visible = active && !behind;
  if (archer.visible) {
    dress(actors.human, activePerson(), uniformFor);
  }
  const replay = replayStarted != null && state === 'review' && !board && flight
    ? replayFrame(flight, clock - replayStarted, gear.replayArrow) : null;
  if (!replay && replayStarted != null) setReplay(false);
  if (active && !inspecting) drawPose(actors.human, x, height, replay);
  else gear.spareArrow.visible = false;
  const landed = landing.current || (state === 'aftermath' ? flight : null);
  if (landed?.rest) {
    // Flex around the contact. If this was a fan, the paper and the shaft
    // follow the same pivot throughout the fall and recovery.
    const { dir, tip, mount, offset } = landed.rest,
      t = clock - landed.landedAt;
    const flex = dir.clone();
    if (mount) {
      tip.copy(offset).applyQuaternion(mount.quaternion).add(mount.position);
      flex.applyQuaternion(mount.quaternion);
    }
    if (!reduced) {
      flex.x += Math.sin(81 * t) * Math.exp(-10 * t) * 0.026;
      flex.y += Math.sin(97 * t) * Math.exp(-13 * t) * 0.017;
    }
    plant(landed.arrow, tip, flex.normalize());
  }
  // The frontal close-up looks straight down the line. A neighbour's
  // feathers and feet would otherwise overlap the featured archer.
  const closeUp = state === 'prep' && !board;
  const dropping = flight?.fault && (state === 'aftermath' || state === 'review') && !board;
  for (const o of lineup) {
    const { lane, field } = o;
    o.g.visible =
      !atHome &&
      !behind &&
      firstBlend < 0.83 &&
      fieldActive(field) && laneVisible(lane,field) &&
      !closeUp && !dropping &&
      !(active && field === playerField() && lane === activeLane);
    if (!o.g.visible) continue;
    if (finals) {
      const assigned = [...session.finalSlots].find(
        ([id, slot]) => participants.has(id) && slot.lane === lane && slot.field === field,
      );
      o.g.visible = !!assigned && !(active && assigned[0] === session.activeId);
      if (!o.g.visible) continue;
    }
    const person=actions.get(field)?.lane===lane ? actions.get(field).person : personForSlot(field,lane);
    if(!person){o.g.visible=false;continue}
    dress(o,person,uniformFor);
    const motion = preparation(lane, field, person.id);
    const lineX=laneX(lane,field);
    positionOnLine(o,motion,lineX,height,entekiYaw(lineX,faceX(lineX,field)));
    poseOther(o, clock, motion);
  }
  const f = boardView && boardSide !== 'home' ? opponentField() : playerField();
  const result = spectator.allyLast;
  const c = result && clock <= result.expires ? result : spectator.current;
  const following =
    finals && !participants.has(session.activeId) ? [...session.finalSlots].find(([id]) => participants.has(id))?.[1] : null;
  const viewX = following ? laneX(following.lane, following.field) : x;
  const spot = c ? laneX(c.lane, c.field) : viewX;
  compose({
    dt,
    mode: cfg.mode,
    equipment:equipment(), lanes:cfg.lanes,
    state,
    age: stateAge,
    replay,
    nocking: closeUp ? { kind: match.kind, t: stateAge } : null,
    procession: state === 'process' && playerMove(),
    x,
    height,
    viewX, targetX:faceX(x),
    width: w,
    screenHeight: h,
    custom,
    customYaw,
    inspect: inspector,
    flight,
    landing: landing.current,
    board: board ? boardStations[f].g.position.x : null,
    spectator: watch ? spectator.camera : null,
    slot: { x: spot, impact: c?.impact },
    blend: firstBlend,
    quiet: reduced,
    aimAngle: zoom,
    tray,
    poster,
  });
  if(!inspecting && watch && local)watchCamera(camera,local,actions,lineup,clock,viewport,laneX,floorHeight(),npcFlights);
  else if(!inspecting && watch && spectator.camera==='wide' && cfg.battle==='team'){
    // Frame the actual shooting line. The former fixed overview looked
    // into the roof on a single-field practice and cropped both feet.
    const fields=Array.from({length:collegeFieldCount()},(_,i)=>i).filter(fieldActive);
    const at=(lane,edge)=>laneX(lane,edge?fields.at(-1):fields[0]);
    watchCamera(camera,{mode:cfg.mode,teams:[liveHomeTeam()]},actions,lineup,clock,viewport,at,
      floorHeight(),npcFlights,false,{camera:fields.length>1?'wide':'front',selected:''});
  }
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
  range.air(clock, wind, software || reduced || firstBlend > 0.63 || behind || custom, camera);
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
    const title = stationFrame(station, fieldLabel(field), positions());
    boardStations.push({ g: station, title, field });
    for (let row = 0; row < 4; row++)
      for (let lane = 0; lane < MAX_LANES; lane++) {
        const pivot = group(station),
          x = ((cfg.lanes-1)/2 - lane) * 0.5;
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
      buckets.get(key).items.push({ mesh: o, field: cell.field, lane:cell.lane });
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
function syncBoardBatch(enabled=visibleBoards(), lanes=cfg.lanes) {
  if (!scene) return;
  const mask = (tape?.clip.mode??cfg.mode) + ':' + enabled + ':' + lanes;
  if (!boardBatchDirty && mask === boardBatchMask) return;
  boardBatchDirty = false;
  boardBatchMask = mask;
  if (boardStations[0]?.lanes !== lanes) {
    for (const station of boardStations) {
      station.lanes=lanes;
      station.title.userData.setPositions?.(POSITIONS_BY_SIZE[lanes]);
    }
    for(const cell of boardCells) cell.g.position.x=((lanes-1)/2-cell.lane)*.5;
  }
  for (const station of boardStations) {
    station.g.visible = !!(enabled & (1 << station.field));
    station.g.updateMatrixWorld(true);
  }
  for (const b of boardBatches) {
    let n = 0;
    for (const o of b.items) if (o.lane<lanes && (enabled & (1 << o.field))) b.batch.setMatrixAt(n++, o.mesh.matrixWorld);
    b.batch.count = n;
    b.batch.instanceMatrix.needsUpdate = true;
  }
}
function fieldForLayer(side) {
  if(side.startsWith('rival-') && boardSide==='home'){
    const fields=Array.from({length:collegeFieldCount()},(_,f)=>f).filter(f=>f!==playerField()&&fieldActive(f));
    return fields[Number(side.slice(6))-1]??opponentField();
  }
  return side.startsWith('field-') ? +side.slice(6) : side === 'home' ? playerField() : opponentField();
}
function panel(field, lane, row = 0) {
  return boardCells[(field * 4 + row % 4) * MAX_LANES + lane];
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
        ? (personForSlot(station.field, 0)?.college || '—') + '大学'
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
  for (const key of Object.keys(boardLayers)) boardLayers[key] = Array(cfg.lanes*4).fill(null);
  for (const c of boardCells) turnPanel(c, null);
}
function preparePanel(field, lane, row = Math.floor((match?.cursor || 0) / cfg.lanes) % 4) {
  turnPanel(panel(field, lane, row), null);
}
function markBoard(row, lane, hit, side = 'home', reveal = false) {
  boardLayers[side] ??= Array(cfg.lanes*4).fill(null);
  boardLayers[side][(row % 4) * cfg.lanes + lane] = hit;
  const visible =
    side === 'home' ||
    side === boardSide ||
    (side === 'away' && match?.opponent) ||
    (side.startsWith('rival-') && boardSide==='home' && Number(side.slice(6)) <= (cfg.mode==='arena'?3:1)) ||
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
    for (let lane = 0; lane < cfg.lanes; lane++)
      turnPanel(panel(field, lane, row), boardLayers[layer]?.[row * cfg.lanes + lane] ?? null, true);
  setBoardHeading();
  boardView = true;
}
function checkKaichu(field, row, side) {
  if (!session) return;
  session.applause ??= new Set();
  const layer = boardLayers[side],
    block = match ? Math.floor(shotRow() / 4) : 0,
    key = match.id + ':' + block + ':' + side;
  for (let lane = 0; lane < cfg.lanes; lane++) {
    const k = key + ':vertical:' + lane;
    if (row === 3 && !session.applause.has(k) && [0, 1, 2, 3].every((r) => layer[r * cfg.lanes + lane] === true)) {
      session.applause.add(k);
      if(!session.fast && !spectator.skipping) audio.applause();
      notify(lane + 1 + '番 四射皆中！');
    }
  }
  const k = key + ':horizontal:' + row;
  if (
    cfg.battle === 'team' &&
    !session.applause.has(k) &&
    positions().every((_,l) => layer[row * cfg.lanes + l] === true)
  ) {
    session.applause.add(k);
    if(!session.fast && !spectator.skipping) audio.applause();
    notify(row + 1 + '射目 '+cfg.lanes+'人皆中！');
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
      if (c.click && !session?.fast && !spectator.skipping) audio.board();
    }
  }
}
function visibleBoards() {
  if (outdoors()) return 0;
  // A selected opponent's board also exists in a single-field match.
  // It does not add any extra targets or shooters to that match.
  return visibleFields() | (boardView && boardSide !== 'home' ? 1 << opponentField() : 0);
}
function contextFor(lane,row,own=match.homeScore,other=match.awayScore) {
  const individual=cfg.battle==='individual';
  return shotContext(match.phase,match.id,row,individual?0:lane,individual?1:cfg.lanes,match.goal,
    own,other,match.teamLabel==='決勝'||session.league?.round===6,cfg.mode==='school');
}
function enqueueNPC(person,lane,field,row,side,ctx,done) {
  const w=spectator.window;
  const n={person,lane,field,row,side,ctx,done,
    cheerKey:w?.person.uid===person.uid?w.key:match.id+':'+field+':'+lane+':'+row,
    cheerUsed:w?.person.uid===person.uid && w.used};
  npcQueue.push(n);
}
function beginNPC(n) {
  n.since=clock;
  n.kind=arrowKind(n.row,match.goal);
  n.speed=local ? (local.rules.tempo[n.field] || 1) : spectator.active?1:cfg.cpuTempo;
  n.timing=timingFor(n.person,n.row);
  n.sample=session.model.sample(n.person,n.ctx,targetType());
  n.equipment={...cfg,...n.person,target:targetType(),pan:n.field===0?.48:-.48};
  if(local)configureCPU(n);
  const plan=n.plan=startPlan(n.field,n.lane,n.row,n.person);
  if(local && !local.allCPU && (skipped('cpuPrep')||skipped('nock'))) {
    const breath=skipped('cpuPrep')?0:Math.max(0,plan.breath-Math.max(clock,plan.hook));
    plan.skipAt=clock;
    plan.breath=clock+breath;
    plan.hook=clock;
    plan.ready=Math.min(plan.ready,clock);
  }
  liftInterval(plan,null,{...cadence(n.field,n.lane,n.row,n.person),rhythm:n.sample.rhythm,notBefore:clock});
  // The next archer can be visible in hiki before the previous arrow
  // lands. Do not release or sample a result without acquiring the ticket.
  plan.launch=Math.max(clock+.2,plan.kai+n.sample.hold*n.timing.kai/n.speed);
  cueLine(n.field,n.lane,plan);
  Object.assign(n,cpuTrajectory(n.equipment,n.sample,wind,laneX(n.lane,n.field),floorHeight(),targetType(),faceX(laneX(n.lane,n.field),n.field)));
  actions.set(n.field,n);
  preparePanel(n.field,n.lane,n.row%4);
  if(n.field===playerField() || cfg.battle==='individual') spectator.current={person:n.person,lane:n.lane,field:n.field,impact:null};
}
function updateNPC(dt) {
  for (const [field,n] of actions) {
    if(n.releasedAt!==undefined) {
      if(n.landed) actions.delete(field);
      continue;
    }
    if(clock<n.plan.launch)continue;
    if(local)n.ticket.phase='flight';
    n.releasedAt=clock;
    recover(n.plan,clock,n.timing);
    registerTail(n.field,n.lane,n.plan,n.direction,n.shot);
    n.arrow=cfg.battle==='team'?teamArrow(n.field,n.lane,n.row):npcPool[npcPoolIndex++%npcPool.length];
    gear.equip(n.arrow,n.equipment);
    n.arrow.otoya=n.kind==='otoya';
    n.arrow.visible=true;
    n.age=0;
    npcFlights.push(n);
    n.equipment.contactTime=n.shot.contactTime;
    n.equipment.replayRate=spectator.active?watchRate():1;
    if(!session.fast && !spectator.skipping) audio.release(n.equipment,.52,false);
  }
  for(let i=npcQueue.length-1;i>=0;i--) {
    const n=npcQueue[i];
    if(actions.has(n.field) || npcQueue.findIndex(other=>other.field===n.field)!==i)continue;
    npcQueue.splice(i,1);
    beginNPC(n);
  }
  for(let i=npcFlights.length-1;i>=0;i--) {
    const n=npcFlights[i], s=n.shot;
    n.age=Math.min(s.contactTime,n.age+dt);
    const p=flightAt(s,n.age), dir=vec(p.vx,p.vy,p.vz).normalize(), point=vec(p.x,p.y,p.z);
    plant(n.arrow,point,dir);
    n.arrow.rotateZ((n.kind==='otoya'?-1:1)*n.age*16);
    if(n.age<s.contactTime)continue;
    npcFlights.splice(i,1);
    n.landed=true;
    const type=n.sample.type;
    n.hit=!s.ground && targetContains(type,s.impact.x,s.impact.y,s.target);
    Object.assign(n.sample,s.offset,{hit:n.hit,ground:s.ground,distance:s.ground?Infinity:s.offset.distance,
      ...groundMeasurements(s)});
    const tip=n.hit ? range.stick(point,dir,targetType()) : s.ground ? point : range.backstop(point,dir);
    if(tip)plant(n.arrow,tip,dir);
    else n.arrow.visible=false;
    n.equipment.rim=Math.abs(s.error-TARGETS[type].radius)<.0045;
    if(!session.fast && !spectator.skipping) audio.hit(n.equipment,n.hit,.55);
    session.model.record(n.person,n.sample,n.ctx);
    if(!local)cpuLanded(n);
    n.done(n.hit,n.sample);
    changeStand(n.field,n.lane,n.row);
  }
}
function plant(arrow, tip, dir) {
  arrow.quaternion.setFromUnitVectors(FORWARD, dir);
  arrow.position.copy(tip).addScaledVector(dir, -LENGTH);
}
function updateFlight(dt) {
  if (!flight) return;
  flight.age = Math.min(flight.shot.contactTime, flight.age + dt);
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
  a.rotateZ((a.otoya?-1:1)*t*16);
  const ground = s.ground && t>=s.contactTime-1e-7,
    arrived = t >= s.time - 1e-7;
  if (ground || arrived) {
    const verdict = shotVerdict(
      s,
      flight.kai,
      flight.charge,
      flight.focus,
      equipment(),
      flight.early,
      ground,
      targetType(),
      mentalState(),
    );
    flight.verdict = verdict;
    const point = vec(p.x, p.y, p.z);
    const tip = verdict.hit ? range.stick(point,v,verdict.target) : ground ? point : range.backstop(point, v);
    if (tip) {
      flight.rest = { tip, dir: v };
      if (verdict.hit && verdict.target === 'fan') {
        const mount = stageGroups[cfg.mode].userData.targets[playerField() * MAX_LANES + activeLane];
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
function nationalTeams(mean=opponentMean()) {
  const teams=teamColleges().map((college,i)=>{
    const gender=i===0 && cfg.division==='separate' ? cfg.roster[0].gender : division(i);
    const members=Array.from({length:cfg.lanes},(_,lane)=>{
      if(i===0 && !cfg.coach && (cfg.control==='all'||lane===playerLane()))
        return {...playerIdentity(cfg.control==='all'?lane:0),uid:++cpuSerial};
      return cpuIdentity(college,lane,gender);
    });
    return { id:i,college,name:college+'大学',members,score:0 };
  });
  assignAbilities(teams.flatMap(t=>t.members),mean);
  return teams;
}
function rowSize(){
  if(cfg.battle==='team')return cfg.lanes;
  return match.phase==='qualifier'?qualStandSize():1;
}
function total(a) {
  return a.reduce((n, v) => n + v, 0);
}
function setLane(lane) {
  activeLane = lane;
  TARGET.x = faceX(laneX(lane));
  gear?.set(equipment());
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
    laneShots: new Map(), plans:new Map(), tails:new Map(), stands:new Map(),
    hits: Array(cfg.lanes).fill(0),
    fired: Array(cfg.lanes).fill(0),
    rivalRows: 0,
    ...extra,
  };
  boardSide = 'home';
  boardLayers = { home: Array(cfg.lanes*4).fill(null) };
  if (extra.opponent) boardLayers.away = Array(cfg.lanes*4).fill(null);
  if (phase === 'qualifier' && cfg.battle === 'team')
    for (const r of session.rivals) boardLayers['rival-' + r.id] = Array(cfg.lanes*4).fill(null);
  clearBoard();
  refreshBoardOptions();
  match.homeScore=score();
  match.awayScore=score();
  match.order=cfg.battle==='team'?orderFor(liveHomeTeam().members):[playerLane()];
  match.awayOrder=extra.opponent?.members?orderFor(extra.opponent.members):[playerLane()];
  match.opponentCursor=match.awayHits=0;
  match.awayHistory=[];
  match.fieldScores=new Map();
  if (phase === 'qualifier' && cfg.battle === 'individual') {
    session.finalSlots = new Map(session.qualGroup.map((r) => [r.id, { ...r.slot }]));
  }
  if(cfg.battle==='individual' && extra.opponent){
    session.finalSlots=new Map([[session.watchHome?.id||0,session.placement]]);
  }
  actions.clear();
  refreshTargets();
  for (const a of [...arrowPool, ...npcPool]) a.visible = false;
  npcQueue = [];
  npcFlights = [];
  rollMental();
  if (!['izume', 'enkin'].includes(phase)) enterLine();
  state = 'process';
  stateAge = 0;
  setBoardHeading();
  boardView = false;
  updateRecords();
}
function setUpRound() {
  gameSerial++;
  actions.clear();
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
    model:meetModel(local?.id??Math.floor(Math.random()*4294967296),cfg),
    bracketLog:[],
    rivals: [],
    skills: [],
    history: [],
    outcome: '',
    finished: false,
    controlled: 0,
  };
  const mean = opponentMean();
  if(local){
    session.homeTeam=local.teams[0];session.rivals=[local.teams[1]];
    session.skills=local.teams[0].members.map(p=>p.skill);
  } else if (cfg.battle === 'team') {
    const teams = nationalTeams(mean);
    session.homeTeam = teams[0];
    session.rivals = teams.slice(1);
    session.skills = teams[0].members.map((m) => m.skill);
  } else {
    const fields=Array.from({length:collegeFieldCount()},(_,i)=>i);
    Object.assign(session,individualEntries(cfg,outdoors() ? [cfg.college] : individualColleges(),fields,
      i=>({...playerIdentity(i),uid:++cpuSerial}),cpuIdentity,shuffled));
    assignAbilities(session.entrants,mean);
    qualifyingBlock(session,0);
    session.initialPlacement={...session.placement};
    session.rivals=session.entrants.filter(r=>!r.human);
  }
  for (const m of minds) m.streak = 0;
  $('menu').hidden = true;
  $('result').hidden = true;
  $('hud').hidden = false;
  $('pauseButton').hidden = false;
  $('boardButton').hidden = outdoors();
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
  if(local)beginLocalRound();
  else startMatch(cfg.format === 'normal' ? 'normal' : 'qualifier',cfg.arrows);
  if (cfg.battle === 'individual' && !outdoors() && cfg.prepareFrom === 'full')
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
  if(local)return manual?.row??0;
  return ['izume', 'enkin'].includes(match.phase)
    ? 0
    : Math.floor(
        match.cursor / rowSize(),
      );
}
function pushEvent(lane, hit, human, verdict = null) {
  const row = shotRow();
  if(local) return manualImpact(hit,verdict);
  markBoard(row % 4, lane, hit, individualScene()?'field-'+playerField():'home', human);
  match.hits[lane] += hit ? 1 : 0;
  match.fired[lane]++;
  if(human) session.model.record(activePerson(),{x:verdict.impactX,y:verdict.impactY,type:verdict.target,ground:verdict.ground,fault:verdict.fault,hit},contextFor(lane,row));
  count(match.homeScore,hit);
  const e = {
    matchId: match.id,
    uid:activePerson().uid, personName: activePerson().name,
    lane,
    field: playerField(),
    number: session.placement?.number,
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
    if (cfg.battle==='individual' && match.phase==='qualifier') activePerson().score+=Number(hit);
    session.controlled++;
    afterMental(hit);
    if (['izume', 'enkin'].includes(match.phase))
      match.roundResults.set(session.activeId, {
        ...match.roundRoster.find((r) => r.id === session.activeId),
        hit,
        distance: e.distance ?? e.error,x:e.impactX,y:e.impactY,fault:e.fault,ground:e.ground,
        ...groundMeasurements(flight.shot),
        slot: { ...session.placement },
      });
  }
  if(match.opponent && !independent()) advanceOpponent(row);
  return e;
}
function finishShot(verdict, p) {
  if (state !== 'flight') return;
  verdict.ground=flight.shot.ground;
  const recordCfg={...equipment()};
  const shooter=activePerson();
  const position=cfg.battle==='team' && cfg.lanes>1 ? positions()[activeLane]+'　' : '';
  const round=match.phase==='enkin'?'遠近競射':(local?.round.name||phaseName())+' '+(shotRow()+1)+'射目';
  delete recordCfg.roster;
  (session.reviews??=[]).push({cfg:recordCfg,flight:{...flight,kind:match.kind,arrow:{otoya:flight.arrow.otoya}},
    label:(local?fieldLabel(playerField())+'　':'')+position+shooter.initial+'　'+round});
  if(session.reviews.length>240)session.reviews.shift();
  if(match.phase==='enkin') verdict.distance = verdict.ground ? Infinity : flight.shot.error;
  verdict.cause = flight.form.drawForm?.cause;
  recordImpact(p, verdict);
  flight.landedAt = clock;
  if (!skipped('impact')) {
    flight.inspection = LANDING_SECONDS;
    landing.show(flight, clock, records.length + 1, {
      name: position+shooter.initial,
      prior: (impactHistory.get(shooter.uid)||[]).slice(0,-1),
    });
  }
  pushEvent(activeLane, verdict.hit, true, {
    ...verdict,
    impactX: flight.shot.offset.x,
    impactY: flight.shot.offset.y,
    impactZ: p.z,
    shotWind: flight.shotWind,
  });
  state = 'aftermath';
  stateAge = 0;
  boardView = false;
  audio.hit({...equipment(),pan:local?(activeSide()?-.48:.48):0,rim:Math.abs(flight.shot.error-TARGETS[targetType()].radius)<.0045}, verdict.hit);
  const streak = minds[mentalIndex()].streak;
  if (verdict.hit) audio.paper(verdict.perfect, Math.max(0, streak - 1));
  $('popup').dataset.outcome = verdict.hit ? (verdict.perfect ? 'perfect' : 'hit') : 'miss';
  $('popup').classList.remove('show');
  $('notice').classList.remove('show');
  $('stage').dataset.impact = verdict.hit ? 'hit' : 'miss';
  if (match.phase==='enkin') {
    popup(metric(verdict.distance),activePerson().initial,'遠近競射');
  } else if (outdoors()) {
    const text = verdict.hit ? pointRound() ? verdict.points + '点' : '的中' : '外れ';
    popup(text, verdict.label, '遠的　' + farRule());
    if (verdict.hit) flash = 0.08;
  } else if (verdict.hit && verdict.target === 'gold') {
    audio.celebrate();
    popup('的中', '特別加点 +300　' + verdict.points + ' pt', '祝　金的奉納');
    flash = 0.26;
  } else if (verdict.hit && verdict.target === 'fan') {
    const mount = stageGroups[cfg.mode].userData.targets[playerField() * MAX_LANES + activeLane];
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
// Skip only the preparation of the next manually controlled shot. Entry
// can end immediately, but the turn queue and the scorebook still own it.
const atDrawStart = () => state === 'breathe' && match?.shortDraw;
const duringEntry = () => state === 'process' && match?.departing == null &&
  playerMove()?.phase === 'enter';
function startAtDraw() {
  match.shortDraw = true;
  if(match.personal)match.personal.skipAt=clock;
  state = 'breathe';
  stateAge = 0;
  boardView = false;
  $('notice').classList.remove('show');
}
function skipPreparation() {
  if (!match || paused || held || spectator.active || contextLost || landing.current) return;
  if (duringEntry()) {
    match.skipNext = true;
    const stand=match.stands.get(playerField());
    if(stand && clock<stand.at)stand.at=clock;
    else match.entered = clock - ENTRY_TIME;
    match.stepAt = null;
    turnClock = 0;
    if(local){
      for(const f of local.round.fields)if(!stand||f.side===stand.field)f.ready=clock;
      stepLocal(0);
    }else processTurns(0);
  } else if (state === 'prep' || (state === 'breathe' && !match.shortDraw)) startAtDraw();
  else return;
  $('world').focus({ preventScroll: true });
  restartClock();
  redraw();
}
const REVIEW_DELAY = 2.4;
function willAdvance() {
  return state === 'review' && cfg.autoNext && !match.reviewHeld && !boardView &&
    !$('conditions').open && replayStarted == null && (local || match.cursor+1 < match.goal * rowSize());
}
function prepShot() {
  impactReview = null;
  syncImpactStand();
  renderImpactHistory();
  preparePanel(playerField(), activeLane, shotRow() % 4);
  match.kind = arrowKind(shotRow(), match.goal);
  state = 'prep';
  const plan=match.personal=startPlan(playerField(),activeLane,shotRow(),activePerson());
  if(manual)manual.plan=plan;
  if((cfg.prepareFrom==='torikake'||skipped('nock')) && clock<plan.hook){
    plan.breath-=plan.hook-clock;
    plan.hook=plan.ready=clock;
  }else if(skipped('body') && clock<plan.at+1.3){
    const diff=plan.at+1.3-clock;
    plan.at-=diff; plan.ready-=diff; plan.hook-=diff; plan.breath-=diff;
  }
  stateAge = prepAge(plan,clock);
  if(clock>=plan.breath){state='breathe';stateAge=0}
  match.shortDraw = false;
  match.reviewHeld = false;
  if (match.skipNext || cfg.prepareFrom === 'hiki') startAtDraw();
  match.skipNext = false;
  kai = 0;
  stroke = null;
  charge = 0;
  const rng=manual?.rng??Math.random;
  aim = { x: 0.019 + rng() * 0.007, y: -(0.006 + rng() * 0.009) };
  aimSpeed = 0;
  focus = 0.5;

  flight = null;

  boardView = false;
  prepareMental();
  $('nextArrow').hidden = true;
  $('popup').classList.remove('show');
  popTimer = 0;
  if(cfg.battle==='individual' && match.phase==='normal' && dualField()){
    const rival=session.qualGroup.find(p=>p.slot.field===opponentField()&&p.slot.lane===match.cursor%cfg.lanes);
    if(rival){
      const {lane,field}=rival.slot;
      rivalShot(rival,lane,match.laneShots.get(slotKey(field,lane))||0,field,'rear');
    }
  }
  updateRecords();
  renderHUD();
}
function beginHold(id, x = 0, y = 0) {
  if (paused || state !== 'breathe' || held) return false;
  audio.init();
  held = { id, x, y };
  if(manual)manual.drawAt=clock;
  match.personal.raise=clock;
  cueLine(playerField(),activeLane,match.personal);
  boardView = false;
  const phase = Math.cos(((stateAge * Math.PI * 2) / 2.6) * mentalState().breath);
  focus = local?.rules.focus===false ? .75 : clamp(1 - Math.abs(phase), 0, 1);
  if (focus > 0.85 && cfg.mode !== 'school') {
    minds[mentalIndex()].anxiety = 0;
    minds[mentalIndex()].base *= 0.55;
    if (minds[mentalIndex()].branch === 'pressure') minds[mentalIndex()].branch = 'normal';
  }
  stroke = startDraw(viewport.w, viewport.h, x, y, id === 'keyboard');
  if (match.shortDraw) {
    stroke.part = 1;
    stroke.time = stroke.pose = TEMPO.uchi;
    // Start the downward sweep above the bottom safe area.
    if (!stroke.keyboard) {
      const room = $('stage').getBoundingClientRect().bottom - y;
      stroke.lift = clamp(room*1.05, 18, stroke.span);
    }
  }
  // If there is little travel to the left or above, give the player space
  // to correct the offset towards the middle instead of into a screen edge.
  if (!stroke.keyboard) {
    if (x + stroke.side * 1.11 * stroke.span < viewport.w * 0.30) aim.x *= -1;
    if (y - stroke.lift * 0.31 < Math.min(viewport.w, 1050) * 0.17) aim.y *= -1;
  }
  state = match.shortDraw ? 'hiki' : 'uchi';
  stateAge = 0;
  $('hold').classList.add('held');
  if (focus > 0.85) {
    notify('呼吸が合った。心を整えて。');
    audio.focus();
  } else notify('集中 ' + Math.round(focus * 100) + '% · 静かに引き分ける');
  return true;
}
// Consume this shaft exactly once. Use the normal scorebook and review
// transition, but never call the launch solver or put a dot on the mato.
function hazukobore(part) {
  const form = liveForm().form;
  const arrow = manualArrow();
  const name = ['打起し', activePerson().style === 'shamen' ? '引分け前半' : '大三', '引分け'][part];
  const verdict = {
    fault:true, hit:false, perfect:false, label:'失・筈こぼれ', points:0, kai:0,
    charge:0, focus, target:targetType(), distance:Infinity, cause:name + 'を急ぎすぎました',
  };
  letGo();
  arrow.visible = true;
  gear.equip(arrow);
  arrow.otoya = match.kind === 'otoya';
  flight = {fault:true, form, arrow, releasedAt:clock, verdict};
  manualTail();
  recordImpact(null,verdict);
  pushEvent(activeLane,false,true,verdict);
  state='aftermath';
  stateAge=0;
  boardView=false;
  $('notice').classList.remove('show');
  $('stage').dataset.impact = $('popup').dataset.outcome = 'miss';
  flash=0;
  updateRecords();
  renderHUD();
}
function release() {
  if (paused || !held) return;
  letGo();
  if (!['uchi', 'hiki', 'kai'].includes(state)) return;
  const early = state !== 'kai', { form, sway } = liveForm();
  form.drawForm = stroke.form ?? drawForm(stroke);
  const s = solveRelease(equipment(), form, aim, wind, charge, kai, sway,manual?.rng??Math.random),
    a = manualArrow();
  gear.equip(a);
  a.otoya = match.kind === 'otoya';
  a.visible = true;
  const heldForm = form;
  flight = {
    form: heldForm,
    clean: !early && kai >= 3 && kai <= 9 && charge >= 99.5,
    shot: s,
    age: 0,
    arrow: a,
    shotWind: wind,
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
  manualTail();
  state = 'flight';
  stateAge = 0;
  firstBlend = Math.min(firstBlend, 1);
  audio.release(
    {...equipment(),pan:local?(activeSide()?-.48:.48):0,contactTime:s.contactTime},
    Math.max(0.3, Math.sqrt(s.speed / equipmentStats(equipment()).speed)),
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
  const key = activePerson().uid,
    list = impactHistory.get(key) || [];
  const sample = verdict.fault ? {fault:true,points:0,type:verdict.target} : {
    x: flight.shot.offset.x,
    y: flight.shot.offset.y,
    z: p.z, points: verdict.points,
    hit: verdict.hit,
    type: verdict.target,
    short: verdict.ground,
  };
  list.push(sample);
  impactHistory.set(key, list.slice(-4));
  impactReview = flight?.rest?.tip ?? null;
  renderImpactHistory();
}
function renderImpactHistory() {
  const canvas = $('impactMap');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const list = impactHistory.get(session && activePerson()?.uid) || [],
    type = list.at(-1)?.type || targetType(),
    radius = TARGETS[type].radius,
    extent = Math.max(0.27, radius * 1.6, ...list.filter(r=>!r.fault && !r.short).map((r) => Math.max(Math.abs(r.x), Math.abs(r.y)) * 1.14)),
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
    if (r.fault || r.short) return;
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
  $('impactHistoryLabel').textContent = outdoors() ? '矢所　60m' : '矢所・' + (activeLane + 1) + '番的';
  $('ringScale').hidden = !pointRound();
  $('impactHistoryText').textContent = list.length
    ? list
        .map(
          (r, i) =>
            i +
            1 +
            ' ' +
            (pointRound() ? r.points+'点' : r.hit ? '○' : '×') +
            ' ' +
            (r.fault ? '失' : r.short
              ? '手前' + Math.max(0, rangeLength() + r.z).toFixed(1) + 'm'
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
          match.cursor / rowSize(),
        ) + 1;
  label.textContent =
    match.phase === 'enkin'
      ? '遠近競射'
      : match.phase === 'izume'
        ? '射詰 ' + n + '本目'
        : Math.min(n, match.goal) + ' / ' + match.goal + '射 · ' + (activeLane + 1) + '番';
  if(cfg.control==='all' && activePerson().human)label.textContent=activePerson().initial+'　'+label.textContent;
  if (outdoors()&&!local) {
    const value = pointRound() ? total(records.map(r=>r.points)) + '点' : match.hits[0]+'中';
    label.textContent = Math.min(n,match.goal)+' / '+match.goal+'射　'+value;
  }
  if(local && !local.round.line)label.textContent=manual?
    (manual.side?'後 ':'前 ')+manual.person.initial+'　'+(local.round.index?local.round.name+' ':'')+(manual.row+1)+' / '+match.goal+'射':local.round.name;
  host.append(label);
  if(match.phase==='enkin')return;
  const current = [],
    series = Math.floor(shotRow() / 4);
  for (let i = records.length - 1; i >= 0; i--) {
    const event = records[i];
    if (event.matchId !== match.id || event.series !== series) break;
    if (event.uid === activePerson().uid) current.unshift(event);
  }
  for (let i = 0; i < (['izume', 'enkin'].includes(match.phase) ? 1 : Math.min(4, match.goal - series*4)); i++) {
    const icon = document.createElement('i'),
      r = current[i];
    icon.className = r ? (r.hit ? 'hit' : 'miss') : i === current.length ? 'current' : '';
    icon.textContent = r ? (pointRound() ? String(r.points) : r.hit ? '○' : '×') : '·';
    if (pointRound() && r?.hit) {
      icon.style.background = ENTEKI_RINGS.find(b=>b.points===r.points).color;
      icon.style.color = [3,10].includes(r.points) ? '#15252b' : '#fff';
    }
    icon.setAttribute('aria-label', r ? (pointRound() ? r.points+'点' : r.hit ? '的中' : '外れ') : '未射');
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
      rankRace: 'リーグ順位決定競射',
      izume: '個人決勝 射詰め',
    }[match?.phase] || '道場'
  );
}
function renderMatchInfo() {
  if (!match) return;
  if(local||match.phase==='enkin'){
    put('matchInfo',(local?.round.name||'遠近競射')+'　'+(manual?.person.initial||spectator.current?.person.initial||activePerson().initial));
    put('liveScore',local?compact(local):metric(match.roundResults?.get(session.activeId)?.distance));
    put('mentalInfo',mentalState().label);return;
  }
  if (outdoors()) {
    put('matchInfo', '個人記録会　60m / '+TARGETS[targetType()].name+' / '+activePerson().name);
    put('liveScore', (pointRound() ? total(records.map(r=>r.points))+' / '+match.goal*10+'点　' : '')+match.hits[0]+'中 / '+match.fired[0]+'射');
    put('mentalInfo', mentalState().label);
    return;
  }
  $('matchInfo').textContent =
    phaseName() +
    (match?.phase === 'izume'
      ? ' / 残り' + session.survivors.length + '人'
      : match?.phase === 'qualifier' && cfg.battle === 'individual'
        ? ' / 120人・' +
          cfg.arrows +
          (cfg.format==='league'?'射・上位8人通過 / 第':'射皆中通過 / 第') +
          (session.placement.block + 1) +
          '立・出場' +
          session.placement.number +
          '番'
        : '') +
    ' / ' +
    (cfg.battle === 'team' ? cfg.lanes+'人団体' : '個人') +
    ' / ' +
    fieldLabel(playerField()) +
    ' ' +
    (activeLane + 1) +
    '番 ' +
    positions()[activeLane] +
    ' / ' +
    TARGETS[targetType()].name +
    ' / ' +
    activePerson().name;
  $('mentalInfo').textContent = mentalState().label;
  const marks = cfg.battle==='individual' && cfg.control==='all' ?
    records.filter(r=>r.matchId===match.id && r.uid===activePerson().uid) : null;
  $('liveScore').textContent =
    cfg.battle === 'team'
      ? '自チーム ' +
        total(match.hits) +
        '中 / ' +
        total(match.fired) +
        '射' +
        (match.opponent ? '　相手 ' + (match.awayHits || 0) + '中 / ' + (match.opponentCursor || 0) + '射' : '')
      : marks ? activePerson().initial+' '+marks.filter(r=>r.hit).length+'中 / '+marks.length+'射' : '自分 ' + match.hits[playerLane()] + '中 / ' + match.fired[playerLane()] + '射';
}
function advanceOpponent(row) {
  const r=match.opponent, lane=match.awayOrder[match.opponentCursor%rowSize()];
  const person=r.members?.[lane] || r;
  const ctx=contextFor(lane,row,match.awayScore,match.homeScore);
  const done=hit=>{
    count(match.awayScore,hit);
    match.awayHits=match.awayScore.hits;
    match.opponentCursor++;
    match.awayHistory.push({lane,hit});
    markBoard(row%4,lane,hit,'away');
    updateRecords();
  };
  if(dualField())enqueueNPC(person,lane,opponentField(),row,'away',ctx,done);
  else {
    const sample=session.model.sample(person,ctx,targetType());
    session.model.record(person,sample,ctx);
    done(sample.hit);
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
function rivalShot(person,lane,row,field,side,team) {
  const key=team || person;
  if(!match.fieldScores.has(key))match.fieldScores.set(key,score());
  const counter=match.fieldScores.get(key);
  const ctx=contextFor(lane,row,counter,null);
  function done(hit) {
    count(counter,hit);
    if (team) team.score += Number(hit);
    else person.score += Number(hit);
    if (side) markBoard(row%4,lane,hit,side);
  }
  if(field!==null) enqueueNPC(person,lane,field,row,side,ctx,done);
  else {
    const sample=session.model.sample(person,ctx,targetType());
    session.model.record(person,sample,ctx);
    done(sample.hit);
  }
}
function advanceRivals() {
  if(!['qualifier','normal'].includes(match.phase))return;
  if(cfg.battle==='individual')return;
  const i=match.cursor-1;
  if(i<0)return;
  const lane=i%cfg.lanes, row=Math.floor(i/cfg.lanes);
  const fields=Array.from({length:collegeFieldCount()},(_,f)=>f).filter(f=>f!==playerField()&&fieldActive(f));
  if(match.phase==='normal'){
    if(dualField()&&!independent()) {
      const team=session.rivals[0];
      rivalShot(team.members[lane],lane,row,opponentField(),'rear',team);
    }
    return;
  }
  for (const [j,r] of session.rivals.entries()) {
    const field=fields[j]??null;
    if(field==null||!independent())rivalShot(r.members[lane],lane,row,field,'rival-'+r.id,r);
  }
  $('rivalInfo').textContent='64チーム / 他射場 '+session.rivals.slice(0,3).map(r=>r.name+' '+r.score+'中').join(' / ');
}
function processIndividualQualifier() {
  const row=shotRow(), idx=match.cursor%qualStandSize();
  if(idx===0 && row>0 && match.qualRowsDone!==row) {
    if(session.qualIndex===0)for(const r of session.unseen)
      rivalShot(r,r.slot.lane,row-1,null,null);
    match.qualRowsDone=row;
  }
  if(row>=match.goal){
    if(session.qualIndex+1<session.qualGroups.length){
      if (leavingLine()) return;
      qualifyingBlock(session,session.qualIndex+1);
      match.cursor=0;
      match.hits.fill(0);
      match.fired.fill(0);
      clearStand();
      refreshTargets();
      setLane(playerLane());
      enterLine();
      return;
    }
    endMatch();
    return;
  }
  if(idx===0 && row>0 && row%4===0)clearStand();
  const r=session.qualGroup[idx];
  if(r.human){
    chooseEntry(session,r);
    setLane(playerLane());
    setBoardHeading();
    shotIndex=records.length;
    prepShot();
    return;
  }
  match.cursor++;
  const {field,lane}=r.slot;
  rivalShot(r,lane,row,field,'field-'+field);
}
function clearStand(){
  clearBoard();
  for(const a of [...arrowPool,...npcPool])a.visible=false;
  rollMental();
  setBoardHeading();
}

// Arrow changes, CPU turns and the paper score sheet never move the feet.
// The whole line shares one arrival and one departure. A shoot-off can
// retain shooters in the same slot while the rest clear the line.
function enterLine(holding) {
  match.entered = clock;
  match.laneShots.clear();
  match.plans.clear();match.tails.clear();match.stands.clear();
  match.departing = null;
  match.holding = holding;
  match.staying = null;
  const alreadySet = holding?.size && holding.size === session.finalSlots?.size;
  const skip = !spectator.active && cfg.prepareFrom !== 'full';
  if (skip) match.entered -= ENTRY_TIME;
  turnClock = skip ? 0 : alreadySet ? 0.35 : ENTRY_TIME;
  // The 0.91 s tabi sample follows the opening of the two feet.
  match.stepAt = alreadySet || skip ? null : clock + SALUTE_TIME + SET_FEET * LINE_TIME;
}

function leavingLine(staying) {
  if (match.departing == null) {
    for(const t of match.tails.values())if(clock<t.plan.end)return true;
    if (staying?.size && staying.size === session.finalSlots?.size) return false;
    match.departing = clock;
    match.staying = staying;
    boardView = false;
    turnClock = LINE_TIME;
    return true;
  }
  return clock - match.departing < LINE_TIME;
}
function advanceTurn(dt) {
  turnClock-=dt;
  if(turnClock>0 || waitingForCPU() || clock<match.stands.get(playerField())?.at)return;
  if (['izume','enkin'].includes(match.phase))return processIndividualFinal();
  if (cfg.battle==='individual' && match.phase==='qualifier')return processIndividualQualifier();
  if(match.cursor>=match.goal*rowSize())return endMatch();
  const lane=match.order[match.cursor%rowSize()], row=shotRow();
  if(match.cursor>0 && match.cursor%(rowSize()*4)===0 && !match.blockPrepared) {
    if(cfg.battle==='team')clearField(playerField());
    else clearStand();
    match.blockPrepared=true;
    notify(Math.floor(row/4)+1+'立目 / 矢を取り替え、呼吸を整える');
    turnClock=0;
    return;
  }
  match.blockPrepared=false;
  setLane(lane);
  if(controlledLane(lane)) {
    shotIndex=records.length;
    prepShot();
    return;
  }
  const person=liveHomeTeam()?.members?.[lane] || session.watchHome;
  state='npc';
  stateAge=0;
  enqueueNPC(person,lane,playerField(),row,'home',contextFor(lane,row),hit=>{
    pushEvent(lane,hit,false);
    notify(person.initial+' '+positions()[lane]+' '+(hit?'〇':'×'));
    match.cursor++;
    advanceRivals();
    state='process';
    stateAge=0;
    turnClock=.1;
    updateRecords();
  });
}
function teamHandoff(){
  return cfg.battle==='team' && cfg.lanes>1 && !flight.fault &&
    (local?!local.round.fields[manual.side].ended:match.cursor+1<match.goal*cfg.lanes);
}
function nextShot(automatic=false) {
  if (paused || (state !== 'review' && !(automatic===true && state==='aftermath'))) return;
  if(flight?.fault)match.personal.end=clock;
  changeStand(playerField(),activeLane,shotRow());
  setReplay(false);
  $('formReplay').hidden = true;
  boardView = false;
  $('nextArrow').hidden = true;
  if (flight?.fault) flight.arrow.visible = false;
  if(local){
    manual=null;flight=null;state='npc';stateAge=0;shotIndex=records.length;
    $('world').focus({preventScroll:true});return;
  }
  match.cursor++;
  if (['izume', 'enkin'].includes(match.phase)) match.finalCursor++;
  shotIndex = records.length;
  state = 'process';
  stateAge = 0;
  turnClock = automatic===true ? 0 : .25;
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
  meetBook($('roundBook'),session,cfg);
  const rows = session.league ? [] : session.standings || [];
  for (const r of rows) {
    const li = document.createElement('li');
    li.textContent =
      (r.human || r.id === 0 ? '▶ ' : '') +
      (r.rank ? r.rank + '位 ' : '') +
      r.name +
      (session.league
        ? '　' + r.score + '点 / ' + r.hits + '中'
        : r.distance !== undefined
          ? '　' + distanceLabel(r)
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
    session.outcome = outdoors() ? '遠的　' + farRule() + 'の記録' : '記録会 終了';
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
  if (['league', 'leagueTie','rankRace'].includes(match.phase)) {
    session.controller.finish(total(match.hits),match.awayHits);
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
      const tieIndex=match.tieIndex||0, size=tieSize(cfg,tieIndex);
      intermission(
        '同中 — '+(size===2?'一手競射':'一本競射')+' '+(tieIndex+1)+'回目',
        own + '対' + op + '。全員が射ち、同中なら決着まで続けます。',
        () => startMatch('teamTie', size, { tieIndex:tieIndex+1,opponent, teamLabel: label, roundWinners: winners }),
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
      offerElimination(() => startWatchedTeamRound(match.roundWinners.map(w=>w.id===0?match.opponent:w)));
      return;
    }
    const winners = match.roundWinners;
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
  const individual=cfg.battle==='individual';
  if(individual && cfg.format!=='league')return finishIndividualQualifier();
  const teams=individual ? session.entrants : [session.homeTeam,...session.rivals];
  const own=teams.find(r=>r.id===0);
  own.score=total(match.hits);
  const cap=cfg.format==='league'?8:16;
  const {ordered,above,tied,slots,cutoff}=splitCutoff(teams,cap);
  session.qualifying=session.standings=ordered;
  session.qualified=above;
  if(tied.length>slots) {
    session.qualRace={teams:tied,slots,round:1};
    intermission('予選通過線が同中',cutoff+'中の'+tied.length+(individual?'人':'校')+'が残り'+slots+'枠を争います。各自二射の一手競射です。',startQualTie);
  } else {
    session.qualified.push(...tied);
    enterFinals();
  }
}
function startQualTie(){
  const race=session.qualRace;
  const others=race.teams.filter(t=>t.id!==0);
  const manual=others.length!==race.teams.length;
  const opponent=manual?others.shift():null;
  race.scores=others.map(t=>({...t,score:session.model.simulate(t,null,2,'qualTie')[0]}));
  if(!manual)return resolveQualRace(race.scores);
  startMatch('qualTie',2,{opponent,teamLabel:'予選 一手競射'});
  notify('一手競射 第'+race.round+'回 / 各自二射');
}
function finishQualTie() {
  resolveQualRace([{...session.qualRace.teams.find(t=>t.id===0),score:total(match.hits)},
    {...match.opponent,score:match.awayHits},...session.qualRace.scores]);
}
function resolveQualRace(scores) {
  const race=session.qualRace;
  session.bracketLog.push('予選一手競射 '+race.round+'回　'+scores.map(t=>t.name+' '+t.score+'中').join(' / '));
  const {above,tied,slots,ordered}=splitCutoff(scores,race.slots);
  const original=t=>session.qualifying.find(r=>r.id===t.id);
  session.qualified.push(...above.map(original));
  session.standings=ordered;
  if(tied.length>slots) {
    race.teams=tied.map(original);
    race.slots=slots;
    race.round++;
    intermission('同中のため再競射',tied.length+'組で残り'+slots+'枠を争います。',startQualTie);
  } else {
    session.qualified.push(...tied.map(original));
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
  session.standings=session.qualifying;
  if(cfg.format==='league'){
    const own=qualified.some(t=>t.id===0);
    if(!own) {
      session.outcome='リーグ予選敗退';
      offerElimination(startLeague);
    } else intermission('決勝リーグ進出','上位8組で総当たりの7試合。勝利2点、同中は'+tieDescription()+'。順位は勝ち点、総的中数、順位決定競射の順です。',startLeague);
    return;
  }
  if (!qualified.some((r) => r.id === 0)) {
    session.outcome = '予選敗退';
    session.placementLabel = '予選敗退';
    offerElimination(() => startWatchedTeamRound(bracketSeeds(16).map((i) => qualified[i - 1])));
    return;
  }
  session.field = qualified;
  intermission(
    '予選通過',
    '64チームから16チームが決定。決勝トーナメントへ。同中なら'+tieDescription()+'。',
    () => {
      session.bracketLog ??= [];
      session.field = bracketSeeds(16).map((i) => qualified[i - 1]);
      startTeamRound();
    },
  );
}
function startLeague() {
  session.controller=leagueController(session,cfg,{
    start(phase,goal,a,b,label){
      session.watchHome=a.id===0 ? null : a;
      if(cfg.battle==='individual'){
        session.placement={...session.initialPlacement};
        session.finalSlots=new Map([[a.id,session.placement]]);
      }
      startMatch(phase,goal,{opponent:b,teamLabel:label});
      notify(label+' / '+a.name+' 対 '+b.name);
    },
    intermission, simulate:session.model.simulate,end:finishRound,
  });
  session.standings=session.controller.table();
  session.controller.next();
}
function leagueStandings() { return session.controller.table(); }
function cpuTeamWinner(a,b) {
  if(!a || !b)return a||b;
  let [x,y]=session.model.simulate(a,b,4,'team');
  let detail=a.name+' '+x+'–'+y+' '+b.name;
  let ties=0;
  while(x===y) {
    [x,y]=session.model.simulate(a,b,tieSize(cfg,ties++),'teamTie');
    detail+=' ／ 競射 '+x+'–'+y;
  }
  session.bracketLog.push(detail);
  return x>y?a:b;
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
    if (a?.id === 0 || b?.id === 0) {
      opponent = a?.id === 0 ? b : a;
      winners.push(session.homeTeam);
    }
    else {
      const w = cpuTeamWinner(a, b);
      if (w) winners.push(w);
    }
  }
  if (!opponent) {
    session.field = winners;
    if (winners.length === 1) {
      session.outcome = '団体戦 優勝';
      finishRound();
    } else intermission(label + ' 不戦勝', '次の対戦へ進みます。', startTeamRound);
    return;
  }
  startMatch('team', 4, { opponent, teamLabel: label, roundWinners: winners });
  notify(label + ' / 自チーム 対 ' + opponent.name);
}
function finishIndividualQualifier() {
  const controlled=session.entrants.filter(r=>r.human);
  session.standings = [...session.entrants].sort((a, b) => b.score - a.score || a.number - b.number);
  session.qualified = session.entrants.filter((r) => r.score === cfg.arrows).sort((a, b) => a.number - b.number);
  session.qualifying=session.standings;
  session.finalists = session.qualified.map((r) => ({ ...r, finalHits: 0 }));
  session.eliminated = [];
  session.survivors = [...session.finalists];
  session.survivalHistory = [];
  if (!session.finalists.length) {
    session.outcome = '予選終了 / 決勝進出者なし';
    finishRound();
    return;
  }
  if (!session.qualified.some(p=>p.human)) {
    session.outcome = '個人予選敗退 / ' + cfg.arrows + '射皆中に届かず';
    session.ownEliminated = true;
    offerElimination(() => startIzume(1));
    return;
  }
  session.standings = session.finalists;
  intermission(
    '個人予選 皆中通過',
    '120人中' + session.finalists.length + '人が全射的中。操作選手は'+session.qualified.filter(r=>r.human).length+'人 / '+controlled.length+'人が進出。決勝は一人一本ずつ、全員失中の場合だけ全員続行します。',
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
  const ordered=[...candidates].sort((a,b)=>a.number-b.number);
  if(cfg.mode==='arena' && ordered.length<=cfg.lanes*2) {
    return placeRoster(ordered,cfg.lanes,[1]);
  }
  return placeRoster(ordered,cfg.lanes,Array.from({length:collegeFieldCount()},(_,i)=>i));
}
function assignFinalSlots(candidates) {
  const roster = packedRoster(candidates);
  const own=roster.find(r=>r.human);
  if(own)chooseEntry(session,own);
  return roster;
}
function renderPlayerX() {
  const slot = session?.finalSlots?.get(session.activeId);
  return slot ? laneX(slot.lane, slot.field) : laneX(activeLane);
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
  enterLine(match.phase === 'izume' && block === 0 ? session.stillOnLine : null);
  session.stillOnLine = null;
  setBoardHeading();
  refreshTargets();
  updateBoard(0);
}
function startIzume(n) {
  if (session.survivors.length === 1) {
    finishChampion(session.survivors[0]);
    return;
  }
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
  if (n === cfg.izumeSmallAt)
    popup('八寸的へ', 'ここから直径24cm。各自一本ずつ続行。', '個人決勝 射詰め ' + n + '本目');
}
function processIndividualFinal() {
  if (match.finalCursor >= match.roundRoster.length) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    if (match.phase === 'enkin') {
      if (leavingLine()) return;
      resolveEnkin();
    } else {
      if (match.departing == null) session.stillOnLine = sameSlotsNextRound();
      if (leavingLine(session.stillOnLine)) return;
      resolveIzume();
    }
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
    if (leavingLine()) return;
    showIndividualBlock(slot.block);
    return;
  }
  if (r.human) {
    if (npcQueue.length || npcFlights.length) {
      turnClock = 0.1;
      return;
    }
    chooseEntry(session,r);
    setBoardHeading();
    setLane(slot.lane);
    shotIndex = records.length;
    prepShot();
    return;
  }
  match.finalCursor++;
  match.cursor++;
  state='process';
  const side='field-'+slot.field;
  enqueueNPC(r,slot.lane,slot.field,0,side,contextFor(slot.lane,0,score(),null),(hit,sample)=>{
    match.roundResults.set(r.id,{...r,hit,distance:sample.distance,x:sample.x,y:sample.y,ground:sample.ground,groundDistance:sample.groundDistance,travel:sample.travel});
    markBoard(0,slot.lane,hit,side);
    notify(r.name+(match.phase==='enkin'?' '+distanceLabel(sample):hit?' 〇 的中':' × 失中'));
  });
}
// In izume only a change of shooting position calls for new footwork.
// A complete miss keeps the same group. A sole winner leaves with the line.
function sameSlotsNextRound() {
  const hits = session.survivors.filter(r => match.roundResults.get(r.id)?.hit);
  const still = new Set();
  if (hits.length === 1) return still;
  for (const { id, slot } of packedRoster(hits.length ? hits : session.survivors)) {
    const previous = session.finalSlots.get(id);
    if (previous && slot.block === 0 && previous.field === slot.field && previous.lane === slot.lane)
      still.add(id);
  }
  return still;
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
      (before.some(r=>r.human && !ids.has(r.id))
        ? 'あなたの順位は勝ち残り射数を優先し、同じ射で脱落した人がいる場合だけ遠近競射で決めます。'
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
    '2〜8位は射詰めで後の射まで勝ち残った順。同じ一本で脱落した同順位グループだけが、同一射場1番の共通の的で遠近競射を行います。',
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
    '同順位グループの遠近競射',
    label +
      'が、同一射場1番の同じ的へ順番に一本ずつ射ちます。的面と延長面で的心に近い順に判定。線的を使用し、丸める前の距離が同じなら再競射。手前落ちは最後です。',
    () => startEnkin(candidates, index),
  );
}
function startEnkin(candidates, groupIndex) {
  // The archer may have chosen to skip the remainder of izume. That choice
  // never cedes a personal placement arrow, even during accelerated playback.
  if(candidates.some(p=>p.human)){
    Object.assign(spectator,{active:false,skipping:false,eliminated:false,current:null,window:null,allyLast:null,next:null,speed:1});
    $('boardButton').hidden=false;
    $('hud').hidden=false;
    updateSpectatorVisibility();
    restartClock();
  }
  const roster = [...candidates]
    .sort((a, b) => a.number - b.number)
    .map((r) => ({ ...r, slot: { lane: 0, field: sharedTargetField(), block: 0 } }));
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
  notify('遠近競射 / '+TARGETS[targetType()].name+'・1番的 / 各自一本');
}
function distanceLabel(r){
  return metric(r.distance);
}
function resolveEnkin() {
  if (match.roundResults.size !== match.roundRoster.length) throw Error('遠近の一本が未完了');
  const groups = distanceGroups([...match.roundResults.values()]);
  session.bracketLog.push('遠近競射　'+groups.flat().map(r=>r.name+' '+distanceLabel(r)).join(' / '));
  (session.enkinPlots??=[]).push(groups.flat());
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
  const self = places.find(r=>r.human);
  session.outcome = (cfg.control==='all'?'個人戦 最高順位 ':'個人戦 ') + (self?.rank === 1 ? '優勝' : self?.rank <= 8 ? self.rank + '位' : '8位圏外');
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
                (r.distance !== undefined ? ' / ' + distanceLabel(r) : '')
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
              ? ' / 遠近 ' + (r.hit ? '的中 ' : '失中 ') + distanceLabel(r)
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
      r.timeout ? '—' : r.kai.toFixed(1) + '秒',
      r.timeout ? '—' : Math.round(r.charge) + '%',
      r.timeout ? '時間超過' : r.fault ? '失・筈こぼれ' : r.ground
        ? '手前 ' + (rangeLength() + r.impactZ).toFixed(1) + 'm'
        : r.target === 'fan'
          ? '扇'
          : (r.error * 100).toFixed(1) + 'cm',
      r.phase==='enkin' ? metric(r.distance) : r.target==='enteki' ? r.points+'点' : outdoors() ? (r.hit?'○':'×') : r.points + 'pt',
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
// Compare the release wind with actual offsets in each stand. Keep
// distant misses and ground contacts from making the paper unreadable.
function renderWindChart() {
  const host = $('windRows');
  $('farReview').hidden = !outdoors() || !records.length;
  host.replaceChildren();
  if (!outdoors()) return;
  // Consecutive entries in a team match usually belong to different
  // archers. Never merge players, stands, or shoot-offs on one paper.
  const groups = new Map();
  for(const r of records){
    const key=[r.matchId,r.uid,r.tachi].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(r);
  }
  for (const block of groups.values()) {
    const first=block[0], type=first.target, isLine=TARGETS[type].line, scored=type==='enteki';
    const section = document.createElement('section');
    const paper = document.createElement('canvas');
    paper.width = paper.height = 320;
    const c = paper.getContext('2d');
    c.translate(160,160);
    const extent=Math.max(TARGETS[type].radius*1.14,...block.filter(r=>!r.fault&&!r.ground).map(r=>r.error));
    const scale=142/extent;
    printTarget(c, type, TARGETS[type].radius*scale);
    const title = document.createElement('b');
    const who=local?fieldLabel(first.field)+'　'+local.teams[first.field].members[first.lane].initial+'　':'';
    const label=first.izume?local.rounds[first.izume].name+'（競射'+first.izume+'回目）':first.tachi+'立目';
    title.textContent=who+label+(isLine?'':'　'+total(block.map(r=>r.points))+(scored?'点':'中'));
    paper.setAttribute('aria-label',title.textContent+'の矢所');
    section.append(paper,title);
    for (const [j,r] of block.entries()) {
      const line = document.createElement('div');
      const wind = r.shotWind;
      const component = (n, negative, positive) => Math.abs(n)<.0005 ? '0' :
        (n<0?negative:positive)+(Math.abs(n)*100).toFixed(Math.abs(n)<.1?1:0);
      const offset = r.timeout ? '時間超過' : r.fault ? '筈こぼれ' : r.ground ? '手前 '+(rangeLength()+r.impactZ).toFixed(1)+'m' :
        component(r.impactX,'左','右')+'　'+component(r.impactY,'下','上');
      const value = isLine ? metric(r.distance) : scored ? r.points+'点' : r.hit ? '○' : '×';
      const speed = wind == null ? '—' : (Math.abs(wind)<.05?'·':wind<0?'←':'→')+' '+Math.abs(wind).toFixed(1);
      for (const text of [isLine?'':j+1,speed,offset,value]) {
        const span = document.createElement('span');
        span.textContent=text;
        line.append(span);
      }
      if (r.hit) line.className='hit';
      section.append(line);
      if (r.fault || r.ground) continue;
      c.save();
      c.translate(r.impactX*scale,-r.impactY*scale);
      c.fillStyle=r.hit?'#114941':'#a53424';
      c.strokeStyle='#fffef2';
      c.lineWidth=3;
      c.beginPath();
      c.arc(0,0,14,0,Math.PI*2);
      c.fill(); c.stroke();
      c.textAlign='center'; c.textBaseline='middle';
      c.font='bold 20px system-ui'; c.fillStyle='#fff';
      if(!isLine)c.fillText(j+1,0,0);
      c.restore();
    }
    host.append(section);
  }
}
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
      (top, r) => (!r.ground && !r.fault && (!top || r.error < top.error) ? r : top),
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
        : records.some(r=>r.timeout) ? '時間超過あり。持ち時間を確認しましょう。' : records.every(r=>r.fault) ? '筈こぼれ。動作ごとに一呼吸おいてみましょう。' : '矢が的の手前に落ちました。充実を待ってから離してみましょう。',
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
  $('teamResult').replaceChildren(...(session.enkinPlots||[]).map(rows=>enkinPanel(rows)));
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
    (cfg.battle === 'team' ? cfg.lanes+'人団体' : '個人') +
    ' / ' +
    (cfg.control === 'all' ? '全員操作' : '自分のみ') +
    ' / ' +
    (cfg.control==='all' ? '個別の弓具' : cfg.kg+'kg '+bowFor(cfg).name+' / '+ARROWS[cfg.roster[0].arrow||cfg.arrow].name);
  $('resultHits').textContent = hits + ' / ' + shots;
  if (cfg.coach) $('resultStage').textContent = STAGES[cfg.mode].name + ' / 監督モード / ' + cfg.college + '大学';
  $('resultHits').nextElementSibling.textContent = cfg.coach ? 'チームの的中 / 行射数' : '的中 / 操作した射';
  $('resultPoints').parentNode.hidden = $('resultQuality').parentNode.hidden = cfg.coach;
  if (outdoors()) {
    put('resultStage', '個人記録会　60m　'+TARGETS[targetType()].name+' ／ '+cfg.kg+'kg '+bowFor(cfg).name+' ／ '+ARROWS[cfg.roster[0].arrow||cfg.arrow].name);
  }
  put('pointsLabel', pointRound() ? '得点' : outdoors() ? '判定' : '射品');
  put('resultNote', pointRound() ? '中心から10・9・7・5・3点。外れと失は0点です。同点なら的中数でベストを判定します。'
    : outdoors() ? '霞的のどこに当たっても一中。会心の離れは的中と別に評価します。' : '的中は〇／×。射品ポイントと会心は、このゲーム独自の評価です。');
  $('resultPoints').nextElementSibling.textContent = pointRound() ? '合計得点' : outdoors() ? '的中率' : '射品ポイント';
  $('resultPoints').textContent = pointRound() ? points+' / '+shots*10 : outdoors() ? Math.round(100*hits/shots)+'%' : points;
  $('resultQuality').textContent = perfect + '射';
  $('resultQuality').nextElementSibling.textContent='会心の離れ';
  window.asobiShare?.mount($('resultStage'), 'kyudo', local?[session.outcome,...local.rounds[0].fields.map(f=>f.team.name+' '+f.hits+'中 / '+f.shots+'射'+(local.rules.target==='enteki'?' '+f.points+'点':''))]:[
    session.outcome,
    hits + '/' + shots + '中',
    cfg.coach ? cfg.college + '大学 / 監督モード' : pointRound() ? points + '点' : outdoors() ? '遠的 60m' : points + ' pt',
  ]);
  renderLedger(0);
  renderWindChart();
  archiveMeet(session);
  meetBook($('meetBook'),session,cfg,true);
  $('logDetails').hidden=!session.bracketLog?.length;
  $('competitionLog').textContent=(session.bracketLog||[]).join('\n');
  try {
    const key = bestKey(),
      old = JSON.parse(localStorage.getItem(key) || 'null');
    const improved = !old?.total || (pointRound()
      ? points > old.points || (points === old.points && hits > old.hits)
      : hits > old.hits || (hits === old.hits && points > old.points));
    if (!local && shots > 0 && improved)
      localStorage.setItem(key, JSON.stringify({ hits, total: shots, points, date: new Date().toISOString() }));
  } catch {}
  window.asobiPlayer?.record?.('kyudo', 'clear');
  audio.win();
  updateBest();
  if(local)localResult();
  reviewTools();
  $('replayNow').hidden=true;
}
function bestKey() {
  if (outdoors()) return 'asobiroom-kyudo-best-60m-'+cfg.farTarget+'-'+cfg.arrows;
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
    ].join('-') + (cfg.lanes===6 && cfg.division==='male' && cfg.tieArrows===1 && cfg.format!=='league' ? '' : '-'+[cfg.lanes,cfg.division,cfg.tieArrows,'v2'].join('-'))
  );
}
function resetRange() {
  landing.clear();
  $('replayNow').hidden=true;
  letGo();
  if(local) {
    local=null;manual=null;tape=null;session=null;match=null;
    $('chooseLane').hidden=true;
    Object.assign(cfg,beforeLocal);
    $('localBar').hidden=true;$('stage').classList.remove('hide-watch');
    $('stageName').classList.remove('urgent');
    $('result').classList.remove('local-result');
    $('teamResult').replaceChildren();
    $('viewControls').hidden=true;
    $('tachiDialog').close();
  }
  audio.pause(false);
  restartClock();
  resetImpactHistory();
  impactReview = null;
  gameSerial++;
  actions.clear();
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
  switchStage();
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
  $('bestText').textContent = best?.total ? pointRound() ? best.points+'点 / '+best.total*10 : best.hits + ' / ' + best.total : '—';
}
function updateModeUI() {
  document
    .querySelectorAll('[data-mode]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === cfg.mode)));
  put('discipline', outdoors() ? '遠的　六十米' : '近的　二十八米');
  $('stageName').textContent = outdoors() ? '遠的 60m　'+farRule() : STAGES[cfg.mode].name+'　28m';
  $('coachStart').hidden = outdoors();
  if (renderer && !software) put('loadMessage',cfg.prepareFrom==='hiki'
    ? '環を合わせて長押し → 横、斜め下へ引いて会で離す'
    : '上・横・斜め下へゆっくりドラッグ → 会で狙って離す');
  updateBest();
}
const PHASE_INFO = {
  salute: ['揖', 'YU', '執弓の姿勢から腰を浅く屈し、静かに戻す。'],
  enter: ['執弓', 'TORIYUMI', '両拳を腰に、末弭を床から約10cmに保ち、射位へ。'],
  feet: ['足踏み', 'ASHIBUMI', '的の方へ左足を開き、右足を開く。'],
  prep: ['胴造り', 'DOZUKURI', '足を動かさず、重心と呼吸を整える。'],
  exit: ['退場', 'TAIJO', '弓倒しの後、足を閉じて静かに退く。'],
  breathe: ['弓構え', 'YUGAMAE', '環が重なったら押して、上へ。'],
  uchi: ['打起し', 'UCHIOKOSHI', '両拳を静かに上げる。'],
  hiki: ['引分け', 'HIKIWAKE', '左右に開きながら口割りへ。'],
  kai: ['会', 'KAI', '左半月。籐の左縁を的の中心へ。'],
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
  $('formReplay').hidden = phase !== 'review' || !flight || flight.fault || spectator.active;
  if (phase !== 'review' && replayStarted != null) setReplay(false);
  $('stage').dataset.phase = phase;
  $('stage').classList.toggle('dropped', !!flight?.fault && (phase === 'aftermath' || phase === 'review'));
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
        v.fault ? (outdoors() ? pointRound() ? '失　0点' : '失　的中なし' : '的中なし　0 pt') : v.ground
          ? '手前 ' + (rangeLength() + v.impactZ).toFixed(1) + ' m'
          : Math.hypot(dx, dy) < 0.005
            ? '的心'
            : (dx < 0 ? '左 ' : '右 ') +
              (Math.abs(dx) * 100).toFixed(1) +
              '　' +
              (dy < 0 ? '下 ' : '上 ') +
              (Math.abs(dy) * 100).toFixed(1) +
              ' cm';
      put('reviewAim', match?.phase==='enkin'?metric(v.distance):(pointRound() && !v.fault ? v.points+'点　' : '') + distance);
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
  $('skipPrep').hidden = isWatch || boardView || !(duringEntry() || state==='prep' || (state==='breathe' && !match.shortDraw));
  $('autoProgress').hidden = !willAdvance();
  if (willAdvance()) $('autoProgress').style.transform = 'scaleX(' + clamp(1-stateAge/REVIEW_DELAY,0,1) + ')';
  $('advanceCPU').hidden=isWatch || !['npc','process'].includes(state) || (!npcQueue.length && !actions.size && state!=='npc');
  $('replayNow').hidden=state!=='review'||!!flight?.fault||!session?.reviews?.length;
  if(local)renderLocal();
  if (isWatch) {
    renderSpectator();
    return;
  }
  const first = state === 'hiki' && stateAge < TEMPO.daisan,
    prep = state === 'prep' && nockingCue(match.kind, stateAge, activePerson().style, activePerson().shooting,shotRow(),match.goal);
  const move = state === 'process' && playerMove();
  const opening = move?.phase === 'enter' && move.step > 0;
  const mewari=state==='hiki' && activePerson().style==='shamen' && atMewari(stateAge);
  let info = atDrawStart() ? ['引分け', 'HIKIWAKE', '環が重なったら長押し。横、斜め下へ。'] : mewari ? ['目割り','MEWARI','目の高さを通って口割りへ。'] : first
    ? activePerson().style === 'shamen'
      ? ['引分け', 'HIKIWAKE', '斜めに構えた弓を開く。']
      : ['大三', 'DAISAN', '弓手を的へ、馬手肘を張る。']
    : prep || PHASE_INFO[opening ? 'feet' : move?.approach ? 'salute' : move?.phase || state] || PHASE_INFO.prep;
  const index = atDrawStart() ? 4 : opening ? 0 :
    state === 'prep'
      ? stateAge >= readyAt(match.kind) ? 2 : 1
      : { breathe: 2, uchi: 3, hiki: 4, kai: 5, flight: 6, aftermath: 7, review: 7 }[state];
  const drawing = state === 'uchi' || state === 'hiki';
  const fault = (state === 'aftermath' || state === 'review') && flight?.fault;
  if (outdoors() && state==='kai') info = ['会','KAI',cfg.sightEnabled ? '金の印を目盛りへ。横風は風上へ補正。' : '風向きを見て、風上へ狙いを調整。'];
  const slow = replayStarted != null && clock - replayStarted < slowEnd;
  if (fault) showStep(-1, ['失・筈こぼれ','SHITSU']);
  else if (slow) showStep(6, PHASE_INFO.flight);
  else showStep(index, info);
  const ready = state === 'kai' && kai >= 3 && kai <= 9 && charge >= 99.5;
  $('stage').classList.toggle('full', ready);
  if ($('boardButton').getAttribute('aria-pressed') !== String(boardView))
    $('boardButton').setAttribute('aria-pressed', String(boardView));
  put(
    'instruction',
    fault ? flight.verdict.cause + '。次はゆっくり。' :
    mustRehold
      ? 'もう一度押し続けて再開'
      : drawing && !stroke.keyboard
        ? drawForm(stroke).cause + '　·　急ぎすぎると失'
      : state === 'kai' && kai < 3 && minds[mentalIndex()].anxiety > 0.4
        ? '焦らず呼吸を保つ。'
        : state === 'kai' && kai >= 12
          ? 'もたれ。次の一射は短めに。'
          : state === 'kai' && kai > 10
            ? '疲れが出ています。静かに離そう。'
            : state === 'review'
              ? slow ? 'スロー再生　× 1/8' : [records.at(-1)?.label, records.at(-1)?.cause].filter(Boolean).join(' · ')
              : info[2],
  );
  const breath = state === 'breathe',
    charging = state === 'kai';
  $('stage').classList.toggle('short-start', !!atDrawStart());
  $('sight').hidden = !(outdoors() && charging && cfg.sightEnabled);
  if (!$('sight').hidden) {
    alignSight($('sight'), viewport, camera, aim, swayAt(equipment(), clock, kai, focus, mentalState()));
  }
  $('drawGuide').hidden = !drawing;
  if (drawing) {
    const i = stroke.part;
    const dots = [[85, 46], [85, 8], [42, 8], [9, 36]];
    const [x, y] = dots[i], [a, b] = dots[i + 1] || dots[i];
    const u = stroke.progress;
    // Plot the signed perpendicular error, rather than showing a perfect
    // gesture regardless of which way the player actually moved.
    const miss = clamp(stroke.offset[i] || 0, -1, 1);
    const offX = i===0 ? -miss*20 : i===2 ? -miss*7 : 0;
    const offY = i===1 ? miss*18 : i===2 ? -miss*9 : 0;
    const pos = [x+(a-x)*u+offX, y+(b-y)*u+offY].map((n,j)=>clamp(n,6,j ? 48 : 88).toFixed(1));
    $('drawPath').style.transform = stroke.side === 1 ? 'scaleX(-1)' : '';
    $('drawTrail').setAttribute('points', dots.slice(0,i+1).concat([pos]).join(' '));
    $('drawPoint').setAttribute('cx', pos[0]);
    $('drawPoint').setAttribute('cy', pos[1]);
    put('drawCue', drawCue(stroke));
    const pace = paceCue(stroke);
    put('drawPace', pace);
    $('drawPace').classList.toggle('rushed',pace === '速すぎます');
  }
  if ($('breathRing').hidden === breath) $('breathRing').hidden = !breath;
  if ($('chargePanel').hidden === charging) $('chargePanel').hidden = !charging;
  if (charging) {
    const c = clamp(charge, 0, 100);
    put('formNote', stroke.form.cause);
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
            : kai < 1.8 && stroke.penalty > 0.35
              ? '引きが乱れた。手元を静かに'
              : '会 3〜9秒 ＋ 充実最大で会心',
    );
  }
  const can = breath || charging || drawing;
  if ($('hold').disabled === can) $('hold').disabled = !can;
  put('holdLabel', mustRehold ? '押して再開' : breath ? '長押し' : state === 'kai' ? '離して射る' : drawing ? drawCue(stroke) : 'そのまま');
  put(
    'holdNote',
    state === 'kai' ? '狙いを調整' : breath ? '環を合わせる' : '離さずに続ける',
  );
  $('hold').classList.toggle('held', !!held);
  if (breath) {
    const val = Math.cos(((stateAge * Math.PI * 2) / 2.6) * mentalState().breath);
    $('movingRing').setAttribute('r', (31 + 19 * val).toFixed(2));
    $('breathRing').classList.toggle('aligned', Math.abs(val) < 0.15);
  }
  if (clock >= hintAt) {
    hintAt = clock + 0.09;
    const reviewing = (state==='review' || state==='aftermath') && flight?.shotWind != null;
    const reading = reviewing ? flight.shotWind : wind;
    put('windLabel', reviewing ? '離れの横風' : '矢道の横風');
    put('windSpeed', Math.abs(reading).toFixed(1));
    put('windArrow', Math.abs(reading)<0.05 ? '—' : reading < 0 ? '←' : '→');
    const eq=equipment();
    put('gearTag', eq.kg+'kg '+bowFor(eq).name+' / '+(eq.style==='shamen'?'斜面':'正面'));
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

function arrowOwner() {
  const p=cfg.roster[editor.idx()];
  return p.arrow ? p : cfg;
}
$('ownArrows').onchange = e => {
  const p=cfg.roster[editor.idx()];
  for(const key of ['arrow','feather','thread']){
    if(e.target.checked)p[key]=cfg[key];else delete p[key];
  }
  persist();
  editor.render();
  applyEquipment();
};
function refreshEquipmentUI() {
  if (!bow) return;
  redraw();
  $('patchColor').value = collegePatch(cfg.college);
  $('collegeLetter').value = cfg.college;
  $('uniformEnabled').checked = cfg.customUniform;
  for (const k of ['uniformTop', 'uniformHakama', 'uniformInner']) $(k).value = cfg[k];
  $('torque').value = String(cfg.torque);
  $('identityNote').textContent = activePerson().name + ' / ワッペン ' + collegePatch(cfg.college);
  $('torqueValue').textContent = Math.round(cfg.torque * 100) + '%';
  const selected=equipment();
  const stats=equipmentStats(selected);
  $('drawWeight').value=String(selected.kg);
  $('bowMaterial').value=selected.model;
  $('finish').value = cfg.finish;
  $('ownArrows').checked = !!cfg.roster[editor?.idx()||0].arrow;
  put('arrowScope', $('ownArrows').checked ? selected.initial+' の矢' : '専用の矢を使わない選手に共通');
  $('arrowMaterial').value = selected.arrow;
  $('tsunomi').value = cfg.tsunomi;
  for (const [key, data] of Object.entries({ feather: FEATHERS, thread: THREADS, grip: GRIPS })) {
    $(key + 'Label').textContent = data[selected[key]].name;
    $(key + 'Choices')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === selected[key])));
  }
  $('speedStat').textContent = stats.speed.toFixed(1) + ' m/s';
  $('stabilityStat').textContent = Math.round(100 / stats.sway) + '%';
  $('speedStatBar').style.setProperty('--amount', clamp((stats.speed / 80) * 100, 0, 100) + '%');
  $('stabilityStatBar').style.setProperty('--amount', clamp(100 / stats.sway, 0, 100) + '%');
  $('equipmentNote').textContent =
    bowFor(selected).note +
    (selected.arrow === 'bamboo'
      ? ' 竹矢は風の影響を抑え、重い的中音に。'
      : selected.arrow === 'carbon'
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
        const dest = key==='grip' ? cfg : arrowOwner();
        dest[key] = value;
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
  editor.render();
  applyEquipment();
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
  applyEquipment();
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
  if(tape){
    if(reason==='button'||!tape.paused)$('tapePlay').click();
    return;
  }
  if (paused || ['menu', 'result', 'intermission', 'eliminated', 'order'].includes(state)) return;
  paused = true;
  mustRehold = ['uchi', 'hiki', 'kai'].includes(state);
  letGo();
  put(
    'pauseCopy',
    mustRehold
      ? '動きを止めました。再開したら、もう一度押し続けてください。'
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
  if (held || paused || contextLost || landing.current) return false;
  if (mustRehold && ['uchi', 'hiki', 'kai'].includes(state)) {
    held = { id, x, y };
    if (state !== 'kai') {
      const restart = startDraw(viewport.w, viewport.h, x, y, id === 'keyboard');
      Object.assign(stroke, { side: restart.side, keyboard: restart.keyboard, lift: restart.lift, span: restart.span });
    }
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
  const bound = outdoors() ? 0.046 : 0.1;
  aim.x = clamp(aim.x + dx * gain, -bound, bound);
  aim.y = clamp(aim.y - dy * gain, outdoors() ? -bound : -0.12, bound);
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
  if (state === 'uchi' || state === 'hiki') {
    dragDraw(stroke, dx, dy);
    if (stroke.fault != null) hazukobore(stroke.fault);
    return;
  }
  if (state !== 'kai') return;
  // Leave room to correct the initial sight picture after opening the bow,
  // including strokes starting on the left or near the centre of a phone.
  const gain = 0.115 / Math.max(300, Math.min(1050, viewport.w));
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
function skipLanding() {
  if (!landing.current || paused || tape || document.querySelector('dialog[open]')) return;
  // Only a featured solo/final shot defers its own lowering. In a team
  // handoff the new archer is already progressing on a different plan.
  if (!online?.playing && flight === landing.current && state === 'aftermath') {
    const remaining = Math.max(0, inspectTime() - stateAge);
    flight.inspection -= remaining;
    match.personal.lower -= remaining;
    match.personal.end -= remaining;
    popTimer -= remaining;
  }
  landing.dismiss();
  $(online?.playing ? 'kyudoLive' : 'world').focus({preventScroll:true});
  redraw();
}
function installInput() {
  // In landscape the next hold/prepare button can be directly under
  // this one. Consume the second tap of a double tap at that spot.
  let lastSkip;
  $('skipLanding').onclick = skipLanding;
  // Remember the click before the action hides its own button. A second
  // pointerdown here would otherwise reach the newly exposed canvas.
  $('stage').addEventListener('click', e => {
    if (e.detail && e.target.closest?.('#skipLanding,#skipPrep,#advanceCPU,#nextArrow,#localSkip')) {
      lastSkip = { x:e.clientX, y:e.clientY, at:e.timeStamp };
    }
  });
  function guardRepeat(e) {
    if (!lastSkip || e.timeStamp - lastSkip.at > 300 || e.target === $('skipLanding')) return;
    if (Math.hypot(e.clientX-lastSkip.x, e.clientY-lastSkip.y) < 28) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  $('stage').addEventListener('pointerdown', guardRepeat, true);
  $('stage').addEventListener('click', guardRepeat, true);
  // Capture before the preparation shortcuts of either mode. One key
  // press may dismiss the view, never skip the next player's nocking.
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyS' || !landing.current || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.matches?.('input,select,textarea') || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) skipLanding();
  }, true);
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
    if(tape){if(e.code==='Escape')$('tapeClose').click();return}
    if (document.querySelector('dialog[open]')) return;
    if (e.code === 'Escape' || (e.code === 'KeyP' && !custom)) {
      if (custom) closeCustom();
      else setPaused();
      return;
    }
    if (e.target.matches?.('input,select,textarea,a,summary,button:not(#hold)')) return;
    if(e.code==='KeyF' && !held){e.preventDefault();(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>{});return}
    if(local && e.code==='KeyN'){
      e.preventDefault();
      if(!landing.current)fastForward('next');
      return;
    }
    if (e.code === 'KeyS' && !$('skipPrep').hidden) {
      e.preventDefault();
      skipPreparation();
      return;
    }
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
      if (state === 'uchi' || state === 'hiki') {
        arrows.set(e.code, Infinity);
      } else if (state === 'kai') {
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
    scenery?.dispose();
    disposeModel(scene);
    renderer.dispose?.();
  });
}

function stepMatch(dt) {
  if (paused || mustRehold || tape) return;
  clock += dt;
  landing.tick(clock);
  stateAge += dt;
  aimSpeed *= Math.exp(-dt * 9);
  const breeze = Math.sin(clock * 0.45 + 0.9) * 0.65 + Math.sin(clock * 0.19 + 2) * 0.35;
  wind = local?.rules.wind===false?0:STAGES[cfg.mode].wind * breeze;
  repeatKeys();
  updateBoard(dt);
  updateTargets(dt);
  updateNPC(dt);
  if(local){
    stepLocal(dt);
    if(!manual || session.finished){stepEffects(dt);return}
  }else if(independent())runOtherField();
  if (state === 'process') processTurns(dt);
  else if (state === 'prep') {
    stateAge=prepAge(match.personal,clock);
    if(clock>=match.personal.breath){state='breathe';stateAge=0}
  } else if (state === 'uchi' || state === 'hiki') {
    const next = tickDraw(stroke, dt, arrows);
    if(state!=='hiki' && next.state==='hiki'){
      match.personal.draw=clock;
      if(manual)manual.hikiAt=clock;
    }
    state = next.state;
    stateAge = next.age;
    if (state === 'kai') {
      arrows.clear();
      kai = 0;
      match.personal.kai=clock;
      stroke.form = drawForm(stroke);
      focus = 0.6 * focus + 0.4 * (1 - stroke.penalty);
      aimSpeed = 0;
    }
  } else if (state === 'kai') {
    kai = Math.round(stateAge * 1e9) / 1e9;
    const previous = charge;
    // A rushed or wandering draw takes longer to settle at the anchor.
    const settling = 1 - 0.72 * stroke.penalty * clamp(1 - kai / 4, 0, 1);
    charge = chargeStep(charge, dt * settling, aimSpeed, kai, mentalState(), equipment());
    if (charge >= 99.5 && previous < 99.5) audio.full();
    if (mentalState().pressure) {
      mentalPulse -= dt;
      if (mentalPulse <= 0) {
        audio.heartbeat();
        mentalPulse = 0.82;
      }
    }
  } else if (willAdvance() && stateAge >= REVIEW_DELAY) nextShot();
  else if (state === 'flight') {
    updateFlight(dt);
    if(state==='aftermath') {
      if(teamHandoff())nextShot(true);
      else {
        // The featured solo archer is still being inspected; its lowering
        // starts later than that of a team-mate still visible on the line.
        const plan=match.personal;
        const inspection=inspectTime();
        popTimer+=inspection; // The score popup is hidden by the target view.
        plan.lower=clock+inspection+(skipped('hold')?0:1.05);
        plan.end=plan.lower+(skipped('lower')?0:1.05);
      }
    }
  }
  else if (state === 'aftermath' && stateAge + 1e-9 >= (skipped('hold')?0:1.05)+(skipped('lower')?0:1.15)+inspectTime()) {
    state = 'review';
    stateAge = 0;
    impactReview = null;
    $('nextArrow').hidden = false;
    put(
      'nextArrow',
      local?local.round.fields.every(f=>f.ended)?(local.winner===undefined?'競射へ　→':'成績を見る　→'):'試合を続ける　→':
      match.phase === 'normal' && match.cursor >= match.goal * rowSize() - 1 ? '成績を見る　→' :
        match.phase==='normal' && cfg.battle==='individual' ? '次の一射へ　→' : '次の射手へ　→',
    );
  }
  stepEffects(dt);
}
function stepEffects(dt){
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
    $('tachiDialog').open || $('shotStudio')?.open ||
    $('orderDialog').open ||
    $('roundDialog').open ||
    $('eliminationDialog').open
  )
    return false;
  const skipping = spectator.skipping;
  runUpdate(dt);
  if (skipping && !spectator.skipping) return false;
});
function syncTime(now) {
  if (!Number.isFinite(now) || now < 0 || now > 1e11) now = playClock.performance.now();
  if (paused || tape || mustRehold || contextLost || document.hidden) {
    pacing.restart(now);
    return;
  }
  pacing.advance(now, spectator.active ? watchRate : 1, spectator.skipping && state !== 'result');
}
function restartClock(now = playClock.performance.now()) {
  last = now;
  fpsStart = 0;
  frameCount = 0;
  pacing.restart(now);
}
function representativeView(){
  return (online?.playing || !['menu', 'result', 'review'].includes(state)) && !paused && !spectator.skipping;
}
function measureRate(now) {
  if (!fpsStart) fpsStart = now;
  frameCount++;
  if (now - fpsStart < 1000) return;
  const fps = Math.round((frameCount * 1000) / (now - fpsStart));
  if(!software && (representativeView() || state==='menu') && fps<15 && frameCount>1) constrained=true;
  put('performance', (software ? '互換3D · ' : '') + fps + ' FPS');
  const representative = representativeView();
  if (!software && cfg.quality === 'auto' && representative) {
    slowFPS = fps < 48 ? slowFPS + 1 : 0;
    if(slowFPS>=3)constrained=true;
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
    state === 'result' || $('shotStudio')?.open || $('tachiDialog').open ||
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
  if(tape){showTape(now);return}
  if (online?.playing) {
    online.frame(now);
    if (!paintRequest && online.playing) paintRequest=playClock.requestAnimationFrame(frame);
    return;
  }
  const still = staticLayer();
  if (!still) paintRequest = playClock.requestAnimationFrame(frame);
  const idle = (state === 'menu' && !custom) || (state === 'review' && replayStarted == null && !spectator.active && stateAge > 0.55);
  if (!forcePaint && (still || (idle && now - last < 1000 / 24))) return;
  const elapsed = last ? Math.max(0, (now - last) / 1000) : 0;
  if (now >= last) last = now;
  syncTime(now);
  if(local?.allCPU && !still && !session.finished && !spectator.skipping && !skipped('cpu'))seekAutomatic();
  if(local && skipped('cpu') && $('landingView').hidden && $('chooseLane').hidden && !manual && !session.finished && !paused && !$('tachiDialog').open && !spectator.skipping)fastForward('mine');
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
  const painted = (!landing.current && local && spectator.active && localView.camera==='dual' && splitView(local,actions,clock,laneX,floorHeight(),npcFlights)) || paintWorld(now / 1000);
  if (flash > 0 || $('flash').style.opacity !== '0')
    $('flash').style.opacity = reduced ? '0' : String(flash * 0.7);
  if (painted !== false) {
    const shot = landing.current;
    if (shot) ink.draw(camera, 'aftermath', clock-shot.landedAt, shot, shot.rest?.tip);
    else ink.draw(camera, state, stateAge, flight, impactReview);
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

// Competition support: fixed abilities, spectating, cheering and coaching.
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
function assignAbilities(people, mean=opponentMean()) {
  for (const p of people) {
    const base=p.college===cfg.college?allyMean():mean;
    if (!p.human) {
      p.ability=athlete(p.key,clamp(base+collegeBias(p.college),.08,.97));
      p.skill=p.ability.skill;
      p.trait=p.ability.trait;
    } else p.skill=base;
  }
  return people;
}
function statusFor(person) {return session.model.status(person);}
function liveHomeTeam() {
  return session?.watchHome || session?.homeTeam;
}
function newRound() {
  landing.clear();
  Object.assign(spectator, {
    active: local?local.teams.every(t=>t.members.every(p=>!p.human)):!!cfg.coach,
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
    const team=session.homeTeam;
    session.coachRoster=assignAbilities(Array.from({length:cfg.lanes+2},(_,i)=>cpuIdentity(cfg.college,i,team.members[0].gender)));
    team.members=session.coachRoster.slice(0,cfg.lanes);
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
    !['teamTie', 'qualTie', 'teamWatch','leagueTie','rankRace'].includes(phase)
  )
    openOrder(() => {
      state = 'process';
      turnClock = ENTRY_TIME;
    });
  updateSpectatorVisibility();
}
function openOrder(next) {
  orderContinuation = next;
  orderSelection = coachOrder.length ? [...coachOrder] : session.homeTeam.members.map((p) => p.uid);
  meetBook($('orderStats'),session,cfg);
  const host = $('orderRows');
  host.replaceChildren();
  positions().forEach((name, lane) => {
    const label = document.createElement('label');
    label.textContent = lane + 1 + '番 ' + name;
    const select = document.createElement('select');
    select.setAttribute('aria-label', lane + 1 + '番 ' + name + 'の選手');
    for (const p of session.coachRoster) {
      const option = document.createElement('option');
      option.value = String(p.uid);
      option.textContent =
        p.name +
        ' / '+statusFor(p).hits+'中・'+statusFor(p).shots+'射 / ' +
        (statusFor(p).form > .22 ? '好調' : statusFor(p).form < -.22 ? '不調' : '平常') +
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
    orderSelection.length === cfg.lanes &&
    new Set(orderSelection).size === cfg.lanes &&
    orderSelection.every((id) => session.coachRoster.some((p) => p.uid === id));
  $('orderConfirm').disabled = !ok;
  $('orderError').textContent = ok
    ? '控え2人。的中記録・調子は交代後も保持します。'
    : '同じ部員が重複しています。別の選手を選んでください。';
  return ok;
}
function confirmOrder() {
  if (!validateOrder()) return false;
  coachOrder = [...orderSelection];
  session.homeTeam.members = coachOrder.map((id) => session.coachRoster.find((p) => p.uid === id));
  session.homeTeam.skill = total(session.homeTeam.members.map((p) => p.skill)) / cfg.lanes;
  session.skills = session.homeTeam.members.map((p) => p.skill);
  match.order=orderFor(session.homeTeam.members);
  const entry=session.league?.teams.find(t=>t.id===0);
  if(entry)entry.members=session.homeTeam.members;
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
  const alive = session.survivors.some(p=>p.human);
  scoreIzume();
  if (alive && !session.survivors.some(p=>p.human) && !spectator.eliminated) {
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
  startMatch('teamWatch', 4, { opponent:b, teamLabel: label });
  notify(a.name + ' 対 ' + b.name);
}
function endMatch() {
  if (leavingLine()) return;
  if (match.phase !== 'teamWatch') {
    resolveMatch();
    return;
  }
  const own = total(match.hits),
    away = match.awayHits;
  if (own === away) {
    const opponent = match.opponent,
      label = match.teamLabel;
    const tieIndex=match.tieIndex||0, size=tieSize(cfg,tieIndex);
    intermission('同中 / 各自'+size+'射ずつ', own + '対' + away, () =>
      startMatch('teamWatch', size, {tieIndex:tieIndex+1,opponent, teamLabel: label }),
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
  if (cfg.battle === 'individual')return null;
  if (match.cursor >= match.goal * rowSize()) return null;
  const lane = match.order[match.cursor % rowSize()];
  return { person: liveHomeTeam().members[lane], lane, field: playerField(), key: match.id + ':' + match.cursor };
}
function processTurns(dt) {
  if (match.stepAt != null && clock >= match.stepAt) {
    match.stepAt = null;
    audio.step();
  }
  if(waitingForCPU())return;
  if (spectator.active) {
    const upcoming = nextCPU();
    if (upcoming && spectator.window?.key !== upcoming.key) {
      spectator.window = { ...upcoming, used: false, ready: clock + 1.5 };
      spectator.current = { ...upcoming, impact: null };
      if (cfg.coach) {
        const stand = match.id + ':' + Math.floor(match.cursor / (4*cfg.lanes));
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
function cpuLanded(n) {
  const p=n.person;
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
    if(n.field!==playerField() && independent())return;
    const w = spectator.window;
    if (w?.key === n.cheerKey) w.ready = Math.max(w.ready, clock + 1.15);
    if(cfg.battle!=='team')turnClock = Math.max(turnClock, 1.1);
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
  $('spectatorPanel').classList.toggle('local-watch',!!local);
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
  if(local){
    put('spectatorSpeed',watchRate()+'倍速');
    localView.display(local,clock);
    return;
  }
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
          (targetType()==='small' ? '八寸的' : '尺二寸的'),
      );
    if (match.phase === 'enkin')
      lines.push(
        '距離暫定順位：' +
          [...(match.roundResults?.values() || [])]
            .sort(compareDistance)
            .map((r, i) => i + 1 + '位 ' + r.name + ' ' + distanceLabel(r))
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
          (r?.distance !== undefined ? ' ' + distanceLabel(r) : ''),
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
        (!match.opponent && match.phase === 'qualifier' ? ' / 予選64校・上位'+(cfg.format==='league'?8:16)+'校通過' : ''),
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
              (bias?.fault ? ' / 失' : bias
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
    for (let l = 0; l < cfg.lanes; l++) {
      const list = match.awayHistory.filter(v=>v.lane===l).map(v=>v.hit);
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
  landing.clear();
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
    if (!spectator.skipping && !session?.fast && (!spectator.active||watchRate()<=4)) return fn.apply(audio, args);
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
  if (outdoors()) return;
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
  spectator.speed=speeds[(speeds.indexOf(spectator.speed)+1)%speeds.length];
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
$('again').onclick = ()=>local?startLocal(localRules):newRound();
$('backMenu').onclick = home;
$('pauseHome').onclick = home;
$('skipPrep').onclick = skipPreparation;
$('nextArrow').onclick = nextShot;
$('conditions').addEventListener('toggle',()=>{ if (state==='review') stateAge=0; });
$('impactHistoryPanel').addEventListener('toggle',()=>{ if (state==='review') match.reviewHeld=true; });
$('formReplay').onclick = () => {
  if (state !== 'review' || !flight || flight.fault || paused || spectator.active) return;
  match.reviewHeld = true;
  setReplay(replayStarted == null);
  redraw();
};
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
    selectVenue(b.dataset.mode);
    refreshRulesUI();
    audio.init();
    audio.select();
    persist();
    switchStage();
    setLane(playerLane());
    refreshTargets();
    updateBoard(0);
  };
for (const [id, key] of [
  ['finish', 'finish'],
  ['arrowMaterial', 'arrow'],
  ['tsunomi', 'tsunomi'],
])
  $(id).onchange = () => {
    const dest = key==='arrow' ? arrowOwner() : cfg;
    dest[key] = $(id).value;
    if(key==='arrow')editor.render();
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

editor=editRoster(cfg,profilePlayerName,()=>{persist();applyEquipment()},uniformFor);
fillSwatches();
for (const label of STEPS) {
  const el = document.createElement('span');
  el.textContent = label;
  $('steps').append(el);
}
try {
  initScene();
  installInput();
  $('onlineOpen').disabled=false;
  $('localOpen').disabled=false;
  $('coachStart').disabled = false;
  $('customOpen').disabled = false;
  $('start').disabled = false;
  $('start').textContent = '行射を始める　↗';
  $('loadMessage').textContent = software
    ? '互換3D描画で起動中。WebGL対応端末では標準描画になります。'
    : '上・横・斜め下へゆっくりドラッグ → 会で狙って離す';
  redraw();
} catch (error) {
  console.error(error);
  $('loadMessage').textContent = '道場を読み込めませんでした。再読み込みをお試しください。';
  $('start').textContent = '再読み込み';
  $('start').disabled = false;
  $('start').onclick = () => location.reload();
}

const ruleFields={
  ruleArrows:'arrows',ruleBattle:'battle',ruleControl:'control',rulePosition:'position',ruleFormat:'format',
  ruleTarget:'target',ruleStrength:'strength',ruleField:'field',ruleIzume:'izumeSmallAt',ruleTie:'tieArrows',
  ruleLanes:'lanes',ruleDivision:'division',ruleStyle:'cpuStyle',ruleTempo:'cpuTempo',
};
for (const id of ['ringKey','ringScale']) {
  for (const ring of ENTEKI_RINGS) {
    const el = document.createElement('span');
    el.style.background = ring.color;
    el.style.color = [3,10].includes(ring.points) ? '#162526' : '#fff';
    el.textContent = ring.points;
    $(id).append(el);
  }
}
for (const id of ['prepareFrom','autoNext','farTarget','farArrows','sightEnabled']) {
  const field = $(id);
  const prop = field.type==='checkbox' ? 'checked' : 'value';
  field[prop] = cfg[id];
  field.onchange = () => {
    cfg[id] = id==='farArrows' ? Number(field.value) : field[prop];
    if (outdoors()) cfg.arrows = cfg.farArrows;
    persist();
    refreshRulesUI();
    if (id==='farTarget') refreshTargets();
    redraw();
  };
}
function refreshRulesUI() {
  $('nearRules').hidden = outdoors();
  $('farRules').hidden = !outdoors();
  if (outdoors()) {
    put('rulesSummary', farRule()+' / '+cfg.arrows+'射 / '+(pointRound()?'五色的':'霞的'));
    $('ringKey').hidden = !pointRound();
    put('farExplanation', pointRound()
      ? '中心から金・赤・青・黒・白。合計'+(cfg.arrows*10)+'点満点です。境界は矢軸が触れた内側の点を採用し、外れと失は0点です。'
      : '白と黒の霞的を使います。輪の色や中心からの距離に関係なく一中として数えます。');
    const c = $('farSample').getContext('2d');
    c.setTransform(1,0,0,1,150,150);
    c.clearRect(-150,-150,300,300);
    printTarget(c, cfg.farTarget, 144);
    $('farSample').setAttribute('aria-label', TARGETS[cfg.farTarget].name);
    updateModeUI();
    return;
  }
  refreshCPUSettings();
  const team=cfg.battle==='team';
  $('rulePosition').replaceChildren(...positions().map((pos,i)=>new Option((i+1)+'番 / '+pos,i+1)));
  for(const [id,key] of Object.entries(ruleFields))$(id).value=String(cfg[key]);
  $('ruleControl').disabled=!team && cfg.format!=='tournament';
  $('ruleControl').querySelector('[value=coach]').disabled=!team;
  $('ruleControl').querySelector('[value=all]').textContent=team?'全員を操作':'名簿の先頭'+cfg.lanes+'人を操作';
  $('positionRuleGroup').hidden=!team || cfg.control!=='solo';
  $('fieldRuleGroup').hidden=!team;
  $('ruleTie').disabled=cfg.format==='normal'||(!team && cfg.format!=='league');
  $('ruleIzume').disabled=team || cfg.format!=='tournament';
  $('rulesSummary').textContent=[team?cfg.lanes+'人団体':cfg.control==='all'?'個人'+cfg.lanes+'人':'個人',cfg.arrows+'射',
    { tournament:'予選→決勝',league:'リーグ',normal:'記録会' }[cfg.format],TARGETS[cfg.target].name].join(' / ');
  $('ruleNote').textContent=cfg.format==='league'
    ? '予選は総的中数の上位8組が進出。通過線で同中なら各自二射。決勝は7試合の総当たりで勝利2点。同中は'+tieDescription()+'。同勝ち点の順位は総的中数、順位決定競射の順です。'
    : cfg.format==='tournament'
      ? team?'64校のうち上位16校が進出。予選通過線の同中は各自二射、決勝トーナメントは各自四射、同中なら'+tieDescription()+'。'
        :'120人で各自'+cfg.arrows+'射。皆中で決勝へ。優勝は射詰、2〜8位は同じ射で脱落した人同士の遠近競射で決定します。'
      : '一人'+cfg.arrows+'射。'+(team?'団体は合計'+cfg.arrows*cfg.lanes+'射です。':'射位は抽選。的心からの距離を矢所マップで確かめましょう。');
  updateModeUI();
}
$('rulesOpen').onclick = () => {
  refreshRulesUI();
  $('rulesDialog').showModal();
};
$('rulesClose').onclick = () => $('rulesDialog').close();
$('boardButton').onclick = () => {
  if (['uchi', 'hiki', 'kai', 'flight', 'aftermath'].includes(state)) return;
  boardView = !boardView;
  if (state==='review') match.reviewHeld=true;
  $('boardButton').setAttribute('aria-pressed', String(boardView));
};
$('rulesDone').onclick=()=>$('rulesDialog').close();
for (const [id,key] of Object.entries(ruleFields)) {
  $(id).onchange=()=>{
    cfg[key]=typeof cfg[key]==='number' ? Number($(id).value) : $(id).value;
    cfg.position=Math.min(cfg.lanes,cfg.position);
    normalizeControl();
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
}
refreshRulesUI();
setLane(playerLane());
refreshTargets();

$('roundDialog').addEventListener('cancel', (e) => e.preventDefault());
$('roundAbort').onclick = home;

$('boardSide').onchange = () => setBoardSide($('boardSide').value);

let online;
$('onlineOpen').onclick=async ()=>{
  if(state!=='menu'||custom)return;
  $('onlineOpen').disabled=true;
  try{
    if(!online){
      const {createOnline}=await import('./online.js?v=kyudo20261227');
      online=createOnline({
        landing,
        config:()=>cfg,profile:profilePlayerName,
        roster:()=>cfg.roster.map((_,i)=>({...cfg,...member(cfg,i,profilePlayerName(),true),patch:collegePatch(cfg.college)})),
        world:()=>({scene,camera,renderer,software,range,gear,actors,compose,ink,windSock,boardStations,viewport,audio,laneX,sizeBuffers,measureRate,paintWorld}),
        onOpen(){audio.init();redraw()},
        onClose(){switchStage();setLane(playerLane());refreshTargets();applyEquipment();restartClock();redraw()},
      });
    }
    if(state==='menu'&&!custom)online.open();
  }catch(error){console.error(error);notify('通信対戦を準備できません。接続を確認してください。')}
  finally{$('onlineOpen').disabled=false;}
};
$('advanceCPU').onclick=()=>{
  if(paused||spectator.active||!match)return;
  if(local)return fastForward('mine');
  // Stop at the next decision, including any shoot-off entry or manual shot.
  let ticks=0;
  session.fast=true;
  try {
    while(['process','npc'].includes(state) && !spectator.active && ticks++<36000)stepMatch(1/120);
  }finally{
    session.fast=false;
    restartClock();
    redraw();
  }
};
globalThis.AsobiRoom?.connect({ active: () => !!online?.playing || (!!session && !session.finished),online:()=>!!online?.playing });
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

// Tournament fixtures keep the existing coach, entry and bracket flows. An
// opponent's queue may be full while the home slot is already available.
function independent(){
  return !local && session && !session.finished && cfg.battle==='team' && match &&
    (match.opponent && dualField() || match.phase==='normal' && dualField() ||
      match.phase==='qualifier' && (dualField() || cfg.mode==='arena'));
}
function runOtherField(){
  if(!['process','npc','prep','breathe','uchi','hiki','kai','flight','aftermath','review'].includes(state))return;
  if(!match.opponent){
    if(clock<match.entered+ENTRY_TIME || match.departing!=null)return;
    const fields=Array.from({length:collegeFieldCount()},(_,f)=>f).filter(f=>f!==playerField()&&fieldActive(f));
    let slowest=match.goal*cfg.lanes;
    for(const [j,field] of fields.entries()){
      const team=session.rivals[j];
      if(!team)continue;
      const shots=match.fieldScores.get(team)?.shots??0;
      slowest=Math.min(slowest,shots);
      if(shots>=match.goal*cfg.lanes||actions.has(field)||npcQueue.some(n=>n.field===field)||
          clock<match.stands.get(field)?.at)continue;
      if(shots && shots%(4*cfg.lanes)===0)clearField(field);
      const lane=shots%cfg.lanes;
      rivalShot(team.members[lane],lane,Math.floor(shots/cfg.lanes),field,match.phase==='normal'?'rear':'rival-'+team.id,team);
    }
    match.opponentCursor=slowest;
    return;
  }
  const field=opponentField();
  if(match.opponentCursor>=match.goal*cfg.lanes || actions.has(field) || npcQueue.some(n=>n.field===field) ||
    clock<match.entered+ENTRY_TIME || match.departing!=null)return;
  if(clock<match.stands.get(field)?.at)return;
  if(match.opponentCursor && match.opponentCursor%(4*cfg.lanes)===0)clearField(field);
  advanceOpponent(Math.floor(match.opponentCursor/cfg.lanes));
}
function waitingForCPU(){
  if(!independent())return actions.size || npcQueue.length || npcFlights.length;
  if(match.cursor>=match.goal*cfg.lanes)return match.opponentCursor<match.goal*cfg.lanes || actions.size || npcQueue.length || npcFlights.length;
  const home=n=>n.field===playerField();
  return actions.has(playerField()) || npcQueue.some(home) || npcFlights.some(home);
}
function startLocal(options) {
  if(local)home();
  beforeLocal={...cfg};
  localRules=structuredClone(options);
  const r=structuredClone(options),seed=r.seed||String(Math.floor(Math.random()*4294967296));
  r.first=r.first===2?Number(randomStream(seed+'first')()>.5):r.first===3?1-previousFirst:r.first;
  previousFirst=r.first;
  const far=r.target.startsWith('enteki');
  Object.assign(cfg,{mode:far?'enteki':beforeLocal.mode==='arena'?'arena':'shrine',
    target:r.target,farTarget:far?r.target:cfg.farTarget,lanes:r.lanes,position:1,battle:'team',
    format:'normal',division:'mixed',coach:false,control:'all',field:'dual',arrows:r.arrows});
  const teams=r.sides.map((slots,side)=>{
    const college=side?(cfg.college==='T'?'N':'T'):cfg.college;
    const members=slots.map((slot,i)=>{
      const index=slot.member>=0?slot.member:r.play==='one'?0:(i+side)%MAX_LANES;
      const p=slot.human||slot.member>=0?{...member(cfg,index,profilePlayerName(),true),college,uid:++cpuSerial}:
        cpuIdentity(college,i,cfg.roster[i].gender);
      p.human=slot.human;
      p.key='local-'+college+'-'+(slot.member>=0?'member'+p.slotId:'lane'+i);
      p.initial=slot.name.trim()||p.initial;
      p.name=r.names[side]+' '+p.initial;
      p.favorite=slot.favorite;
      if(slot.form!=='auto'){
        const {glove,color,stature,build,reach}=p.shooting||{};
        p.shooting={...styles[slot.form],glove,color,stature,build,reach};
      }
      if(!r.form){p.shooting={};p.height=1.68;p.build=1}
      const rate=slot.rate?clamp(slot.rate/100,.08,.97):side?opponentMean():allyMean();
      p.ability=athlete(r.ability?p.key:'balanced',rate,!r.ability?{skill:rate,progression:0,biasX:0,biasY:0,axis:0}:slot.rate?{skill:rate}:{});
      p.skill=p.ability.skill;p.trait=p.ability.trait;
      return p;
    });
    return {id:side,college,members,name:r.names[side]};
  });
  clock=0;
  local=fixture(r,teams,seed,clock);
  local.allCPU=teams.every(t=>t.members.every(p=>!p.human));
  local.rng=randomStream(seed+'|mental');
  local.mode=cfg.mode;
  localView.reset(local);
  $('watchAngle').querySelector('[value=dual]').disabled=software||cfg.lanes===1;
  switchStage();
  newRound();
  spectator.skipping=spectator.active&&r.pace==='結果重視';
  $('boardButton').hidden=true;
  $('chooseLane').hidden=true;
  $('localBar').hidden=false;
  $('replayNow').hidden=true;
  restartClock();redraw();
}
function beginLocalRound(){
  const round=local.round;
  const phase=round.line?'enkin':round.index?(cfg.lanes===1?'izume':'teamTie'):'team';
  prepareMatch(phase,round.goal,{opponent:local.teams[1],izume:round.index});
  match.kind=arrowKind(0,round.goal);
  const delay=round.index?(skipped('result')?0:1.4):
    Math.max(0,ENTRY_TIME-(skipped('entry')?SALUTE_TIME:0)-(skipped('feet')?LINE_TIME:0));
  const wait=local.allCPU?(round.index?1.4:ENTRY_TIME):delay;
  round.entered=match.entered=clock+wait-ENTRY_TIME;
  if(delay===0)match.stepAt=null;
  for(const f of round.fields)f.ready=clock+wait;
  if(round.index) {
    if(!skipped('result'))popup(round.name,'競射 '+round.index+'回目',pointRound()?'同点':'同中');
    spectator.active=local.teams.every(t=>t.members.every(p=>!p.human));
    if(!spectator.active){spectator.skipping=false;localView.hide=false}
    updateSpectatorVisibility();
  }
  flight=null;
  state='process';
  activeLane=0;
  matchKey='';
  refreshTargets();
  localView.clear();
}
function configureCPU(n){
  const f=local.round.fields[n.field],k=n.timing;
  n.ticket=f.turn;
  if(local.rules.tempo[n.field])n.sample.rhythm=.48*n.sample.rhythm+.52;
  k.kai*=2.6;
  n.hot=n.ticket.important;
}
function startField(f) {
  const turn=local.begin(f.side,clock);
  if(!turn)return;
  const {side,lane,row,person}=turn;
  if(row && row%4===0 && f.shots%cfg.lanes===0)clearField(side);
  const other=local.round.fields[1-side];
  const ctx=shotContext(match.phase,match.id,row,lane,cfg.lanes,match.goal,f,other,false,!local.rules.pressure);
  ctx.row=row;
  ctx.otherRun=other.run||0;
  if(!local.rules.pressure)ctx.practice=true;
  turn.ctx=ctx;
  if(person.human){
    manual=turn;
    turn.rng=randomStream([local.id,match.id,side,lane,row].join('/'));
    setLane(lane);
    shotIndex=records.length;
    match.cursor=f.shots;
    prepShot();
  }else{
    const n={person,lane,field:side,row,ctx,side:side?'away':'home',done:(hit,sample)=>{
      landLocal(turn,{...sample,hit,kai:sample.hold*n.timing.kai/n.speed,
        shot:n.shot,release:n.releasedAt,kind:n.kind,direction:n.direction,since:n.since,speed:n.speed,timing:n.timing,plan:n.plan});
    }};
    beginNPC(n);
    spectator.current=n;
  }
}
function landLocal(turn,sample){
  const entry=local.land(turn,sample,clock);
  if(!entry)return;
  const f=local.round.fields[turn.side];
  f.run=entry.hit?(f.run||0)+1:0;
  const last=actions.get(turn.side);
  if(last?.arrow)last.arrow.localSide=turn.side;
  if(turn.person.human && flight?.arrow)flight.arrow.localSide=turn.side;
  const omit=key=>!local.allCPU && skipped(key);
  f.ready=clock+(cfg.lanes>1||omit('switch')?0:.32);
  if(cfg.lanes===1 || f.ended)f.ready=Math.max(f.ready,clock+(omit('hold')?0:.6)+(omit('lower')?0:.55));
  if(f.ended || f.shots%(4*cfg.lanes)===0) {
    for (const lane of f.order)f.ready=Math.max(f.ready,match.tails.get(slotKey(turn.side,lane))?.plan.end||0);
    if(!f.ended)f.ready+=omit('entry')?0:1.3;
  }
  markBoard(turn.row%4,turn.lane,entry.hit,'field-'+turn.side,turn.person.human);
  match.laneShots.set(turn.side*MAX_LANES+turn.lane,turn.row+1);
  match.hits[turn.lane]+=Number(entry.hit);
  match.fired[turn.lane]++;
  match.opponentCursor=local.round.fields[1].shots;
  match.awayHits=local.round.fields[1].hits;
  session.events.push({...entry,matchId:match.id,phase:match.phase,uid:turn.person.uid,field:turn.side});

  localView.clear();
  if(!session.fast && !spectator.skipping && local.round.line)notify(turn.person.initial+'　'+metric(entry.distance));
}
function manualRecord({lane,side,row,person},v){
  return {...v,matchId:match.id,lane,field:side,row:row%4,series:Math.floor(row/4),tachi:Math.floor(row/4)+1,
    human:true,phase:match.phase,uid:person.uid,personName:person.name,izume:local.round.index};
}
function manualImpact(hit,v){
  const {person,ctx}=manual;
  const e=manualRecord(manual,{...v,hit});
  records.push(e);
  session.controlled++;
  const sample={hit,x:e.impactX,y:e.impactY,ground:e.ground,fault:e.fault,type:targetType(),kai:v.kai,focus:v.focus,
    plan:manual.plan,shot:flight.shot,drawAt:manual.drawAt,hikiAt:manual.hikiAt,release:flight.releasedAt,manual:true,kind:match.kind,direction:flight.form.dir};
  session.model.record(person,sample,ctx);
  landLocal(manual,sample);
  manual.done=true;
  afterMental(hit);
  return e;
}
function timeoutLocal(f) {
  const turn=f.turn;
  const sample={x:null,y:null,hit:false,fault:true,type:targetType(),timeout:true,release:clock};
  session.model.record(turn.person,sample,turn.ctx);
  if(turn===manual){
    letGo();
    mustRehold=false;
    // Keep the manual ledger, impact map and percentages aligned with
    // the field ticket, without inventing a launch, focus or impact.
    const v={hit:false,timeout:true,fault:true,points:0,target:targetType()};
    recordImpact(null,v);
    records.push(manualRecord(turn,v));
    session.controlled++;
    afterMental(false);
    $('hold').hidden=true;
    manualArrow().visible=false;
    manual=null;flight=null;state='npc';stateAge=0;
  }
  actions.delete(f.side);
  const k=slotKey(f.side,turn.lane);
  const p=match.plans.get(k);
  if(p){
    p.release=p.lower=p.end=clock;
    sample.plan=p;
    registerTail(f.side,turn.lane,p);
  }
  landLocal(turn,sample);
  changeStand(f.side,turn.lane,turn.row);
  notify(turn.person.initial+'　時間超過・失');
}
function stepLocal(dt){
  const round=local.round;
  if(match.stepAt!=null && clock>=match.stepAt){match.stepAt=null;audio.step()}
  if(local.endAt!=null) {
    if(clock>=local.endAt)finishRound();
    return;
  }
  if(!manual && state==='process' && clock>=match.entered+ENTRY_TIME)state='npc';
  if(!manual && !spectator.active && round.fields.every(f=>f.order.every((lane,i)=>
    !f.team.members[lane].human || f.shots>(round.goal-1)*cfg.lanes+i))) {
    spectator.active=true;
    localView.camera='auto';
    updateSpectatorVisibility();
  }
  for(const f of round.fields) {
    if(f.turn){
      const n=actions.get(f.side);
      f.turn.phase=f.turn===manual?state:n?actionAt(n,clock).phase:f.turn.phase;
      // A shared device cannot accept the next archer's input during a
      // close-up. Keep preparation and the opposing field running normally.
      const blocked = f.turn === manual && landing.current;
      if(!blocked && local.rules.time!=='none' && n?.releasedAt==null && f.turn.phase!=='flight'){
        f.remaining=Math.max(0,f.remaining-dt);
        if(local.rules.time==='archer')f.budgets[f.turn.lane]=f.remaining;
        if(f.remaining<1e-8){f.remaining=0;timeoutLocal(f)}
      }
    }else if(!f.ended && !actions.has(f.side) && (!manual || (manual.side!==f.side && !local.alternate))){
      if(local.rules.order==='free' && f.side===0 && !spectator.active && f.picked!==f.shots && f.ready<=clock){
        const select=$('chooseLane');
        if(select.hidden){
          select.replaceChildren(new Option('次の射手を選ぶ',''),...f.order.slice(f.shots%cfg.lanes).map(i=>new Option(f.team.members[i].initial,i)));
          select.hidden=false;
        }
      }else startField(f);
    }
  }
  if(manual || landing.current || !round.fields.every(f=>f.ended&&f.ready<=clock))return;
  if(local.winner===undefined && round.fields.every(f=>f.history.every(s=>s.timeout))) {
    local.doubleTimeout=true;
  }
  if(!local.doubleTimeout && local.advance(clock)){
    beginLocalRound();
    return;
  }
  session.outcome=local.winner>=0?local.teams[local.winner].name+' の勝利':local.doubleTimeout?'双方時間切れ・引き分け':'引き分け';
  match.departing=clock;
  round.departing=clock;
  local.endAt=clock+(!local.allCPU&&skipped('entry')?0:LINE_TIME);
}
function renderLocal(){
  $('localBar').hidden=!!session.finished;
  if(session.finished)return;
  const drawing=['uchi','hiki','kai','flight'].includes(state);
  $('localBar').classList.toggle('drawing',drawing);
  $('localTable').disabled=drawing;
  $('jumpTurn').hidden=drawing||state==='breathe'||state==='prep'||state==='review'||state==='aftermath';
  $('localSkip').hidden=$('jumpTurn').hidden;
  $('advanceCPU').hidden=true;
  $('replayNow').hidden=state!=='review'||flight?.fault;
  const field=manual && local.round.fields[manual.side];
  const timed=field && field.turn===manual && state!=='flight' && Number.isFinite(field.remaining);
  if(timed){
    put('stageName','残り '+Math.ceil(field.remaining)+' 秒');
    $('stageName').classList.toggle('urgent',field.remaining<=5);
  }else{
    $('stageName').classList.remove('urgent');
    put('stageName',local.round.line?'遠近競射':outdoors()?'遠的 60m　'+farRule():'近的 28m');
  }
  const table=compact(local);
  put('localTable',spectator.active || local.round.line ? table : local.round.fields.map((f,i)=>
    (i?'後 ':'前 ')+f.hits+'中 / '+f.shots+'射'+(local.round.target==='enteki'?' '+f.points+'点':'')+(f.ended?' 済':'')
  ).join('\n'));
  const description='的中表を開く　'+table;
  if($('localTable').ariaLabel!==description)$('localTable').ariaLabel=description;
  $('viewControls').hidden=!spectator.active;
  $('stage').classList.toggle('hide-watch',spectator.active&&localView.hide);
  if($('tachiDialog').open)refreshSheet();
}
function refreshSheet(){
  const body=$('liveSheet');body.replaceChildren();
  for(const r of local.rounds)scoreSheet(body,r);
}
function localResult(){
  $('localBar').hidden=true;
  $('stage').classList.remove('hide-watch');
  $('result').classList.add('local-result');
  const [a,b]=local.rounds[0].fields;
  put('resultTitle',session.outcome);
  put('resultStage',(cfg.lanes===1?'個人戦':cfg.lanes+'人立')+'　'+TARGETS[local.rules.target].name+'　試合時間 '+Math.floor(clock/60)+'分'+Math.floor(clock%60)+'秒');
  for(const [key,f] of [['resultHits',a],['resultPoints',b]]){
    $(key).parentNode.hidden=false;
    put(key,f.hits+' / '+f.shots);
    $(key).nextElementSibling.textContent=f.team.name+(local.rules.target==='enteki'?' '+f.points+'点':' 的中 / 射数');
  }
  $('resultQuality').parentNode.hidden=false;
  put('resultQuality',local.round.index+' 回');
  $('resultQuality').nextElementSibling.textContent='競射';
  put('resultNote','本戦と競射は別集計。試合時間はゲーム内時間です。シード '+local.id);
  const root=$('teamResult');
  root.replaceChildren();
  for(const r of local.rounds)scoreSheet(root,r,true);
  localView.save(local,session.outcome);
}
function watchRate(){
  if(!spectator.active)return 1;
  if(local && localView.slow && spectator.speed>1) {
    for(const n of actions.values())if(n.hot && (!n.landed || clock-n.releasedAt<n.shot.contactTime+.5) &&
      ['uchi','hiki','kai','flight','zanshin','lower'].includes(actionAt(n,clock).phase))return 1;
    // An upcoming important lift can precede its scoring ticket. Inspect
    // only the public scorebook, never the sampled trajectory in progress.
    for(const [key,p] of match.plans){
      const lane=key%MAX_LANES, side=Math.floor(key/MAX_LANES);
      if(p.raise==null || p.raise>clock || p.launch!=null)continue;
      if(important(local.round,{lane,side,row:p.row,person:local.teams[side].members[lane]}))return 1;
    }
  }
  return spectator.speed;
}
function seekAutomatic(){
  // Only suppress intervals where neither field needs to be watched.
  const omit=()=>{
    if(local.endAt!=null)return skipped('entry');
    if(state==='process'){
      if(local.round.index)return skipped('result');
      return skipped(clock<match.entered+SALUTE_TIME?'entry':'feet');
    }
    for(const {plan} of match.tails.values()){
      if(clock<plan.end && !skipped(clock<plan.lower?'hold':'lower'))return false;
    }
    if(!actions.size){
      const move=local.round.moves?.find(m=>clock>=m.leave&&clock<m.at);
      return move?skipped(clock<move.at-LINE_TIME?'entry':'feet'):skipped('switch');
    }
    for(const action of actions.values()){
      const pose=actionAt(action,clock);
      if(pose.phase==='prep' && (skipped('cpuPrep') || (skipped('nock')&&pose.age<readyAt(pose.kind)) ||
        (skipped('body')&&pose.age<1.3)))continue;
      if(action.landed && skipped('hold') && skipped('lower'))continue;
      return false;
    }
    return true;
  };
  if(!omit())return;
  session.fast=true;
  try{
    for(let i=0;i<3600 && !session.finished && omit();i++)stepMatch(1/120);
  }finally{session.fast=false}
}
function fastForward(kind){
  if(!local || session.finished || paused || held || mustRehold || tape || landing.current || state==='breathe')return;
  if(state==='prep'){skipPreparation();return}
  if(state==='review'){nextShot();return}
  if(['uchi','hiki','kai','flight'].includes(state))return;
  const initial=local.round, count=initial.fields.reduce((n,f)=>n+f.shots,0);
  session.fast=true;
  try{
    for(let i=0;i<120*240&&!session.finished;i++){
      if(!$('chooseLane').hidden || (manual && state!=='aftermath'))break;
      stepMatch(1/120);
      if(local.round!==initial)break;
      if(kind==='next' && initial.fields[0].shots+initial.fields[1].shots!==count)break;
      if(kind==='stand' && initial.fields.some(f=>f.shots && f.shots%(4*cfg.lanes)===0 && f.history.at(-1).landed===clock))break;
    }
  }finally{session.fast=false;restartClock();redraw()}
}
localDesk(startLocal,()=>cfg.roster.map((_,i)=>member(cfg,i,profilePlayerName(),true)));
$('localTable').onclick=()=>{refreshSheet();$('tachiDialog').showModal()};
$('tachiClose').onclick=()=>$('tachiDialog').close();
$('localSkip').onclick=()=>fastForward($('jumpTurn').value);

// Full fixture playback only samples recorded releases. The original
// fixture, arrow pool and score sheets are restored when the viewer closes.
const startTape=installViewing({
  get:()=>({local,tape}),redraw,
  free:()=>tape?$('tapeAngle').value==='free':local && spectator.active && localView.camera==='free',
  play(clip,last){
    if(tape||held||!clip.rounds.length)return;
    tape=startTape(clip,last);
    $('tapeAngle').querySelector('[value=dual]').disabled=software||clip.teams[0].members.length===1;
    tape.pool=[...arrowPool,...npcPool].map(a=>[a.visible,a.position.clone(),a.quaternion.clone(),a.otoya,a.finish]);
    tape.panels=boardCells.map(c=>c.g.rotation.y);
    tape.spot=document.createElement('span');
    tape.spot.id='tapeSpot';
    tape.spot.hidden=true;
    tape.spot.setAttribute('aria-hidden','true');
    $('tape').before(tape.spot);
    for (const station of boardStations) {
      station.g.position.x=boardPosition(station.field,clip.mode);
      if(station.field>1 || clip.mode==='enteki')continue;
      station.label=null;
      const old=station.title.material.map;
      station.title.material.map=namePlate(clip.teams[station.field].name);
      station.title.material.map.colorSpace=T.SRGBColorSpace;
      old?.dispose();
    }
    windSock.visible=clip.mode!=='enteki';
    $('stage').classList.add('watching-tape');
    $('tape').hidden=false;
    audio.pause(true);
    range.switchTo(clip.mode);
    redraw();
  },
  stop(){
    if(!tape)return;
    [...arrowPool,...npcPool].forEach((a,i)=>{
      const [on,pos,q,otoya,finish]=tape.pool[i];
      a.finish=finish;
      a.visible=on;a.position.copy(pos);a.quaternion.copy(q);a.otoya=otoya;
    });
    tape.spot.remove();
    boardCells.forEach((c,i)=>{c.g.rotation.y=tape.panels[i]});
    tape=null;
    $('stage').classList.remove('watching-tape');
    $('tape').hidden=true;
    switchStage();refreshTargets();
    audio.pause(paused);restartClock();redraw();
  },
});
function replayMotion(s,now){
  if(s.plan){
    const p=s.plan;
    if(now>=s.release){
      if(s.fault)return {phase:'done',row:s.row+1,goal:p.goal,kind:'empty'};
      return tailAt(p,now,s.direction,s.shot);
    }
    if(!s.manual)return actionAt({...s,sample:s},now);
    const i={...p,raise:s.drawAt,draw:s.hikiAt??p.draw??s.drawAt,kai:p.kai??s.release};
    if(p.skipAt!=null && now>=p.skipAt) {
      i.at=i.ready=i.hook=i.breath=p.skipAt;
      if(s.hikiAt==null && now<s.drawAt)return {...i,phase:'hiki',progress:0};
    }
    return {...intervalMotion(i,now),direction:s.direction};
  }
  const elapsed=now-s.release;
  if(s.fault)return {phase:'waiting',kind:'empty'};
  if(elapsed>=0)return {phase:elapsed<.95?'zanshin':'lower',kind:s.kind,since:elapsed,progress:clamp((elapsed-.95)/.8,0,1),direction:s.direction,shot:s.shot};
  if(!s.manual)return actionAt({since:s.since,sample:s,speed:s.speed,timing:s.timing,kind:s.kind,direction:s.direction},now);
  // Reconstruct the lead-in from recorded transition times; the actual
  // release vector, contact and impact are kept exactly as recorded.
  const draw=s.drawAt??s.release-s.kai-TEMPO.uchi-TEMPO.hiki,kaiAt=s.release-s.kai;
  const start=s.hikiAt??draw+TEMPO.uchi;
  const phase=now<draw?'prep':now<start?'uchi':now<kaiAt?'hiki':'kai';
  const [from,to]={prep:[s.started,draw],uchi:[draw,start],hiki:[start,kaiAt],kai:[kaiAt,s.release]}[phase];
  return {phase,kind:s.kind,progress:clamp((now-from)/Math.max(.001,to-from),0,1),direction:s.direction};
}
// The board presents a frame of the recording. Never expose the final
// result while rewinding, or write the replay marks into live score data.
function tapeBoard(t,r,finished,stands,n) {
  const key=[r.index,finished.length,...stands].join('|');
  if(t.board===key)return;
  t.board=key;
  for(const c of boardCells)c.g.rotation.y=0;
  for(const s of finished){
    if(Math.floor(s.row/4)!==stands[s.side])continue;
    panel(s.side,s.lane,s.row).g.rotation.y=-(s.hit?1:2)*Math.PI*2/3;
  }
  boardBatchDirty=true;
  syncBoardBatch(t.clip.mode==='enteki'?0:3,n);
}
function showTape(now) {
  const t=tape;
  if(!t.paused && t.last)t.time=Math.min(t.end,t.time+t.rate*Math.min(1,(now-t.last)/1000));
  t.last=now;
  if(t.time>=t.end)t.paused=true;
  if(!t.paused)paintRequest=playClock.requestAnimationFrame(frame);
  const {clip,time}=t, n=clip.teams[0].members.length;
  const r=clip.rounds.findLast(r=>r.started<=time)||clip.rounds[0];
  const far=clip.mode==='enteki',shared=r.line || (far&&n===1),height=clip.mode==='arena'?.16:0;
  const at=(lane,field)=>far?entekiLaneX(lane,field,n):((n-1)/2-lane)*LANE_SPACING+
    (clip.mode==='arena'?[20.4,8.4]:[5.1,-5.1])[r.line?0:field];
  if(t.index!==r.index){range.reset(r.target);t.index=r.index}
  sizeBuffers();
  range.update(shared?1:3,shared?0:-1,0,n);
  archer.visible=bow.visible=gear.spareArrow.visible=gear.replayArrow.visible=false;
  for(const a of [...arrowPool,...npcPool])a.visible=false;
  const visible=r.shots.filter(s=>s.started<=time);
  const finished=visible.filter(s=>s.landed<=time);
  const selected=$('tapeWho').value;
  const focus=tapeShot(t,selected);
  const caption=tapeCaption(r,clip.teams,finished,focus,time);
  put('tapeInfo',caption.info);
  put('tapeStatus',caption.status);
  // Keep all the personal clocks for this instant, even those that
  // have not yet received a turn. Only released arrows enter the pool.
  // A saved departure is in the future for most seek positions.
  const line=lineMotion(time<r.departing ? {entered:r.entered} : r,time);
  const byLane=new Map();
  const turns=new Map(),air=[];
  for(const s of r.shots) {
    if((s.plan?.at??s.started)<=time)byLane.set(slotKey(s.side,s.lane),s);
  }
  for(const s of visible){
    if(time<s.release+1.8 && !s.fault)turns.set(s.side,{...s,field:s.side,sample:s,speed:s.speed||1,since:s.since??s.started,livePhase:s.manual?replayMotion(s,time).phase:undefined,
      releasedAt:time>=s.release?s.release:undefined,hot:s.important});
  }
  for(const o of lineup){
    const {lane,field}=o;
    o.g.visible=lane<n && field<=1 && (!shared||field===(visible.at(-1)?.side??0));
    if(!o.g.visible)continue;
    const p=clip.teams[field].members[lane];
    dress(o,p,uniformFor);
    const s=byLane.get(slotKey(field,lane));
    const row=s ? s.row+Number(time>=s.release) : 0;
    const stand=r.moves?.findLast(m=>m.field===field&&m.leave<=time);
    const move=line||stepBetween(stand,time);
    const motion={row,goal:r.goal,kind:arrowKind(row,r.goal),phase:'waiting'};
    if(move)Object.assign(motion,move);
    else if(s && time<(s.plan?.end??s.release+1.8))Object.assign(motion,replayMotion(s,time));
    else if(s && row%4===0 && stand?.row!==row)motion.kind='empty';
    const x=at(lane,field);
    positionOnLine(o,motion,x,height,far && n===3 ? entekiYaw(x,entekiTargetX(field,n,true)) : 0);
    poseOther(o,time,motion);
  }
  const stands=[0,1].map(side=>Math.floor((visible.findLast(s=>s.side===side)?.row??0)/4));
  tapeBoard(t,r,finished,stands,n);
  for(const s of visible.filter(s=>!s.fault&&s.shot&&s.release<=time&&Math.floor(s.row/4)===stands[s.side]).slice(-2*4*MAX_LANES)){
    const slot=(s.row%4)*MAX_LANES+s.lane;
    const a=(s.side?npcPool:arrowPool)[slot],shot=s.shot,age=Math.min(time-s.release,shot.contactTime);
    const landed=time>=s.landed;
    const p=flightAt(shot,landed?shot.contactTime:age);
    const dir=vec(p.vx,p.vy,p.vz).normalize(),point=vec(p.x,p.y,p.z);
    // Sample the same contact surfaces as live play, once per shaft. A
    // clear miss over the bank must never hang in the air on a replay.
    if(landed && !t.tips.has(s)){
      t.tips.set(s,s.hit?range.stick(point,dir,r.target):shot.ground?point:range.backstop(point,dir));
    }
    const tip=landed?t.tips.get(s):point;
    if(!tip)continue;
    gear.equip(a,clip.teams[s.side].members[s.lane]);
    a.visible=true;a.otoya=s.kind==='otoya';plant(a,tip,dir);
    if(!landed){
      a.rotateZ((a.otoya?-1:1)*age*16);
      air.push({arrow:a,lane:s.lane,field:s.side});
    }
  }
  const roof=stageGroups[clip.mode]?.userData.roof;
  if(roof)roof.visible=false;
  const current=focus?.round===r.index && (!shared || focus.side===(visible.at(-1)?.side??0));
  const follow=current?focus.side+'-'+focus.lane:shared?'':selected;
  const contact=current && time>=focus.landed?focus.shot:null;
  watchCamera(camera,clip,turns,lineup,time,viewport,at,height,air,true,{selected:follow,contact});
  // A shared 60 m mat may contain twelve shafts. Identify this impact
  // on the rendered surface, never a projected point for an airborne shot.
  t.spot.hidden=true;
  if(contact && $('tapeAngle').value==='target'){
    const point=focus.hit?contact.contact:t.tips.get(focus);
    if(point){
      const uv=vec().copy(point).project(camera);
      if(Math.max(Math.abs(uv.x),Math.abs(uv.y),Math.abs(uv.z))<=1){
        t.spot.style.left=(1+uv.x)*50+'%';
        t.spot.style.top=(1-uv.y)*50+'%';
        t.spot.hidden=false;
      }
    }
  }
  if($('tapeAngle').value!=='dual'||!splitView(clip,turns,time,at,height,air,true)){
    range.air(time,0,true,camera);
    actors.sync(camera);gear.sync();
    if(software)renderer.last=-1;
    renderer.render(scene,camera,now/1000);
  }
  $('tapeTime').value=time;
  put('tapePlay',t.paused?'再生':'停止');
}
async function reviewLaunch(record){
  if(!record?.flight)return;
  const {reviewForm}=await import('./shot-studio.js?v=kyudo20261227');
  if(held||tape||!['result','review'].includes(state))return;
  if(match)match.reviewHeld=true;
  reviewForm(record.cfg,uniformFor(record.cfg.college),record.flight);
  $('shotStudio')?.addEventListener('close',()=>{restartClock();redraw()},{once:true});
}
$('replayNow').onclick=()=>reviewLaunch(session?.reviews?.at(-1));
function reviewTools(){
  const tools=$('reviewTools');
  tools.replaceChildren();
  if(local) {
    const b=document.createElement('button');b.textContent='試合を再生';
    b.onclick=()=>$('watchReview').click();
    tools.append(b);
  }
  if(session.reviews?.length) {
    const select=document.createElement('select');
    select.setAttribute('aria-label','射形を確認する射');
    session.reviews.forEach((r,i)=>select.add(new Option(r.label,i)));
    select.selectedIndex=select.length-1;
    const b=document.createElement('button');b.textContent='射形を確認';
    b.onclick=()=>reviewLaunch(session.reviews[select.selectedIndex]);
    tools.append(select,b);
  }
}

$('chooseLane').onchange=e=>{
  if(e.target.value!=='' && local?.reorder(0,+e.target.value)){
    const f=local.round.fields[0];
    f.picked=f.shots;
    e.target.hidden=true;redraw();
  }
};
