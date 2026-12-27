const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { assemble, NORMAL_BASE, NORMAL_NAMES, DECK_COUNT, POST_H, TOP, PITCH } from './assembly.js?v=20261220';
import { balance, calibration } from './balance.js?v=20261220b';
import { colors as CSS, buildVenue } from './arena.js?v=20261220b';
import { software } from './software.js?v=20261220b';
import { sparks } from './sparks.js?v=20261220';
import { mixer, SINK_SECONDS } from './sound.js?v=20261220room';
import { disposeModel } from '../asobi-mesh.js?v=20261220';

export function game(T, C) {
  const $ = (s) => document.querySelector(s),
    V = (x, y, z) => new C.Vec3(x, y, z),
    tv = (x, y, z) => new T.Vector3(x, y, z),
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    COLORS = ['R', 'B', 'Y', 'G'],
    poses = [
      '立ちポーズ',
      'ロッド支持',
      'シールド支持',
      '重量カーゴ',
      '前のめり',
      '片腕アップ',
      '深いスクワット',
      'ロッド立ち',
      '独立24本・ランダムA',
      '独立24本・ランダムB',
    ];
  let scene,
    world,
    robot = [],
    links = [],
    posts = [],
    torso,
    baseQ,
    mode = 'cpu',
    pose = 0,
    phase = 'setup',
    side = 0,
    used = 0,
    selected = -1,
    time = 60,
    sink = null,
    settle = 0,
    tiltTime = 0,
    crashTime = 0,
    slow = 0,
    bannerTime = 0,
    cpuDelay = 0,
    last = 0,
    acc = 0,
    az = 0.64,
    el = 0.34,
    zoom = 1,
    pointers = new Map(),
    drag = null,
    ui = 0,
    fallenAt = -1,
    deadline = 0,
    intro = [],
    introElapsed = 0;
  const mobileRender = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const settings = $('#settings');
  const sound = mixer(),
    { audio, startDownSound, stopDownSound, tone, effect, clang } = sound;
  const surface = document.createElement('canvas');
  const options = { antialias: true, powerPreference: 'high-performance', alpha: false };
  let gl, renderer;
  try {
    gl = surface.getContext('webgl2', options);
    // Three r163 and newer require WebGL2. The locally packaged build is
    // newer than the primary r160, which still supports a WebGL1 surface.
    if (!gl && Number(T.REVISION) < 163) gl = surface.getContext('webgl', options);
    if (gl) renderer = new T.WebGLRenderer({ ...options, canvas: surface, context: gl });
  } catch {
    gl = null;
  }
  if (!gl) renderer = software(T);
  if (gl) {
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.024;
  }
  const venue = buildVenue(T, renderer, mobileRender);
  renderer.domElement.setAttribute('aria-label', 'クラッシュくんの3Dステージ。ドラッグで回転、タップで支柱を選択');
  $('#scene').append(renderer.domElement);
  const camera = new T.PerspectiveCamera(39, 1, 0.1, 100);
  const material = (color, roughness = 0.5, metalness = 0.15) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  function mesh(g, m, p, parent = scene) {
    const o = new T.Mesh(g, m);
    o.position.copy(p);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function box(w, h, d, p, m, parent = scene) {
    return mesh(new T.BoxGeometry(w, h, d), m, p, parent);
  }
  function sync(o, b) {
    o.position.copy(b.position);
    o.quaternion.copy(b.quaternion);
  }

  const fx = sparks(T, $('#sparks'), camera);
  let pauseAt = null,
    contextLost = false,
    raf = 0,
    closed = false;
  let stage,
    checks,
    contestTorsos = [],
    deckShape = 0,
    installed = false;
  let warm = null,
    warmAfter = 0,
    introPlan = null,
    initialPlanReport = null,
    progressAt = 0,
    planFrames = 0;
  let gcImpact = null,
    remotePosts = null,
    impactT = 0,
    lastPost = null,
    hits = 0,
    groundHit = false;
  let viewDirty = true,
    physicsRest = false,
    lastDraw = -1000,
    delivery = 0;
  let started = false,
    finished = false;
  function trackStart() {
    if (started) return;
    started = true;
    window.asobiActivity?.play('gravity-crash');
  }
  function recap(won) {
    if (started && !finished && won && mode === 'cpu')
      window.asobiPlayer?.result?.('gravity-crash', { cpu: 1, removed: posts.filter(p => p.gone).length });
    if (started && !finished && won) window.asobiPlayer?.record('gravity-crash', 'clear');
    finished = true;
    $('#banner').hidden = true;
    $('#gcSlowCue').hidden = true;
    const count = posts.filter((p) => !p.gone).length;
    $('#removed').textContent = hits;
    $('#left').textContent = count;
    window.asobiShare?.mount($('#reason'), 'gravity-crash', [
      $('#winner').textContent, '沈めた支柱 '+hits+' 本', '残り '+count+' 本',
    ]);
    if (fpMode) setFP(false);
    show('result');
    $('#retry').focus({ preventScroll: true });
    if (won) [392, 493.88, 587.33, 784].forEach((f, i) => tone(f, 0.6, 'triangle', 0.077, i * 0.089));
  }
  function show(page) {
    document.body.dataset.page = page;
    if (page === 'setup' || page === 'result') warmAfter = playClock.performance.now() + 550;
    scheduleWatchdog();
    $('#loader').hidden = page !== 'prepare';
    $('#cancel').hidden = page !== 'prepare' || !!gcNet;
    $('#control').hidden = page !== 'play' && page !== 'prepare';
    $('#setup').hidden = page !== 'setup';
    $('#result').hidden = page !== 'result';
    $('#netPanel').hidden = page !== 'lobby';
    $('#view').hidden = page !== 'play';
    $('aside').scrollTop = 0;
    viewDirty = true;
  }
  const panelZ = 5.75;
  let fpMode = false,
    fpAtEntrance = true,
    fpOpen = false,
    fpX = 0,
    fpZ = 7.6,
    fpYaw = 0,
    fpPitch = 0.1,
    fpKeys = new Set(),
    fpPanels = [],
    fpScreen = null,
    panelKey = null,
    fpScreenCanvas = null;
  let fpJoyX = 0,
    fpJoyY = 0,
    fpJoyId = null;
  function fpResetJoy() {
    const pad = $('#fpMove'),
      id = fpJoyId;
    fpJoyId = null;
    fpJoyX = fpJoyY = 0;
    $('#fpStick').style.transform = 'translate(0px,0px)';
    if (id !== null && pad.hasPointerCapture?.(id))
      try {
        pad.releasePointerCapture(id);
      } catch {}
  }
  function fpJoyUpdate(e) {
    const pad = $('#fpMove'),
      rect = pad.getBoundingClientRect(),
      radius = Math.max(1, (rect.width - $('#fpStick').offsetWidth) / 2 - 3),
      x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2,
      d = Math.hypot(x, y),
      scale = d > radius ? radius / d : 1,
      px = x * scale,
      py = y * scale;
    $('#fpStick').style.transform = 'translate(' + px + 'px,' + py + 'px)';
    const strength = clamp((d / radius - 0.1) / 0.9, 0, 1);
    fpJoyX = d > 0 ? (x / d) * strength : 0;
    fpJoyY = d > 0 ? (-y / d) * strength : 0;
  }
  function fpBindJoy() {
    const pad = $('#fpMove');
    pad.addEventListener('pointerdown', (e) => {
      if (fpJoyId !== null || fpOpen || !fpMode) return;
      e.preventDefault();
      fpJoyId = e.pointerId;
      try {
        pad.setPointerCapture(e.pointerId);
      } catch {}
      fpJoyUpdate(e);
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId === fpJoyId) {
        e.preventDefault();
        fpJoyUpdate(e);
      }
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      pad.addEventListener(name, (e) => {
        if (e.pointerId === fpJoyId) fpResetJoy();
      });
  }

  function fpLocked() {
    return document.pointerLockElement === renderer.domElement;
  }
  function fpDesktopMouse(e) {
    return e.pointerType === 'mouse' && typeof renderer.domElement.requestPointerLock === 'function';
  }
  function fpActive() {
    return fpMode && !settings.open && !fpOpen && !['setup', 'ended', 'generating', 'planning'].includes(phase);
  }
  function fpUnlock() {
    if (fpLocked()) document.exitPointerLock?.();
  }
  function fpRequestLock() {
    if (!fpActive() || fpLocked()) return;
    try {
      const p = renderer.domElement.requestPointerLock();
      if (p?.catch)
        p.catch(() => {
          fpUpdateHUD();
        });
    } catch {
      fpUpdateHUD();
    }
  }
  function fpPanelAction(u, v) {
    if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
    const x = u * 512,
      y = (1 - v) * 384;
    if (x >= 18 && y >= 52 && x < 314 && y < 348) {
      const col = Math.floor((x - 18) / 37),
        row = Math.floor((y - 52) / 37);
      if ((x - 18) % 37 < 35 && (y - 52) % 37 < 35) return { kind: 'select', i: row * 8 + col };
    }
    if (x >= 331 && x <= 494 && y >= 106 && y <= 178) return { kind: 'down' };
    if (x >= 331 && x <= 494 && y >= 195 && y <= 253) return { kind: 'change' };
    return null;
  }
  function fpPanelHit() {
    if (!fpActive() || !fpNear()) return null;
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    mouse.set(0, 0);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(
      fpPanels.map((p) => p.screen),
      false,
    )[0];
    return hit && hit.distance <= 3.2 && hit.uv ? fpPanelAction(hit.uv.x, hit.uv.y) : null;
  }
  function fpUsePanel() {
    const action = fpPanelHit();
    if (!action) return;
    tickClock();
    if (!canSelect()) return;
    if (action.kind === 'select') selectPost(action.i);
    else if (action.kind === 'down' && !$('#sink').disabled) $('#sink').click();
    else if (action.kind === 'change' && !$('#change').disabled) $('#change').click();
  }
  function fpBindMouse() {
    document.addEventListener('pointerlockchange', () => {
      document.body.classList.toggle('fp-mouse-locked', fpLocked());
      fpClear();
      fpUpdateHUD();
    });
    document.addEventListener('pointerlockerror', () => {
      fpUpdateHUD();
    });
    document.addEventListener('mousemove', (e) => {
      if (!fpLocked() || !fpActive()) return;
      fpYaw += e.movementX * 0.0028;
      fpPitch = clamp(fpPitch - e.movementY * 0.0028, -0.9, 1.15);
      cameraPos();
    });
  }

  function fpBuildConsoles() {
    fpPanels = [];
    panelKey = null;
    fpScreenCanvas = document.createElement('canvas');
    fpScreenCanvas.width = 512;
    fpScreenCanvas.height = 384;
    fpScreen = new T.CanvasTexture(fpScreenCanvas);
    fpScreen.colorSpace = T.SRGBColorSpace;
    const bodyMat = material(0x1f3b58, 0.48, 0.15),
      rimMat = material(0xe8ac41, 0.38, 0.35),
      screenMat = new T.MeshBasicMaterial({ map: fpScreen });
    for (const s of [1, -1]) {
      const g = new T.Group();
      scene.add(g);
      g.position.set(0, 0, s * panelZ);
      g.rotation.y = s === 1 ? 0 : Math.PI;
      box(1.38, 0.16, 0.84, tv(0, -0.07, 0), bodyMat, g);
      box(0.42, 1.12, 0.42, tv(0, 0.55, 0), bodyMat, g);
      const head = new T.Group();
      g.add(head);
      head.position.set(0, 1.25, 0.06);
      head.rotation.x = -0.63;
      box(1.42, 0.97, 0.17, tv(0, 0, 0), rimMat, head);
      box(1.34, 0.88, 0.17, tv(0, 0, 0.018), bodyMat, head);
      const screen = mesh(new T.PlaneGeometry(1.25, 0.83), screenMat, tv(0, 0, 0.11), head);
      screen.castShadow = false;
      screen.receiveShadow = false;
      fpPanels.push({ g, screen, z: s * panelZ });
    }
    fpRefreshScreen();
  }
  function fpRefreshScreen() {
    if (!fpScreenCanvas || !fpScreen) return;
    const status = canSelect() ? 2 : phase === 'turn' ? 1 : 0;
    let lo = 0,
      hi = 0;
    for (const p of posts)
      if (p.gone) {
        if (p.i < 32) lo |= 1 << p.i;
        else hi |= 1 << (p.i - 32);
      }
    const key = [status, mode, selected, lo, hi].join('/');
    if (key === panelKey) return;
    panelKey = key;
    const c = fpScreenCanvas.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#111e31';
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = '#c7e4ff';
    c.font = 'bold 25px system-ui';
    c.textAlign = 'left';
    c.fillText('GRAVITY CRASH', 18, 35);
    for (const p of posts) {
      const x = 18 + (p.i % 8) * 37,
        y = 52 + Math.floor(p.i / 8) * 37;
      c.fillStyle = p.gone ? '#89939e' : CSS[p.color];
      c.fillRect(x, y, 35, 35);
      if (selected === p.i) {
        c.strokeStyle = '#fff5a0';
        c.lineWidth = 3;
        c.strokeRect(x + 1, y + 1, 33, 33);
      }
      c.fillStyle = '#fff';
      c.font = 'bold 17px system-ui';
      c.textAlign = 'center';
      c.fillText(p.num, x + 17.5, y + 24);
    }
    c.fillStyle = canSelect() && selected >= 0 && !posts[selected]?.gone ? '#e8b64d' : '#69717c';
    c.fillRect(331, 106, 163, 72);
    c.fillStyle = '#152033';
    c.font = 'bold 31px system-ui';
    c.textAlign = 'center';
    c.fillText('DOWN', 412, 151);
    c.fillStyle = canSelect() && mode !== 'lab' ? '#375f88' : '#424b57';
    c.fillRect(331, 195, 163, 58);
    c.fillStyle = '#fff';
    c.font = 'bold 23px system-ui';
    c.fillText('CHANGE', 412, 231);
    c.fillStyle = '#bdd2e9';
    c.font = 'bold 19px system-ui';
    c.fillText(posts.filter((p) => !p.gone).length + ' / 64', 412, 291);
    c.font = 'bold 15px system-ui';
    c.fillText(canSelect() ? '操作できます' : phase === 'turn' ? '相手の手番' : '判定中', 412, 321);
    fpScreen.needsUpdate = true;
  }
  function fpNear() {
    return fpPanels.some((p) => Math.hypot(fpX, fpZ - p.z) < 2.65);
  }
  function fpClose() {
    fpUnlock();
    fpOpen = false;
    document.body.classList.remove('fp-panel-open');
    fpKeys.clear();
    fpResetJoy();
    viewDirty = true;
    fpUpdateHUD();
  }
  function fpInteract() {
    if (!fpMode || !fpNear() || !['turn', 'sink', 'settle', 'safe', 'change', 'crash'].includes(phase)) return;
    fpOpen = !fpOpen;
    if (fpOpen) fpUnlock();
    document.body.classList.toggle('fp-panel-open', fpOpen);
    fpKeys.clear();
    fpResetJoy();
    viewDirty = true;
    fpUpdateHUD();
  }
  function fpUpdateHUD() {
    const active = fpMode && !['setup', 'ended', 'generating', 'planning'].includes(phase);
    $('#fpTools').hidden = !active;
    $('#fpInteract').hidden = !active || !fpNear() || fpOpen || fpLocked();
    $('#fpClose').hidden = !fpOpen;
    $('#fpHint').textContent = fpLocked()
      ? fpNear()
        ? '照準をパネルに合わせてクリック · Escで解除'
        : 'WASDで移動 · Escで解除'
      : matchMedia('(pointer:fine)').matches
        ? '画面クリックでマウス操作 · WASD移動'
        : fpNear()
          ? '右のボタンで操作盤を開く'
          : '移動して操作パネルへ';
  }
  function setFP(on) {
    fpMode = on;
    fpClose();
    document.body.classList.toggle('first-person', on);
    $('#view').textContent = on ? '全体' : '1人称';
    if (on) {
      fpAtEntrance = true;
      fpX = 0;
      fpZ = 7.6;
      fpYaw = 0;
      fpPitch = 0.18;
    } else {
      az = 0.53;
      el = 0.34;
      zoom = 1;
    }
    camera.fov = on ? 66 : 39;
    camera.updateProjectionMatrix();
    fpUpdateHUD();
    resize();
    cameraPos();
  }
  function fpClear() {
    fpResetJoy();
    fpKeys.clear();
    pointers.clear();
    drag = null;
  }
  function fpMove(dt) {
    if (!fpMode || fpOpen || settings.open || ['setup', 'ended', 'generating', 'planning'].includes(phase)) return;
    let f = (fpKeys.has('w') ? 1 : 0) - (fpKeys.has('s') ? 1 : 0) + fpJoyY,
      s = (fpKeys.has('d') ? 1 : 0) - (fpKeys.has('a') ? 1 : 0) + fpJoyX;
    let turn = (fpKeys.has('arrowright') ? 1 : 0) - (fpKeys.has('arrowleft') ? 1 : 0),
      pitch = (fpKeys.has('arrowup') ? 1 : 0) - (fpKeys.has('arrowdown') ? 1 : 0);
    if (turn || pitch) {
      fpYaw += turn * dt * 1.7;
      fpPitch = clamp(fpPitch + pitch * dt * 1.25, -0.9, 1.15);
    }
    if (f || s) {
      fpAtEntrance = false;
      const len = Math.hypot(f, s),
        v = (4.9 * dt) / Math.max(1, len),
        dx = (Math.sin(fpYaw) * f + Math.cos(fpYaw) * s) * v,
        dz = (-Math.cos(fpYaw) * f + Math.sin(fpYaw) * s) * v;
      const allowed = (x, z) =>
        Math.abs(x) < 11 &&
        Math.abs(z) < 11 &&
        !(Math.abs(x) < 3.58 && Math.abs(z) < 3.58) &&
        !fpPanels.some((p) => Math.abs(x) < 0.85 && Math.abs(z - p.z) < 0.63);
      if (allowed(fpX + dx, fpZ)) fpX += dx;
      if (allowed(fpX, fpZ + dz)) fpZ += dz;
    }
    if (f || s || turn || pitch) {
      cameraPos();
      fpUpdateHUD();
    }
  }

  let stageVariant = 0;
  let gcCpuStyle = 'strategic';
  const gcCpuProfiles = {
    careful: { label: '慎重型', change: 0.88, delay: 1.15 },
    strategic: { label: '戦略型', change: 0.5, delay: 1.0 },
    bold: { label: '大胆型', change: 0.12, delay: 0.72 },
  };
  const gcCpuDescriptions = {
    careful: '安定しそうな支柱を優先し、早めにCHANGE。',
    strategic: '残りの支持面と重心を見て、相手が困る配置を狙う。',
    bold: '重心に近い支柱にも挑み、できるだけ多くDOWN。',
    random: '対戦開始時に3つの性格からランダムに選択。',
  };
  function gcCpuSync() {
    if ($('#mode').value === 'online' || Number($('#pose').value) >= 8) warm = null;
    $('#rule').textContent =
      $('#mode').value === 'lab' ? 'ランダム出題 ・ 制限時間なし' : 'ランダム出題 ・ 1ターン60秒 ・ 最大3本';
    $('#gcCpuField').hidden = $('#mode').value !== 'cpu';
    $('#gcCpuInfo').textContent = gcCpuDescriptions[$('#gcCpu').value];
  }
  function gcInitUpgrade() {
    gcCpuSync();
    $('#gcCpu').onchange = $('#mode').onchange = gcCpuSync;
  }
  function gcSetupPreview() {
    stageVariant = 0;
    gcCpuSync();
    rebuild(Number($('#pose').value));
  }
  function gcCPUChange() {
    if (used >= 3) return true;
    if (!used) return false;
    return Math.random() < gcCpuProfiles[gcCpuStyle].change;
  }
  function gcSupportMargin(list, x, z) {
    const corners = [];
    for (const p of list) {
      for (const dx of [-0.28, 0.28]) for (const dz of [-0.28, 0.28]) corners.push([p.x + dx, p.z + dz]);
    }
    const h = hull2(corners);
    if (h.length < 3) return -5;
    let m = Infinity;
    for (let i = 0; i < h.length; i++) {
      const a = h[i],
        b = h[(i + 1) % h.length],
        dx = b[0] - a[0],
        dz = b[1] - a[1];
      m = Math.min(m, (dx * (z - a[1]) - dz * (x - a[0])) / Math.max(0.001, Math.hypot(dx, dz)));
    }
    return m;
  }
  // Cinematic time scale changes only the real-time accumulation, never the fixed physics step or turn clock.
  let gcTimeScale = 1,
    gcDangerBudget = 0,
    gcDangerHold = false,
    gcDangerRefs = [];
  function gcResetDanger(clearScale = false) {
    gcDangerBudget = 0;
    gcDangerHold = false;
    gcDangerRefs = contestTorsos.map((r) => ({ r, y: r.b.position.y, q: r.b.quaternion.clone() }));
    if (deckBoard)
      gcDangerRefs.push({ r: deckBoard, y: deckBoard.b.position.y, q: deckBoard.b.quaternion.clone() });
    if (clearScale) {
      gcTimeScale = 1;
      $('#gcSlowCue').hidden = true;
    }
  }
  function gcDangerTarget(dt) {
    if (!['sink', 'settle'].includes(phase) || physicsRest) {
      gcDangerHold = false;
      return 1;
    }
    let danger = 0,
      motion = 0;
    for (const ref of gcDangerRefs) {
      const b = ref.r.b,
        up = b.quaternion.vmult(V(0, 1, 0)),
        up0 = ref.q.vmult(V(0, 1, 0));
      const a = Math.acos(clamp(up.dot(up0), -1, 1)),
        drop = Math.max(0, ref.y - b.position.y),
        rot = Math.hypot(b.angularVelocity.x, b.angularVelocity.z),
        fall = Math.max(0, -b.velocity.y);
      const severity = Math.max(a / 0.43, drop / 0.5);
      const moving = Math.max(rot / 0.3, fall / 0.36);
      if (severity > danger && moving > 0.45) {
        danger = severity;
        motion = moving;
      }
    }
    if (gcDangerBudget >= 2.8) {
      gcDangerHold = false;
      return 1;
    }
    if (gcDangerHold) {
      if (danger < 0.38 || motion < 0.45) gcDangerHold = false;
    } else if (danger > 0.55 && motion > 0.65) gcDangerHold = true;
    if (!gcDangerHold) return 1;
    gcDangerBudget += dt;
    return clamp(0.64 - danger * 0.3, 0.25, 0.48);
  }
  function gcCinematicScale(dt) {
    const target = phase === 'crash' && slow > 0 ? 0.3 : gcDangerTarget(dt);
    if (['setup', 'ended', 'generating', 'planning', 'intro'].includes(phase)) {
      gcTimeScale = 1;
      gcDangerHold = false;
    } else {
      const rate = target < gcTimeScale ? 18 : 9;
      gcTimeScale += (target - gcTimeScale) * (1 - Math.exp(-rate * dt));
      if (Math.abs(gcTimeScale - target) < 0.015) gcTimeScale = target;
    }
    $('#gcSlowCue').hidden = gcTimeScale > 0.8 || !['sink', 'settle', 'crash'].includes(phase);
    return gcTimeScale;
  }

  const stageBags = [[], []],
    lastStage = [-1, -1];
  function pickStage(type, peek = false) {
    const k = type >= 8 ? 1 : 0;
    let bag = stageBags[k];
    if (!bag.length) {
      bag = Array.from({ length: 20 }, (_, i) => i);
      for (let j = 19; j > 0; j--) {
        const a = Math.floor(Math.random() * (j + 1));
        [bag[a], bag[j]] = [bag[j], bag[a]];
      }
      if (bag.at(-1) === lastStage[k]) {
        [bag[0], bag[19]] = [bag[19], bag[0]];
      }
      stageBags[k] = bag;
    }
    return peek ? bag.at(-1) : (lastStage[k] = bag.pop());
  }
  // Prepare one normal pose in short slices while the menu is idle. Peeking
  // leaves the shuffle bag intact. No GPU allocation, play event or turn
  // clock on this path. Deck stages still generate their rods at match start.
  function warmStandard(t) {
    if (warm && (warm.plan.frames >= 640 || warm.plan.ready)) return;
    if (t < warmAfter || settings.open || contextLost || gcNet || viewDirty) return;
    if (!['setup', 'result'].includes(document.body.dataset.page)) return;
    if ($('#mode').value === 'online' || Number($('#pose').value) >= 8) return;
    if (!warm) {
      const variant = pickStage(0, true);
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      const stage = assemble(T, C, NORMAL_BASE[variant], variant, seed);
      const checks = balance(C, stage);
      warm = { variant, seed, stage, checks, plan: calibration(checks, variant) };
    } else warm.plan.advance(performance.now() + 5.5, 640);
  }
  function stageLabel(n) {
    return (
      (n >= 8 ? '斜め支柱' : 'ノーマル') +
      ' ' +
      String(stageVariant + 1).padStart(2, '0') +
      '/20 / ' +
      (n >= 8
        ? ['長方形', '正方形', '円盤'][deckShape] + ' / ' + poses[deckPose]
        : NORMAL_NAMES[stageVariant] || poses[n])
    );
  }
  let deckRods = [],
    deckBoard = null,
    deckPose = 0;
  const DECK_MIN_ANGLE = (10 * Math.PI) / 180;
  let deckGeneration = null,
    deckAttempt = 0;
  function deckRodAngle(r) {
    const w = r.b.quaternion.vmult(r.axis);
    return Math.atan2(Math.hypot(w.x, w.z), Math.abs(w.y));
  }
  function deckRodBase(r) {
    const p = r.b.quaternion.vmult(r.baseOffset);
    p.vadd(r.b.position, p);
    return p;
  }
  function deckStable() {
    if (!deckBoard || deckRods.length !== DECK_COUNT) return false;
    const b = deckBoard.b,
      up = b.quaternion.vmult(V(0, 1, 0));
    if (
      Math.abs(b.position.y - (TOP + 2.04)) > 0.11 ||
      up.y < 0.995 ||
      b.velocity.length() > 0.12 ||
      b.angularVelocity.length() > 0.15
    )
      return false;
    for (const r of deckRods) {
      const p = posts[r.deckPost],
        base = deckRodBase(r);
      if (
        deckRodAngle(r) < DECK_MIN_ANGLE ||
        Math.hypot(base.x - p.x, base.z - p.z) > 0.13 ||
        Math.abs(base.y - TOP) > 0.065 ||
        r.b.velocity.length() > 0.16 ||
        r.b.angularVelocity.length() > 0.24
      )
        return false;
    }
    return (
      robot
        .filter((r) => r.deckPost === undefined)
        .every((r) => r.b.velocity.length() < 0.16 && r.b.angularVelocity.length() < 0.22) && tilt() < 0.12
    );
  }
  function generateDeckStep() {
    const job = deckGeneration;
    if (!job) return;
    if (!job.active) {
      if (job.attempt >= 24) {
        deckGeneration = null;

        if (gcNet) {
          gcFinish(-1, '安定した支柱を生成できませんでした');
          void gcRequest('/room', { type: 'leave', code: gcNet.code }, gcNet.token).catch(() => {});
        } else back();
        $('#loading').hidden = true;
        $('#start').disabled = false;
        $('#generationNote').textContent = '安定した配置が見つかりませんでした。もう一度開始してください。';
        return;
      }
      deckAttempt = ++job.attempt;
      $('#loading').textContent = '安定した支柱配置を生成中…（' + deckAttempt + '回目）';
      stageVariant = pickStage(8);
      rebuild(job.n);
      phase = 'generating';
      job.active = true;
      job.frames = 0;
      job.quiet = 0;
      job.ref = torso.b.quaternion.clone();
      return;
    }
    for (let k = 0, t0 = playClock.performance.now(); k < 24 && (k === 0 || playClock.performance.now() - t0 < 9); k++) {
      world.step(1 / 120);
      job.frames++;
      if (job.frames % 12 === 0) {
        if (deckStable()) job.quiet += 12;
        else job.quiet = 0;
        if (job.quiet >= 180) {
          deckGeneration = null;
          baseQ = torso.b.quaternion.clone();
          for (const r of robot) {
            r.initialY = r.b.position.y;
            sync(r.g, r.b);
          }
          mount();
          $('#loading').hidden = true;
          $('#start').disabled = false;
          $('#generationNote').textContent = '';
          prepareIntro();
          return;
        }
        if (deckBoard.b.position.y < TOP + 1.78 || job.frames >= 700) {
          job.active = false;
          return;
        }
      }
    }
  }
  function cancelDeckGeneration() {
    deckGeneration = null;
    deckAttempt = 0;
    $('#loading').hidden = true;
    $('#start').disabled = false;
  }
  function releaseDeckRod(p, automatic = false) {
    const r = p.rod;
    if (!r || r.released) return;
    r.released = true;
    const b = r.b,
      delta = r.baseOffset.vadd(r.axis.scale(0.5)),
      shift = b.quaternion.vmult(delta);
    b.position.vadd(shift, b.position);
    b.previousPosition.copy(b.position);
    b.interpolatedPosition.copy(b.position);
    b.shapeOffsets[0].vsub(delta, b.shapeOffsets[0]);
    r.baseOffset.vsub(delta, r.baseOffset);
    for (const m of r.g.children) m.position.sub(tv(delta.x, delta.y, delta.z));
    b.updateMassProperties();
    b.updateBoundingRadius();
    b.updateInertiaWorld(true);
    b.aabbNeedsUpdate = true;
    b.collisionFilterGroup = 32;
    b.collisionFilterMask = 4 | 1 | 16 | 32 | 8;
    b.linearDamping = 0.08;
    b.angularDamping = 0.12;
    b.wakeUp();
    if (!automatic) {
      p.b.collisionFilterMask = 0;
      p.b.aabbNeedsUpdate = true;
    }
    world.broadphase.dirty = true;
    const d = b.quaternion.vmult(r.axis);
    d.y = 0;
    if (d.length() < 0.001) d.set(1, 0, 0);
    d.normalize();
    b.angularVelocity.set(d.z * 0.75, 0, -d.x * 0.75);
    b.velocity.set(d.x * 0.08, -0.1, d.z * 0.08);
  }

  function releaseStage() {
    installed = false;
    venue.detach();
    if (scene) disposeModel(scene);
    fpPanels = [];
    fpScreen = null;
    fpScreenCanvas = null;
    fx.clear();
  }
  function mount() {
    if (installed) return;
    venue.install(stage);
    fpBuildConsoles();
    installed = true;
    setBounds();
    resize();
  }
  function rebuild(n, prepared) {
    fpClear();
    stopDownSound(0.04);
    resetStill();
    releaseStage();
    pose = n;
    gcStageSeed = prepared?.seed ?? gcGuestSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    stage = prepared?.stage ?? assemble(T, C, n, stageVariant, gcStageSeed);
    ({ world, scene, robot, posts, torso, links, baseQ, contestTorsos, deckRods, deckBoard, deckPose, deckShape } =
      stage);
    checks = prepared?.checks ?? balance(C, stage);
    installed = false;
    physicsRest = false;
    autoDownRemaining = 0;
    gcImpact = null;
    remotePosts = null;
    hits = 0;
    lastPost = null;
    impactT = 0;
    groundHit = false;
    started = finished = false;
    intro = [];
    introElapsed = 0;
    bannerTime = 0;
    $('#banner').hidden = true;
    phase = 'setup';
    introPlan = null;
    initialPlanReport = null;
    sink = null;
    selected = -1;
    tiltTime = 0;
    fallenAt = -1;
    crashTime = 0;
    slow = 0;
    gcResetDanger(true);
    acc = 0;
    az = 0.47;
    el = 0.306;
    zoom = 1;
    delivery = 0;
    last = 0;
    $('#poseLabel').textContent = stageLabel(n);
    if (!deckGeneration) mount();
    refresh();
  }
  // Fit both the sole contact area and the highest part in the composed view,
  // taking account of the current screen aspect and the rotating platform.
  let bounds = [],
    targetHeight = 4.5,
    distance = 16;
  function setBounds() {
    bounds = [];
    let top = 0;
    for (const x of [-3.2, 3.2]) for (const z of [-3.2, 3.2]) bounds.push(tv(x, -0.15, z));
    for (const r of robot) {
      if (r.deckPost !== undefined) continue;
      r.g.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(r.g);
      for (const x of [box.min.x, box.max.x])
        for (const z of [box.min.z, box.max.z]) for (const y of [box.min.y, box.max.y]) bounds.push(tv(x, y, z));
      top = Math.max(top, box.max.y);
    }
    targetHeight = (top - 0.15) * 0.47;
  }
  function resize() {
    const w = $('#stage').clientWidth,
      h = $('#stage').clientHeight;
    if (!w || !h || closed) return;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      gl ? 1.75 : 1.5,
      Math.sqrt((mobileRender ? 1.28e6 : 2.55e6) / (w * h)),
    );
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    fx.resize(w, h, ratio);
    camera.aspect = w / h;
    if (fpMode && fpAtEntrance && !fpOpen) {
      // Leave room for both edges of the tilted display on a tall phone.
      // Stay inside the original interaction radius even at the narrowest
      // aspect. A walk takes ownership of the position, also across resizes.
      const slope = camera.aspect * Math.tan((camera.fov * Math.PI) / 360);
      fpZ = panelZ + clamp(0.26 + 0.698 / slope, 1.85, 2.57);
    }
    camera.updateProjectionMatrix();
    cameraPos();
  }
  function cameraPos() {
    viewDirty = true;
    if (fpMode) {
      camera.position.set(fpX, 1.83, fpZ);
      camera.lookAt(
        fpX + Math.sin(fpYaw) * Math.cos(fpPitch),
        1.83 + Math.sin(fpPitch),
        fpZ - Math.cos(fpYaw) * Math.cos(fpPitch),
      );
      camera.updateMatrixWorld();
      return;
    }
    const offset = tv(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const target = tv(0, targetHeight, 0);
    camera.position.copy(target).add(offset);
    camera.lookAt(target);
    const q = camera.quaternion.clone().invert(),
      rel = tv(0, 0, 0);
    const k = Math.tan((camera.fov * Math.PI) / 360);
    distance = 6;
    for (const p of bounds) {
      rel.copy(p).sub(target).applyQuaternion(q);
      distance = Math.max(
        distance,
        rel.z + Math.abs(rel.y) / (k * 0.853),
        rel.z + Math.abs(rel.x) / (k * camera.aspect * 0.875),
      );
    }
    if (delivery > 0 && torso) {
      const p = torso.b.position;
      target.x = clamp(p.x, -3, 3) * delivery * 0.47;
      target.y += (Math.max(1.86, Math.min(p.y, targetHeight)) - targetHeight) * delivery * 0.77;
      target.z = clamp(p.z, -3, 3) * delivery * 0.47;
    }
    camera.position.copy(target).addScaledVector(offset, distance / zoom);
    camera.position.y = Math.max(0.385, camera.position.y);
    if (impactT > 0) {
      const a = impactT * impactT;
      camera.position.x += 0.19 * Math.sin(impactT * 22) * a;
      camera.position.y += 0.168 * Math.cos(impactT * 27) * a;
    }
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }
  const observer = new ResizeObserver(resize);
  function banner(s, seconds = 1) {
    const el = $('#banner');
    el.textContent = s;
    el.style.setProperty(
      '--accent',
      {
        SAFE: '#65e2ff',
        CHANGE: '#ffe064',
        DANGER: '#ff9c42',
        CRASH: '#ff525c',
        READY: '#b7e2ff',
        START: '#c6fa78',
        DOWN: '#ffc96d',
      }[s] || '#fff',
    );
    el.hidden = false;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    bannerTime = seconds;

    effect(s, used);
    if (!reduced.matches) {
      if (s === 'SAFE' && lastPost) fx.burst({ x: lastPost.x, y: TOP, z: lastPost.z }, 'safe', Math.min(3, used));
      if (s === 'CRASH') {
        impactT = 1;
        fx.burst(torso.b.position, 'break');
      }
    }
  }
  function supportData() {
    return checks.supportData();
  }
  function hull2(points) {
    return checks.hull2(points);
  }
  let footprintKey = '';
  function drawFootprints() {
    const svg = $('#footprints');
    if (!svg || !robot.length) return;
    let paths = [];
    for (const r of robot)
      for (const p of checks.sections(r)) {
        const xy = p.map(([x, z]) => [(x / PITCH + 4).toFixed(2), (z / PITCH + 4).toFixed(2)]);
        paths.push('M' + xy.map((a) => a.join(' ')).join('L') + 'Z');
      }
    svg.classList.toggle('rods', pose >= 8);
    let key = paths.join('|');
    if (key === footprintKey) return;
    footprintKey = key;
    svg.innerHTML = paths
      .map(
        (d) =>
          '<path d="' +
          d +
          '" fill="none" stroke="#fffdf3" stroke-width=".068" stroke-linejoin="round" stroke-linecap="round"/>',
      )
      .join('');
  }

  function prepareIntro(prepared) {
    if (pose >= 8) {
      const keep = new Set(deckRods.map((r) => r.deckPost));
      finishIntroPlan({ keep, base: keep.size, removed: [] });
      return;
    }
    introPlan = prepared ?? calibration(checks, stageVariant);
    progressAt = 0;
    planFrames = introPlan.frames;
    $('#progress').value = planFrames;
    phase = 'planning';
    refresh();
  }
  function advanceIntroPlan() {
    if (!introPlan) return;
    const start = performance.now();
    const result = introPlan.advance(start + 11);
    planFrames = introPlan.frames;
    if (start >= progressAt && !result) {
      progressAt = start + 72;
      if (planFrames > 640) $('#progress').removeAttribute('value');
      else $('#progress').value = planFrames;
      tell('#loading', planFrames <= 220 ? '姿勢が安定するまで計測中…' : '支柱を減らして安定性を確認中…');
    }
    if (!result) return;
    baseQ = torso.b.quaternion.clone();
    for (const r of robot) {
      r.initialY = r.b.position.y;
      r.initialQ = r.b.quaternion.clone();
      sync(r.g, r.b);
    }
    finishIntroPlan(result);
  }
  function finishIntroPlan(plan) {
    show('play');
    $('#start').disabled = false;
    last = 0;
    viewDirty = true;
    startDownSound(true);
    initialPlanReport = {
      base: plan.base,
      remaining: plan.keep.size,
      extra: plan.removed.slice(),
      down: posts.filter((p) => !plan.keep.has(p.i)).map((p) => p.i),
    };
    intro = posts
      .filter((p) => !plan.keep.has(p.i))
      .map((p) => ({ p, delay: (Math.abs(p.x) + Math.abs(p.z)) * 0.09, y: p.b.position.y }));
    introPlan = null;
    introElapsed = 0;
    phase = 'intro';
    banner('DOWN', 1.1);
    refresh();
  }
  function introStep(dt) {
    introElapsed += dt;
    for (const item of intro) {
      const p = item.p;
      if (p.gone) continue;
      const f = clamp((introElapsed - item.delay) / SINK_SECONDS, 0, 1);
      if (f <= 0) continue;
      if (p.b.type !== C.Body.KINEMATIC) {
        p.b.type = C.Body.KINEMATIC;
        p.b.updateMassProperties();
        world.broadphase.dirty = true;
      }
      p.b.position.y = item.y - (POST_H + 0.12) * f;
      p.b.velocity.set(0, 0, 0);
      p.b.aabbNeedsUpdate = true;
      p.g.position.copy(p.b.position);
      if (f === 1) {
        p.gone = true;
        world.removeBody(p.b);
        p.g.visible = false;
      }
    }
    if (intro.every((x) => x.p.gone) && introElapsed > 1.65) {
      stopDownSound();
      baseQ = torso.b.quaternion.clone();
      for (const q of robot) {
        q.initialY = q.b.position.y;
        q.initialQ = q.b.quaternion.clone();
      }
      phase = 'turn';
      freezePhysics();
      resetStill();
      deadline = playClock.performance.now() + 60000;
      time = 60;
      trackStart();
      if (gcNet?.seat === 0 && !gcNetBusy) gcSchedule(0);
      banner('START', 0.8);
      refresh();
    }
  }
  function tickClock() {
    if (pauseAt !== null || gcNet?.seat === 1) return;
    if (mode === 'lab' || !['turn', 'sink', 'settle', 'safe'].includes(phase)) return;
    const old = Math.ceil(time);
    time = Math.max(0, (deadline - playClock.performance.now()) / 1000);
    if (Math.ceil(time) !== old && time < 10 && time > 0) tone(410, 0.06);
    if (time === 0 && phase === 'turn') {
      requestChange();
    }
  }

  function isHuman() {
    return mode === 'online' ? !!gcNet && side === gcNet.seat : mode !== 'cpu' || side === 0;
  }
  function canSelect() {
    if (settings.open || pauseAt !== null || (gcNet && !gcNet.synced) || contextLost) return false;
    return (
      phase === 'turn' &&
      isHuman() &&
      (!gcNet || (!gcNet.pending && !gcNet.action)) &&
      (mode === 'lab' || time > 0)
    );
  }
  const cells = Array.from({ length: 64 }, (_, i) => {
    const b = document.createElement('button');
    b.className = 'block';
    b.dataset.i = i;
    $('#blocks').append(b);
    return b;
  });
  const describe = (p) => COLORS[p.color] + p.num;
  function tell(selector, text) {
    const el = $(selector),
      s = String(text);
    if (el.textContent !== s) el.textContent = s;
  }
  function clock() {
    tell('#time', mode === 'lab' ? '∞' : Math.ceil(Math.max(0, time)));
    $('#clock').classList.toggle('urgent', mode !== 'lab' && time <= 10);
  }
  function refresh() {
    viewDirty = true;
    fpUpdateHUD();
    if (!posts.length) return;
    const can = canSelect();
    if (!can) endSlide();
    if (phase !== 'planning' && phase !== 'generating') drawFootprints();
    const total = posts.reduce((n, p) => n + !p.gone, 0);
    tell('#remaining', total + ' / 64 支柱');
    $('#team').dataset.side = side;
    tell('#who', mode === 'lab' ? 'LAB' : side === 0 ? 'BLUE' : mode === 'cpu' ? 'CPU / RED' : 'RED');
    tell('#quota', mode === 'lab' ? '自由操作' : '残り' + Math.max(0, 3 - used) + '本');
    $('#pips').hidden = mode === 'lab';
    [...$('#pips').children].forEach((b, i) => b.classList.toggle('on', i < 3 - used));
    clock();
    tell(
      '#selection',
      selected < 0
        ? lastPost && ['sink', 'settle', 'safe'].includes(phase)
          ? describe(lastPost) + ' ↓'
          : '色・番号を選択'
        : describe(posts[selected]) + ' 選択中',
    );
    $('#sink').disabled = !can || selected < 0 || posts[selected]?.gone;
    $('#change').disabled = !can || mode === 'lab';
    const waiting = gcNet && (!gcNet.synced || gcNet.pending || gcNet.action);
    const message = {
      planning: '最初に残す支柱をテスト中…',
      generating: '支柱を組み立てています…',
      intro: initialPlanReport
        ? '支柱を' + initialPlanReport.remaining + '本に絞ります'
        : '支えていない支柱が沈みます',
      sink: autoDownRemaining ? 'ランダムで3本 DOWN' : '支柱が沈んでいます…',
      settle: 'バランスを確認中…',
      safe: 'セーフ！',
      crash: 'クラッシュ！',
      change: '手番交代',
    };
    tell(
      '#hint',
      phase === 'turn'
        ? waiting
          ? '手番を同期中…'
          : !isHuman()
            ? mode === 'online'
              ? '相手の手番です'
              : 'CPU（' + gcCpuProfiles[gcCpuStyle].label + '）が考えています…'
            : selected >= 0
              ? describe(posts[selected]) + ' を DOWN'
              : mode === 'lab'
                ? '支柱を選んで DOWN'
                : !used
                  ? '0本で交代するとランダムで3本沈みます'
                  : '続けて沈めるか、交代できます'
        : message[phase] || '支柱を選んで DOWN',
    );
    for (const p of posts) {
      const b = cells[p.i],
        active = p.i === selected && !p.gone;
      if (!b.textContent) {
        const digit = document.createElement('span');
        digit.textContent = p.num;
        b.append(digit);
        b.style.setProperty('--c', CSS[p.color]);
        b.setAttribute('aria-label', describe(p));
      }
      if (b.disabled !== (!can || p.gone)) b.disabled = !can || p.gone;
      b.classList.toggle('gone', p.gone);
      b.classList.toggle('selected', active);
      if (b.getAttribute('aria-pressed') !== String(active)) b.setAttribute('aria-pressed', String(active));
    }
    fpRefreshScreen();
  }
  $('#blocks').addEventListener('keydown', (e) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 8, ArrowUp: -8 }[e.key];
    if (!delta || !e.target.matches('.block')) return;
    e.preventDefault();
    e.stopPropagation();
    const start = Number(e.target.dataset.i);
    for (let n = 1; n < 64; n++) {
      const i = (start + delta * n + 512) % 64;
      if (!cells[i].disabled) {
        cells[i].focus();
        break;
      }
    }
  });
  function setMeter() {
    if (!torso) return;
    const radians = tilt(),
      g = $('#gauge');
    const deg = Math.round((radians * 180) / Math.PI);
    if (g.dataset.deg === String(deg)) return;
    g.dataset.deg = deg;
    g.style.setProperty('--value', Math.min(1, radians / 0.73));
    g.style.setProperty('--tilt', radians > 0.38 ? '#ff9771' : '#68e9de');
    tell('#gauge strong', deg + '°');
  }
  // Drag across small cells to preview the number above a thumb. Releasing over
  // an empty square cancels. Neither this gesture nor a tap can commit a DOWN.
  const board = $('#blocks'),
    pip = document.createElement('span');
  pip.id = 'preview';
  pip.hidden = true;
  pip.setAttribute('aria-hidden', 'true');
  $('#control').append(pip);
  let slide = null,
    suppressTap = 0;
  function slideOver(e) {
    if (!slide || e.pointerId !== slide.id) return;
    const rect = board.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) * 8) / rect.width),
      y = Math.floor(((e.clientY - rect.top) * 8) / rect.height);
    if (!slide.drag && Math.hypot(e.clientX - slide.x, e.clientY - slide.y) > 5) {
      slide.drag = true;
      try {
        board.setPointerCapture(e.pointerId);
      } catch {}
    }
    const cell = x >= 0 && x < 8 && y >= 0 && y < 8 ? posts[8 * y + x] : null;
    const chosen = cell && !cell.gone && canSelect() ? cell : null;
    slide.over = chosen;
    pip.hidden = !chosen;
    if (!chosen) return;
    pip.textContent = describe(chosen);
    pip.style.backgroundColor = CSS[chosen.color];
    pip.style.left = clamp(rect.left + ((x + 0.5) * rect.width) / 8, 36, innerWidth - 36) + 'px';
    const top = rect.top + (y * rect.height) / 8;
    pip.style.top = (top < 58 ? top + rect.height / 8 + 33 : top - 28) + 'px';
  }
  board.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      suppressTap = 0;
      return;
    }
    if (slide || !canSelect()) return;
    slide = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false };
    suppressTap = 0;
    slideOver(e);
  });
  board.addEventListener('pointermove', slideOver);
  board.addEventListener('pointerup', (e) => {
    if (!slide || e.pointerId !== slide.id) return;
    slideOver(e);
    const { over } = slide;
    slide = null;
    pip.hidden = true;
    e.preventDefault();
    suppressTap = playClock.performance.now() + 450;
    if (over) selectPost(over.i);
  });
  function endSlide() {
    slide = null;
    pip.hidden = true;
  }
  board.addEventListener('pointercancel', endSlide);
  board.addEventListener('lostpointercapture', (e) => {
    if (e.target === board) endSlide();
  });
  addEventListener('blur', endSlide);
  function selectPost(i) {
    if (!canSelect() || !posts[i] || posts[i].gone) return;
    tickClock();
    if (!canSelect()) return;
    selected = selected === i ? -1 : i;
    audio();
    tone([523.25, 587.33, 659.25, 784][posts[i].color], 0.086, 'triangle', 0.063);
    refresh();
  }
  const STILL_SECONDS = 0.65,
    STILL_POS = 0.045,
    STILL_ANGLE = 0.05,
    STILL_SPEED = 0.16,
    STILL_SPIN = 0.23;
  let stillAnchor = null,
    stillDuration = 0;
  function freezePhysics() {
    physicsRest = true;
    for (const r of robot) {
      r.b.velocity.setZero();
      r.b.angularVelocity.setZero();
      r.b.sleep();
    }
  }
  function resetStill() {
    stillAnchor = null;
    stillDuration = 0;
  }
  function observeStill(dt) {
    const board = deckBoard?.b;
    const bodies = robot.filter(
      (r) =>
        !r.released ||
        !board ||
        world.contacts.some(
          (e) =>
            ((e.bi === r.b && e.bj === board) || (e.bj === r.b && e.bi === board)) &&
            Math.abs(e.ni.y) > 0.3 &&
            (e.multiplier || 0) > 0.5,
        ),
    );
    if (!bodies.length) {
      resetStill();
      return false;
    }
    const relaxed = phase === 'settle' && settle > 1.4;
    const tol = (r) =>
      r.released
        ? [relaxed ? 0.38 : 0.26, relaxed ? 0.55 : 0.36, relaxed ? 0.11 : 0.08, relaxed ? 0.15 : 0.1]
        : r.deckPost !== undefined
          ? [relaxed ? 0.22 : 0.16, relaxed ? 0.32 : 0.24, relaxed ? 0.075 : 0.05, relaxed ? 0.085 : 0.06]
          : [STILL_SPEED, STILL_SPIN, STILL_POS, STILL_ANGLE];
    if (
      bodies.some((r) => {
        const t = tol(r);
        return r.b.velocity.length() > t[0] || r.b.angularVelocity.length() > t[1];
      })
    ) {
      resetStill();
      return false;
    }
    if (!stillAnchor || stillAnchor.length !== bodies.length || bodies.some((r, i) => stillAnchor[i].b !== r.b)) {
      stillAnchor = bodies.map((r) => ({ b: r.b, p: r.b.position.clone(), q: r.b.quaternion.clone() }));
      stillDuration = 0;
      return false;
    }
    for (let i = 0; i < bodies.length; i++) {
      const r = bodies[i],
        b = r.b,
        a = stillAnchor[i],
        q = b.quaternion,
        k = a.q,
        d = Math.abs(q.x * k.x + q.y * k.y + q.z * k.z + q.w * k.w),
        t = tol(r);
      if (b.position.distanceTo(a.p) > t[2] || 2 * Math.acos(clamp(d, 0, 1)) > t[3]) {
        resetStill();
        return false;
      }
    }
    stillDuration += dt;
    return stillDuration >= STILL_SECONDS;
  }
  let autoDownRemaining = 0;
  function startSink(i, automatic = false) {
    if (phase !== 'turn' || !posts[i] || posts[i].gone) return;
    if (!automatic && mode !== 'lab' && playClock.performance.now() >= deadline) {
      time = 0;
      requestChange();
      return;
    }
    const p = posts[i];
    gcResetDanger();
    resetStill();
    physicsRest = false;

    for (const r of robot) r.b.wakeUp();
    selected = -1;
    phase = 'sink';
    lastPost = p;
    hits++;
    if (!reduced.matches) fx.burst({ x: p.x, y: TOP, z: p.z }, 'down');
    p.gone = true;
    p.b.type = C.Body.KINEMATIC;
    p.b.updateMassProperties();
    p.b.aabbNeedsUpdate = true;
    world.broadphase.dirty = true;
    releaseDeckRod(p);
    sink = { p, elapsed: 0, y: p.b.position.y };
    settle = 0;
    used++;
    startDownSound();
    refresh();
  }
  function autoDownNext() {
    const live = posts.filter((p) => !p.gone);
    if (autoDownRemaining <= 0 || !live.length) {
      autoDownRemaining = 0;
      changeTurn();
      return;
    }
    autoDownRemaining--;
    phase = 'turn';
    startSink(live[Math.floor(Math.random() * live.length)].i, true);
  }
  function requestChange() {
    if (phase !== 'turn' || mode === 'lab') return;
    if (used === 0) {
      autoDownRemaining = Math.min(3, posts.filter((p) => !p.gone).length);
      autoDownNext();
    } else changeTurn();
  }
  function changeTurn() {
    autoDownRemaining = 0;
    selected = -1;
    phase = 'change';
    banner('CHANGE', 0.95);
    cpuDelay = 0.95;
    refresh();
  }
  function startLocal() {
    if (deckGeneration) return;
    fpClose();
    audio();
    pose = Number($('#pose').value);
    if (pose < 8) {
      stageVariant = pickStage(0);
      pose = NORMAL_BASE[stageVariant];
    }
    mode = $('#mode').value;
    gcCpuStyle =
      $('#gcCpu').value === 'random'
        ? ['careful', 'strategic', 'bold'][Math.floor(Math.random() * 3)]
        : $('#gcCpu').value;
    side = 0;
    used = 0;
    time = 60;

    const prepared = pose < 8 && !gcNet && gcGuestSeed === null && warm?.variant === stageVariant ? warm : null;
    warm = null;
    show('prepare');
    $('#generationNote').textContent = '';
    $('#loading').hidden = false;
    $('#loading').textContent = '最初に残す支柱をテスト中…';
    $('#start').disabled = true;
    $('#progress').value = 0;
    $('#progress').hidden = pose >= 8;
    if (pose >= 8) {
      deckGeneration = { n: pose, attempt: 0, active: false };
      phase = 'generating';
      $('#loading').textContent = '安定した支柱配置を生成中…';
      $('#loading').hidden = false;
      $('#start').disabled = true;
      $('#generationNote').textContent = '';
      return;
    }
    rebuild(pose, prepared);
    prepareIntro(prepared?.plan);
  }
  function tilt() {
    return Math.max(
      ...(contestTorsos.length ? contestTorsos : [torso]).map((r) =>
        Math.acos(
          clamp(r.b.quaternion.vmult(V(0, 1, 0)).dot((r === torso ? baseQ : r.initialQ).vmult(V(0, 1, 0))), -1, 1),
        ),
      ),
    );
  }
  function breakLink(l) {
    if (l.broken) return;

    if (!reduced.matches) {
      const anchor = l.anchor.clone().multiply(l.a.g.scale).applyQuaternion(l.a.b.quaternion).add(l.a.b.position);
      fx.burst(anchor, 'break');
    }
    l.broken = true;
    world.removeConstraint(l.j);
    l.a.b.collisionFilterMask = pose >= 8 ? 1 | 2 | 4 | 8 | 16 : 3;
    l.b.b.collisionFilterMask = pose >= 8 ? 1 | 2 | 4 | 8 | 16 : 3;
  }
  function crash() {
    if (phase === 'crash' || phase === 'ended') return;
    autoDownRemaining = 0;
    physicsRest = false;

    for (const r of robot) r.b.wakeUp();
    phase = 'crash';
    fallenAt = side;
    crashTime = 0;

    gcImpact = (deckBoard ? [deckBoard, ...contestTorsos] : contestTorsos).map(bodyRow);
    slow = 1.6;
    selected = -1;
    banner('CRASH', 2);
    for (const q of robot) {
      if (q.deckPost !== undefined) {
        q.b.collisionFilterMask = 4 | 16 | 8 | 2 | 1 | 32;
        continue;
      }
      q.b.collisionFilterMask = pose >= 8 ? 1 | 2 | 4 | 8 | 16 : 3;
    }
    refresh();
  }
  function result() {
    fpClose();
    stopDownSound();
    phase = 'ended';
    if (mode === 'online' && gcNet?.seat === 0) {
      if (!gcNetBusy) gcSchedule(0);
      refresh();
      return;
    }
    $('#winner').textContent = mode === 'lab' ? 'クラッシュ！' : (fallenAt === 0 ? 'RED' : 'BLUE') + ' WIN!';
    $('#reason').textContent =
      (mode === 'lab'
        ? '物理テスト終了。'
        : (fallenAt === 0 ? 'BLUE' : 'RED') + ' がクラッシュくんを倒しました。') +
      ' 残り支柱 ' +
      posts.filter((p) => !p.gone).length +
      '本。';

    recap(mode === 'local' || (mode === 'cpu' && fallenAt === 1));
    refresh();
  }
  function chooseCPU() {
    const live = posts.filter((p) => !p.gone);
    if (!live.length) return -1;
    const d = supportData();
    let x = 0,
      z = 0,
      mass = 0;
    for (const r of robot) {
      if (r.released || r.deckPost !== undefined) continue;
      const m = r.b.mass || 0;
      x += r.b.position.x * m;
      z += r.b.position.z * m;
      mass += m;
    }
    x /= Math.max(1, mass);
    z /= Math.max(1, mass);
    const supports = live.filter((p) =>
      pose >= 8 ? !!p.rod && !p.rod.released : d.get(p.i).area > 0.0008 || d.get(p.i).contact,
    );
    const scored = live.map((p) => {
      const v = d.get(p.i),
        contact = supports.includes(p);
      const remaining = supports.filter((q) => q !== p),
        margin = gcSupportMargin(remaining, x, z);
      const proximity = 1 / (0.4 + Math.hypot(p.x - x, p.z - z)),
        load = Math.min(1, v.force / 250),
        area = Math.min(1, v.area / 0.35);
      const risk = contact ? Math.max(0, 0.5 - margin) * 3 + proximity * 0.5 + load * 0.45 + area * 0.35 : 0;
      return { p, risk, margin, contact };
    });
    const style = gcCpuStyle;
    for (const a of scored) {
      const risk = a.risk,
        noise = Math.random() * 0.16;
      a.score =
        style === 'careful'
          ? -risk + noise
          : style === 'bold'
            ? (a.margin < -0.2 ? -5 + risk * 0.1 : Math.min(risk, 2.6)) + noise
            : (a.margin < 0.05 ? -6 : Math.min(risk, 1.65) - Math.max(0, risk - 1.65) * 1.5) +
              (a.contact ? 0.15 : 0) +
              noise;
    }
    scored.sort((a, b) => b.score - a.score);
    return scored[0].p.i;
  }
  function sim(dt) {
    if (phase === 'setup' || phase === 'ended' || phase === 'generating') return;
    if (phase === 'planning') return;
    if (phase === 'intro') {
      world.step(dt);
      introStep(dt);
      return;
    }
    if (sink) {
      let s = sink;
      s.elapsed += dt;
      let f = Math.min(1, s.elapsed / SINK_SECONDS),
        y = s.y - (POST_H + 0.08) * f;
      s.p.b.velocity.set(0, -(POST_H + 0.08) / SINK_SECONDS, 0);
      s.p.b.position.y = y + (POST_H + 0.08) * Math.min(f, dt / SINK_SECONDS);
      s.p.b.aabbNeedsUpdate = true;
      if (f === 1) {
        s.p.b.velocity.set(0, 0, 0);
        world.removeBody(s.p.b);
        s.p.g.visible = false;
        stopDownSound();
        clang(0.23, 0.193, 1856);
        if (!reduced.matches) {
          fx.burst({ x: s.p.x, y: 0.56, z: s.p.z }, 'down');
          impactT = 0.33;
        }
        tone(88, 0.26, 'triangle', 0.13, 0, 32);
        tone(46, 0.32, 'sine', 0.11, 0, 29);
        sink = null;
        if (phase !== 'crash') {
          phase = 'settle';
          resetStill();
          settle = 0;
          refresh();
        }
      }
    }
    if (phase === 'crash') {
      crashTime += dt;
      for (const l of links) {
        if (l.broken) continue;
        const speed = Math.max(l.a.b.velocity.length(), l.b.b.velocity.length());
        const near = Math.min(l.a.b.position.y, l.b.b.position.y) < 1.7;
        const force = l.j.equations.some((e) => Math.abs(e.multiplier || 0) > 550);
        if ((near && speed > 1.0) || force || crashTime > 2.8) breakLink(l);
      }
    }
    if (!physicsRest) {
      for (const r of deckRods) {
        const b = r.b,
          base = deckRodBase(r);
        if (
          !r.released &&
          (base.y < TOP - 0.28 || Math.hypot(base.x - posts[r.deckPost].x, base.z - posts[r.deckPost].z) > 0.45)
        ) {
          releaseDeckRod(posts[r.deckPost], true);
        }
        if (!r.released) continue;
        const ang = deckRodAngle(r);
        if (base.y < TOP - 0.55 && ang > Math.PI / 3 && !(b.collisionFilterMask & 8)) {
          b.collisionFilterMask |= 8;
          world.broadphase.dirty = true;
        }
        if (base.y < TOP - 0.4 && ang < Math.PI / 3 && (r.tipAssist || 0) < 2.5) {
          r.tipAssist = (r.tipAssist || 0) + dt;
          const d = b.quaternion.vmult(r.axis);
          d.y = 0;
          if (d.length() < 0.001) d.set(1, 0, 0);
          d.normalize();
          b.torque.x += d.z * 16;
          b.torque.z -= d.x * 16;
        }
      }
      world.step(dt);
      if (phase === 'crash' && !groundHit) {
        const contact = world.contacts.find(
          (e) => (e.bi.mass === 0 || e.bj.mass === 0) && Math.abs(e.getImpactVelocityAlongNormal()) > 1.2,
        );
        if (contact) {
          groundHit = true;
          const at = contact.bi.position.vadd(contact.ri);
          if (!reduced.matches) {
            fx.burst(at, 'down');
            impactT = 0.84;
          }
          clang(0.4, 0.4, 875);
          tone(92, 0.44, 'sine', 0.26, 0, 32);
        }
      }
    }
    if (phase === 'turn' && !physicsRest) {
      freezePhysics();
    } else if (!['turn', 'change', 'safe'].includes(phase)) {
      physicsRest = false;

      for (const r of robot) if (r.b.sleepState === C.Body.SLEEPING) r.b.wakeUp();
    }
    if (phase !== 'crash' && !physicsRest) {
      const a = tilt();
      tiltTime = a > 0.73 ? tiltTime + dt : Math.max(0, tiltTime - dt * 2);
      if (
        tiltTime > 0.16 ||
        contestTorsos.some((r) => r.b.position.y < r.initialY - (contestTorsos.length > 1 ? 0.65 : 1.0)) ||
        posts.every((p) => p.gone) ||
        (deckBoard &&
          (deckBoard.b.position.y < deckBoard.initialY - 0.7 || deckBoard.b.quaternion.vmult(V(0, 1, 0)).y < 0.66))
      ) {
        crash();
        return;
      }
      if (a > 0.38 && bannerTime <= 0 && ['sink', 'settle'].includes(phase)) banner('DANGER', 0.8);
    }
    if (phase === 'turn') {
      if (mode !== 'lab' && time <= 0) {
        requestChange();
        return;
      }
      if (mode !== 'online' && !isHuman()) {
        cpuDelay -= dt;
        if (cpuDelay <= 0) {
          if (gcCPUChange()) {
            changeTurn();
            return;
          }
          let i = chooseCPU();
          if (i >= 0) startSink(i);
        }
      }
    } else if (phase === 'settle') {
      settle += dt;
      if (observeStill(dt)) {
        freezePhysics();
        banner('SAFE', 0.9);
        phase = 'safe';
        cpuDelay = 1;
        refresh();
      }
    } else if (phase === 'safe') {
      cpuDelay -= dt;
      if (cpuDelay <= 0) {
        if (autoDownRemaining > 0) autoDownNext();
        else if (mode !== 'lab' && (used >= 3 || time <= 0)) changeTurn();
        else {
          phase = 'turn';
          cpuDelay = mode === 'cpu' && !isHuman() ? gcCpuProfiles[gcCpuStyle].delay : 0.8;
          refresh();
        }
      }
    } else if (phase === 'change') {
      cpuDelay -= dt;
      if (cpuDelay <= 0) {
        side = 1 - side;
        used = 0;
        time = 60;
        deadline = playClock.performance.now() + 60000;
        phase = 'turn';
        cpuDelay = mode === 'cpu' && !isHuman() ? gcCpuProfiles[gcCpuStyle].delay : 0.9;
        refresh();
      }
    } else if (phase === 'crash' && crashTime > 4.2) result();
  }
  // Use the animation clock normally. A GPU waiting on a slow frame must
  // not block other work (turn expiry, CPU, motor stop and transport).
  // One watchdog per match, idle except when no frame has arrived for 40 ms.
  // The same accumulator is consumed by both paths, always at 1/120 s.
  let watchdog = 0,
    lastPaint = 0;
  function scheduleWatchdog() {
    playClock.clearTimeout(watchdog);
    if (closed || !['play', 'prepare'].includes(document.body.dataset.page) || pauseAt !== null) return;
    watchdog = playClock.setTimeout(() => {
      if (closed || pauseAt !== null) return;
      const now = playClock.performance.now();
      if ((!document.hidden || gcNet?.seat === 0) && now - last >= 40) advance(now);
      scheduleWatchdog();
    }, 47);
  }
  // During calibration the full scene is stationary. Run small batches as
  // separate tasks so a slow compositor does not gate 640 fixed physics steps.
  // Returning to the event loop between batches also leaves room for Cancel.
  const work = new MessageChannel();
  let pending = false;
  function continuePreparation() {
    if (pending || closed) return;
    pending = true;
    work.port2.postMessage(0);
  }
  work.port1.onmessage = () => {
    pending = false;
    if (closed || playClock.paused || pauseAt !== null || (document.hidden && gcNet?.seat !== 0)) return;
    if (deckGeneration || introPlan) advance(playClock.performance.now());
  };
  function advance(t) {
    if (pending && (deckGeneration || introPlan)) return;
    const dt = last ? clamp((t - last) / 1000, 0, 0.37) : 0;
    last = t;
    if (phase === 'setup' || phase === 'ended') return;
    if (deckGeneration) {
      generateDeckStep();
      if (deckGeneration) return continuePreparation();
    }
    if (phase === 'planning' && introPlan) {
      advanceIntroPlan();
      if (introPlan) return continuePreparation();
    }
    if (!installed || phase === 'planning') return;
    if (!document.hidden) fpMove(Math.min(dt, 0.092));
    tickClock();
    if (bannerTime > 0) {
      bannerTime -= dt;
      if (bannerTime <= 0) $('#banner').hidden = true;
    }
    if (slow > 0) slow = Math.max(0, slow - dt);
    const active = !['setup', 'ended', 'generating', 'planning'].includes(phase);
    const guest = gcNet?.seat === 1;
    const rate = guest ? 1 : gcCinematicScale(dt);
    if (guest) $('#gcSlowCue').hidden = phase !== 'crash' || slow <= 0;
    if (active && !guest) {
      acc = Math.min(0.385, acc + dt * rate);
      for (let n = 0; acc + 1e-10 >= 1 / 120 && n < 26; n++) {
        sim(1 / 120);
        acc -= 1 / 120;
      }
    } else acc = 0;
    if (guest && gcRemoteTargets && !physicsRest) gcInterpolate(1 - Math.exp(-dt * 14));
    sound.tick(phase, gcDangerHold || (phase === 'crash' && slow > 0));
    if ((phase === 'crash' || impactT > 0) && !fpMode) {
      if (phase === 'crash' && !reduced.matches) {
        const k = 1 - Math.exp(-dt * 2.37);
        zoom += (0.855 - zoom) * k;
        delivery += (1 - delivery) * k;
      }
      impactT = Math.max(0, impactT - dt * 2.36);
      cameraPos();
    }
    ui += dt;
    if (ui >= 0.15 && active) {
      ui = 0;
      if (!physicsRest) drawFootprints();
      clock();
      setMeter();
    }
  }
  function render() {
    if (closed) return;
    raf = playClock.requestAnimationFrame(render);
    if (document.hidden || pauseAt !== null) return;
    const t = playClock.performance.now(),
      dt = lastPaint ? clamp((t - lastPaint) / 1000, 0, 0.165) : 0;
    lastPaint = t;
    if (phase === 'setup' || phase === 'ended') warmStandard(t);
    advance(t);
    if (!installed || phase === 'planning' || phase === 'generating') return;
    const moving = !physicsRest && phase !== 'setup' && phase !== 'ended';
    const animate = moving;
    if (
      !contextLost &&
      !gl?.isContextLost() &&
      (viewDirty || (animate && t - lastDraw >= 1000 / (moving ? 65 : 30)))
    ) {
      lastDraw = t;
      viewDirty = false;
      for (const r of robot) sync(r.g, r.b);
      if (sink) sync(sink.p.g, sink.p.b);
      venue.update(camera, fpMode, posts, selected, phase, t, reduced.matches, moving);
      if (gl) renderer.render(scene, camera);
      else renderer.render(scene, camera, robot);
    }
    fx.update(dt);
  }
  const ray = new T.Raycaster(),
    mouse = new T.Vector2();
  function pick(e) {
    let r = renderer.domElement.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const box = new T.Box3(),
      size = tv(0.61, POST_H, 0.61),
      point = tv(0, 0, 0);
    let nearest = Infinity,
      id = -1;
    for (const p of posts) {
      if (p.gone || !p.g.visible) continue;
      box.setFromCenterAndSize(p.g.position, size);
      if (ray.ray.intersectBox(box, point)) {
        const d = point.distanceToSquared(camera.position);
        if (d < nearest) {
          nearest = d;
          id = p.i;
        }
      }
    }
    if (id >= 0) selectPost(id);
  }
  const canvas = renderer.domElement;
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    audio();
    if (fpMode && fpDesktopMouse(e) && e.button === 0 && fpActive()) {
      if (fpLocked()) fpUsePanel();
      else fpRequestLock();
      return;
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false };
    else if (drag) drag.moved = true;
  };
  canvas.onpointermove = (e) => {
    if (fpLocked()) return;
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const before = [...pointers.values()];
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fpMode) {
      if (drag && !fpOpen) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.moved = true;
        if (drag.moved) {
          fpYaw += (e.clientX - old.x) * 0.006;
          fpPitch = clamp(fpPitch - (e.clientY - old.y) * 0.006, -0.9, 1.15);
          cameraPos();
        }
      }
      return;
    }
    if (pointers.size === 2) {
      const after = [...pointers.values()];
      let a = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y),
        b = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
      if (a > 10) zoom = clamp((zoom * b) / a, 0.7, 1.6);
    } else if (drag) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true;
      if (drag.moved) {
        az -= (e.clientX - old.x) * 0.008;
        el = clamp(el + (e.clientY - old.y) * 0.008, -0.32, 1.54);
      }
    }
    cameraPos();
  };
  canvas.onpointerup = (e) => {
    if (fpLocked()) return;
    if (pointers.size === 1 && drag && !drag.moved) {
      if (fpMode) {
        if (fpNear() && !fpOpen) {
          let r = canvas.getBoundingClientRect();
          mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
          ray.setFromCamera(mouse, camera);
          if (
            ray.intersectObjects(
              fpPanels.map((p) => p.screen),
              false,
            ).length
          )
            fpInteract();
        }
      } else pick(e);
    }
    pointers.delete(e.pointerId);
    if (!pointers.size) drag = null;
  };
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    drag = null;
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (fpMode) return;
      zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.7, 1.6);
      cameraPos();
    },
    { passive: false },
  );
  $('#blocks').onclick = (e) => {
    if (e.detail && playClock.performance.now() < suppressTap) return;
    const b = e.target.closest('[data-i]');
    if (b && !b.disabled) selectPost(Number(b.dataset.i));
  };
  $('#sink').onclick = () => {
    tickClock();
    if (canSelect() && selected >= 0) {
      if (mode === 'online') gcMove('down', selected);
      else startSink(selected);
    }
  };
  $('#change').onclick = () => {
    tickClock();
    if (canSelect() && mode !== 'lab') {
      if (mode === 'online') gcMove('change');
      else requestChange();
    }
  };
  $('#start').onclick = gcStart;
  $('#retry').onclick = gcStart;
  function back() {
    if (gcNet || gcNetBusy) gcLeave();
    closeSettings();
    fpClose();
    if (fpMode) setFP(false);
    cancelDeckGeneration();
    introPlan = null;
    phase = 'setup';
    mode = $('#mode').value;
    $('#generationNote').textContent = '';
    show('setup');
    gcSetupPreview();
  }
  globalThis.AsobiRoom?.connect({
    active: () => ['play', 'prepare'].includes(document.body.dataset.page),
    online: () => (!!gcNet && !gcNet.finished) || document.body.dataset.page === 'lobby',
  });
  document.addEventListener('asobi:menuopen', () => {
    fpUnlock();
    fpClear();
    endSlide();
  });
  document.addEventListener('asobi:resume', () => {
    if (deckGeneration || introPlan) continuePreparation();
    viewDirty = true;
  });
  function pause() {
    if (gcNet?.started || pauseAt !== null) return;
    pauseAt = playClock.performance.now();
    sound.hold();
  }
  function openSettings() {
    if (settings.open) return;
    fpClose();
    fpClear();
    const active = ['play', 'prepare'].includes(document.body.dataset.page);
    if (active) pause();
    $('#quit').hidden = !active;
    tell('#paused', active ? (pauseAt !== null ? '一時停止中' : 'オンライン対戦は進行中です') : 'CONTROL ROOM');
    tell('#resume', active ? 'ゲームに戻る' : '閉じる');
    settings.showModal();
    refresh();
  }
  function closeSettings() {
    if (contextLost) return;
    if (settings.open) settings.close();
    if (pauseAt !== null) {
      if (deadline) deadline += playClock.performance.now() - pauseAt;
      pauseAt = null;
      last = 0;
      scheduleWatchdog();
      if (phase !== 'setup' && phase !== 'ended') audio();
    }
    refresh();
  }
  $('#resume').onclick = closeSettings;
  $('#menu').onclick = openSettings;
  settings.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSettings();
  });
  $('#quit').onclick = $('#back').onclick = $('#cancel').onclick = back;
  const favorites = 'asobiroom.catalog.favorites.v1';
  function loadFavorite(toggle = false) {
    try {
      const list = JSON.parse(localStorage.getItem(favorites) || '[]');
      const saved = new Set(list);
      const id = 'gravity-crash';
      if (toggle) {
        if (saved.has(id)) saved.delete(id);
        else saved.add(id);
        localStorage.setItem(favorites, JSON.stringify([...saved]));
      }
      $('#favorite').textContent = saved.has(id) ? '★' : '☆';
      $('#favorite').setAttribute('aria-pressed', String(saved.has(id)));
    } catch {
      $('#favorite').disabled = true;
    }
  }
  loadFavorite();
  $('#favorite').onclick = () => loadFavorite(true);
  addEventListener('storage', (e) => {
    if (e.key === favorites) loadFavorite();
  });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    fpClear();
    fpUnlock();
    pause();
    $('#loader').hidden = false;
    $('#loading').hidden = false;
    $('#loading').textContent = gcNet?.started ? '描画を復元中… 対戦は進行中です' : '描画を復元中…';
    $('#reload').hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    viewDirty = true;
    renderer.shadowMap.needsUpdate = true;
    $('#reload').hidden = true;
    $('#loader').hidden = document.body.dataset.page !== 'prepare';
    if (!settings.open) closeSettings();
    resize();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      fpUnlock();
      fpClear();
      sound.hold();
      if (!gcNet && !playClock.paused && ['play', 'prepare'].includes(document.body.dataset.page)) openSettings();
    } else {
      last = 0;
      viewDirty = true;
      scheduleWatchdog();
      if (!settings.open && phase !== 'setup') audio();
      if (gcNet && !gcNetBusy && !gcNet.finished) gcSchedule(0);
    }
  });
  $('#pose').onchange = () => {
    cancelDeckGeneration();
    gcSetupPreview();
  };
  $('#view').onclick = () => setFP(!fpMode);
  $('#fpInteract').onclick = fpInteract;
  $('#fpClose').onclick = fpClose;
  fpBindJoy();
  fpBindMouse();
  window.addEventListener('keydown', (e) => {
    if (!fpMode || settings.open || e.target.matches?.('input,select,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      fpClose();
      return;
    }
    if (k === 'e' && !e.repeat) {
      e.preventDefault();
      fpInteract();
      return;
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      if (!fpOpen) fpKeys.add(k);
    }
  });
  window.addEventListener('keyup', (e) => fpKeys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', fpClear);
  const GC_NET = 'https://asobiroom-online.aza106302.workers.dev';
  let gcNet = null,
    gcNetBusy = false,
    gcNetGen = 0,
    gcNetTimer = null,
    gcStageSeed = 1,
    gcGuestSeed = null,
    gcRemoteTargets = null;
  function gcLabel(t) {
    $('#netStatus').textContent = t;
  }
  function gcName() {
    try {
      return String(JSON.parse(localStorage.getItem('asobiroom-player-v1') || '{}').name || 'プレイヤー').slice(
        0,
        20,
      );
    } catch {
      return 'プレイヤー';
    }
  }
  async function gcRequest(path, body, token) {
    const r = await fetch(GC_NET + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(9000),
    });
    const s = await r.json();
    if (!r.ok || s.error) throw Error(s.error || '接続に失敗しました');
    return s;
  }
  function gcShow() {
    if (gcNet || gcNetBusy) return;

    show('lobby');
    $('#netCopy').hidden = true;
    $('#setup').hidden = true;
    $('#netPanel').hidden = false;
    $('#netCode').textContent = '';
    gcLabel('ランダムマッチ、または部屋コードで対戦');
  }
  async function gcBegin(kind) {
    audio();
    if (gcNet || gcNetBusy) return;
    if (kind === 'join' && !/^[A-Za-z0-9]{8}$/.test($('#netJoin').value.trim())) {
      gcLabel('部屋コードは英数字8文字です');
      $('#netJoin').focus();
      return;
    }
    const gen = ++gcNetGen,
      token = crypto.randomUUID(),
      stage = Number($('#pose').value) >= 8 ? 'deck' : 'normal';
    gcNetBusy = true;
    gcLabel('接続中…');
    try {
      const code = $('#netJoin').value.trim().toUpperCase(),
        s =
          kind === 'join'
            ? await gcRequest('/room', { type: 'join', code, game: 'gravity-crash', name: gcName() }, token)
            : await gcRequest(
                '/match',
                { kind, game: 'gravity-crash', options: { stage }, token, name: gcName() },
                token,
              );
      if (gen !== gcNetGen) {
        if (s.code) void gcRequest('/room', { code: s.code, type: 'leave' }, s.token || token).catch(() => {});
        return;
      }
      gcNet = {
        code: s.code,
        token: s.token || token,
        seat: s.seat,
        expires: Date.now() + (kind === 'random' ? 120000 : 180000),
        started: false,
        ack: 0,
        pending: false,
        action: null,
        lastSeq: -1,
        stage,
        fail: 0,
      };
      $('#netCopy').hidden = false;
      $('#netCode').textContent = s.code;
      gcLabel('対戦相手を待っています…');
      gcNetBusy = false;
      gcReceive(s);
      gcSchedule(20);
    } catch (e) {
      if (gen === gcNetGen) gcLabel(e.message);
    } finally {
      if (gen === gcNetGen) gcNetBusy = false;
    }
  }
  function bodyRow(r) {
    const p = r.b.position,
      q = r.b.quaternion;
    return [p.x, p.y, p.z, q.x, q.y, q.z, q.w, r.released ? 1 : 0, r.g.visible ? 1 : 0];
  }
  function gcSnapshot() {
    return {
      n: pose,
      variant: stageVariant,
      seed: gcStageSeed,
      side,
      phase,
      used,
      time: Math.min(60, Math.max(0, time)),
      winner: phase === 'ended' ? 1 - fallenAt : -1,

      // Older rooms accept only the original snapshot. New rooms advertise
      // both counters, and can validate automatic drops and the fall pose.
      ...(gcNet?.hasCounters ? { impact: gcImpact, auto: autoDownRemaining > 0 } : {}),
      bodies: robot.map(bodyRow),
      posts: posts.map((p) => [p.gone ? (p.g.visible ? 1 : 2) : 0, p.b.position.y]),
    };
  }
  function gcSchedule(ms = 350) {
    clearTimeout(gcNetTimer);
    if (gcNet && !gcNet.finished) gcNetTimer = setTimeout(gcPoll, ms);
  }
  async function gcPoll() {
    const n = gcNet;
    if (!n || gcNetBusy) return;
    if (n.started && n.seat === 0 && phase === 'setup' && !deckGeneration) {
      gcFinish(-1, '安定したステージを生成できませんでした');
      void gcRequest('/room', { code: n.code, type: 'leave' }, n.token).catch(() => {});
      return;
    }
    gcNetBusy = true;
    n.flush = false;
    try {
      let b = { code: n.code, type: 'poll' };
      if (n.action) {
        b.type = 'move';
        b.move = n.action;
        n.action = null;
      } else if (
        n.seat === 0 &&
        n.started &&
        ['turn', 'sink', 'settle', 'safe', 'change', 'crash', 'ended'].includes(phase)
      ) {
        b.type = 'sync';
        b.snapshot = gcSnapshot();
        b.ack = n.ack;
      }
      const s = await gcRequest('/room', b, n.token);
      if (gcNet !== n) return;
      n.fail = 0;
      // An older room can acknowledge the host without echoing the board.
      // The guest must still receive a usable snapshot before it can move.
      if (b.type === 'sync' && s.phase === 'playing') n.synced = true;
      if (n.started) tell('#netLive', (s.players?.[1 - n.seat] || '相手') + ' と対戦中');
      gcReceive(s);
    } catch (e) {
      if (gcNet === n) {
        n.pending = false;
        n.fail++;
        gcLabel(e.message);
        $('#netLive').textContent = '通信再試行中…';
        refresh();
        if (n.fail >= 8) gcFinish(-1, '通信が切断されました');
      }
    } finally {
      if (gcNet === n) gcNetBusy = false;
      if (gcNet === n && !n.finished)
        gcSchedule(
          n.action || n.flush ? 0 : n.started ? (['sink', 'settle', 'crash'].includes(phase) ? 165 : 410) : 700,
        );
    }
  }
  function gcReceive(s) {
    const n = gcNet;
    if (!n || !s.phase || n.finished) return;
    n.hasCounters = Number.isSafeInteger(s.serial) && Number.isSafeInteger(s.round);
    n.serial = s.serial;
    n.round = s.round;
    if (s.snapshot) n.synced = true;

    if (s.phase === 'waiting') {
      if (Date.now() >= n.expires) {
        gcLeave();
        gcShow();
        gcLabel('対戦の待ち時間が終了しました。もう一度申し込めます。');
        return;
      }

      gcLabel('対戦相手を待っています… 部屋コードを共有できます');
      return;
    }
    if (s.phase === 'ended') {
      if (n.seat === 1 && s.snapshot) gcApply(s.snapshot);
      gcFinish(s.winner, s.message || '対戦終了');
      return;
    }
    if (s.phase !== 'playing') return;
    if (!n.started) {
      n.started = true;
      mode = 'online';
      $('#mode').value = 'online';
      $('#pose').value = s.options?.stage === 'deck' ? '8' : '0';
      $('#netPanel').hidden = true;
      $('#setup').hidden = true;
      $('#result').hidden = true;
      $('#netLive').hidden = false;
      $('#netLive').textContent = (s.players?.[1 - n.seat] || '相手') + ' と対戦中';
      if (n.seat === 0) startLocal();
      else {
        phase = 'planning';
        started = finished = false;
        show('prepare');
        $('#progress').hidden = true;
        $('#loading').hidden = false;
        $('#loading').textContent = 'ホストのステージ生成を待っています…';
      }
    }
    if (n.seat === 0) {
      if (s.pending && s.pending.id > n.ack) {
        const p = s.pending;
        n.ack = p.id;
        n.flush = true;
        if (phase === 'turn' && side === p.seat) {
          if (p.kind === 'down') startSink(p.i);
          else if (p.kind === 'change') requestChange();
        }
      }
      n.pending = !!s.pending;
    } else {
      n.pending = !!s.pending;
      if (s.snapshot && s.seq !== n.lastSeq) {
        gcApply(s.snapshot);
        n.lastSeq = s.seq;
      }
    }
    refresh();
  }
  function gcApply(s) {
    const n = gcNet;
    if (!n) return;
    const first = !n.built;
    if (first) {
      gcGuestSeed = s.seed;
      stageVariant = s.variant;
      try {
        rebuild(s.n);
      } finally {
        gcGuestSeed = null;
      }
      if (robot.length !== s.bodies.length) {
        gcFinish(-1, 'ステージ同期に失敗しました');
        return;
      }
      n.built = true;
      show('play');
      trackStart();
      $('#loading').hidden = true;
      $('#start').disabled = false;
    }
    const prev = phase,
      prevSide = side;
    phase = s.phase;
    side = s.side;
    used = s.used;
    time = s.time;
    deadline = playClock.performance.now() + s.time * 1000;
    physicsRest = ['turn', 'safe', 'change', 'ended'].includes(phase);
    if (side !== prevSide || phase !== 'turn') selected = -1;
    for (let i = 0; i < robot.length; i++) {
      const r = robot[i],
        a = s.bodies[i];
      if (a[7] && r.deckPost !== undefined && !r.released) releaseDeckRod(posts[r.deckPost], true);
      r.g.visible = !!a[8];
    }
    gcRemoteTargets = s.bodies;
    remotePosts = s.posts;
    for (let i = 0; i < 64; i++) {
      const p = posts[i],
        a = s.posts[i];
      if (!p.gone && a[0] !== 0 && !first) {
        lastPost = p;
        hits++;
        if (!reduced.matches) fx.burst({ x: p.x, y: TOP, z: p.z }, 'down');
      }
      p.gone = a[0] !== 0;
      p.g.visible = a[0] !== 2;
      p.b.position.y = a[1];
      if (first || physicsRest || !p.g.visible) p.g.position.y = a[1];
    }
    if (first || physicsRest || phase === 'ended') {
      gcInterpolate(1);
    }
    if (prev !== phase) {
      if (phase === 'sink') startDownSound();
      else if (prev === 'sink') stopDownSound();
      if (phase === 'safe') banner('SAFE', 0.9);
      if (phase === 'change') banner('CHANGE', 0.95);
      if (phase === 'crash') {
        slow = 1.6;
        banner('CRASH', 2);
      }
      if (first) {
        baseQ = torso.b.quaternion.clone();
        for (const r of robot) r.initialQ = r.b.quaternion.clone();
        banner('START', 0.8);
      }
    }
    refresh();
    viewDirty = true;
  }
  function gcInterpolate(alpha) {
    if (!gcRemoteTargets) return;
    if (remotePosts)
      for (const p of posts) {
        if (p.g.visible && p.gone) p.g.position.y += (remotePosts[p.i][1] - p.g.position.y) * alpha;
      }
    for (let i = 0; i < robot.length; i++) {
      const r = robot[i],
        a = gcRemoteTargets[i];
      if (!a) continue;
      const p = r.b.position,
        q = r.b.quaternion;

      if (alpha >= 1) {
        // Preserve the host sample exactly at rest. Slerp also normalises and
        // can change the last bit even when the interpolation factor is one.
        p.set(a[0], a[1], a[2]);
        q.set(a[3], a[4], a[5], a[6]);
        continue;
      }
      p.x += (a[0] - p.x) * alpha;
      p.y += (a[1] - p.y) * alpha;
      p.z += (a[2] - p.z) * alpha;
      const target = new C.Quaternion(a[3], a[4], a[5], a[6]);
      q.slerp(target, alpha, q);
      q.normalize();
    }
    viewDirty = true;
  }
  function gcMove(kind, i = -1) {
    const n = gcNet;
    if (!n || n.pending || n.action || phase !== 'turn' || side !== n.seat) return;
    n.pending = true;
    n.action = n.hasCounters ? { kind, i, serial: n.serial, round: n.round } : { kind, i };
    refresh();
    if (!gcNetBusy) gcSchedule(0);
  }
  function gcFinish(winner, message) {
    const n = gcNet;
    if (!n || n.finished) return;
    n.finished = true;
    deckGeneration = null;
    introPlan = null;
    $('#start').disabled = false;
    clearTimeout(gcNetTimer);
    fpClose();
    stopDownSound();
    phase = 'ended';
    freezePhysics();
    $('#netPanel').hidden = true;
    $('#loading').hidden = true;
    $('#result').hidden = false;
    $('#winner').textContent = winner === n.seat ? 'YOU WIN!' : winner === 1 - n.seat ? 'YOU LOSE' : '対戦終了';
    $('#reason').textContent = message;
    $('#netLive').hidden = true;
    recap(winner === n.seat);
    refresh();
  }
  function gcLeave() {
    const n = gcNet;
    gcNet = null;
    gcNetGen++;
    gcNetBusy = false;
    clearTimeout(gcNetTimer);
    gcRemoteTargets = null;
    $('#netPanel').hidden = true;
    $('#netLive').hidden = true;
    if (n && !n.finished) void gcRequest('/room', { type: 'leave', code: n.code }, n.token).catch(() => {});
    show('setup');
  }
  function gcStart() {
    if (!['result', 'setup'].includes(document.body.dataset.page)) return;
    audio();
    if (gcNet) gcLeave();
    if ($('#mode').value === 'online') {
      if (phase === 'ended') back();
      gcShow();
    } else startLocal();
  }

  $('#netRandom').onclick = () => gcBegin('random');
  $('#netCreate').onclick = () => gcBegin('create');
  $('#netJoinBtn').onclick = () => gcBegin('join');
  $('#netCancel').onclick = () => {
    gcLeave();
    gcLabel('');
  };
  $('#netCopy').onclick = () => {
    const c = $('#netCode').textContent;
    if (c)
      navigator.clipboard
        ?.writeText(c)
        .then(() => gcLabel('部屋コードをコピーしました'))
        .catch(() => gcLabel(c));
  };
  addEventListener('pagehide', () => {
    const n = gcNet;
    if (n && !n.finished)
      fetch(GC_NET + '/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + n.token },
        body: JSON.stringify({ code: n.code, type: 'leave' }),
        keepalive: true,
      }).catch(() => {});

    clearTimeout(gcNetTimer);
    if (gcNet && !gcNet.finished) gcFinish(-1, '対戦から退出しました');
  });
  addEventListener('pagehide', (e) => {
    if (e.persisted) {
      sound.hold();
      return;
    }
    closed = true;
    warm = null;
    work.port1.close();
    work.port2.close();
    playClock.clearTimeout(watchdog);
    playClock.cancelAnimationFrame(raf);
    observer.disconnect();
    releaseStage();
    venue.destroy();
    renderer.dispose();
    sound.destroy();
  });
  gcInitUpgrade();
  show('setup');
  rebuild(0);
  $('#tools').hidden = false;
  $('#start').disabled = false;
  observer.observe($('#stage'));
  raf = playClock.requestAnimationFrame(render);
}
