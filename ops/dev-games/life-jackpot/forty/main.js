import { pace, stopsAt, suspense } from './pace.js';
import { bank } from './reels/growth.js';
import { abilities, totals, percentages } from './engine/growth.js';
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
  action = $('action'),
  actionText = action.querySelector('b');
const machine = $('machine'),
  setCue = (v) => ($('cue').textContent = v);
let wheels,
  reels,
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
const values = [0, 1, 2, 3, 4, 5];
const lights = [...document.querySelectorAll('.power')];
let charge = null,
  chargingFrame,
  locked = false,
  bonusPress;
function bars(n) {
  for (const strip of lights) [...strip.children].forEach((el, i) => el.classList.toggle('lit', i < n));
}
function impact(fn) {
  bonusPress = fn;
  if (fn) machine.dataset.impact = '1';
  else delete machine.dataset.impact;
  if (phase === 'reveal') {
    actionText.textContent = fn ? 'PUSH' : '演出中';
    action.disabled = !fn;
    if (fn) setCue('ボタンで一撃！');
    else setCue('演出中 ・ スキップできます');
  }
}
function beginCharge(id) {
  if (phase !== 'spin' || locked || charge || clock.paused) return;
  clock.clearTimeout(delay);
  charge = { id, start: now(), level: 0 };
  action.classList.add('pressed');
  const go = () => {
    if (!charge) return;
    const n = Math.min(6, Math.floor((now() - charge.start) / 210));
    if (n !== charge.level) {
      charge.level = n;
      machine.dataset.charge = n;
      wheels.charge(n);
      bars(n);
      actionText.textContent = n === 6 ? '解放！' : '離して停止';
      setCue(n === 6 ? 'MAX　・　指を離そう！' : 'チャージ中　・　' + n + ' / 6');
      audio.se('charge' + n);
    }
    if (n < 6) chargingFrame = clock.requestAnimationFrame(go);
  };
  go();
}
function endCharge(id, release = true) {
  if (!charge || charge.id !== id) return;
  const full = charge.level === 6;
  clock.cancelAnimationFrame(chargingFrame);
  charge = null;
  action.classList.remove('pressed');
  delete machine.dataset.charge;
  wheels.charge(0);
  if (phase !== 'spin') return;
  if (release && !clock.paused) cascade(full);
  else {
    actionText.textContent = '止める';
    bars(0);
    setCue('タップで停止　・　長押しでチャージ');
    schedule();
  }
}
function activate() {
  if (clock.paused) return;
  if (bonusPress) return bonusPress();
  if (phase === 'spin') cascade();
  else advance();
}
let sequence = [],
  sweep = [],
  touched = new Set(),
  order = [],
  gesture;
const board = $('bank');
function symbols() {
  wheels.hide();
  $('drums').hidden = false;
  [...$('fever').children].forEach((i) => i.classList.remove('on'));
  $('fever').classList.remove('lit');
}
function six(rolling = false) {
  $('drums').hidden = true;
  wheels.show(state, rolling, rolling && forecast.cue.includes('back'));
}
let counter;
function clearStops() {
  if (charge) endCharge(charge.id, false);
  locked = false;
  delete machine.dataset.release;
  wheels?.clearFx();
  bars(0);
  board.querySelector('.last-roll')?.classList.remove('last-roll', 'cold-stop');
  clock.cancelAnimationFrame(counter);
  for (const id of sequence) clock.clearTimeout(id);
  sequence = [];
  sweep = [];
  touched.clear();
}
function after(ms, fn) {
  sequence.push(clock.setTimeout(fn, (ms * (settings.fast ? 0.42 : 1)) / multi));
}
room.connect({
  active: () => phase !== 'title' && phase !== 'end',
  notice: () => (test ? '演出テスト中。記録は残りません。' : '回すたびに進行が端末へ保存されます。'),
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
    show = cinema({ audio, reels, clock, settings, speed: () => multi, setCue, impact });
    wheels = bank(board, clock, settings, audio, () => multi, show.spark);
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
  action.disabled = !(ready || phase === 'spin');
  actionText.textContent =
    {
      ready: '回す',
      start: '回転中',
      spin: '止める',
      collect: '成長！',
      choice: '進路選択',
      settled: state?.history.length === 20 ? '結果を見る' : '次へ',
      reveal: '演出中',
      film: '回想中',
    }[phase] || '回す';
  $('skip').disabled = !['start', 'spin', 'collect', 'reveal', 'film'].includes(phase);
  $('auto').setAttribute('aria-pressed', auto);
  $('auto').disabled = test || viewing;
  updateStops();
}
function updateStops() {
  [...board.children].forEach(
    (b, i) =>
      (b.disabled = phase === 'spin' ? locked || !(mask & (1 << i)) : !['ready', 'settled', 'choice'].includes(phase)),
  );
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
  clearStops();
  gesture = null;
  wheels?.hide();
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
function rail(current, nextChapter) {
  const t = current.stats;
  $('stat').textContent = current.job ? '年収 ' + yen(t.年収) : '幸福度 ' + t.幸福度;
  $('mode').textContent = current.mode
    ? current.mode + ' ×' + current.left
    : '第 ' + Math.min(20, current.history.length + (nextChapter ? 1 : 0)) + ' 章 / 20';
  if (current.mode) machine.dataset.mode = modeId(current.mode);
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
  six();
  phaseTo(n.choices.length ? 'choice' : 'ready');
  light('#5adfff');
  music();
  stage(n, n.age === 0 ? 'parents' : '', n.age === 0 ? 0 : background({ ...n, mode: state.mode, job: state.job }));
  rail(state, true);
  $('streak').hidden = true;
  $('caption').innerHTML =
    '<b>' +
    safe(n.title) +
    '</b>' +
    (n.timing
      ? '光が中央で「回す」 ' + (settings.assist ? '・ 補助 ON' : '')
      : n.age === 0
        ? '6つの能力と生まれる家庭が決まる。'
        : safe(state.job || state.dream || '未来を回そう'));
  setCue(n.choices.length ? '運命の分かれ道 ・ ひとつ選ぼう' : 'ボタンを押して回転');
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
  $('caption').innerHTML = '<b>' + safe(next(state).choices[i].label) + '</b>ボタンを押して、決めた道へ。';
  setCue('ボタンを押して回転');
  schedule();
}
function advance() {
  if (clock.paused) return;
  if (now() < guard) {
    if (auto) queue(advance, 300);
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
  clearStops();
  phaseTo('start');
  const p = forecast,
    h = p.h;
  const special = h.freeze || p.fin[1] === 'all';
  if (special) symbols();
  else six(true);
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

  prepare('bg' + Math.floor(p.scene / 9), 'cut' + Math.floor(Math.min(p.cut, 23) / 8));
  if (p.h.freeze || p.seal >= 0) prepare('cut2');
  setCue('回転中 ・ スキップできます');
  if (!p.h.freeze && !p.cue.includes('quiet')) {
    audio.se('ignite');
    audio.music('draw');
  }
  if (!test && !viewing && settings.skip) {
    stopAll();
    return settle();
  }
  show.start(
    state,
    p,
    () => {
      if (h.freeze >= 7 || p.fin[1] === 'all') {
        stopAll(p, false);
        audio.se('stopAll');
        return reveal();
      }
      if (special) {
        stopAll();
        if (!p.cue.includes('quiet')) audio.reels(7);
        six(true);
      }
      mask = 63;
      order = values.slice().sort((a, b) => h.gains[a] - h.gains[b]);
      phaseTo('spin');
      machine.dataset.omen = p.cue.slice(2).join(' ');
      if (h.fever) {
        audio.se('fever');
        $('caption').innerHTML =
          '<b>FEVER' + (h.fever > 1 ? ' ×' + h.fever : '') + '</b>6つのリールが大きく成長するチャンス！';
        light('#ffbc5f');
      } else
        $('caption').innerHTML =
          '<b>' + safe(h.title) + '</b>注目能力　' + abilities[h.focus] + ' ・ ＋10以上のチャンス';
      setCue('タップで停止　・　長押しでチャージ');
      for (const i of sweep) stop(i);
      sweep = [];
      if (phase === 'spin') schedule();
    },
    special ? null : wheels,
  );
}
function stop(i, scheduled = false) {
  if ((locked && !scheduled) || charge) return;
  if (clock.paused || phase !== 'spin' || !(mask & (1 << i))) return;
  mask &= ~(1 << i);
  board.children[i].classList.remove('last-roll', 'cold-stop');
  wheels.brake(i);
  audio.reels((mask | (mask >> 3)) & 7);
  updateStops();
  const n = 6 - values.filter((k) => mask & (1 << k)).length;
  bars(n);
  if (mask) {
    setCue('停止　' + n + ' / 6' + (locked ? '' : '　・　ボタンで残りを停止'));
    schedule();
    return;
  }
  phaseTo('collect');
  const h = forecast.h;
  const sum = h.gains.reduce((a, b) => a + b, 0);
  const max = Math.max(...h.gains);
  const special = scheduled && h.gains[i] >= 15 && !settings.calm && !settings.still && !settings.dim;
  setCue(special ? '最後のひとつ　・　' + abilities[i] : '6つの能力を集計中');
  if (special)
    after(260, () => setCue(abilities[i] + '　＋' + h.gains[i] + (h.gains[i] === 20 ? '　限界突破！' : '　大成長！')));
  after(special ? 1690 : 520, () => {
    wheels.complete();
    audio.se(max >= 15 ? 'jackpot' : 'collect');
    if (max >= 15) show.spark('foil', '#ffcd5a', 850);
    $('caption').innerHTML =
      '<b class="growth-number">能力合計　＋<span>' +
      sum +
      '</span></b>' +
      abilities[h.gains.indexOf(max)] +
      ' ＋' +
      max +
      (max === 20 ? '　限界突破！' : max >= 15 ? '　大成長！' : max >= 10 ? '　好調！' : '　成長！');
    if (!settings.calm && !settings.fast) {
      const el = $('caption').querySelector('span'),
        start = now();
      const tick = () => {
        const t = Math.min(1, ((now() - start) * multi) / 350);
        el.textContent = Math.round(sum * (1 - (1 - t) ** 2));
        if (t < 1) counter = clock.requestAnimationFrame(tick);
      };
      tick();
    }
    setCue(h.fever ? 'FEVER　・　能力上乗せ' : '6つの能力が成長！');
  });
  after(max >= 15 ? pace.jackpot : pace.hit, reveal);
}
function cascade(full = false) {
  if (phase !== 'spin' || locked || !mask || charge || clock.paused) return;
  locked = true;
  clock.clearTimeout(delay);
  action.disabled = true;
  actionText.textContent = full ? '解放！' : '停止中';
  updateStops();
  const rest = order.filter((i) => mask & (1 << i)),
    last = rest.at(-1),
    best = forecast.h.gains[last];
  const lead = full ? pace.release : 0;
  audio.se(full ? 'unleash' : 'switch');
  if (full) {
    machine.dataset.release = 1;
    show.spark('ring', '#79ecff', 680, action);
    setCue('チャージ解放！');
  }
  for (const [j, i] of rest.entries()) {
    const final = j > 0 && i === last;
    const at = lead + stopsAt[j];
    if (final) {
      after(at - 230, () => {
        actionText.textContent = 'ラスト';
        board.children[i].classList.add('last-roll');
        board.children[i].classList.toggle('cold-stop', best < 10);
        wheels.slow(i);
        audio.reels(0);
        audio.music('');
        audio.se(best >= 15 ? 'vacuum' : 'lastPulse');
        setCue('最後のひとつ　・　' + abilities[i]);
      });
    }
    after(at + (final ? suspense(best) : 0), () => stop(i, true));
  }
}
function reveal() {
  clearStops();
  if (forecast.h.promotion || forecast.seal >= 0 || force.symbol) {
    symbols();
    forecast.symbols.forEach((v, i) =>
      reels.stop(i, forecast.h.promotion && forecast.grade >= 5 ? (forecast.grade === 6 ? 'gold7' : 'red7') : v, true),
    );
  }
  phaseTo('reveal');
  setCue('演出中 ・ スキップできます');
  audio.reels(0);
  delete machine.dataset.omen;
  show.reveal(state, forecast, settle, force);
}
function settle() {
  clearStops();
  show.abort();
  stopAll();
  six();
  phaseTo('settled');
  if (viewing) return top();
  const p = forecast,
    h = p.h;
  stage(h);
  rail(state, false);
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
    '出来事　' +
    safe(deltas(h).slice(0, 2).join('　')) +
    '</em>';
  setCue(
    next(state) ? (next(state).choices.length ? '次は進路選択' : '次は ' + next(state).age + '歳') : '40歳の結末へ',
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
  if (['start', 'spin', 'collect', 'reveal'].includes(phase)) {
    show.abort();
    audio.silence();
    audio.se('skip');
    settle();
  }
}
function schedule() {
  clock.clearTimeout(delay);
  if (!auto) return;
  if (phase === 'choice') queue(() => pick(0), settings.skip ? 370 : pace.choice);
  if (phase === 'ready') queue(advance, settings.skip ? 270 : pace.ready);
  if (phase === 'spin' && !locked && !charge) queue(() => cascade(), pace.spin);
  if (phase === 'settled') queue(advance, settings.skip ? 850 : pace.read);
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
  symbols();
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
    ability: '能力リール',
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
action.onclick = activate;
action.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || phase !== 'spin') return;
  action.setPointerCapture(e.pointerId);
  beginCharge(e.pointerId);
};
action.onpointerup = (e) => endCharge(e.pointerId);
action.onpointercancel = action.onlostpointercapture = (e) => endCharge(e.pointerId, false);
action.oncontextmenu = (e) => e.preventDefault();
window.addEventListener('blur', () => {
  if (charge) endCharge(charge.id, false);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') endCharge('key');
});
function wheelInfo(i) {
  if (!['choice', 'settled', 'ready'].includes(phase)) return;
  const info = [
    '魅力や知名度を試される場面',
    '勉強や研究、アイデアを試される場面',
    'スポーツや努力が問われる場面',
    '出会いや会話、人脈が鍵になる場面',
    '仕事や信用、収入に関わる場面',
    '精神力や運が試される場面',
  ];
  openPanel('ability');
  const line = (name, a) =>
    '<div class="record">' + name + '<small>＋10以上　' + a[0] + '％　／　＋15以上　' + a[1] + '％</small></div>';
  $('content').innerHTML =
    '<h3>' +
    abilities[i] +
    '　累計 ' +
    totals(state)[i] +
    '</h3><p>' +
    info[i] +
    'で成功率に影響。' +
    (i === 5 ? 'ほかのすべての抽選でも幸運を後押しする。' : i === 4 ? '19歳以降は年収に応じて貯蓄にも加算。' : '') +
    '</p><h3>成長の確率</h3>' +
    line('通常', percentages()) +
    line('注目能力', percentages(true)) +
    line('FEVER', percentages(false, true)) +
    line('FEVER ＋ 注目能力', percentages(true, true));
}
function trace(i) {
  if (i == null || touched.has(i)) return;
  touched.add(i);
  if (phase === 'start') sweep.push(i);
  else stop(i);
}
function tracePoint(x, y) {
  const el = document.elementFromPoint(x, y)?.closest('.ability');
  if (el) trace(+el.dataset.wheel);
}
function beginDrag(e) {
  if (!e.isPrimary || e.button !== 0 || clock.paused) return;
  if (locked || charge || !['start', 'spin'].includes(phase)) return;
  gesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
  touched.clear();
  e.currentTarget.setPointerCapture(e.pointerId);
  tracePoint(e.clientX, e.clientY);
}
function slide(e) {
  if (!gesture || e.pointerId !== gesture.id || clock.paused) return;
  const g = gesture;
  if (!['start', 'spin'].includes(phase)) return;
  const n = Math.ceil(Math.hypot(e.clientX - g.x, e.clientY - g.y) / 12);
  for (let j = 1; j <= n; j++) tracePoint(g.x + ((e.clientX - g.x) * j) / n, g.y + ((e.clientY - g.y) * j) / n);
  g.x = e.clientX;
  g.y = e.clientY;
}
board.onpointerdown = beginDrag;
board.onpointermove = slide;
board.onlostpointercapture =
  board.onpointercancel =
  board.onpointerup =
    () => {
      gesture = null;
    };
board.addEventListener('click', (e) => {
  const target = e.target.closest('.ability');
  if (!target) return;
  const i = +target.dataset.wheel;
  if (phase === 'spin') stop(i);
  else if (phase !== 'start') wheelInfo(i);
});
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
      if (!e.target.closest('#action,.ability')) audio.se('button');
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
    if (phase === 'spin') beginCharge('key');
    else activate();
  } else if (/^[1-6]$/.test(e.key)) phase === 'choice' ? pick(+e.key - 1) : stop(+e.key - 1);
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
document.addEventListener('asobi:pause', () => {
  if (charge) endCharge(charge.id, false);
  reels?.pause();
});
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
      busy: () => ['start', 'spin', 'collect', 'reveal', 'film'].includes(phase),
      close() {
        closePanel();
        top();
      },
      start(base, f, manual = false) {
        reset();
        screen('play');
        force = f;
        state = draw(base, 0, false, f);
        forecast = plan(state, force);
        auto = !manual;
        rail(base, true);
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
