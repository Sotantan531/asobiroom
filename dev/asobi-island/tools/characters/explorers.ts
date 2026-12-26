// A local inspection tool for the same rig, weights, materials and motion used by the game.
// esbuild embeds its geometry generator and occlusion bytes in a single offline document.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHero } from '../../src/art/index.ts';
import { J } from '../../src/art/design.ts';
import { clipSeconds, allMotions } from './clips.ts';
import type { Motion } from '../../src/contracts.ts';

const labels: Record<Motion, string> = {
  idle: 'いつものポーズ',
  walk: '歩く',
  run: '走る',
  turn: '振り向く',
  stop: '立ち止まる',
  jump: 'ジャンプ',
  land: '着地',
  trip: 'つまずく',
  stand: '起き上がる',
  slide: 'スライド',
  hit: 'ぶつかる',
  fall: '落ちる',
  swim: '泳ぐ',
  tired: 'ひと休み',
  ride: 'トロッコ',
  punch: 'パンチ',
  item: 'アイテムを使う',
  open: '宝箱を開ける',
  surprise: 'びっくり',
  scared: 'おびえる',
  happy: 'にっこり',
  angry: '怒る',
  sad: 'しょんぼり',
  cheer: '応援',
  clap: '拍手',
  win: '勝利',
  roll: 'サイコロをふる',
  lose: 'くやしがる',
};

type Section = 0 | 1 | 2 | 3;
const $ = <T extends HTMLElement>(query: string) => document.querySelector<T>(query)!;
const canvas = $<HTMLCanvasElement>('#stage'),
  status = $('#note'),
  label = $('output');
const cast = Array.from(document.querySelectorAll<HTMLButtonElement>('#cast button'));
const views = Array.from(document.querySelectorAll<HTMLButtonElement>('#views button'));
const phase = $<HTMLInputElement>('#phase'),
  moves = $<HTMLSelectElement>('#moves'),
  speed = $<HTMLSelectElement>('#speed');
const focus = $('#focus'),
  play = $('#play');
const clamp = T.MathUtils.clamp;
const portrait = new T.Vector3();
const target = new T.Vector3();
const delta = new T.Vector3();

// Restrict the index list to geometry weighted to one wrist and its ten phalanges.
// Bindings, skin weights, bone transforms and normals remain exactly the game's.
function handGeometry(geo: T.BufferGeometry, right: boolean) {
  const arm = right ? J.RHand : J.LHand,
    start = right ? J.RIndex : J.LIndex,
    thumb = right ? J.RThumb : J.LThumb;
  const joints = geo.getAttribute('skinIndex'),
    ix = geo.index!;
  const chosen = (i: number) => {
    const id = joints.getX(i);
    return id === arm || (id >= start && id < start + 8) || id === thumb || id === thumb + 1;
  };
  const list: number[] = [];
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    if (chosen(a) && chosen(b) && chosen(c)) list.push(a, b, c);
  }
  if (!list.length) throw Error('Missing hand indices');
  const out = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) out.setAttribute(name, attr);
  out.setIndex(list);
  return out;
}

async function start() {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.06;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(20, 1, 0.02, 30);
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.035).texture;
  scene.environmentIntensity = 0.34;
  room.dispose();
  pmrem.dispose();
  const sun = new T.DirectionalLight(0xfff7e8, 2.4),
    rim = new T.DirectionalLight(0xffefcf, 1.38);
  sun.position.set(-3, 5, 4);
  rim.position.set(4, 3, -5);
  scene.add(new T.HemisphereLight(0xfffbf0, 0xffd5ba, 1.62), sun, rim);
  const disk = document.createElement('canvas');
  disk.width = disk.height = 192;
  const ctx = disk.getContext('2d')!,
    g = ctx.createRadialGradient(96, 96, 0, 96, 96, 95);
  g.addColorStop(0, 'rgba(43,19,7,.66)');
  g.addColorStop(0.45, 'rgba(41,23,11,.36)');
  g.addColorStop(1, 'rgba(41,23,11,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 192, 192);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.28, 0.93),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(disk),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.008;
  scene.add(shadow);

  const entries = await Promise.all(
    cast.map(async (_, i) => {
      const hero = await createHero(i, true);
      const body = hero.root.children[1] as T.SkinnedMesh,
        face = hero.root.children[2] as T.SkinnedMesh;
      const model = body.geometry;
      const hands = [handGeometry(model, true), handGeometry(model, false)];
      scene.add(hero.root);
      return { hero, body, face, model, hands };
    }),
  );
  for (const key of allMotions) moves.add(new Option(labels[key], key));
  let actor = 0,
    section: Section = 0,
    key: Motion = 'idle',
    isolated = false;
  let yaw = 0,
    pitch = 0.082,
    zoom = 1,
    playing = false,
    time = 0.165,
    dirty = true,
    stamp = performance.now();
  let first = true;
  function refresh() {
    cast.forEach((b, n) => b.setAttribute('aria-pressed', String(n === actor)));
    views.forEach((b, n) => b.setAttribute('aria-pressed', String(n === section)));
    label.textContent =
      cast[actor].textContent!.trim() + '　' + (section >= 2 ? '本人の' : '') + views[section].textContent;
    focus.hidden = section < 2;
    focus.setAttribute('aria-pressed', String(isolated));
    play.setAttribute('aria-label', playing ? '一時停止' : '再生');
    play.querySelector('path')!.setAttribute('d', playing ? 'M8 5V19 M16 5V19' : 'M7 5L19 12 7 19Z');
    phase.value = String(Math.round((1000 * time) / clipSeconds[key]));
    dirty = true;
  }
  function reset(front = false) {
    zoom = 1;
    pitch = section === 0 ? 0.09 : section === 1 ? 0.016 : 0.09;
    yaw = front ? 0 : section === 2 ? [-0.68, -0.09, -0.72, -0.25][actor] : section === 3 ? 0.37 : 0.12;
    if (section === 2 && actor === 2) pitch = -0.28;
    dirty = true;
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w < 1 || h < 1) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(3400000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function render() {
    const { hero, body, face, model, hands } = entries[actor];
    for (const entry of entries) entry.hero.root.visible = entry.hero === hero;
    const close = section >= 2 && isolated;
    body.geometry = close ? hands[section - 2] : model;
    face.visible = !close;
    const strength = key === 'ride' ? Math.sin(time * 2.75) : 1;
    if (first) {
      hero.pose(key, time, strength);
      hero.pose(key, time + 0.135, strength);
      first = false;
    }
    hero.pose(key, time, strength);
    hero.root.updateMatrixWorld(true);
    const bones = body.skeleton.bones;
    let height = key === 'idle' ? 2.4 : 2.7,
      width = 1.55;
    target.set(0, 0.944, 0);
    // Short phone landscapes leave a narrow stage. Reserve vertical room
    // for the turntable controls without reducing the desktop framing.
    if (section === 0 && canvas.clientWidth < 480 && canvas.clientHeight < 400) {
      height += 0.4;
      target.y -= 0.045;
    }
    if (section === 1) {
      height = 1.32;
      width = 1.394;
      target.set(0, 0.367, 0.105);
      bones[J.Head].localToWorld(target);
    } else if (section >= 2) {
      const right = section === 2;
      bones[right ? J.RMiddle : J.LMiddle].getWorldPosition(target);
      bones[right ? J.RThumbTip : J.LThumbTip].getWorldPosition(portrait);
      target.lerp(portrait, 0.23);
      height = close ? 0.34 : 0.511;
      width = height * 0.93;
    }
    const dist = Math.max(height, width / camera.aspect) / (2 * zoom * Math.tan((camera.fov * Math.PI) / 360));
    // Keep the full figure in the frustum even on very narrow screens.
    camera.far = Math.max(30, dist + 8);
    camera.near = 0.012;
    camera.updateProjectionMatrix();
    delta.setFromSphericalCoords(dist, Math.PI / 2 - pitch, yaw);
    camera.position.copy(target).add(delta);
    camera.lookAt(target);
    shadow.visible = section === 0 && pitch > -0.12 && !['swim', 'fall', 'ride'].includes(key);
    shadow.quaternion.copy(camera.quaternion);
    shadow.rotateX(-1.31);
    renderer.render(scene, camera);
    dirty = false;
  }
  const rotate = (x: number, y: number) => {
    yaw += x;
    pitch = clamp(pitch + y, -1.45, 1.45);
    dirty = true;
  };
  const scale = (amount: number) => {
    zoom = clamp(zoom * amount, 0.56, section === 0 ? 3 : 2.2);
    dirty = true;
  };
  const choose = (index: number) => {
    actor = index;
    first = true;
    reset();
    refresh();
  };
  cast.forEach((b, i) => (b.onclick = () => choose(i)));
  views.forEach(
    (b, i) =>
      (b.onclick = () => {
        section = i as Section;
        if (i < 2) isolated = false;
        reset();
        refresh();
      }),
  );
  focus.onclick = () => {
    isolated = !isolated;
    reset();
    refresh();
  };
  moves.onchange = () => {
    key = moves.value as Motion;
    first = true;
    time = key === 'idle' ? 0.165 : clipSeconds[key] * 0.31;
    refresh();
  };
  phase.oninput = () => {
    playing = false;
    time = (+phase.value / 1000) * clipSeconds[key];
    refresh();
  };
  play.onclick = () => {
    playing = !playing;
    stamp = performance.now();
    refresh();
  };
  $('#reset').onclick = () => reset(true);
  $('#plus').onclick = () => scale(1.23);
  $('#minus').onclick = () => scale(1 / 1.23);
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') rotate(-0.14, 0);
    else if (e.key === 'ArrowRight') rotate(0.14, 0);
    else if (e.key === 'ArrowUp') rotate(0, 0.11);
    else if (e.key === 'ArrowDown') rotate(0, -0.11);
    else if (e.key === '+' || e.key === '=') scale(1.13);
    else if (e.key === '-') scale(1 / 1.13);
    else if (e.key === ' ') play.click();
    else if (e.key === 'Home') reset(true);
    else return;
    e.preventDefault();
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      scale(Math.exp(-0.0018 * e.deltaY));
    },
    { passive: false },
  );
  const pointers = new Map<number, T.Vector2>();
  const distance = () => {
    const [a, b] = pointers.values();
    return !b ? 0 : a.distanceTo(b);
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
  };
  canvas.onpointermove = (e) => {
    const point = pointers.get(e.pointerId);
    if (!point) return;
    const dx = e.clientX - point.x,
      dy = e.clientY - point.y,
      old = distance();
    point.set(e.clientX, e.clientY);
    if (pointers.size === 1) rotate((-dx * 4.6) / canvas.clientWidth, (dy * 3) / canvas.clientHeight);
    else if (old > 2) scale(distance() / old);
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => {
        pointers.delete(e.pointerId);
      };
  function animate(now: number) {
    if (playing && !document.hidden) {
      time = (time + Math.min(0.067, (now - stamp) * 0.001) * +speed.value) % clipSeconds[key];
      phase.value = String((1000 * time) / clipSeconds[key]);
      dirty = true;
    }
    stamp = now;
    if (dirty) render();
    requestAnimationFrame(animate);
  }
  choose(0);
  render();
  status.hidden = true;
  label.hidden = false;
  requestAnimationFrame(animate);
}
start().catch((error) => {
  console.error(error);
  status.textContent = '3D表示を開始できません。WebGL 2が使えるブラウザで開いてください。';
});
