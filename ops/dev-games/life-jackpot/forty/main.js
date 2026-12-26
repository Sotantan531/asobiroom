import { companion } from './moments.js';
import { create, draw, next, finish, STAGES, AGES, PEOPLE } from './engine/index.js';
import { createAudio } from './audio/index.js';
import { createReels } from './reels/index.js';
import { plan, sprite, background, ageTile, personIndex, modeId, grades } from './direction.js';
import { cinema, safe, deltas } from './cinema.js';
import { journal } from './journal.js';
import { timeline, gallery, result, preferences, yen } from './gallery.js';
const $ = (id) => document.getElementById(id);
const room = window.AsobiRoom,
  clock = room.clock,
  now = clock.performance.now;
const test = room.experimental && new URLSearchParams(location.search).get('effects') === '1';
const store = journal(test, toast),
  settings = store.settings,
  audio = createAudio(room),
  stops = Array.from(document.querySelectorAll('.stop'));
const machine = $('machine'),
  setCue = (v) => ($('cue').textContent = v);
let reels,
  show,
  state,
  outcome,
  forecast,
  phase = 'title',
  mask = 0,
  choice = 0,
  auto = false,
  delay,
  timingFrame,
  timingStart,
  multi = 1,
  force = {},
  toastId,
  guard = 0,
  viewing = false,
  pausing = false;
const values = [0, 1, 2];
room.connect({
  active: () => phase !== 'title' && phase !== 'end',
  notice: () => (test ? '演出テスト中。記録は残りません。' : '進行はレバーを引くたびに端末へ保存されます。'),
});
function toast(v) {
  $('toast').hidden = false;
  $('toast').textContent = v;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($('toast').hidden = true), 3500);
}
const loaded = new Set();
function prepare(...names) {
  for (let n of names)
    if (!loaded.has(n)) {
      const img = new Image();
      img.src = './forty/art/' + n + '.webp';
      loaded.add(n);
      img.onerror = () => loaded.delete(n);
    }
}
function boot() {
  if (!reels) {
    reels = createReels($('drums'));
    show = cinema({ audio, reels, clock, settings, speed: () => multi, setCue });
  }
  apply();
}
function apply() {
  audio.set(settings);
  const cls = document.documentElement.classList;
  for (let key of ['calm', 'still', 'dim']) cls.toggle(key, settings.calm || settings[key]);
  reels?.quality(settings.quality);
  reels?.subtle(settings.calm || settings.still);
  $('fast').setAttribute('aria-pressed', settings.fast);
}
function phaseTo(value) {
  clock.clearTimeout(delay);
  clock.cancelAnimationFrame(timingFrame);
  phase = value;
  machine.dataset.phase = value;
  const ready = phase === 'ready' || phase === 'settled';
  $('lever').disabled = !ready;
  $('push').disabled = !ready && phase !== 'spin';
  $('skip').disabled = !['start', 'spin', 'reveal', 'film'].includes(phase);
  $('auto').setAttribute('aria-pressed', auto);
  $('auto').disabled = test || viewing;
  stops.forEach((b, i) => (b.disabled = phase !== 'spin' || !(mask & (1 << i))));
}
function queue(fn, ms) {
  clock.clearTimeout(delay);
  delay = clock.setTimeout(fn, (ms * (settings.fast ? 0.38 : 1)) / multi);
}
function screen(id) {
  for (let key of ['title', 'play', 'ending']) $(key).hidden = key !== id;
  if (id === 'play') {
    boot();
    reels.resume();
  } else reels?.pause();
}
function reset() {
  show?.abort();
  audio.silence();
  auto = false;
  viewing = false;
  mask = 0;
  force = {};
  guard = 0;
  $('options').replaceChildren();
  $('timing').hidden = true;
}
function top() {
  reset();
  screen('title');
  phaseTo('title');
  const s = store.restore();
  $('resume').hidden = !s || test;
  if (s) $('resume').textContent = 'つづきから ・ ' + (s.history.at(-1)?.age || 0) + '歳';
  audio.music('title');
}
function stopAll(p = forecast, instant = true) {
  mask = 0;
  audio.reels(0);
  p.symbols.forEach((id, i) => reels.stop(i, id, instant));
}
function light(c) {
  machine.style.setProperty('--beam', c);
  reels.light(c);
}
function stage(h, person = h.person, scene = background(h)) {
  sprite($('scene'), 'bg', scene);
  sprite($('hero'), 'hero', ageTile(h.age));
  $('guest').hidden = !PEOPLE[person];
  const other = companion(h, person);
  if (other || PEOPLE[person]) {
    $('guest').hidden = false;
    sprite($('guest'), ...(other || ['people', personIndex(person)]));
  }
  $('age').innerHTML = '<strong>' + h.age + '</strong>歳';
  $('stage').textContent = 'STAGE ' + String(h.stage).padStart(2, '0') + '　' + STAGES[h.stage - 1];
}
function rail() {
  const t = state.stats;
  $('stat').textContent = '幸福度 ' + t.幸福度 + '　' + (state.job ? '年収 ' + yen(t.年収) : '努力 ' + t.努力);
  $('mode').textContent = state.mode
    ? state.mode + ' ×' + state.left
    : '第 ' + Math.min(20, state.history.length + (phase === 'settled' ? 0 : 1)) + ' 章 / 20';
  if (state.mode) machine.dataset.mode = modeId(state.mode);
  else delete machine.dataset.mode;
}
function music() {
  const a = state.history.at(-1)?.age || 0;
  audio.music(state.mode ? 'mode' + modeId(state.mode) : a < 12 ? 'child' : a < 22 ? 'youth' : 'adult');
}
function fresh() {
  reset();
  audio.unlock();
  audio.se('begin');
  screen('play');
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  state = { ...create(seed), runId: Date.now() + '-' + seed };
  if (!save()) return;
  stopAll({ symbols: ['red7', 'life', 'red7'] });
  ready();
}
function save() {
  if (store.checkpoint(state)) return true;
  top();
  toast('別のタブで進行しました。つづきから再開してください。');
  return false;
}
function resume() {
  const s = store.restore();
  if (!s) return top();
  reset();
  audio.unlock();
  screen('play');
  state = s;
  if (!s.history.length) {
    stopAll({ symbols: ['red7', 'life', 'red7'] });
    return ready();
  }
  forecast = plan(s);
  settle();
}
function timing() {
  const t = ((now() - timingStart) / 1700) % 1;
  return 1 - Math.abs(t * 2 - 1);
}
function ready() {
  const n = next(state);
  if (!n) return film();
  choice = 0;
  phaseTo(n.choices.length ? 'choice' : 'ready');
  light('#5adfff');
  music();
  stage(n, n.age === 0 ? 'parents' : '', n.age === 0 ? 0 : background({ ...n, mode: state.mode, job: state.job }));
  rail();
  $('streak').hidden = true;
  $('caption').innerHTML =
    '<b>' +
    safe(n.title) +
    '</b>' +
    (n.timing
      ? '光が中央でレバー ' + (settings.assist ? '・ 補助 ON' : '')
      : n.age === 0
        ? '最初のレバーで、生まれた街と家族が決まる。'
        : safe(state.job || state.dream || '未来を回そう'));
  setCue(n.choices.length ? '運命の分かれ道 ・ ひとつ選ぼう' : 'レバーを押して回転');
  if (n.choices.length) {
    $('options').innerHTML =
      '<strong>' +
      n.age +
      '歳　' +
      safe(n.title) +
      '</strong>' +
      n.choices
        .map(
          (c, i) =>
            '<button data-option="' +
            i +
            '">' +
            (i + 1) +
            '　' +
            safe(c.label) +
            '<small>' +
            safe(c.hint) +
            '</small></button>',
        )
        .join('');
  }
  if (n.timing) {
    timingStart = now();
    $('timing').hidden = false;
    const tick = () => {
      $('timing').firstElementChild.style.left = 98 * timing() + '%';
      timingFrame = clock.requestAnimationFrame(tick);
    };
    tick();
  }
  if (n.age >= 11) prepare('story');
  prepare('people', 'hero', 'cut' + (n.age < 19 ? 0 : 1), 'bg' + Math.floor(background(n) / 9));
  schedule();
}
function pick(i) {
  if (phase !== 'choice' || !next(state).choices[i]) return;
  audio.se('select');
  choice = i;
  $('options').replaceChildren();
  phaseTo('ready');
  $('caption').innerHTML = '<b>' + safe(next(state).choices[i].label) + '</b>決めた道へ、レバーを押そう。';
  setCue('レバーを押して回転');
  schedule();
}
function lever() {
  if (clock.paused) return;
  if (now() < guard) {
    if (auto) queue(lever, 300);
    return;
  }
  if (phase === 'settled') {
    if (viewing) return top();
    ready();
    if (phase !== 'ready' || next(state).timing) return;
  }
  if (phase !== 'ready') return;
  const n = next(state),
    timed = n.timing && (settings.assist || auto || Math.abs(timing() - 0.5) <= 0.12);
  if (timed) audio.se('perfect');
  $('timing').hidden = true;
  // Commit once, before any animation. All stops and skips use this snapshot.
  state = draw(state, choice, timed, force);
  if (!save()) return;
  forecast = plan(state, force);
  start();
}
function start() {
  phaseTo('start');
  const p = forecast,
    h = p.h;
  if (h.promotion) prepare('cut2');
  const guest = p.cue.includes('guide')
    ? 'guide'
    : p.cue.some((v) => ['future', 'walk', 'ghost'].includes(v))
      ? 'future'
      : h.person;
  stage(h, guest, p.scene);
  light(h.revival ? '#95dbff' : p.light);
  $('options').replaceChildren();
  $('timing').hidden = true;
  $('caption').innerHTML =
    '<b>' +
    safe(h.title) +
    '</b>' +
    safe(p.cue.includes('talk') ? h.quote || '風が変わった。' : h.choice || '運命を回せ！');
  $('streak').hidden = p.grade === 0 || !!h.revival;
  $('streak').textContent = p.grade > 3 ? '勝負の時' : grades[p.grade];
  $('lever').classList.add('pulled');
  clock.setTimeout(() => $('lever').classList.remove('pulled'), 245);
  prepare('bg' + Math.floor(p.scene / 9), 'cut' + Math.floor(Math.min(p.cut, 23) / 8));
  if (p.h.freeze || p.seal >= 0) prepare('cut2');
  setCue('回転中 ・ スキップできます');
  if (!p.h.freeze && !p.cue.includes('quiet')) {
    audio.se('lever');
    audio.music('draw');
  }
  if (!test && !viewing && settings.skip) {
    stopAll();
    return settle();
  }
  show.start(state, p, () => {
    if (h.freeze >= 7 || p.fin[1] === 'all') {
      stopAll(p, false);
      audio.se('stopAll');
      return reveal();
    }
    mask = 7;
    phaseTo('spin');
    machine.dataset.omen = p.cue.slice(2).join(' ');
    setCue('好きな順に停止　・　PUSH で一括停止');
    schedule();
  });
}
function stop(i) {
  if (clock.paused || phase !== 'spin' || !(mask & (1 << i))) return;
  mask &= ~(1 << i);
  const p = forecast;
  reels.stop(i, p.h.promotion && p.grade >= 5 ? (p.grade === 6 ? 'gold7' : 'red7') : p.symbols[i]);
  audio.se(p.cue.includes('heavy') ? 'stopSpecial' : 'stop' + i);
  audio.reels(mask);
  stops[i].disabled = true;
  if (!mask) return reveal();
  schedule();
}
function push() {
  if (phase === 'spin') {
    audio.se('push');
    stopAll(forecast, false);
    reveal();
  } else lever();
}
function reveal() {
  phaseTo('reveal');
  setCue('演出中 ・ スキップできます');
  audio.reels(0);
  delete machine.dataset.omen;
  show.reveal(state, forecast, settle, force);
}
function settle() {
  show.abort();
  stopAll();
  phaseTo('settled');
  if (viewing) return top();
  const p = forecast,
    h = p.h;
  stage(h);
  rail();
  light(p.light);
  music();
  $('streak').hidden = !h.skill && !h.phase && !h.revival;
  $('streak').textContent = h.revival ? '復活成功' : h.skill ? '獲得 ・ ' + h.skill : h.mode + ' ' + h.phase;
  $('caption').innerHTML =
    '<b>' +
    safe(h.promotion || h.revival || h.title) +
    '</b>' +
    safe(h.text) +
    '<em>' +
    safe(deltas(h).slice(0, 3).join('　')) +
    '</em>';
  setCue(
    next(state)
      ? next(state).choices.length
        ? 'レバーで進路選択へ'
        : 'レバーで次へ　・　' + next(state).age + '歳'
      : 'PUSH で40歳の結末へ',
  );
  if (!h.success) audio.se('fail');
  else {
    audio.se(h.level >= 3 ? 'match' : 'small');
    audio.scene(h);
  }
  guard = now() + 245;
  if (test) auto = false;
  force = {};
  if (state.history.length > 15) prepare('suits', 'bg2');
  schedule();
}
function skip() {
  if (phase === 'film') {
    show.abort();
    return ending();
  }
  if (['start', 'spin', 'reveal'].includes(phase)) {
    show.abort();
    audio.silence();
    audio.se('skip');
    settle();
  }
}
function schedule() {
  clock.clearTimeout(delay);
  if (!auto) return;
  if (phase === 'choice') queue(() => pick(0), settings.skip ? 370 : 3100);
  if (phase === 'ready') queue(lever, settings.skip ? 270 : 1060);
  if (phase === 'spin') queue(() => stop(values.find((i) => mask & (1 << i))), mask === 7 ? 940 : 650);
  if (phase === 'settled') queue(lever, settings.skip ? 850 : 3700);
}
function film(rank) {
  auto = false;
  screen('play');
  phaseTo('film');
  outcome = finish(state);
  if (test && rank) outcome.rank = rank;
  setCue('40年の回想 ・ スキップできます');
  if (!test && !viewing && settings.skip) return ending();
  show.final(state, outcome, ending);
}
function ending() {
  if (!test && !viewing && !state.complete) {
    state = { ...state, complete: true };
    if (!save()) return;
    store.record(state);
  }
  viewing = false;
  phaseTo('end');
  screen('ending');
  result($('ending'), state, outcome);
  audio.music(['GOD', 'LEGEND', '？？？'].includes(outcome.rank) ? 'top' : 'final');
  $('retry').onclick = fresh;
  $('again').onclick = () => {
    viewing = true;
    film();
  };
  $('toTop').onclick = top;
}
function replay(row) {
  closePanel();
  reset();
  viewing = true;
  screen('play');
  state = row;
  forecast = plan(state);
  show.start(state, forecast, () => {
    stopAll();
    show.reveal(state, forecast, top);
  });
  phaseTo('reveal');
  setCue('図鑑で再生中 ・ スキップで戻る');
}
function closePanel() {
  if ($('overlay').hidden) return;
  $('overlay').hidden = true;
  $('content').replaceChildren();
  if (pausing) room.resume();
  pausing = false;
}
function openPanel(id) {
  const el = $('content');
  if ($('overlay').hidden) {
    pausing = !clock.paused;
    if (pausing) room.pause();
  }
  $('overlay').hidden = false;
  el.replaceChildren();
  $('overlay').firstElementChild.scrollTop = 0;
  $('heading').textContent = {
    book: '人生図鑑',
    settings: '設定',
    status: 'これまでの人生',
    help: '遊び方',
    share: '人生をシェア',
    replace: '新しい人生',
  }[id];
  if (id === 'book')
    gallery(el, store.book, replay, (s) => {
      openPanel('status');
      const r = finish(s);
      el.innerHTML = '<h3>' + safe(r.job + ' ・ ' + r.rank) + '</h3>' + safe(r.catchphrase) + timeline(s);
    });
  if (id === 'status') el.innerHTML = state ? timeline(state) : '';
  if (id === 'help')
    el.innerHTML = window.AsobiGuides[room.game][1].map((t, i) => '<p>' + (i + 1) + '　' + safe(t) + '</p>').join('');
  if (id === 'settings') {
    preferences(el, settings, () => {
      apply();
      store.saveSettings();
    });
    $('home').hidden = phase === 'title' || test;
    $('home').onclick = () => {
      closePanel();
      top();
    };
  }
  if (id === 'replace') {
    el.innerHTML =
      '<p>途中の人生を終了して、0歳から始めます。図鑑と完走記録は残ります。</p><button id="replace">新しく始める</button>';
    $('replace').onclick = () => {
      closePanel();
      fresh();
    };
  }
  if (id === 'share') {
    el.textContent = '画像を準備しています…';
    import('./share.js')
      .then(({ mountShare }) => {
        if ($('heading').textContent === '人生をシェア') mountShare(el, state, outcome);
      })
      .catch(() => toast('画像を読み込めませんでした。もう一度お試しください。'));
  }
}
$('begin').onclick = () => (!test && store.restore() ? openPanel('replace') : fresh());
$('resume').onclick = resume;
$('back').onclick = closePanel;
$('auto').onclick = () => {
  auto = !auto;
  $('auto').setAttribute('aria-pressed', auto);
  schedule();
};
$('fast').onclick = () => {
  settings.fast = !settings.fast;
  apply();
  store.saveSettings();
  schedule();
};
$('skip').onclick = skip;
$('lever').onclick = lever;
$('push').onclick = push;
stops.forEach((b, i) => (b.onclick = () => stop(i)));
let drag;
$('lever').onpointerdown = (e) => {
  drag = e.clientY;
  $('lever').setPointerCapture(e.pointerId);
};
$('lever').onpointermove = (e) => {
  if (drag != null && e.clientY > drag + 22) {
    drag = null;
    lever();
  }
};
$('lever').onpointerup = $('lever').onpointercancel = () => (drag = null);
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b?.dataset.panel) openPanel(b.dataset.panel);
  if (b?.dataset.option) pick(+b.dataset.option);
  if (e.target === $('overlay')) closePanel();
});
document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.target.closest('button')) {
      audio.unlock();
      if (!['lever', 'push'].includes(e.target.id) && !e.target.closest('.stop')) audio.se('button');
    }
  },
  true,
);
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (!$('overlay').hidden) {
    if (e.code === 'Escape') closePanel();
    return;
  }
  if (clock.paused || phase === 'end') return;
  if (phase === 'title') {
    if (e.code === 'Space') {
      e.preventDefault();
      $('begin').click();
    }
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    push();
  } else if (/^[123]$/.test(e.key)) phase === 'choice' ? pick(+e.key - 1) : stop(+e.key - 1);
  else if (e.code === 'KeyA') $('auto').click();
  else if (e.code === 'KeyS') skip();
});
document.addEventListener('asobi:menuclose', () => {
  if (!$('overlay').hidden) {
    room.pause();
    return;
  }
  if (document.activeElement?.localName === 'asobi-controls' && !$('play').hidden)
    $('auto').focus({ preventScroll: true });
});
document.addEventListener('asobi:pause', () => reels?.pause());
document.addEventListener('asobi:resume', () => {
  if (!$('play').hidden) reels?.resume();
});
let hiddenPause = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenPause = !clock.paused;
    if (hiddenPause) room.pause();
  } else if (hiddenPause) {
    room.resume();
    hiddenPause = false;
  }
});
window.addEventListener('pagehide', () => audio.silence());
window.addEventListener('pageshow', (e) => {
  if (e.persisted) phase === 'title' ? audio.music('title') : music();
});
window.addEventListener('storage', (e) => {
  if (!test && e.key === 'asobiroom.life-jackpot.forty.v1.run' && phase === 'title') top();
});
apply();
top();
export const lab = test
  ? {
      audio,
      last: () => state,
      speed: (v) => (multi = v),
      busy: () => ['start', 'spin', 'reveal', 'film'].includes(phase),
      close() {
        closePanel();
        top();
      },
      start(base, f) {
        reset();
        screen('play');
        force = f;
        state = draw(base, 0, false, f);
        forecast = plan(state, force);
        auto = true;
        rail();
        start();
      },
      result(s, rank) {
        reset();
        screen('play');
        state = s;
        film(rank);
      },
    }
  : null;
