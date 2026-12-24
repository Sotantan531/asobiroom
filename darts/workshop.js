const parts = [
  ['barrel', 'バレル', ['ストレート', 'トルピード', 'ボム'], '#c7cfd7'],
  ['flight', 'フライト', ['スタンダード', 'シェイプ', 'カイト', 'スリム'], '#0953db'],
  ['shaft', 'シャフト', ['ミディアム', 'ショート', 'ロング'], '#182653'],
  ['tip', 'チップ', ['スタンダード', 'ショート', 'ロングテーパー'], '#262935'],
];
function readKit() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem('flightline-kit')) || {};
  } catch {}
  const kit = {
    music: saved.music === true,
    weight: Math.min(26, Math.max(14, Number(saved.weight) || 20)),
    volume: Math.min(1, Math.max(0, Number.isFinite(saved.volume) ? saved.volume : 0.5)),
  };
  for (const [key, , shapes, color] of parts) {
    kit[key] = shapes.includes(saved[key]) ? saved[key] : shapes[0];
    kit[key + 'Color'] = /^#[0-9a-f]{6}$/i.test(saved[key + 'Color']) ? saved[key + 'Color'] : color;
  }
  return kit;
}
const kit = readKit();
function storeKit() {
  try {
    localStorage.setItem('flightline-kit', JSON.stringify(kit));
  } catch {}
}
function workshop() {
  return (
    '<div class="workshop"><canvas id="kitView" tabindex="0" aria-label="マイダーツのプレビュー。ドラッグまたは左右キーで回転"></canvas><label>バレル重量 <output id="grams">' +
    kit.weight +
    ' g</output><input id="weight" type="range" min="14" max="26" value="' +
    kit.weight +
    '"></label><p>同じスワイプでも、重いほど的までの飛行時間が延びます。形状と色は見た目に反映されます。</p>' +
    parts
      .map(
        ([key, title, shapes]) =>
          '<div class="part"><label for="part-' +
          key +
          '">' +
          title +
          '</label><select id="part-' +
          key +
          '">' +
          shapes.map((v) => '<option ' + (v === kit[key] ? 'selected' : '') + '>' + v + '</option>').join('') +
          '</select><input type="color" id="color-' +
          key +
          '" aria-label="' +
          title +
          'の色" value="' +
          kit[key + 'Color'] +
          '"></div>',
      )
      .join('') +
    '<label>全体の音量 <output id="vol"></output><input id="volume" type="range" min="0" max="100" value="' +
    Math.round(kit.volume * 100) +
    '"></label><button id="music"></button></div>'
  );
}
addEventListener('resize', () => {
  const canvas = document.getElementById('kitView');
  if (canvas?.clientWidth) previewKit();
});
function wireWorkshop() {
  const canvas = $('kitView');
  let drag, previewJob;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, angle: kitRoll, id: e.pointerId };
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    kitRoll = drag.angle + (e.clientX - drag.x + drag.y - e.clientY) * 0.028;
    previewJob ??= requestAnimationFrame(() => {
      previewJob = null;
      if (canvas.isConnected && canvas.clientWidth) previewKit();
    });
  };
  canvas.onpointercancel =
    canvas.onpointerup =
    canvas.onlostpointercapture =
      () => {
        drag = null;
      };
  canvas.onkeydown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    kitRoll += ((e.key === 'ArrowLeft' ? -1 : 1) * Math.PI) / 12;
    previewKit();
  };
  function preview() {
    playerMesh = dartMesh(kit);
    previewKit();
    storeKit();
  }
  for (const [key] of parts) {
    $('part-' + key).onchange = (e) => {
      kit[key] = e.target.value;
      preview();
    };
    $('color-' + key).oninput = (e) => {
      kit[key + 'Color'] = e.target.value;
      preview();
    };
  }
  $('weight').oninput = (e) => {
    kit.weight = +e.target.value;
    $('grams').textContent = kit.weight + ' g';
    storeKit();
    showStrength(0);
  };
  function volume() {
    kit.volume = +$('volume').value / 100;
    $('vol').textContent = Math.round(kit.volume * 100) + '%';
    storeKit();
    setLevel();
  }
  $('volume').oninput = volume;
  $('volume').onchange = () => {
    unlockSound();
    impactSound({ n: 20, m: 2 });
  };
  function musicLabel() {
    $('music').textContent = 'BGM ' + (kit.music ? 'ON' : 'OFF');
    $('music').setAttribute('aria-pressed', String(kit.music));
  }
  $('music').onclick = () => {
    kit.music = !kit.music;
    storeKit();
    musicLabel();
    unlockSound();
    if (kit.music) arcadeCue('start');
  };
  musicLabel();
  volume();
  preview();
}
