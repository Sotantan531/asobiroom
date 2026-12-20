import { $, put, reveal, item, common, clock, room, sound, memory, reduced } from '../arcade/hall.js';
import { nameplate } from './art.js';
import { reachName } from './display.js';
import { transport } from './transport.js';
import { studio } from './studio.js';
import { controls } from './controls.js';
import { cascade } from './cascade.js';
import { theater } from './theater.js';
import { groove } from './groove.js';
import { leftToStart } from './layout.js';
const book = memory('asobiroom.medal-pusher.stats.v1');
const previous = book.load();
const saved = {
  best: Number.isSafeInteger(previous?.best) && previous.best > 0 ? previous.best : 0,
  sound: previous?.sound !== false,
};
const persist = () => book.save(saved);
const audio = sound(groove, saved, persist),
  angles = [0, 0],
  views = ['正面', '斜め', '真上'];
const fx = cascade({ fx: $('fx'), stage: $('stage'), target: $('score'), toast: $('toast'), reduced, audio });
let state = 'menu',
  board = null,
  view = 0,
  picture = null,
  loaded = false,
  job = 0,
  disposed = false,
  destination = 'menu',
  hot = false,
  high = saved.best,
  lost = false;
const active = () => state === 'play';
const sim = transport({ clock, ready, onError: failed, onEvent: (event, f) => fx.receive(event, f, board) });
const pad = controls({
  angles,
  sim,
  audio,
  active,
  board: () => board,
  shineAim: (i) => {
    fx.aim[i] = picture.time + 1.65;
  },
});
function enter(next) {
  state = next;
  $('game').dataset.mode = next;
  for (const id of ['menu', 'play', 'results', 'error']) reveal(id, next === id);
  theater($('room'), next === 'menu');
}
function failed() {
  if (disposed || state === 'error') return;
  loaded = false;
  pad.release();
  sim.stop();
  if (job) clock.cancelAnimationFrame(job);
  job = 0;
  audio.scene('intro');
  audio.silence();
  fx.clear();
  enter('error');
  put('reason', '通信環境とブラウザの3D表示（WebGL 2）をご確認ください。');
  $('reload').focus({ preventScroll: true });
}
function render(force = false) {
  if (!board || !picture || lost || disposed || state === 'error') return;
  const t = picture.time;
  board.render(picture, state === 'menu' ? -1 : view, angles, fx.shine, fx.bonus, fx.kick(t), force);
  if (active()) fx.draw(t, board, angles);
}
function resize() {
  if (disposed) return;
  theater($('room'), state === 'menu');
  board?.resize();
  fx.resize();
  render(true);
}
function wait(t) {
  return Math.floor(t / 60) + '分' + String(Math.floor(t) % 60).padStart(2, '0') + '秒';
}
function status({ info: m, slot: s, full }) {
  if (!m.left) return '補充で手持ちを300枚に戻せます';
  if (full) return '台がいっぱいです　落下を待とう';
  if (s.wheel)
    return (
      (s.wheel.type === 'satellite' ? 'サテライト抽選' : 'ジャックポット抽選') +
      (s.waiting ? '　次のボール × ' + s.waiting : '')
    );
  if (s.reach) return reachName(s.style) + '！' + (s.queued ? '　保留 ' + s.queued : '');
  if (s.active) return 'スロット回転中' + (s.queued ? '　保留 ' + s.queued : '');
  if (m.waiting) return '盤面に払い出し中　残り ' + m.waiting + ' 枚';
  if (s.waiting) return 'ボール抽選待ち　× ' + s.waiting;
  if (s.queued) return 'スロット保留　× ' + s.queued;
  if (!m.used) return '角度を決めて投入　長押しで連続';
  const tips = [
    '赤い穴に入るとスロットが回る',
    '手前に落とそう　金は5枚分',
    'ボールを落として抽選に挑もう',
    'レールの先もドラッグできます',
  ];
  return tips[Math.floor(m.time / 6) % tips.length];
}
function update(frame) {
  const info = frame.info;
  for (const key of ['score', 'left', 'ballCount']) {
    if ($(key).textContent !== String(info[key])) put(key, info[key]);
  }
  if (info.score > saved.best) saved.best = info.score;
  const refill = $('refill');
  const stocked = info.left >= leftToStart;
  if (refill.disabled !== stocked) refill.disabled = stocked;
  refill.classList.toggle('request', !info.left);
  pad.light(frame);
  const next = status(frame);
  if ($('status').textContent !== next) put('status', next);
  const nextHot = !!(frame.slot.wheel || frame.slot.reach || info.time < fx.bonus);
  if (hot !== nextHot) {
    hot = nextHot;
    audio.scene('play', hot);
  }
}
function loop(now = clock.performance.now()) {
  job = 0;
  if (!active() || disposed || lost) return;
  board.budget(now);
  picture = sim.advance();
  update(picture.frame);
  render();
  if (active()) job = clock.requestAnimationFrame(loop);
}
function begin() {
  if (!loaded || !board || !picture || disposed || lost || active()) return;
  enter('play');
  board.resize();
  fx.resize();
  audio.scene('play', hot);
  sim.start();
  update(picture.frame);
  render(true);
  if (!job) job = clock.requestAnimationFrame(loop);
}
function ready(frame) {
  if (disposed || state === 'error') return;
  picture = { frame, alpha: 1, time: 0 };
  if (!board) return;
  loaded = true;
  if (destination === 'play') {
    begin();
    return;
  }
  enter('menu');
  put('start', 'スタート');
  $('start').disabled = false;
  put('best', saved.best);
  reveal('bestRow', saved.best > 0);
  put('loadMessage', '300枚スタート　・　時間制限なし');
  resize();
}
function finish() {
  if (!active()) return;
  if (job) clock.cancelAnimationFrame(job);
  job = 0;
  pad.release();
  sim.stop();
  fx.clear();
  audio.scene('intro');
  audio.silence();
  audio.effect('results');
  const m = picture.frame.info;
  const values = [
    ['投入', m.used + '枚'],
    ['最大連続', m.chain + '枚'],
    ['ボール', m.ballCount + '個'],
    ['スロット', m.spins + '回'],
    ['盤面へ', m.paid + '枚'],
    ['大当たり', m.jackpots + '回'],
    ['補充', m.refills + '回'],
    ['時間', wait(m.time)],
  ];
  put('title', m.score > high ? '自己ベスト更新！' : 'プレイ成績');
  high = saved.best;
  put('tally', m.score);
  put('breakdown', '銀 ' + m.normal + ' 枚　＋　金 ' + m.special + ' 枚 × 5');
  $('details').replaceChildren(
    ...values.map(([key, value]) => {
      const cell = item('div');
      cell.append(item('dt', key), item('dd', value));
      return cell;
    }),
  );
  const s = picture.frame.slot;
  const pending = s.active || s.queued || s.wheel || s.waiting;
  put(
    'remark',
    m.waiting
      ? '盤面への払い出しが残り ' + m.waiting + ' 枚あります'
      : pending
        ? 'この台で続けると抽選を再開します'
        : 'これまでの最高回収　' + saved.best + ' 枚',
  );
  put('saveInfo', persist() ? '' : 'この環境では最高記録を保存できません');
  enter('results');
  $('results').scrollTop = 0;
  $('resume').focus({ preventScroll: true });
}
function reset(next) {
  if (!loaded || state !== 'results') return;
  destination = next;
  view = 0;
  put('angle', views[view]);
  pad.reset();
  hot = false;
  high = saved.best;
  picture = null;
  loaded = false;
  fx.clear();
  audio.silence();
  enter('menu');
  $('start').disabled = true;
  put('start', '準備中…');
  put('loadMessage', '台を準備しています');
  put('best', saved.best);
  reveal('bestRow', saved.best > 0);
  if (next === 'play') {
    audio.unlock();
    audio.effect('start');
  }
  sim.reset();
}
$('start').onclick = () => {
  if (state !== 'menu' || !loaded) return;
  audio.unlock();
  audio.effect('start');
  begin();
};
$('view').onclick = () => {
  if (!active() || clock.paused) return;
  view = (view + 1) % 3;
  audio.effect('view');
  put('angle', views[view]);
};
$('refill').onclick = () => {
  if (active() && !clock.paused) sim.input('fill');
};
$('finish').onclick = finish;
$('resume').onclick = () => {
  if (state === 'results' && loaded) {
    audio.unlock();
    begin();
  }
};
$('retry').onclick = () => reset('play');
$('quit').onclick = () => reset('menu');
$('reload').onclick = () => location.reload();
common({
  active,
  release: pad.release,
  notice: () => {
    const m = picture?.frame.info;
    return m ? '回収 ' + m.score + ' 枚　手持ち ' + m.left + ' 枚' : '左右からメダルを投入';
  },
});
document.addEventListener('asobi:pause', persist);
window.addEventListener('pagehide', (e) => {
  persist();
  if (e.persisted) return;
  disposed = true;
  if (job) clock.cancelAnimationFrame(job);
  observer.disconnect();
  sim.dispose();
  board?.dispose();
});
$('canvas').addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  lost = true;
  if (active() && !clock.paused) room?.open?.('pause');
});
$('canvas').addEventListener('webglcontextrestored', () => {
  lost = false;
  clock.requestAnimationFrame(() => {
    resize();
    if (active() && !job) loop();
  });
});
const observer = new ResizeObserver(resize);
observer.observe($('game'));
observer.observe($('stage'));
nameplate($('logo').getContext('2d'));
resize();
document.fonts.ready.then(() => nameplate($('logo').getContext('2d')));
sim.init();
import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js')
  .then((T) => {
    if (disposed || state === 'error') return;
    board = studio(T, $('canvas'), $('drawView'), reduced);
    if (picture) ready(picture.frame);
  })
  .catch(failed);
