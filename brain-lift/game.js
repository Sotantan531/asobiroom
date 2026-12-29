import { questions, matches } from './questions.js';
import { createScene } from './scene.js';
import { LiftAudio } from './audio.js';
import { Run, Deck } from './run.js';
import { Entry, permission, canSpeak } from './entry.js';
import { $, button, open, close, read, save } from './ui.js';
import { initMenu, options, prefs, settings } from './menu.js';
import { preload, hud, setup, present, verdict, fit } from './hud.js';
import { summary, question } from './results.js';
import { start } from './records.js';

const audio = new LiftAudio();
const app = window.AsobiRoom;
const now = app.clock.performance.now;
const entry = new Entry(answer, micError);
const recentKey = 'brain-lift.recent.v1',
  seenKey = 'brain-lift.roof.v1';
const recent = read(recentKey, []);
let scene,
  run,
  teams,
  raf,
  paused,
  previousTime,
  generation = 0;
let lastIdle = -Infinity,
  dirty = true;
const idleFrame = {
  state: 'TITLE',
  motion: 'idle',
  floor: 1,
  speed: 0,
  elapsed: 0,
  progress: 0,
  duration: 0,
  roofTime: -1,
};
function home() {
  generation++;
  paused = null;
  close();
  entry.live = false;
  entry.abort();
  entry.field.blur();
  app.resume();
  audio.stop();
  run = null;
  teams = null;
  dirty = true;
  $('home').hidden = false;
  $('play').hidden = true;
  $('app').dataset.state = 'TITLE';
}
function micError() {
  home();
  open(
    '音声認識を使えません',
    '<p>マイクの許可、ブラウザの対応状況と通信を確認してください。4択やかな入力でも遊べます。</p>' +
      button('other', '回答方法を選ぶ', true),
    close,
  );
  $('other').onclick = () => {
    close();
    $('input').click();
  };
}
function begin(match = null, approved = false) {
  const o = options();
  if (o.input === 'voice' && !approved) {
    if (!canSpeak) return micError();
    open(
      '音声回答について',
      '<p>ブラウザの日本語音声認識を使用します。環境によっては端末の外部にあるブラウザ提供元のサーバーへ音声が送信されます。</p><p>このゲームは音声や認識テキストを保存・送信しません。結果を確認して「回答」を押してください。</p>' +
        button('allow', 'マイクを許可して開始', true) +
        button('other', '回答方法を変える'),
      home,
    );
    $('other').onclick = () => {
      home();
      $('input').click();
    };
    $('allow').onclick = async () => {
      $('allow').disabled = true;
      const g = ++generation;
      void audio.init();
      try {
        await permission();
        if (g === generation) begin(match, true);
      } catch {
        if (g === generation) micError();
      }
    };
    return;
  }
  close();
  app.resume();
  audio.stop();
  void audio.init();
  if (o.mode === 'battle') {
    teams = match ?? { scores: [], waiting: o.teams.slice() };
    o.team = teams.waiting.shift();
  }
  run = new Run(o, new Deck(questions, o, recent));
  previousTime = 0;
  paused = null;
  setup(run);
  run.countdown(now());
  dirty = true;
}
function answer(value, stamp) {
  if (!entry.live || paused || !run) return;
  const when = app.clock.stamp(stamp);
  if (run.submit(matches(run.card.q, value, run.opts.input === 'voice'), when)) {
    audio.play('answer');
    entered();
  }
}
function entered() {
  $('app').dataset.state = run.state;
  switch (run.state) {
    case 'QUESTION':
      if (!run.id) {
        start(run);
        audio.play('start');
      }
      recent.push(run.card.q.id);
      if (recent.length > 40) recent.shift();
      save(recentKey, recent);
      present(run, entry);
      audio.play('question');
      break;
    case 'CORRECT':
    case 'WRONG':
      entry.lock();
      verdict(run);
      previousTime = 0;
      audio.play(run.move.motion === 'roof' ? 'final' : run.state === 'CORRECT' ? 'correct' : 'wrong');
      break;
    case 'TIME_UP':
      entry.live = false;
      entry.abort();
      entry.field.blur();
      audio.stop();
      audio.play('end');
      break;
    case 'ROOFTOP':
      entry.field.blur();
      audio.stop();
      audio.play('rooftop');
      $('skip').hidden = !read(seenKey, false);
      save(seenKey, true);
      break;
    case 'REVIEW':
      entry.field.blur();
      audio.pause();
      open(
        run.history.at(-1) ? '正解！' : run.expired ? '時間切れ' : '不正解',
        question(run.card.q) +
          button('next', run.deck.pool.length ? '次の問題' : '結果を見る', true) +
          button('end', '練習を終了'),
        null,
      );
      $('next').onclick = () => {
        close();
        audio.resume();
        run.deal(now());
        entered();
      };
      $('end').onclick = () => {
        close();
        audio.resume();
        run.finish(now());
        entered();
      };
      break;
    case 'RESULT':
      entry.abort();
      entry.live = false;
      entry.field.blur();
      audio.stop();
      $('skip').hidden = true;
      summary(run, teams, (next) => begin(next, true), home);
      break;
  }
}
function movementSounds(m, age) {
  const crossed = (t) => previousTime < t && age >= t;
  if (m.motion === 'fall') {
    if (crossed(0.115)) audio.play('release');
    if (m.from > 1 && crossed(m.stop - 0.13)) audio.play('brake');
    if (crossed(m.stop)) audio.play('impact');
  } else {
    if (crossed(m.depart - 0.024)) audio.play('launch');
    if (crossed(m.stop)) audio.play('chime');
    if (m.motion === 'rise' && !m.quick && crossed(m.open)) audio.play('slide');
  }
  previousTime = age;
}
function draw(f) {
  f.day = prefs.day;
  f.low = prefs.low;
  f.reduced = prefs.reduced;
  scene.draw(f);
  dirty = false;
}
function render() {
  raf = requestAnimationFrame(render);
  if (document.hidden || paused) return;
  const at = now();
  if (!run) {
    if (idleFrame.day !== prefs.day || idleFrame.low !== prefs.low) {
      idleFrame.low=prefs.low;
      idleFrame.day = prefs.day;
      dirty = true;
    }
    if (dirty || (!prefs.day && !prefs.reduced && at - lastIdle >= 32)) {
      draw({ ...idleFrame, time: at / 1000 });
      lastIdle = at;
    }
    return;
  }
  if (['RESULT', 'REVIEW'].includes(run.state) && !dirty) return;
  if (run.move) movementSounds(run.move, (at - run.move.start) / 1000);
  const before = run.state;
  run.tick(at);
  if (run.state !== before) entered();
  if (!run) return;
  $('app').dataset.state = run.state;
  const f = run.frame(at);
  if (run.clearMs && run.state === 'RESULT') f.roofTime = 4.85;
  if (run.move && Math.round(f.floor) !== run.move.last) {
    if (run.move.last != null) audio.play('pass');
    run.move.last = Math.round(f.floor);
  }
  audio.update(f);
  draw(f);
  hud(run, f, at, audio);
  if (run.state === 'QUESTION' && run.opened === null) {
    // Ready only after the DOM and textures are in place. Use a post-layout
    // timestamp so a slow shader compile never spends the player's answer time.
    $('controls').getBoundingClientRect();
    run.arm(now());
    entry.arm();
  }
}
function pause() {
  if (!run || paused || ['REVIEW', 'RESULT', 'TIME_UP'].includes(run.state)) return;
  paused = run.state;
  entry.live = false;
  entry.abort();
  entry.field.blur();
  app.pause();
  audio.pause();
  $('app').dataset.state = 'PAUSED';
  pauseMenu();
}
function pauseMenu() {
  open(
    '一時停止',
    button('resume', '再開', true) +
      button('sound', '設定') +
      (run.limit === Infinity && run.history.length ? button('end', 'ここまでの結果を見る') : '') +
      button('quit', 'タイトルへ戻る'),
    resume,
  );
  $('resume').onclick = resume;
  $('sound').onclick = () => settings(pauseMenu, true);
  $('quit').onclick = home;
  if ($('end'))
    $('end').onclick = () => {
      close();
      paused = null;
      app.resume();
      audio.resume();
      run.finish(now());
      entered();
    };
}
function resume() {
  if (!paused) return;
  close();
  paused = null;
  app.resume();
  audio.resume();
  if (run.state === 'QUESTION' && run.opened !== null) entry.arm();
  dirty = true;
}
$('pause').onclick = pause;
$('skip').onclick = () => {
  if (!paused && run?.state === 'ROOFTOP') {
    run.set('RESULT', now());
    entered();
  }
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.repeat && !$('popup').open && run) {
    e.preventDefault();
    pause();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('pagehide', (e) => {
  if (e.persisted) return pause();
  cancelAnimationFrame(raf);
  entry.abort();
  scene?.dispose();
  audio.dispose();
});
function resize() {
  const vv = window.visualViewport;
  $('app').style.height = (vv?.height || innerHeight) + 'px';
  $('app').style.top = (vv?.offsetTop || 0) + 'px';
  $('app').classList.toggle('compact', !!vv && vv.height < innerHeight * 0.8);
  fit();
  dirty = true;
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
window.visualViewport?.addEventListener('scroll', resize);
$('world').addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  pause();
});
$('world').addEventListener('webglcontextrestored', () => {
  dirty = true;
});
let preference = 'system';
try {
  preference = localStorage.getItem('asobiroom-theme') || 'system';
} catch {}
document.documentElement.dataset.theme =
  preference === 'system'
    ? matchMedia('(prefers-color-scheme:light)').matches
      ? 'light'
      : 'dark'
    : preference;
$('app').dataset.day = String(prefs.day);
resize();
async function load() {
  try {
    [scene] = await Promise.all([
      createScene($('world')),
      preload(questions),
      ...['doors', 'day-title', 'rail'].map((name) => {
        const img = new Image();
        img.src = './art/' + name + '.svg';
        return img.decode();
      }),
      document.fonts.ready,
    ]);
    home();
    render();
    initMenu(() => begin());
  } catch (e) {
    console.error(e);
    open(
      '起動できませんでした',
      '<p>通信とブラウザの描画設定を確認してください。</p>' +
        button('reload', '再読み込み', true) +
        '<a href="/dev/#builds">ゲーム一覧へ</a>',
      null,
    );
    $('reload').onclick = () => location.reload();
  }
}
load();
