// Optional model study. No hunt, scoring, audio or continuous animation.
import { FOCAL } from './vision.js?v=20261223garden';
import { headRoll } from './stone.js?v=20261223garden';

const clamp = (t, lo, hi) => Math.max(lo, Math.min(hi, t));

// Frame the statue inside the actual free area between the panels. This
// remains reliable inside the shared game bar and after device rotation.
export function viewpoint(box, title, controls, turn, zoom, roll, elevation) {
  const { left, top, right, bottom, width, height } = box;
  const stacked = title.width > width * 0.67;
  const split = !stacked && controls.left > title.right;
  const xmin = stacked ? left : Math.max(title.right, split ? left : controls.right);
  const xmax = split ? controls.left : right;
  const ymin = stacked ? title.bottom : top;
  const ymax = stacked ? controls.top : bottom;
  const roomX = Math.max(0.15, (xmax - xmin) / height);
  const roomY = Math.max(0.2, (ymax - ymin) / height);
  const centerX = (xmax + xmin - left - right) / height;
  const centerY = (ymax + ymin - top - bottom) / height;
  const full = 0.31 + FOCAL * Math.max(1.075 / roomY, 0.655 / roomX);
  const detail = 0.174 + FOCAL * Math.max(0.282 / roomY, 0.192 / roomX);
  const r = full * (detail / full) ** zoom;
  const reach = Math.min(1, zoom * 2);
  const focusX = -Math.sin(roll) * 0.18 * reach;
  const aim = Math.min(1.757, 2.135 - ((r - 0.3) * roomY) / FOCAL);
  const eye = clamp(aim + elevation, 0.21, 1.814);
  const dx = (-centerX * (r - 0.164)) / FOCAL;
  const y = eye + (centerY * (r - 0.164)) / FOCAL;
  const sn = Math.sin(turn),
    cs = Math.cos(turn);
  return {
    pos: [focusX + sn * r + cs * dx, y, -cs * r + sn * dx],
    yaw: -turn,
    pitch: 0,
  };
}

export function inspector(canvas, render) {
  document.body.classList.add('statue-inspector');
  const panel = document.createElement('section');
  panel.id = 'modelViewer';
  panel.setAttribute('aria-label', '石像3Dモデルの確認');
  panel.innerHTML = `
    <div class="model-title">
      <span>SECTOR 01　/　石像の庭園</span>
      <h1>風化した石像</h1>
      <a href="./">ゲームへ戻る</a>
    </div>
    <div class="model-controls">
      <label>姿勢<select id="modelPose">
        <option value="0">静かな哀悼</option><option value="1">両手を差し出す</option>
        <option value="2">胸に手を置く</option><option value="3">片手の誘い</option>
      </select></label>
      <label>表情<select id="modelFace">
        <option value="0">虚ろな無表情</option><option value="1">異様な笑顔</option>
        <option value="2">大きく開いた口</option><option value="3">歪んだ薄笑い</option>
        <option value="scare">捕獲時の叫び</option>
      </select></label>
      <label>回転<input id="modelOrbit" type="range" min="-180" max="180" value="0" aria-label="回転"></label>
      <label>拡大<input id="modelZoom" type="range" min="0" max="100" value="0" aria-label="拡大"></label>
      <div class="model-actions">
        <button id="modelDetail">顔を拡大</button>
        <button id="modelRandom">ランダム</button>
        <button id="modelReset">正面に戻す</button>
      </div>
      <p>左右にドラッグで回転。拡大中は上下に動かして細部を見られます。</p>
    </div>`;
  document.body.append(panel);
  const $ = (s) => panel.querySelector(s);
  const pose = $('#modelPose'),
    face = $('#modelFace'),
    orbit = $('#modelOrbit'),
    zoom = $('#modelZoom');
  const detail = $('#modelDetail');
  const events = new AbortController();
  let pending = 0,
    pan = 0;
  function paintModel() {
    pending = 0;
    const z = Number(zoom.value) / 100;
    const jumpscare = face.value === 'scare';
    const expression = jumpscare ? 2 : Number(face.value);
    const angle = (Number(orbit.value) * Math.PI) / 180;
    const camera = viewpoint(
      canvas.getBoundingClientRect(),
      $('.model-title').getBoundingClientRect(),
      $('.model-controls').getBoundingClientRect(),
      angle,
      z,
      jumpscare ? 0 : headRoll[expression],
      z * pan,
    );
    render({
      ...camera,
      actors: [{ x: 0, z: 0, heading: 0, face: 0, pose: Number(pose.value), expression, jumpscare }],
      fog: 12,
      time: 0,
      portrait: true,
      studio: true,
    });
    const label = z > 0.92 && Math.abs(pan) < 0.09 ? '全身を表示' : '顔を拡大';
    if (detail.textContent !== label) detail.textContent = label;
  }
  const redraw = () => {
    if (!pending) pending = requestAnimationFrame(paintModel);
  };
  for (const el of [pose, face, orbit, zoom])
    el.addEventListener('input', () => {
      if (el === zoom && Number(zoom.value) === 0) pan = 0;
      redraw();
    });
  $('#modelRandom').onclick = () => {
    pose.value = (Number(pose.value) + 1 + Math.floor(Math.random() * 3)) % 4;
    face.value = (Number(face.value === 'scare' ? 2 : face.value) + 1 + Math.floor(Math.random() * 3)) % 4;
    redraw();
  };
  $('#modelReset').onclick = () => {
    orbit.value = zoom.value = pan = 0;
    redraw();
  };
  detail.onclick = () => {
    zoom.value = Number(zoom.value) > 92 && Math.abs(pan) < 0.09 ? 0 : 100;
    pan = 0;
    redraw();
  };
  // Only capture gestures that started on the canvas, never the controls.
  const contacts = new Map();
  // Range inputs quantize to whole steps. Retain the fractional motion
  // from a trackpad or a slowly sampled pinch until it crosses a step.
  let orbitCarry = 0,
    zoomCarry = 0;
  const distance = () => {
    const [a, b] = contacts.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const listen = (name, fn) => canvas.addEventListener(name, fn, { signal: events.signal, passive: false });
  // Some touch browsers suppress the first button click after a fling
  // even with touch-action:none. Only the model surface owns this gesture.
  listen('touchmove', (e) => {
    if (e.cancelable) e.preventDefault();
  });
  listen('pointerdown', (e) => {
    if (contacts.size >= 2 || e.button !== 0) return;
    orbitCarry = zoomCarry = 0;
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
  });
  const magnify = (d) => {
    const value = clamp(Number(zoom.value) + d + zoomCarry, 0, 100);
    zoom.value = value;
    zoomCarry = value - Number(zoom.value);
    if (zoom.value === '0') pan = 0;
    redraw();
  };
  listen('pointermove', (e) => {
    const from = contacts.get(e.pointerId);
    if (!from) return;
    const separation = contacts.size === 2 ? distance() : 0;
    const dx = e.clientX - from.x,
      dy = e.clientY - from.y;
    from.x = e.clientX;
    from.y = e.clientY;
    if (contacts.size === 2) {
      magnify((distance() - separation) * 0.48);
      return;
    }
    const angle = Number(orbit.value) + dx * 0.64 + orbitCarry;
    const wrapped = ((((angle + 180) % 360) + 360) % 360) - 180;
    orbit.value = wrapped;
    orbitCarry = wrapped - Number(orbit.value);
    if (Number(zoom.value) > 0) pan = clamp(pan + (dy * 1.14) / canvas.clientHeight, -1.544, 0.057);
    redraw();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(type, (e) => contacts.delete(e.pointerId));
  listen('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    magnify(-e.deltaY * (e.deltaMode === 0 ? 0.114 : 2.8));
  });
  redraw();
  return {
    canvas,
    redraw,
    dispose() {
      cancelAnimationFrame(pending);
      events.abort();
      panel.remove();
      document.body.classList.remove('statue-inspector');
    },
  };
}
