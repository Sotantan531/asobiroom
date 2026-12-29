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
  $('truss').style.opacity = (1 - open) * clamp(1 - Math.abs(y) * 1.75);
  panel.style.setProperty('--gap', open * 52 + '%');
  panel.style.transform = 'translateY(' + y * 100 + '%)';
  panel.style.filter = blur ? 'blur(' + blur.toFixed(1) + 'px)' : '';
}
export function drawDay(run, f, now) {
  const s = Math.ceil(f.remaining * 10);
  const whole = Math.floor(s / 10);
  if (lastSeconds !== whole) {
    $('dial').innerHTML = dial(whole);
    lastSeconds = whole;
  }
  write('point', Number.isFinite(s) ? '.' + (s % 10) : '');
  const { motion, elapsed: t, reduced } = f;
  const count = f.state === 'COUNTDOWN';
  let label = '01',
    y = 0,
    open = 1,
    red = 0,
    blur = 0;
  if (count) {
    open = ramp((now - run.at - 1510) / 420);
  } else if (motion === 'rise') {
    // Let the intervening beam clear the car before the next landing comes into view.
    label = String(run.move.to).padStart(2, '0');
    if (t > 0.355) {
      const u = ramp((t - 0.355) / 0.218);
      y = u - 1 + 0.014 * Math.sin(Math.max(0, t - 0.573) * 42) * clamp(1 - (t - 0.573) / 0.12);
      open = ramp((t - 0.623) / 0.164);
      blur = 5 * Math.sin(Math.PI * u);
    }
  } else if (motion === 'fall') {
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
  if (reduced && !count) open = 1;
  door(label, count, y, open, red, reduced || $('play').dataset.lite==='true' ? 0 : blur);
}
