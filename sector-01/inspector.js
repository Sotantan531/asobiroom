// Optional local model inspection. No session, scoring or sound hooks.
export function inspector(canvas, render) {
  const $ = (s) => document.querySelector(s);
  document.body.classList.add('statue-inspector');
  const panel = document.createElement('section');
  panel.id = 'modelViewer';
  panel.setAttribute('aria-label', '石像3Dモデルの確認');
  panel.innerHTML =
    '<div class="model-title"><span>SECTOR 01 / MODEL INSPECTION</span><h1>風化した石像</h1><a href="./">ゲームへ戻る</a></div><div class="model-controls"><label>ポーズ<select id="modelPose"><option value="0">静かな哀悼</option><option value="1">両手を差し出す</option><option value="2">俯き・胸に手</option><option value="3">片手の誘い</option></select></label><label>表情<select id="modelFace"><option value="0">虚ろな無表情</option><option value="1">異様な笑顔</option><option value="2">大きく開いた口</option><option value="3">歪んだ薄笑い</option><option value="scare">ジャンプスケア（正面・大口）</option></select></label><label>回転<input id="modelOrbit" type="range" min="-180" max="180" value="0" aria-label="回転"></label><label>拡大<input id="modelZoom" type="range" min="0" max="100" value="0" aria-label="拡大"></label><div class="model-actions"><button id="modelRandom">ランダム</button><button id="modelReset">正面に戻す</button></div><p>ドラッグで回転 · 実際のゲーム用メッシュ（高精細表示）</p></div>';
  document.body.append(panel);
  const pose = $('#modelPose'),
    face = $('#modelFace'),
    orbit = $('#modelOrbit'),
    zoom = $('#modelZoom');
  let pending = 0;
  const events = new AbortController();
  function paintModel() {
    pending = 0;
    const a = (Number(orbit.value) * Math.PI) / 180,
      z = Number(zoom.value) / 100,
      r = 3.0 - 1.65 * z,
      y = 1.02 + 0.65 * z,
      cx = Math.sin(a) * r,
      cz = -Math.cos(a) * r;
    render({
      pos: [cx, y, cz],
      yaw: Math.atan2(-cx, -cz),
      pitch: 0,
      actors: [
        {
          x: 0,
          z: 0,
          heading: 0,
          face: 0,
          pose: Number(pose.value),
          expression: face.value === 'scare' ? 2 : Number(face.value),
          jumpscare: face.value === 'scare',
        },
      ],
      fog: 12,
      time: 0,
      portrait: true,
      studio: true,
    });
  }
  const redraw = () => {
    if (!pending) {
      pending = requestAnimationFrame(paintModel);
    }
  };
  for (const el of [pose, face, orbit, zoom]) el.addEventListener('input', redraw);
  $('#modelRandom').onclick = () => {
    pose.value = (Number(pose.value) + 1 + Math.floor(Math.random() * 3)) % 4;
    face.value = (Number(face.value === 'scare' ? 2 : face.value) + 1 + Math.floor(Math.random() * 3)) % 4;
    redraw();
  };
  $('#modelReset').onclick = () => {
    orbit.value = 0;
    zoom.value = 0;
    redraw();
  };
  let drag = null;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      drag = { id: e.pointerId, x: e.clientX, start: Number(orbit.value) };
      canvas.setPointerCapture(e.pointerId);
    },
    { signal: events.signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id !== e.pointerId) return;
      orbit.value = ((drag.start + (e.clientX - drag.x) * 0.6 + 540) % 360) - 180;
      redraw();
    },
    { signal: events.signal },
  );
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(
      ev,
      () => {
        drag = null;
      },
      { signal: events.signal },
    );
  redraw();
  return {
    canvas,
    redraw,
    dispose() {
      cancelAnimationFrame(pending);
      events.abort();
      panel.remove();
    },
  };
}
