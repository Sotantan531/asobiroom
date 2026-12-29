import { $, write } from './ui.js';
import { clamp } from './run.js';
import { dial, plate } from './dials.js';

const ramp = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
let lastPlate = '',
  lastSeconds;
function door(label, start, y, open, red, blur) {
  const panel = $('landing');
  panel.hidden = open >= 1;
  $('play').style.setProperty('--alarm', red);
  if (panel.hidden) return;
  const key = label + ':' + start;
  if (key !== lastPlate) {
    lastPlate = key;
    const graphic = plate(label, start);
    panel.firstElementChild.innerHTML = graphic;
    panel.lastElementChild.innerHTML = graphic.replace(/(id=["']|url\(#|href=["']#)/g, '$1copy-');
  }
  // Only paint the part of the handrail that the opaque leaves cover.
  // Through the gap we keep the actual railing of the rendered cabin.
  const truss = $('truss');
  truss.style.setProperty('--opening', open * 52 + '%');
  truss.style.clipPath = `inset(${Math.max(y, 0) * 100}% 0 ${Math.max(-y, 0) * 100}%)`;
  panel.style.setProperty('--gap', open * 52 + '%');
  panel.style.transform = 'translateY(' + y * 100 + '%)';
  panel.style.filter = blur ? 'blur(' + blur.toFixed(1) + 'px)' : '';
}
function clock(f) {
  const s = Math.ceil(f.remaining * 10);
  const whole = Math.floor(s / 10);
  if (lastSeconds !== whole) {
    $('dial').innerHTML = dial(whole);
    lastSeconds = whole;
  }
  write('point', Number.isFinite(s) ? '.' + (s % 10) : '');
}
export function drawLanding(run, f, now) {
  if (f.day) clock(f);
  const { motion, elapsed: t, reduced } = f;
  const count = f.state === 'COUNTDOWN';
  let label = '01',
    y = 0,
    open = 1,
    red = 0,
    blur = 0;
  let start = count;
  if (count && f.day) {
    open = ramp((now - run.at - 1510) / 420);
  } else if (motion === 'rise') {
    const { from, to, quick, depart, enter, stop, open: reveal, duration } = run.move;
    if (!quick && !reduced && t < depart + 0.19) {
      // The departing leaves close over the old clue. The car then
      // clears this landing and exposes the shaft and skyline.
      label = String(from);
      start = f.day && from === 1;
      open = 1 - ramp(t / 0.145);
      y = ramp((t - depart) / 0.19);
      blur = 6 * Math.sin(Math.PI * y);
    } else if (t >= (reduced ? stop : enter)) {
      label = String(to);
      const arrive = quick ? stop - 0.047 : stop;
      const u = ramp((t - enter) / (arrive - enter));
      const age = Math.max(0, t - arrive);
      y = reduced ? 0 : u - 1 + 0.014 * Math.sin(age * 42) * clamp(1 - age / 0.12);
      open = ramp((t - reveal) / (duration - reveal));
      blur = 6 * Math.sin(Math.PI * u);
    }
  } else if (motion === 'fall' && f.day) {
    red = 0.34 * (1 - ramp((t - 0.07) / 0.18)) + 0.16 * (1 - ramp(t / f.duration));
    if (run.move.from === 1) open = 1 - ramp(t / 0.085) + ramp((t - 0.303) / 0.13);
    else if (t < 0.33) {
      label = String(run.move.from);
      open = 1 - ramp(t / 0.11);
      y = ramp((t - 0.18) / 0.146);
      blur = 6 * Math.sin(Math.PI * y);
    } else if (f.duration - t < 0.27) {
      y = ramp((f.duration - t - 0.14) / 0.13);
      open = ramp((t - f.duration + 0.123) / 0.12);
    }
  }
  if (reduced && motion === 'fall') open = 1;
  door(label, start, y, open, red, reduced || $('play').dataset.lite === 'true' ? 0 : blur);
}
