import { screenHeading } from './flight.js?v=20261220';
import { $, press, text } from './panels.js?v=20261220';
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const deg = Math.PI / 180;
export function gestures(sim, ui, { enabled, paint, fire, interact }) {
  const canvas = $('surface'),
    lens = ui.focus;
  const pointers = new Map();
  let mode = '',
    pinch = null,
    drag = null,
    cameraDrag = null,
    aim = null,
    last = null,
    recalled = false;
  let angle = 0,
    force = 140;
  function indicate() {
    const p = aim?.power || 0;
    $('powerFill').style.transform = 'scaleX(' + p / 230 + ')';
    text('strength', p ? '強さ ' + p.toFixed(1) : 'POWER');
    text('lastShot', last ? (recalled ? '復元済 ' : '↶ 前回 ') + last.power.toFixed(1) : '');
    $('lastShot').classList.toggle('loaded', recalled);
    $('lastPower').hidden = !last;
    if (last) $('lastPower').style.left = (last.power * 100) / 230 + '%';
  }
  // A real swipe has more precision than the two one-decimal dials. Restore
  // the original vector only on request, never quantize or snap a live shot.
  function manual() {
    if (recalled && last) return last;
    return { heading: [-Math.sin(deg * angle), Math.cos(deg * angle)], power: force };
  }
  function refresh(lensChanged = false) {
    if (!drag) aim = mode === 'fine' ? manual() : null;
    ui.setHeading(aim?.heading);
    indicate();
    paint(lensChanged);
  }
  function setDial(a, p) {
    recalled = false;
    angle = clamp(Math.round(a * 10) * 0.1, -180, 180);
    force = clamp(Math.round(p * 10) * 0.1, 18, 230);
    $('angle').value = String(+angle.toFixed(1));
    $('force').value = String(+force.toFixed(1));
  }
  function cancel(redraw = true) {
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    pinch = cameraDrag = drag = null;
    aim = mode === 'fine' ? manual() : null;
    if (redraw) refresh();
  }
  function change(next) {
    cancel(false);
    mode = next;
    $('camExtra').hidden = mode !== 'camera';
    $('finePanel').hidden = mode !== 'fine';
    press('camMode', mode === 'camera');
    press('fineMode', mode === 'fine');
    refresh(true);
  }
  function restart(resetView) {
    recalled = false;
    last = null;
    if (resetView) {
      lens.restart(false);
      setDial(0, 140);
      change('');
    } else {
      if (mode === 'camera') mode = '';
      change(mode);
    }
    viewText();
  }
  function viewText() {
    press('viewMode', lens.firstPerson);
    text('viewMode', lens.firstPerson ? '俯瞰視点' : '一人称');
  }
  function gesture(d) {
    const scale = 390 / Math.min(lens.width, 520);
    const dx = (d.x - d.sx) * scale,
      dy = (d.sy - d.y) * scale;
    const magnitude = Math.hypot(dx, dy);
    if (magnitude < 12) return null;
    const heading = screenHeading(dx, dy, {
      ...lens,
      START: sim.START,
      flightAimRange: sim.flight.flightAimRange,
    });
    return { heading, power: clamp(magnitude, 18, 230), swipe: d };
  }
  function send(shot) {
    if (enabled() && shot && fire(shot)) {
      const same = shot === last;
      last = { power: shot.power, heading: shot.heading.slice() };
      setDial(Math.atan2(-shot.heading[0], shot.heading[1]) / deg, shot.power);
      recalled = same;
    }
    refresh();
  }
  function pair() {
    const [a, b] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled() || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    interact();
    canvas.setPointerCapture(e.pointerId);
    const { clientX: x, clientY: y, pointerId: id } = e;
    pointers.set(id, { x, y });
    if (pointers.size >= 2) {
      pinch = pair();
      drag = cameraDrag = null;
      refresh();
      return;
    }
    if (mode === 'camera' || e.button === 2) cameraDrag = { id, x, y };
    else if (e.isPrimary) drag = { id, sx: x, sy: y, x, y };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!enabled() || !pointers.has(e.pointerId)) return;
    const { clientX: x, clientY: y, pointerId: id } = e;
    pointers.set(id, { x, y });
    if (pointers.size >= 2) {
      const both = pair();
      if (pinch) {
        lens.rotate(both.x - pinch.x, both.y - pinch.y);
        lens.zoom(both.d / pinch.d);
      }
      pinch = both;
      refresh(true);
      return;
    }
    if (cameraDrag?.id === id) {
      lens.rotate(x - cameraDrag.x, y - cameraDrag.y);
      cameraDrag = { id, x, y };
      refresh(true);
    } else if (drag?.id === id) {
      Object.assign(drag, { x, y });
      aim = gesture(drag);
      refresh();
    }
  });
  function release(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pinch) {
      if (pointers.size < 2) pinch = null;
      return;
    }
    if (cameraDrag?.id === e.pointerId) cameraDrag = null;
    if (drag?.id !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (e.type === 'pointerup') send(gesture({ ...d, x: e.clientX, y: e.clientY }));
    else refresh();
  }
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(kind, release);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!enabled() || drag) return;
      e.preventDefault();
      lens.zoom(Math.exp(-e.deltaY * 0.001));
      refresh(true);
    },
    { passive: false },
  );
  $('viewMode').onclick = () => {
    cancel(false);
    lens.restart(!lens.firstPerson);
    viewText();
    refresh(true);
  };
  $('camMode').onclick = () => change(mode === 'camera' ? '' : 'camera');
  $('fineMode').onclick = () => change(mode === 'fine' ? '' : 'fine');
  $('camMinus').onclick = () => {
    lens.zoom(1 / 1.15);
    refresh(true);
  };
  $('camPlus').onclick = () => {
    lens.zoom(1.15);
    refresh(true);
  };
  $('camReset').onclick = () => {
    lens.restart();
    refresh(true);
  };
  function adjust(a, p) {
    if (drag) return;
    setDial(angle + a, force + p);
    if (mode !== 'fine') change('fine');
    else refresh();
  }
  $('lastShot').onclick = () => {
    if (!last || !enabled() || drag || pointers.size) return;
    interact();
    setDial(Math.atan2(-last.heading[0], last.heading[1]) / deg, last.power);
    recalled = true;
    change('fine');
  };
  $('left').onclick = () => adjust(-0.5, 0);
  $('right').onclick = () => adjust(0.5, 0);
  $('softer').onclick = () => adjust(0, -0.1);
  $('harder').onclick = () => adjust(0, 0.1);
  for (const id of ['angle', 'force']) {
    const input = $(id);
    input.oninput = () => {
      if (!Number.isFinite(input.valueAsNumber)) return;
      recalled = false;
      if (id === 'angle') angle = clamp(input.valueAsNumber, -180, 180);
      else force = clamp(input.valueAsNumber, 18, 230);
      refresh();
    };
    input.onchange = input.onblur = () => {
      if (recalled) return;
      setDial(angle, force);
      refresh();
    };
  }
  $('cast').onclick = () => {
    if (!drag) send(manual());
  };
  addEventListener('keydown', (e) => {
    if (!enabled() || drag || e.target.matches('input') || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Space' && e.target === $('lastShot')) return;
    const step = e.shiftKey ? 10 : 1;
    const controls = { ArrowUp: [0, 0.1], ArrowDown: [0, -0.1], ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0] };
    const delta = controls[e.code];
    if (delta) {
      e.preventDefault();
      interact();
      adjust(delta[0] * step, delta[1] * step);
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      interact();
      send(manual());
    }
  });
  function hint(now) {
    const ready = sim.canThrow(now);
    if ($('cast').disabled === ready) $('cast').disabled = !ready;
    text(
      'hint',
      mode === 'camera'
        ? 'ドラッグで回転 · カメラを押して投球に戻る'
        : !ready
          ? sim.active.length >= 5
            ? '5本投球中 · 空き待ち'
            : '次の1本を準備中'
          : drag
            ? '長さで強さを調整 · 離して投げる'
            : mode === 'fine'
              ? recalled
                ? '前回の角度と強さ · ±で微調整'
                : '角度 0° は正面 · 左が −、右が ＋'
              : '飛ばしたい方向にスワイプ · 長いほど強く',
    );
  }
  return {
    cancel,
    restart,
    recall({ power, heading }) {
      if (!enabled() || drag || pointers.size) return;
      last = { power, heading: heading.slice() };
      $('lastShot').click();
    },
    hint,
    get aim() {
      return aim;
    },
    get fine() {
      return mode === 'fine';
    },
    get camera() {
      return mode === 'camera';
    },
  };
}
