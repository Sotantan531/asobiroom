// A visible clock for rehearsal. Use the game's exact arc and strict airborne
// interval, without loading the stage, creating records or consuming an attempt.
import { AIR_MS, APEX_MS, timeText, jumpHeight, evaluate } from '/new-year-jump/rules.js?v=bell1';

const demo = document.querySelector('.jump-demo');
const get = (selector) => demo.querySelector(selector);
const point = get('.jump-point');
const axis = get('svg');
const label = get('.jump-readout span');
const clock = get('.jump-readout b');
const start = get('.jump-start');
const now = get('.jump-now');
const cancel = get('.jump-cancel');
const examples = [...demo.querySelectorAll('.jump-examples button')];
const peak = jumpHeight(APEX_MS / 1000);
const countdown = 3000;
let midnight = null;
let frame = 0;
let last = new URLSearchParams(location.search).get('lesson') === 'apex' ? -180 : -APEX_MS;

function say(title, text) {
  const strong = document.createElement('strong');
  strong.textContent = title;
  get('.jump-output').replaceChildren(strong, document.createTextNode(text));
}

function display(at, isExample) {
  last = at;
  const { ok, height, error, ms } = evaluate(at);
  const range = at >= -AIR_MS && at <= 0;
  // Match the static quadratic from x=44 to x=296, ground y=108, apex y=34.
  const x = range ? 44 - (252 * at) / AIR_MS : at > 0 ? 18 : 322;
  point.setAttribute('transform', 'translate(' + x + ',' + (108 - (74 * height) / peak) + ')');
  const position = ok
    ? error === 0 ? '頂点' : error > 0 ? '上昇中' : '下降中'
    : at === 0 ? '踏み切る瞬間' : at === -AIR_MS ? '着地の瞬間' : at > 0 ? '踏み切り前' : '着地後';
  point.style.visibility = 'visible';
  axis.setAttribute('aria-label', '0時の位置は' + position + '。地面から' + (height * 100).toFixed(1) + 'cm。');
  label.textContent = isExample ? '踏み切りの例' : '今の踏み切り';
  // Use the same rounded error for the displayed milliseconds and correction.
  // At either boundary keep a sub-millisecond success on the airborne side.
  const rounded = Math.sign(error) * ms - APEX_MS;
  clock.textContent = timeText(ok ? Math.min(-1, Math.max(1 - AIR_MS, rounded)) : rounded);
  for (const b of examples) b.setAttribute('aria-pressed', String(isExample && Number(b.value) === at));
  const advice = ms === 0
    ? '0時に頂点！ ずれは1ミリ秒未満。'
    : '次は' + (ms / 1000).toFixed(3) + '秒ほど' + (error > 0 ? '早く' : '遅く') + '押すと頂点です。';
  say((ok ? '成功' : '地面') + ' · ' + position, advice);
}

function controls(running) {
  demo.classList.toggle('counting', running);
  start.hidden = running;
  now.hidden = cancel.hidden = !running;
  for (const b of examples) b.disabled = running;
}

function stop() {
  cancelAnimationFrame(frame);
  midnight = null;
  controls(false);
  start.focus({ preventScroll: true });
}

function reset() {
  if (midnight === null) return;
  stop();
  display(last, examples.some((b) => b.getAttribute('aria-pressed') === 'true'));
}

function update() {
  const offset = performance.now() - midnight;
  if (offset >= 1500) {
    stop();
    label.textContent = '踏み切りなし';
    clock.textContent = timeText(0);
    axis.setAttribute('aria-label', '踏み切りなし。もう一度練習できます。');
    say('時間切れ', '0時より少し前の、59.700秒を狙おう。');
    return;
  }
  clock.textContent = timeText(offset);
  frame = requestAnimationFrame(update);
}

function begin() {
  if (midnight !== null) return;
  controls(true);
  point.style.visibility = 'hidden';
  axis.setAttribute('aria-label', '練習中。まだ跳んでいません。');
  label.textContent = '現在の時刻';
  say('年越しの瞬間を狙おう', '59.700秒で JUMP！');
  start.textContent = 'もう一度練習';
  now.focus({ preventScroll: true });
  // Keep both the clock and the target in view even when a phone is turned sideways.
  const rect = get('.jump-readout').getBoundingClientRect();
  const bottom = now.getBoundingClientRect().bottom;
  if (rect.top < 0 || bottom > innerHeight)
    window.scrollBy({ top: (rect.top + bottom - innerHeight) / 2, behavior: 'instant' });
  midnight = performance.now() + countdown;
  update();
}

function takeOff(event) {
  if (midnight === null) return;
  const time = performance.now();
  const input = event.timeStamp;
  const at = (input > midnight - countdown && input <= time ? input : time) - midnight;
  stop();
  display(at, false);
  if (at > -AIR_MS && at < 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    point.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 170 });
  }
}

// A touch on JUMP replaces it with the start button before the browser
// dispatches the synthetic click. Only start on a fresh press of this button.
let armed = false;
start.onpointerdown = (event) => { armed = event.isPrimary && event.button === 0; };
start.onpointercancel = () => { armed = false; };
start.onclick = (event) => {
  if (armed || event.detail === 0 || !window.PointerEvent) begin();
  armed = false;
};
cancel.onclick = reset;
now.onpointerdown = (e) => {
  if (e.isPrimary && e.button === 0) takeOff(e);
};
now.onclick = (e) => {
  if (e.detail === 0 || !window.PointerEvent) takeOff(e);
};
demo.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') reset();
  else if (event.target === now && (event.code === 'Space' || event.key === 'Enter')) {
    event.preventDefault();
    if (!event.repeat) takeOff(event);
  } else if (event.target === start && event.repeat) event.preventDefault();
});
for (const b of examples) b.onclick = () => display(Number(b.value), true);
document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
window.addEventListener('pagehide', reset);
get('.jump-panel').hidden = get('.jump-readout').hidden = false;
display(last, true);
