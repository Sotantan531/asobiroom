const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import {
  STAGES,
  AIR_MS,
  TIMEOUT_MS,
  jumpHeight,
  evaluate,
  timeText,
  loadProgress,
  register,
  chooseStage,
  groupedTitles,
  allTitles,
} from './rules.js?v=bell1';
import { theatre } from './stage.js?v=bell2';
import { createSound } from './sound.js?v=bell1';
import { celebration } from './celebration.js?v=bell2';
import { SoftwareTheatre } from './software.js?v=bell2';

try {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js').catch(
    () => import('../billiards/vendor/three.module.min.js'),
  );
  const $ = (id) => document.getElementById(id);
  const app = $('app'),
    reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const audio = createSound($('sound'));
  const grandPrix = globalThis.AsobiGrandPrix;
  const data = loadProgress();
  let state = 'menu',
    lastStage = -1,
    stageId = 1,
    startAt = 0,
    zeroAt = 0,
    landed = false;
  let jumped = null,
    endAt = 0,
    result = null;
  let bookOpener,
    frameId = 0,
    dirty = true,
    previous = -Infinity;
  let framing;
  const snow = $('snow'),
    flakes = snow.getContext('2d');
  const drift = Array.from({ length: 120 }, () => [Math.random(), Math.random(), 0.36 + 0.64 * Math.random()]);
  function snowfall(seconds) {
    // Three depth bands of unlit snow. Keep the clock responsive without
    // resubmitting the whole town for a handful of transparent flakes.
    const w = snow.width,
      h = snow.height;
    flakes.clearRect(0, 0, w, h);
    flakes.fillStyle = '#fffbea';
    for (const [x, y, z] of drift) {
      flakes.globalAlpha = 0.24 + z * 0.64;
      flakes.beginPath();
      flakes.arc(
        w * x + Math.sin(seconds * 0.72 + x * 41) * 18 * z,
        h * ((y + 0.117 * seconds * z) % 1),
        z * 1.95,
        0,
        2 * Math.PI,
      );
      flakes.fill();
    }
  }
  let nextSnow = 0,
    resumeTimer;

  const segs = [
      'M5 1H28L32 5 28 9H5L1 5Z',
      'M33 6L37 10V26L33 30 29 26V10Z',
      'M33 32L37 36V52L33 56 29 52V36Z',
      'M5 53H28L32 57 28 61H5L1 57Z',
      'M0 32L4 36V52L0 56 -4 52V36Z',
      'M0 6L4 10V26L0 30 -4 26V10Z',
      'M5 27H28L32 31 28 35H5L1 31Z',
    ],
    patterns = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abfgcd'];
  let digitNodes = [];
  let xx = 4;
  for (const ch of '00:00:00.000') {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('transform', 'translate(' + xx + ' 0)');
    $('digits').append(g);
    if (ch === '0') {
      const paths = segs.map((d) => {
        let p = document.createElementNS(g.namespaceURI, 'path');
        p.setAttribute('d', d);
        p.setAttribute('class', 'seg off');
        g.append(p);
        return p;
      });
      digitNodes.push(paths);
      xx += 46;
    } else {
      for (const y of ch === ':' ? [22, 40] : [56]) {
        let c = document.createElementNS(g.namespaceURI, 'circle');
        c.setAttribute('cx', '4');
        c.setAttribute('cy', y);
        c.setAttribute('r', '3.6');
        c.setAttribute('class', 'seg');
        g.append(c);
      }
      xx += 14;
    }
  }
  $('digits').setAttribute('viewBox', '0 0 ' + (xx + 3) + ' 62');
  let lastClock = '';
  function display(t) {
    const s = timeText(t);
    if (s === lastClock) return;

    $('clock').setAttribute('aria-label', s);
    const digits = s.replace(/[^0-9]/g, ''),
      previous = lastClock.replace(/[^0-9]/g, '');
    for (let i = 0; i < digits.length; i++) {
      if (digits[i] === previous[i]) continue;
      const next = patterns[+digits[i]];
      const old = patterns[+previous[i]] || '';
      for (let j = 0; j < 7; j++) {
        const letter = 'abcdefg'[j],
          lit = next.includes(letter);
        if (lit !== old.includes(letter)) digitNodes[i][j].setAttribute('class', lit ? 'seg on' : 'seg off');
      }
    }
    lastClock = s;
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.05, 180);
  const stage = theatre(T, scene, jumpHeight);
  const effects = celebration(T, scene);
  let renderer;
  function useSoftware() {
    // WebGL and 2D contexts cannot share a canvas. Keep the live scene,
    // audio, input timestamps and progress when switching surfaces.
    const old = $('view'),
      canvas = old.cloneNode(false);
    const next = new SoftwareTheatre(T, canvas, stage, effects);
    renderer?.dispose();
    old.replaceWith(canvas);
    renderer = next;
  }
  function useGPU() {
    const canvas = $('view');
    const options = {
      antialias: !matchMedia('(pointer:coarse)').matches,
      powerPreference: 'high-performance',
    };
    const context = canvas.getContext('webgl2', options);
    if (!context) return useSoftware();
    renderer = new T.WebGLRenderer({ canvas, context, ...options });
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        if (canvas === renderer.domElement) recover();
      },
      { once: true },
    );
  }
  try {
    useGPU();
  } catch {
    useSoftware();
  }
  function recover() {
    useSoftware();
    resize();
  }
  function relight() {
    if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
  }
  const width = () => Math.max(1, app.clientWidth);
  const height = () => Math.max(1, app.clientHeight);
  function frameScene() {
    const w = width(),
      h = height(),
      portrait = w <= h,
      short = !portrait && h <= 555;
    const menu = state === 'menu' || state === 'book',
      end = state === 'end',
      won = end && result.ok;
    let x = short ? 0.346 : 0.5,
      y = short ? 0.594 : portrait ? 0.576 : 0.582;
    let distance = short ? 4.85 : portrait ? 6.73 : 5.82;
    if (menu || end) {
      const midair = menu || won;
      if (portrait) {
        const available = menu
          ? Math.max(0.27, (h - $('controlsAnchor').offsetHeight - $('heroAnchor').offsetHeight - 78) / h)
          : Math.max(0.22, (h - $('resultCard').offsetHeight - 78) / h);
        const tail = (menu ? $('controlsAnchor') : $('resultCard')).offsetTop;
        const head = menu
          ? $('heroAnchor').getBoundingClientRect().bottom
          : $('appHeader').getBoundingClientRect().bottom;
        y = clamp(((tail + head) * 0.5) / h, 0.177, 0.531);
        distance = clamp((midair ? 3.43 : 3.2) / available, 4.85, 13.9);
        x = 0.5;
        if (state === 'book') {
          y = 0.5;
          distance = 6.74;
        }
      } else {
        x = short ? 0.759 : 0.725;
        y = 0.526;
        distance = menu ? 4.46 : 4.97;
      }
    }
    if (state === 'review') {
      x = short ? 0.29 : 0.5;
      y = portrait ? 0.445 : 0.5;
      distance = portrait ? 6.9 : short ? 8.8 : 5.8;
    }
    framing = {
      x,
      y,
      distance,
      azimuth: stageId === 2 ? 0.381 : 0.226,
      focus: menu ? 1.359 : won ? 1.0 + result.height : 1.053,
    };
    camera.aspect = w / h;
    camera.fov = 42;
  }

  function aimCamera(zoom, roll) {
    const f = framing;
    const d = f.distance * (1 - zoom);
    camera.position.set(Math.sin(f.azimuth + roll) * d, f.focus + d * 0.121, Math.cos(f.azimuth + roll) * d);
    camera.lookAt(0, f.focus, 0);
    camera.updateProjectionMatrix();
    // Optical centre shift keeps the actor vertical even near a screen edge.
    camera.projectionMatrix.elements[8] = 1 - 2 * f.x;
    camera.projectionMatrix.elements[9] = 2 * f.y - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function paintScene(zoom, orbit, cheer) {
    if (renderer.isWebGLRenderer) {
      // A lost context takes effect immediately. The event can arrive after
      // our next rAF, in particular on first use of the firework shaders.
      const gl = renderer.getContext();
      if (!gl.isContextLost()) {
        aimCamera(zoom, orbit);
        try {
          renderer.render(scene, camera);
          return;
        } catch (error) {
          if (!gl.isContextLost()) throw error;
        }
      }
      recover();
    }
    aimCamera(0, 0);
    renderer.focus(framing, zoom, cheer);
    renderer.render(scene, camera);
  }
  function resize() {
    const w = width(),
      h = height();
    const scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(3500000 / (w * h)));
    if (renderer.isWebGLRenderer) {
      if (renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale);
      const canvas = renderer.domElement;
      if (canvas.width !== Math.floor(w * scale) || canvas.height !== Math.floor(h * scale))
        renderer.setSize(w, h, false);
    } else renderer.setSize(w, h);
    if (snow.width !== w || snow.height !== h) {
      snow.width = w;
      snow.height = h;
      if (!snow.hidden) snowfall(0);
    }
    frameScene();
    refresh();
  }
  function show(screen) {
    for (const id of ['menu', 'end', 'book', 'review']) $(id).hidden = id !== screen;
    $('menuBtn').hidden = ['menu', 'end', 'book', 'review'].includes(screen);
    snow.hidden = stageId !== 5 || !!screen;
    $('jump').hidden = !!screen || state === 'preparing';
    $('clock').hidden = !!screen || state === 'preparing';
    app.dataset.phase = state;
    if (screen) $(screen).scrollTop = 0;
    if (screen !== 'book') frameScene();
    refresh();
  }

  function best() {
    $('titleCount').textContent =
      data.titles.filter((t) => allTitles.has(t)).length + ' / ' + allTitles.size + ' 種';
    $('stageCount').textContent = data.stages.length + ' / ' + STAGES.length + ' 会場';
    $('best').textContent =
      'BEST ' + (data.best === null ? '―' : (data.best / 1000).toFixed(3) + ' 秒') + '　/　' + data.plays + ' 回';
  }
  function menu() {
    const wasBook = state === 'book';
    state = 'menu';
    audio.stop();
    effects.clear();
    $('flag').textContent = '';
    $('flag').className = '';
    best();
    show('menu');
    relight();
    if (wasBook && bookOpener) bookOpener.focus({ preventScroll: true });
  }
  function start() {
    if (state !== 'menu' && state !== 'end') return;
    state = 'preparing';
    audio.unlock();
    effects.clear();
    $('flag').textContent = '';
    $('flag').className = '';
    $('clock').className = 'clock';
    $('clock').style.opacity = 1;
    $('clock').removeAttribute('aria-hidden');
    $('share').textContent = '結果をコピー';
    $('copyText').textContent = '';
    stageId = lastStage = grandPrix ? grandPrix.seed % STAGES.length : chooseStage(lastStage);
    $('stage').textContent = 'STAGE ' + String(stageId + 1).padStart(2, '0') + ' / ' + STAGES[stageId];
    show('');
    stage.build(stageId);
    relight();
    jumped = null;
    result = null;
    landed = false;
  }
  function beginClock() {
    // Finish the first draw, shader compilation or CPU scenery cache before starting the clock.
    state = 'running';
    app.dataset.phase = state;
    $('clock').hidden = false;
    $('jump').disabled = false;
    $('jump').hidden = false;
    $('jump').focus({ preventScroll: true });
    startAt = playClock.performance.now();
    nextSnow = 0;
    if (!snow.hidden) snowfall(0);
    zeroAt = startAt + 8000 + Math.floor((grandPrix?.daily ? grandPrix.random() : Math.random()) * 4001);
    display(startAt - zeroAt);
    audio.intro();
    window.asobiActivity?.play('new-year-jump');
  }
  function jump(e) {
    if (state !== 'running' || jumped !== null) return;
    const now = playClock.performance.now();
    // Use the browser's monotonic input timestamp even if a draw delayed dispatch.
    const stamp = e && (playClock.stamp?.(e.timeStamp) ?? e.timeStamp);
    const t = stamp > startAt && stamp <= now ? stamp : now;
    if (t - zeroAt >= TIMEOUT_MS) {
      noJump(now);
      refresh();
      return;
    }
    jumped = t - zeroAt;
    result = evaluate(jumped);
    $('jump').disabled = true;
    audio.launch();
    if (result.ok) {
      state = 'airborne';
      app.dataset.phase = state;
    } else fail(now, jumped, 1050, result.side);
    refresh();
  }
  function fail(now, time, duration, flag) {
    state = 'failed';
    app.dataset.phase = state;
    display(time);
    $('clock').classList.add('fail');
    $('clock').style.opacity = 1;
    $('clock').removeAttribute('aria-hidden');
    $('flag').textContent = flag;
    $('jump').disabled = true;
    endAt = now + duration;
    audio.miss();
  }
  function noJump(now) {
    if (state !== 'running') return;
    result = { ...evaluate(TIMEOUT_MS), timeout: true };
    fail(now, TIMEOUT_MS, 1600, 'TIME UP');
  }
  function win(now) {
    state = 'celebrate';
    app.dataset.phase = state;
    display(0);
    $('clock').style.opacity = 1;
    $('clock').removeAttribute('aria-hidden');
    $('flag').className = 'good';
    $('flag').textContent = result.ms === 0 ? 'チート使いました？' : 'HAPPY NEW YEAR!';
    endAt = now + 1650;
    audio.midnight(result.ms <= 49);
    relight();
  }
  function finish() {
    if (state !== 'celebrate' && state !== 'failed') return;
    state = 'end';
    effects.clear();
    $('flag').textContent = '';
    $('watch').hidden = jumped === null;
    if (grandPrix) return grandPrix.finish(result.timeout ? null : result.ms);
    const before = data.titles.length;
    const pb = result.ok && (data.best === null || result.ms < data.best);
    if (result.ok) window.asobiPlayer?.result?.('new-year-jump', { success: 1, precision: 1000 - result.ms });
    register(data, result, stageId, jumped);
    try {
      localStorage.setItem('new-year-jump-v1', JSON.stringify(data));
    } catch {}
    best();
    $('verdict').textContent = result.ok ? '地球にいませんでした。' : '地球にいました。';
    $('title').textContent = result.title;
    $('errorTime').textContent = result.error === null ? '―' : (result.ms / 1000).toFixed(3) + ' 秒';
    $('direction').textContent = result.timeout
      ? '時間切れ（ジャンプなし）'
      : result.error === null
        ? 'ジャンプしませんでした'
        : result.error < 0
          ? '理想のジャンプより早い'
          : result.error > 0
            ? '理想のジャンプより遅い'
            : '頂点一致（表示精度1ms）';
    $('height').textContent = (result.height * 100).toFixed(1) + ' cm';
    $('jumpTimeLabel').textContent = result.timeout ? '強制終了時刻' : 'ジャンプした時刻';
    $('jumpTime').textContent = result.timeout ? timeText(TIMEOUT_MS) : jumped === null ? '―' : timeText(jumped);
    $('resultStage').textContent = STAGES[stageId] + ' / ' + data.plays + ' 回目の年越し';
    if (result.ok && result.ms === 0) $('direction').textContent = '頂点一致（表示精度1ms）';
    $('newTitle').textContent = [
      pb ? '自己ベスト更新' : '',
      data.titles.length > before ? '新しい称号 × ' + (data.titles.length - before) : '',
    ]
      .filter(Boolean)
      .join('　·　');
    const pos = clamp(-jumped / AIR_MS, 0, 1);
    $('mark').setAttribute('cx', String(16 + 288 * pos));
    $('mark').setAttribute('cy', String(58 - 196 * pos * (1 - pos)));
    $('trail').setAttribute('stroke-dasharray', pos * 100 + ' 100');
    window.asobiShare?.mount($('copyText'), 'new-year-jump', [
      result.title, STAGES[stageId], result.error === null ? $('direction').textContent : '誤差 '+$('errorTime').textContent,
    ], { imageOnly:true, best:data.best === null ? '' : data.best+' ms' });
    $('resultCard').classList.toggle('success', result.ok);
    show('end');
    $('retry').focus({ preventScroll: true });
    relight();
  }
  // Replay is evaluated analytically on the original arc. It cannot call
  // finish(), draw a new venue, register another attempt or affect scoring.
  const scrub = $('scrub');
  let filmAt = 0,
    filmStart = 0,
    running = false,
    flashed = false;
  function setRunning(value) {
    running = value;
    filmStart = playClock.performance.now() - filmAt * 4;
    $('runFilm').textContent = running ? '一時停止' : filmAt >= +scrub.max ? 'もう一度' : '再生';
    refresh();
  }
  function closeFilm() {
    if (state !== 'review') return;
    running = false;
    state = 'end';
    effects.clear();
    show('end');
    $('watch').focus({ preventScroll: true });
    relight();
  }
  $('watch').onclick = () => {
    if (jumped === null || state !== 'end') return;
    state = 'review';
    show('review');
    filmAt = reduce.matches ? clamp(-jumped, 0, AIR_MS) : +scrub.min;
    const between = -jumped >= +scrub.min && -jumped <= +scrub.max;
    $('newYearMark').hidden = !between;
    $('goZero').textContent = between ? '年越しの瞬間' : '頂点を見る';
    $('newYearMark').style.left = clamp((-jumped - +scrub.min) / (+scrub.max - +scrub.min), 0, 1) * 100 + '%';
    flashed = false;
    setRunning(!reduce.matches);
    $('runFilm').focus({ preventScroll: true });
  };
  $('closeFilm').onclick = closeFilm;
  $('runFilm').onclick = () => {
    if (!running && filmAt >= +scrub.max) {
      filmAt = +scrub.min;
      flashed = false;
    }
    setRunning(!running);
  };
  $('goZero').onclick = () => {
    filmAt = $('newYearMark').hidden ? AIR_MS / 2 : -jumped;
    setRunning(false);
  };
  scrub.oninput = () => {
    filmAt = +scrub.value;
    setRunning(false);
  };
  function showFrame(now) {
    if (running) {
      filmAt = Math.min(+scrub.max, (now - filmStart) / 4);
      if (filmAt >= +scrub.max) setRunning(false);
    }
    const relative = jumped + filmAt;
    const lift = jumpHeight(filmAt / 1000);
    scrub.value = String(Math.round(filmAt));
    scrub.setAttribute('aria-valuetext', Math.round(filmAt) + 'ミリ秒');
    $('reviewLift').textContent = '高さ ' + (lift * 100).toFixed(1) + ' cm';
    $('reviewClock').textContent = timeText(relative);
    $('reviewMoment').textContent =
      Math.abs(relative) < 0.5
        ? '年越しの瞬間'
        : '年越し' + (relative < 0 ? 'まで ' : 'から ') + (Math.abs(relative) / 1000).toFixed(3) + ' 秒';
    if (result.ok && relative >= 0 && !reduce.matches) {
      effects.burst(relative / 430, stage.ground, stageId, result.ms <= 49);
      if (!flashed && running) {
        audio.page();
        flashed = true;
      }
    } else effects.clear();
    relight();
    return lift;
  }
  globalThis.AsobiRoom?.connect({ active: () => !['menu', 'end', 'book'].includes(state) });
  $('start').onclick = start;
  $('retry').onclick = start;
  $('back').onclick = menu;
  $('menuBtn').onclick = menu;
  $('jump').onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    jump(e);
  };
  $('jump').onclick = (e) => {
    if (e.detail === 0) jump(e);
  };
  addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    if (e.code === 'Escape' && state !== 'menu') {
      if (state === 'review') closeFilm();
      else menu();
      return;
    }
    if (e.code === 'Space' && ['running', 'airborne', 'failed', 'celebrate'].includes(state)) {
      e.preventDefault();
      if (!e.repeat) jump(e);
    } else if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault();
  });
  $('share').onclick = async () => {
    const snapshot = result;
    const text =
      '年越しジャンプ 2027 / ' +
      snapshot.title +
      ' / ' +
      (snapshot.error === null ? 'NO JUMP' : (snapshot.ms / 1000).toFixed(3) + '秒') +
      ' / ' +
      STAGES[stageId] +
      ' #Asobiroom';
    try {
      await navigator.clipboard.writeText(text);
      if (result === snapshot) $('share').textContent = 'コピーしました';
    } catch {
      if (result === snapshot) $('copyText').textContent = text;
    }
  };
  function showBook(kind) {
    state = 'book';
    show('book');
    $('closeBook').focus({ preventScroll: true });
    const isTitle = kind === 'title',
      total = isTitle ? allTitles.size : STAGES.length,
      got = isTitle ? data.titles.filter((t) => allTitles.has(t)).length : data.stages.length;
    $('bookHeading').textContent = isTitle ? '称号図鑑' : 'ステージ図鑑';
    $('bookCount').textContent =
      (isTitle ? '獲得済み ' : '訪問済み ') + got + ' / ' + total + (isTitle ? ' 種' : ' 会場');
    $('bookProgress').max = total;
    $('bookProgress').value = got;
    const list = $('items');
    list.replaceChildren();
    function heading(t) {
      const e = document.createElement('div');
      e.className = 'section-title';
      e.textContent = t;
      list.append(e);
    }
    function row(name, detail, unlocked, yes, no) {
      const e = document.createElement('div');
      e.className = 'item' + (unlocked ? ' got' : '');
      const b = document.createElement('b');
      b.textContent = name;
      const status = document.createElement('span');
      status.textContent = unlocked ? yes : no;
      const small = document.createElement('small');
      small.textContent = detail;
      e.append(b, status, small);
      list.append(e);
    }
    if (isTitle) {
      for (const [label, rows] of groupedTitles()) {
        heading(label);
        for (const [name, detail] of rows) row(name, detail, data.titles.includes(name), '獲得済', '未獲得');
      }
    } else {
      heading('通常ステージ');
      for (let i = 0; i < STAGES.length; i++) {
        if (i === 9) heading('隠しステージ');
        const unlocked = data.stages.includes(i);
        row(
          'STAGE ' + String(i + 1).padStart(2, '0') + ' ｜ ' + (i === 9 && !unlocked ? '？？？' : STAGES[i]),
          i === 9 ? '出現率 1%' : 'ランダム出現',
          unlocked,
          '訪問済',
          '未訪問',
        );
      }
    }
    list.scrollTop = 0;
  }
  for (const kind of ['title', 'stage']) {
    $(kind + 'Book').onclick = (e) => {
      bookOpener = e.currentTarget;
      showBook(kind);
      audio.page();
    };
  }
  $('closeBook').onclick = menu;

  function refresh() {
    dirty = true;
    playClock.clearTimeout(resumeTimer);
    if (!frameId && !document.hidden) frameId = playClock.requestAnimationFrame(animate);
  }
  function animate() {
    const now = playClock.performance.now();
    let paint = dirty,
      h = 0,
      progress = -1,
      breath = 0,
      zoom = 0,
      orbit = 0,
      cheer = false;
    const still = reduce.matches;
    const elapsed = now - zeroAt;
    const age = jumped === null ? 0 : (elapsed - jumped) / 1000;
    if (!snow.hidden && !still && now >= nextSnow) {
      nextSnow = now + 1000 / 30;
      snowfall((now - startAt) / 1000);
    }
    if (state === 'running' || state === 'airborne') {
      const visible = 1 - clamp((now - startAt - 3000) / 1200, 0, 1);
      if (visible > 0) display(elapsed);
      if (visible > 0 || $('clock').style.opacity !== '0') {
        $('clock').style.opacity = String(visible);
        if (!visible) $('clock').setAttribute('aria-hidden', 'true');
      }
      if (state === 'airborne' && elapsed >= 0) win(now);
      else if (elapsed >= TIMEOUT_MS) noJump(now);
    }
    if ((state === 'failed' || state === 'celebrate') && now >= endAt) finish();
    if (state === 'menu' || state === 'book') {
      progress = 0.455;
      h = jumpHeight((progress * AIR_MS) / 1000);
      cheer = true;
      if (state === 'menu') effects.burst(0.408, stage.ground, 0, false);
      else effects.clear();
    } else if (state === 'review') {
      h = showFrame(now);
      progress = filmAt / AIR_MS;
      cheer = result.ok && filmAt >= -jumped;
      paint = true;
      if (!still) orbit = 0.26 * (clamp(progress, 0, 1) - 0.5);
    } else if (state === 'airborne' || state === 'failed') {
      if (jumped !== null) {
        progress = (age * 1000) / AIR_MS;
        h = jumpHeight(age);
        if (!still && progress < 1.42) breath = Math.sin(9 * age) * (1 - progress / 1.42);
        if (!still) effects.jump(age, stage.ground, false);
        if (!landed && progress >= 1) {
          landed = true;
          audio.landing();
        }
        paint ||= progress < 1.45;
        // Always paint one last planted pose even on a slow device.
        if (progress >= 1.45 && previous - zeroAt - jumped < 1.45 * AIR_MS) paint = true;
        if (paint) relight();
        if (!still) zoom = 0.026 * Math.sin(Math.PI * clamp(progress, 0, 1));
      }
    } else if (state === 'celebrate' || (state === 'end' && result?.ok)) {
      progress = -jumped / AIR_MS;
      h = result.height;
      cheer = true;
      if (state === 'celebrate') {
        const seconds = (now - endAt + 1650) / 1000;
        paint ||= !still || previous < endAt - 1650;
        if (!still) {
          effects.burst(seconds, stage.ground, stageId, result.ms <= 49);
          const s = clamp(seconds / 0.67, 0, 1);
          zoom = 0.064 * Math.sin(s * Math.PI) * (0.5 + 0.5 * Math.exp(-s));
          orbit = 0.072 * s * s * (3 - 2 * s);
        }
      }
    }
    if (paint) {
      stage.place(h, progress, breath, cheer);
      effects.shadow(stage.ground, h);
      paintScene(zoom, orbit, cheer);
      previous = now;
      dirty = false;
    }
    if (state === 'preparing') beginClock();
    frameId = 0;
    if (document.hidden || (state === 'review' && !running) || ['menu', 'end', 'book'].includes(state)) return;
    if (state === 'running' && now - startAt >= 4200 && (still || snow.hidden)) {
      // Only the input event, a resize or the existing timeout needs to wake us.
      resumeTimer = playClock.setTimeout(refresh, Math.max(0, zeroAt + TIMEOUT_MS - playClock.performance.now()));
    } else frameId = playClock.requestAnimationFrame(animate);
  }

  function hide() {
    if (state === 'review') setRunning(false);
    if (!playClock.paused && ['preparing', 'running', 'airborne'].includes(state)) menu();
    playClock.clearTimeout(resumeTimer);
    playClock.cancelAnimationFrame(frameId);
    frameId = 0;
    audio.suspend();
  }
  addEventListener('pagehide', hide);
  addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : refresh()));
  addEventListener('resize', resize);
  const observer = new ResizeObserver(resize);
  for (const id of ['app', 'controlsAnchor', 'heroAnchor', 'resultCard']) observer.observe($(id));
  reduce.addEventListener('change', () => {
    effects.clear();
    refresh();
  });
  stage.build(1);
  menu();
  resize();
  $('start').disabled = false;
  $('start').textContent = '年越しスタート';
  grandPrix?.ready(start);
} catch (e) {
  console.error(e);
  document.getElementById('error').hidden = false;
}
