import { constellation } from './constellation.js';
import { abilities, totals, rating } from '../engine/growth.js';
import { symbolImage } from './atlas.js';

const jewels = ['diamond', 'book', 'trophy', 'heart', 'cash', 'star'];
const inks = ['#ef327c', '#1675ea', '#0fa46c', '#a73ce1', '#ef720f', '#018ea6'];
const edges = ['#8c123d', '#093698', '#04563d', '#5c1583', '#9d3509', '#094c64'];
const tiles = new Map();
function number(i, v) {
  const code = i * 30 + v;
  if (tiles.has(code)) return tiles.get(code);
  const tile = document.createElement('canvas');
  tile.width = 288;
  tile.height = 148;
  const g = tile.getContext('2d');
  const hot = v >= 10,
    superHit = v >= 15,
    edge = hot ? '#772106' : edges[i];
  const base = superHit ? '#dd1234' : hot ? '#e97700' : inks[i];
  const label = '+' + v;
  g.letterSpacing = '4px';
  g.font = 'italic 1000 135px "Arial Black", "Liberation Sans", sans-serif';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.translate(136, 120);
  g.scale(Math.min(1, 232 / g.measureText(label).width), 1.06);
  const metal = g.createLinearGradient(0, -100, 0, 5);
  const enamel = g.createLinearGradient(0, -100, 0, 5);
  ['#b06622', '#fff6af', '#a65618', '#ffc841', '#fffdce', '#b15204'].forEach((c, j) => metal.addColorStop(j / 5, c));
  [
    [0, '#fff'],
    [0.19, superHit ? '#ff816c' : hot ? '#ffff9e' : base],
    [0.49, base],
    [0.5, edge],
    [0.85, base],
    [1, '#ffdf8e'],
  ].forEach(([k, c]) => enamel.addColorStop(k, c));
  for (const [width, c, y] of [
    [17, '#0e10216b', 8],
    [15, edge, 4],
    [13, hot ? metal : '#fffcdf', 0],
    [6, edge, 0],
  ]) {
    g.lineWidth = width;
    g.strokeStyle = c;
    g.strokeText(label, 0, y);
  }
  g.fillStyle = enamel;
  g.fillText(label, 0, 0);
  tiles.set(code, tile);
  return tile;
}
const faces = [2, 7, 3, 10, 4, 9, 1, 5, 14, 8, 6, 3, 11, 4, 2, 17, 6, 8, 1, 5];
const phase = (q) => faces[((q % 20) + 20) % 20];
export function bank(root, clock, settings, audio, speed, spark) {
  const now = clock.performance.now;
  const slots = abilities.map((label, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ability';
    b.dataset.wheel = i;
    b.style.setProperty('--ink', inks[i]);
    b.style.setProperty('--edge', edges[i]);
    b.innerHTML =
      '<span class="badge"><strong>' +
      label +
      '</strong><i class="tier">F</i><b>0</b></span><span class="glass"><canvas width="288" height="168"></canvas><i></i></span><span class="flare"></span>';
    const glass = b.querySelector('.glass'),
      badge = b.querySelector('.badge');
    const logo = symbolImage(jewels[i]);
    badge.prepend(logo);
    root.append(b);
    const g = glass.firstElementChild.getContext('2d');
    return { b, g, logo, total: badge.lastElementChild, label, i, spin: false, frame: 0 };
  });
  function tally(slot, n) {
    const { rank, index } = rating(n);
    const el = slot.total.previousElementSibling;
    if (el.textContent !== rank || !el.dataset.rank) {
      el.textContent = rank;
      el.dataset.rank = index;
      if (slot.landed) el.classList.add('up');
    }
    slot.total.textContent = n;
  }
  const fx = constellation(root, clock, settings, speed);
  const lamps = document.getElementById('fever');
  let frame = 0,
    run,
    base,
    stops = 0,
    stamp = 0;
  const draw = (slot, q, goal, mark) => {
    const { g, i } = slot;
    g.clearRect(0, 0, 288, 168);
    if (q === null) {
      g.drawImage(slot.logo, 30, 4, 228, 160);
      return;
    }
    const center = Math.round(q);
    for (let k = center - 1; k <= center + 1; k++) {
      const offset = q - k;
      if (Math.abs(offset) > 1.12) continue;
      const a = offset * 1.12;
      const height = 148 * Math.max(0.12, Math.cos(a));
      const y = 84 + Math.sin(a) * 135 - height / 2;
      const source = number(i, k === goal ? mark : phase(k + i * 7));
      if (slot.spin && !slot.braking && !settings.calm) {
        g.globalAlpha = 0.22;
        g.drawImage(source, 0, y - 19, 288, height);
        g.drawImage(source, 0, y + 19, 288, height);
        g.globalAlpha = 0.74;
      }
      g.drawImage(source, 0, y, 288, height);
      g.globalAlpha = 1;
    }
  };
  function stopFrame() {
    clock.cancelAnimationFrame(frame);
    frame = 0;
  }
  function paint(t) {
    let active = false;
    for (const slot of slots) {
      if (!slot.spin) continue;
      const { i, b } = slot,
        v = run.gains[i];
      if (slot.braking) {
        const u = Math.min(1, Math.max(0, (t - slot.since) / slot.duration));
        const end = slot.end;
        const q = settings.calm
          ? end
          : slot.from +
            (end - slot.from) * (1 - (1 - u) ** 3) +
            (settings.still ? 0 : Math.sin(Math.max(0, u - 0.52) * 13) * 0.085 * (1 - u) * 2.1);
        draw(slot, q, end, v);
        if (u >= 0.55 && !slot.landed) {
          slot.landed = true;
          b.dataset.prize = v >= 15 ? 'gem' : v >= 10 ? 'gold' : 'hit';
          b.setAttribute('aria-label', slot.label + ' プラス' + v + ' 合計' + (base[i] + v));
          fx.hit(slot, v);
          b.classList.add('strike');
          audio.se('land' + slot.pitch);
          if (slot.pitch === 5 && v >= 15) audio.se(v === 20 ? 'limitBreak' : 'prismBrake');
          else if (
            slot.pitch > 0 &&
            v >= 10 &&
            slots.some((a) => a.landed && a.pitch === slot.pitch - 1 && run.gains[a.i] >= 10)
          )
            audio.se('goldChain');
          if (slot.pitch === 5 && v >= 10) {
            spark(
              v >= 15 ? 'ring' : 'shard',
              v >= 15 ? '#ffcb4f' : '#fff6b2',
              v >= 15 ? 415 : 360,
              b.querySelector('.glass'),
            );
          }
          if (v >= 15) audio.se('jewel');
          else if (v >= 10) audio.se('glint');
        }
        if (slot.landed) tally(slot, base[i] + Math.round(v * Math.max(0, Math.min(1, (u - 0.55) / 0.4))));
        if (u >= 1) slot.spin = false;
      } else {
        const dt = Math.max(0, t - stamp - 35 * (run.back ? 5 - i : i));
        slot.q = i * 3 + (settings.calm ? 0 : (run.back ? -1 : 1) * dt * (0.011 + i * 0.00039) * Math.min(1, dt / 155));
        if (slot.slowAt != null) {
          const d = Math.max(0, t - slot.slowAt);
          if (v >= 15) {
            // Coast, hold, then wind back. The position is continuous in all
            // three intervals even when several frames are dropped.
            const a = Math.max(0, d * slot.slowRate - 210);
            const pull = 7.8 * (1 - Math.exp(-((a / 505) ** 2)));
            slot.q = slot.slowFrom + (run.back ? -1 : 1) * 0.73 * (1 - Math.exp(-d / 65)) - pull;
            if (a > 0 && !slot.reversed) {
              slot.reversed = true;
              if (!settings.fast && speed() === 1) audio.se('ratchet');
            }
          } else slot.q = slot.slowFrom + (run.back ? -1 : 1) * (d * 0.0028 + 0.92 * (1 - Math.exp(-d / 100)));
        }
        draw(slot, slot.q);
      }
      active ||= slot.spin;
    }
    if (active) frame = clock.requestAnimationFrame(() => paint(now()));
    else frame = 0;
  }
  function lights(h) {
    lamps.classList.toggle('lit', !!h?.fever);
    [...lamps.children].forEach((node, i) => node.classList.toggle('on', h?.letters?.[i] === '1'));
  }
  function show(s, rolling = false, back = false) {
    stopFrame();
    root.hidden = false;
    if (rolling) fx.start();
    else fx.reset();
    root.classList.remove('cascade');
    const h = s.history.at(-1);
    run = h?.gains ? { ...h, back } : null;
    base = totals(s).map((n, i) => n - (run?.gains[i] || 0));
    stops = 0;
    if (rolling) {
      lamps.classList.remove('scanning');
      void lamps.offsetWidth;
      lamps.style.setProperty('--lamp-delay', (settings.fast ? 15 : 46) / speed() + 'ms');
    }
    lamps.classList.toggle('scanning', rolling);
    lights(run);
    stamp = now();
    for (const slot of slots) {
      const { b, i, label } = slot,
        v = run?.gains[i] || 0;
      slot.slowAt = null;
      slot.reversed = false;
      b.classList.remove('strike');
      slot.spin = rolling;
      slot.braking = slot.landed = false;
      slot.q = i * 3;
      b.classList.toggle('focus', run?.focus === i);
      b.classList.toggle('rolling', rolling);
      b.dataset.prize = rolling || !v ? '' : v >= 15 ? 'gem' : v >= 10 ? 'gold' : 'hit';
      slot.total.previousElementSibling.classList.remove('up');
      tally(slot, rolling ? base[i] : base[i] + v);
      b.setAttribute(
        'aria-label',
        label + ' ' + (rolling ? '停止' : (v ? 'プラス' + v + ' ' : '') + '合計' + slot.total.textContent),
      );
      if (!rolling) draw(slot, v ? 0 : null, 0, v);
    }
    if (rolling) paint(stamp);
  }
  function brake(i, delay = 0) {
    const slot = slots[i];
    if (!slot?.spin || slot.braking) return;
    slot.b.classList.remove('rolling');
    slot.braking = true;
    slot.from = slot.q;
    const v = run.gains[i];
    slot.since = now();
    slot.pitch = stops++;
    slot.end = run.back || (slot.slowAt != null && v >= 15) ? Math.floor(slot.q) - 1 : Math.ceil(slot.q) + 1;
    slot.duration = Math.max(
      25,
      (((v >= 15 ? 390 : v >= 10 ? 305 : 222) + delay) * (settings.fast ? 0.53 : 1)) / speed(),
    );
    audio.se('tick' + (i % 3));
  }
  function slow(i) {
    const slot = slots[i];
    if (settings.calm) return;
    slot.slowAt = now();
    slot.slowRate = speed() / (settings.fast ? 0.42 : 1);
    if (run.gains[i] >= 10) fx.lift(slot, run.gains[i]);
    slot.slowFrom = slot.q;
  }
  function hold(held) {
    if (held) stopFrame();
    else if (!frame && !root.hidden) paint(now());
  }
  function reverse() {
    if (!run || root.hidden) return;
    run.back = true;
    stamp = now();
    hold(false);
  }
  function hide() {
    stopFrame();
    fx.reset();
    root.hidden = true;
  }
  function complete() {
    fx.collect();
    root.classList.add('cascade');
  }
  return { show, brake, hide, complete, hold, reverse, slow, charge: fx.charge, clearFx: fx.reset };
}
