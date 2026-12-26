import type { App } from '../app';
import type { Motion } from '../contracts';
import { createMatch, landOnCurrent } from '../game/engine';
import { levels, characterNames, current } from '../game/state';
import { defaultConfig } from '../storage';
import { tiles } from '../game/board';
import { items } from '../game/items';
import { available, gameInfo, games } from '../mini/catalog';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Box3, Box3Helper, Mesh, MeshBasicMaterial, RingGeometry, DoubleSide, Scene } from 'three';
import { BODY_RADIUS, RAFT_RADIUS, type Raft } from '../mini/feature/sim/raft';
import { esc } from '../ui/art';
import './desk.css';
const motions: Motion[] = [
  'idle',
  'walk',
  'run',
  'turn',
  'stop',
  'jump',
  'land',
  'trip',
  'stand',
  'slide',
  'hit',
  'fall',
  'swim',
  'tired',
  'ride',
  'punch',
  'item',
  'open',
  'surprise',
  'scared',
  'happy',
  'angry',
  'sad',
  'cheer',
  'clap',
  'win',
  'roll',
  'lose',
];
const labelList = (entries: string[], name: string, title: string, start = 0) =>
  '<label>' +
  title +
  '<select id="lab-' +
  name +
  '">' +
  entries
    .map(
      (text, id) =>
        '<option value="' + id + '"' + (id === start ? ' selected' : '') + '>' + esc(text) + '</option>',
    )
    .join('') +
  '</select></label>';
const action = (key: string, label: string) =>
  '<button type="button" id="lab-' + key + '">' + label + '</button>';
const field = (title: string, key: string, value: string) =>
  '<label>' + title + '<input id="lab-' + key + '" value="' + value + '"></label>';
const choose = (key: string, label: string) =>
  '<label class="labSwitch"><input id="lab-' + key + '" type="checkbox">' + label + '</label>';
const lab = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById('lab-' + id) as E;
const val = (id: string) => lab<HTMLInputElement>(id).value;
const n = (id: string) => Number(val(id));
const check = (id: string) => lab<HTMLInputElement>(id).checked;
const opt = (key: string) => lab<HTMLInputElement>(key);
const pad = (i: number) => ('0' + i).slice(-2);
export function installDesk(app: App) {
  const desk = document.getElementById('lab')!;
  desk.innerHTML =
    action('toggle', 'DEV　×') +
    '<output id="lab-stats" hidden></output><section id="lab-desk" aria-label="開発確認ツール"><h3>島のテストプレイ</h3>' +
    '<p>ローカル専用。通常の中断データ・記録は更新しません。</p>' +
    labelList(
      tiles.map((t) => pad(t.n) + ' ' + t.title),
      'tile',
      'マス',
      7,
    ) +
    '<div>' +
    action('jump', '移動') +
    action('event', 'イベント') +
    action('board', '全島マップ') +
    '</div>' +
    labelList(characterNames, 'hero', '1P') +
    labelList(levels, 'level', 'CPU', 1) +
    labelList(['朝', '昼', '夕方', '夜', '深夜', '夜明け'], 'hour', '時間帯') +
    field('コイン', 'money', '36') +
    labelList(['なし', ...items.map((i) => i.name)], 'item', '持ち物') +
    field('出目', 'dice', '5,6') +
    '<div>' +
    action('roll', '指定して振る') +
    action('apply', '設定を反映') +
    '</div>' +
    labelList(['自動', ...motions], 'motion', '動作') +
    '<div>' +
    choose('free', '自由カメラ') +
    choose('bounds', '判定表示') +
    choose('meter', 'FPS') +
    '</div>' +
    '<p>カメラはドラッグで回転、ピンチかホイールでズーム。水色はモデル外枠、黄は筏の接触判定。</p>' +
    '<h3>ミニゲーム ' +
    available.length +
    ' / ' +
    games.length +
    '</h3>' +
    labelList(
      available.map((id) => pad(id) + ' ' + gameInfo(id).title),
      'game',
      '種目',
      Math.max(0, available.indexOf(9)),
    ) +
    '<div>' +
    action('intro', '説明から') +
    action('gameplay', '競技から') +
    '</div>' +
    '<details><summary>進捗一覧</summary>' +
    available
      .map(
        (i) =>
          '<button type="button" data-demo-game="' +
          i +
          '">' +
          pad(i) +
          ' ' +
          esc(gameInfo(i).title) +
          '　実装済</button>',
      )
      .join('') +
    '</details>' +
    action('end', 'テストを終了') +
    '</section>';
  const form = lab('desk'),
    toggle = lab('toggle'),
    stats = lab('stats');
  function open(show: boolean) {
    form.hidden = !show;
    toggle.textContent = show ? 'DEV　×' : 'DEV';
  }
  toggle.onclick = () => open(form.hidden);
  let orbit: OrbitControls | undefined;
  function free(enable: boolean) {
    orbit?.dispose();
    orbit = undefined;
    const valid = enable && app.devMode && !app.stage && !!app.session;
    app.board.freeCamera = valid;
    opt('free').checked = valid;
    if (valid) {
      orbit = new OrbitControls(app.host.camera, app.canvas);
      orbit.target.copy(app.board.island.spots[current(app.session!.s).pos]);
      orbit.target.y += 1.4;
      orbit.minDistance = 0.7;
      orbit.maxDistance = 350;
      orbit.update();
    } else app.board.cut();
  }
  const active = () => {
    if (app.online || app.link.connecting || app.link.lobby) {
      app.toast('ルームから退出してご利用ください。');
      return false;
    }
    if (app.active && !app.devMode) {
      app.toast('ポーズから中断し、タイトルに戻ってください。');
      return false;
    }
    return true;
  };
  const config = () => {
    const c = defaultConfig();
    c.level = n('level');
    const hero = n('hero');
    [c.heroes[0], c.heroes[hero]] = [hero, 0];
    return c;
  };
  function board(kind: string) {
    if (!active()) return;
    free(false);
    const s = createMatch(config(), crypto.getRandomValues(new Uint32Array(1))[0]);
    s.stage = { type: 'turn' };
    s.round = 1 + 3 * n('hour');
    const p = current(s),
      tile = n('tile');
    p.pos = tile;
    p.coins = Math.max(0, Math.min(999, Math.round(n('money')) || 0));
    p.gate = [25, 55].filter((id) => id < tile);
    if (n('item')) p.bag.push(n('item') - 1);
    for (const [i, offset] of [
      [1, 2],
      [2, -1],
      [3, -2],
    ]) {
      s.players[i].pos = Math.min(79, Math.max(0, tile + offset));
      s.players[i].gate = [25, 55].filter((id) => id < s.players[i].pos);
    }
    if (kind === 'event') landOnCurrent(s);
    if (kind === 'roll')
      s.mods.forced = val('dice')
        .split(/[ ,、]+/)
        .slice(0, 6)
        .map((v) => (/^([0-6])$/.test(v) ? Number(v) : -1));
    app.launch(s, undefined, true);
    if (kind === 'roll') app.command('roll');
    if (kind === 'board') app.showMap(tile);
    open(false);
  }
  for (const key of ['jump', 'event', 'roll', 'apply', 'board']) lab(key).onclick = () => board(key);
  const mini = (id: number, intro = false) => {
    if (!active()) return;
    free(false);
    app.animation = undefined;
    opt('motion').value = '0';
    const s = createMatch(
      { ...config(), mode: 'free', game: id },
      crypto.getRandomValues(new Uint32Array(1))[0],
    );
    if (!intro) s.stage = { type: 'play' };
    app.launch(s, undefined, true);
    open(false);
  };
  lab('intro').onclick = () => mini(available[n('game')], true);
  lab('gameplay').onclick = () => mini(available[n('game')]);
  form
    .querySelectorAll<HTMLButtonElement>('[data-demo-game]')
    .forEach((b) => (b.onclick = () => mini(Number(b.dataset.demoGame))));
  lab('motion').onchange = () => {
    if (!app.devMode) board('jump');
    if (app.devMode) app.animation = motions[n('motion') - 1];
  };
  lab('free').onchange = () => free(check('free'));
  lab('meter').onchange = () => (stats.hidden = !check('meter'));
  lab('end').onclick = () => {
    if (!active()) return;
    app.animation = undefined;
    opt('motion').value = '0';
    free(false);
    if (app.devMode) app.menu('title');
    open(false);
  };
  const scene = new Scene();
  const boxes = app.host.heroes.map(() => new Box3Helper(new Box3(), 0x00ffff));
  const ring = (r: number) =>
    new Mesh(
      new RingGeometry(r - 0.022, r + 0.022, 64),
      new MeshBasicMaterial({ color: 0xffdf00, side: DoubleSide, depthTest: false }),
    );
  const rings = [...boxes.map(() => ring(BODY_RADIUS)), ring(RAFT_RADIUS)];
  scene.add(...boxes, ...rings);
  const previous = app.afterFrame;
  let last = 0;
  app.afterFrame = () => {
    previous?.();
    if (!app.devMode) {
      if (orbit) free(false);
      app.animation = undefined;
    }
    if (!stats.hidden && performance.now() - last > 180) {
      last = performance.now();
      const x = app.host.stats();
      const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      stats.textContent = [
        x.fps + ' FPS　' + x.size.join('×') + '　' + x.frameMs.toFixed(1) + ' ms',
        x.calls + ' calls　' + x.triangles.toLocaleString() + ' tris',
        x.memory.geometries +
          ' geo　' +
          x.memory.textures +
          ' tex' +
          (heap ? '　JS ' + (heap.usedJSHeapSize / 1048576).toFixed(0) + ' MB' : ''),
      ].join('\n');
    }
    if (check('bounds') && app.devMode && app.session) {
      const q = app.session;
      for (const [i, box] of boxes.entries()) {
        const obj = app.host.heroes[i].root;
        box.visible = obj.visible && !!obj.parent;
        if (box.visible) box.box.setFromObject(obj);
      }
      const raft = app.stage && q.s.challenge.id === 9 ? (q.sim as Raft) : undefined;
      for (const [i, r] of rings.entries()) {
        const p = raft?.people[i];
        r.visible = !!raft && (!p || !p.lost);
        if (!raft || !r.visible) continue;
        const x = p?.x ?? 0,
          z = p?.z ?? 0;
        r.position.set(x, raft.deck(x, z) + 0.05, z);
        r.rotation.set(-Math.PI / 2 + Math.atan(raft.sz), 0, Math.atan(raft.sx));
      }
      const renderer = app.host.renderer;
      renderer.clearDepth();
      renderer.render(scene, app.stage?.camera ?? app.host.camera);
    }
  };
}
