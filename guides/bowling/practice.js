import { practice } from './throws.js?v=practice1';

const el = id => document.getElementById(id);
const lab = el('spareLab');
const aim = el('spareAim');
const replay = el('spareReplay');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const paths = practice.paths;
const markers = [];
const ball = el('spareBall');
let shot, movingPins, frame = null, step = 0;
const stops = [5, 10, 16, 22, 25];

function svg(parent, tag, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

for (const { angle } of practice.stages[0].shots) {
  const mark = document.createElement('i');
  if (angle === 0) mark.className = 'zero';
  el('spareMarks').append(mark);
}

for (const [i, [x, y]] of practice.spots.entries()) {
  svg(el('spareSpots'), 'circle', { cx: x, cy: y, r: 35, fill: '#bc854d', stroke: '#80572e', 'stroke-width': 4 });
  const marker = svg(el('sparePins'), 'g', {});
  const r = practice.pinRadius;
  svg(marker, 'circle', { cy: 12, r: r + 6, fill: '#241705', opacity: .26 });
  svg(marker, 'circle', { r: r + 8, fill: '#fffcf5', stroke: '#551822', 'stroke-width': 5 });
  svg(marker, 'circle', { r, fill: 'url(#enamel)', stroke: '#d7212c', 'stroke-width': 11 });
  svg(marker, 'text', {
    'text-anchor': 'middle', 'font-size': 73, 'font-weight': 900, 'fill': '#12243d', y: 26,
  }).textContent = i + 1;
  const badge = svg(marker, 'g', { class: 'spare-check', transform: 'translate(54 47)' });
  svg(badge, 'circle', { r: 35, fill: '#006552', stroke: '#fff', 'stroke-width': 6 });
  svg(badge, 'path', { d: 'M-15 0L-4 11L16 -12', fill: 'none', stroke: '#fff', 'stroke-width': 9 });
  markers.push(marker);
}

function feedback(pins, { angle, fallen, via }) {
  const corner = pins.at(-1);
  const split = pins.length > 1;
  const front = pins[0];
  const side = corner === 10 ? 1 : -1;
  const towards = side > 0 ? '右' : '左';
  const back = side > 0 ? '左' : '右';
  const offset = angle * side;
  const result = el('spareResult');
  const success = pins.every(id => id in fallen);
  result.parentElement.classList.toggle('spare-made', success);

  if (success) {
    result.textContent = split ? '2本とも倒れた！' : corner + '番をカバー！';
    if (!split) return '同じ角度のままで「' + (side > 0 ? '3・10番' : '2・7番') + '」を選ぶと、どちらが残るでしょう？';
    if (via) return '飛んだ' + front + '番が' + corner + '番に当たりました。次は' + towards + 'へ2目盛り。球で直接2本を倒せます。';
    return '球が' + front + '番の' + towards + '側をかすめて' + corner + '番へ。' + back + 'に2目盛り戻すと、ピン同士が当たります。';
  }
  if (corner in fallen) {
    result.textContent = front + '番が残った';
    return '球が手前の' + front + '番の外を通っています。' + back + 'へ1目盛りずつ戻してみましょう。';
  }
  if (front in fallen) {
    result.textContent = corner + '番が残った';
    if (angle === 0) return '中央からでは球が' + front + '番の端に触れるだけ。' + towards + 'に1目盛り動かすと、ピンが横に飛びます。';
    return front + '番のほぼ正面です。左右どちらかに1目盛りずらすと、どう変わるでしょう？';
  }
  if (Math.abs(angle) >= 1.75) {
    result.textContent = (angle > 0 ? '右' : '左') + 'のガターへ';
    return '球がレーンの端から落ちました。中央へ戻し、' + towards + '奥の' + corner + '番を狙いましょう。';
  }
  if (split) {
    result.textContent = '2本とも残った';
    return '手前の' + front + '番へ球を寄せましょう。中央から' + towards + 'へ1目盛りで' + corner + '番にも届きます。';
  }
  result.textContent = corner + '番の' + back + 'を通過';
  if (offset === 0.75) return 'あと少し。方向を「' + towards + '」へ1目盛り動かして、球筋を比べてみましょう。';
  return corner + '番は' + towards + '奥です。方向を「' + towards + '」へ0.25°ずつ動かしてください。';
}

// The world is projected from directly above. Between recorded physics ticks,
// interpolate the measured centres instead of assuming the ball keeps its heading.
function place(node, trace, tick) {
  const end = trace.findIndex(([t]) => t >= tick);
  let [, x, y] = trace[end < 0 ? trace.length - 1 : end];
  if (end > 0) {
    const [t, a, b] = trace[end - 1];
    const fraction = (tick - t) / (trace[end][0] - t);
    x = a + (x - a) * fraction;
    y = b + (y - b) * fraction;
  }
  node.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
}

function draw(tick) {
  place(ball, paths[shot.ball], tick);
  for (const [id, path] of movingPins) place(markers[id - 1], paths[path], tick);
}

function stop() {
  lab.classList.remove('spare-moving');
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  step = 0;
  draw(stops[step]);
  replay.textContent = reduce.matches ? 'コマ送り 1/5' : 'スロー再生';
}

function play() {
  if (frame !== null) return stop();
  if (reduce.matches) {
    step = (step + 1) % stops.length;
    lab.classList.toggle('spare-moving', step !== 0);
    draw(stops[step]);
    replay.textContent = 'コマ送り ' + (step + 1) + '/' + stops.length;
    return;
  }
  replay.textContent = '最初に戻す';
  lab.classList.add('spare-moving');
  const start = performance.now();
  function animate(now) {
    const tick = (now - start) * practice.ticks / 5000; // One fifth of game speed.
    if (tick >= practice.duration) return stop();
    draw(tick);
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}

const points = path => paths[path].map(([, x, y]) => x + ',' + y).join(' ');
function update() {
  const stage = practice.stages[lab.querySelector('input:checked').value];
  shot = stage.shots.find(s => s.angle === aim.valueAsNumber);
  movingPins = Object.entries(shot.fallen);
  const degrees = (shot.angle > 0 ? '+' : '') + shot.angle.toFixed(2) + '°';
  el('spareDegrees').textContent = degrees;
  el('spareLeft').disabled = shot === stage.shots[0];
  el('spareRight').disabled = shot === stage.shots.at(-1);
  aim.setAttribute('aria-valuetext', shot.angle === 0 ? '中央 0度' : (shot.angle > 0 ? '右' : '左') + Math.abs(shot.angle) + '度');
  el('spareTrack').setAttribute('points', points(shot.ball));
  const front = stage.pins[0];
  const tracePin = stage.pins.length > 1 && front in shot.fallen;
  el('sparePinTrack').setAttribute('points', tracePin ? points(shot.fallen[front]) : '');
  el('spareLegend').hidden = !tracePin;
  el('spareLegend').textContent = front + '番';
  markers.forEach((marker, i) => {
    marker.classList.toggle('spare-hit', (i + 1) in shot.fallen);
    marker.style.display = stage.pins.includes(i + 1) ? '' : 'none';
    marker.setAttribute('transform', 'translate(' + practice.spots[i].join(' ') + ')');
  });
  el('spareHint').textContent = feedback(stage.pins, shot);
  el('spareDeck').setAttribute('aria-label', stage.pins.join('番と') + '番の配置。方向' + degrees + '。' + el('spareResult').textContent);
  stop();
}

lab.addEventListener('input', update);
el('spareLeft').addEventListener('click', () => { aim.stepDown(); update(); });
el('spareRight').addEventListener('click', () => { aim.stepUp(); update(); });
replay.addEventListener('click', play);
reduce.addEventListener?.('change', stop);
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('pageshow', update);
update();
el('spareFallback').hidden = true;
lab.hidden = false;
