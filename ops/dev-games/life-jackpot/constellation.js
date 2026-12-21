// A single, transient layer in the existing particle pass. No extra
// full-screen canvas, timers, randomness, storage or animation loop.
import { reelGeometry } from './reels.js';
import { colors } from './catalog.js';
import { maxIndex } from './story.js';
import { linear, orb, box, glint, gemStar, bloom, TAU } from './paint.js';

const unit = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => x * x * (3 - 2 * x);
const nowOf = (clock) => clock.performance.now();
const point = (a, b, t, arc) => {
  const u = Math.sin(Math.PI * t) * arc;
  return [a[0] + (b[0] - a[0]) * t + u, a[1] + (b[1] - a[1]) * t - 0.28 * Math.abs(u)];
};
function link(g, a, b, ink, scale, p, arc = 0, tail = 1) {
  const start = Math.max(p - tail, 0);
  const [x, y] = point(a, b, start, arc);
  const [u, v] = point(a, b, p, arc);
  if (Math.hypot(x - u, y - v) < 0.25) return;
  g.beginPath();
  g.moveTo(x, y);
  for (let j = 1; j <= 9; j++) {
    const [px, py] = point(a, b, start + ((p - start) * j) / 9, arc);
    g.lineTo(px, py);
  }
  g.lineCap = 'round';
  g.lineWidth = 7 * scale;
  g.strokeStyle = linear(g, x, y, u, v, ink + '00', ink + '60', ink + 'c0');
  g.stroke();
  g.lineWidth = 2.1 * scale;
  g.strokeStyle = linear(g, x, y, u, v, ink + '22', ink, '#fffde4');
  g.stroke();
  glint(g, u, v, scale * 10);
}
function spark(g, [x, y], ink, k, spin) {
  bloom(g, x, y, k * 26, ink, 0.8);
  orb(g, x, y, 10 * k, '#291657', '#ffec9d', 1.1 * k);
  gemStar(g, x, y, k * 9, '#ffffff', ink, '#f2a545', spin);
  glint(g, x + 4 * k, y - 6 * k, 5.2 * k);
}

export function constellation({ canvas, fx, audio, clock, reduced }) {
  // Sampled only along the player's motion. Bounded, ephemeral input
  // history, completely discarded on pause, resize and the next phase.
  const tail = [];
  let charging = false,
    nodes = [],
    flight = null,
    rect,
    grid,
    k,
    w,
    h;
  function measure() {
    rect = canvas.getBoundingClientRect();
    grid = reelGeometry(rect.width, rect.height);
    w = grid.w;
    h = grid.h;
    k = grid.badgeR / 10;
  }
  const local = (i, x, y) => [
    rect.x + (w + grid.gap) * (i % 3) + x,
    rect.y + (h + grid.split) * Math.floor(i / 3) + y,
  ];
  const source = (i) => local(i, grid.badgeX, grid.badgeY);
  const center = (i) => local(i, w * 0.5, h * 0.5);
  function ink(x, y, fresh = false) {
    if (reduced || flight) return;
    const at = nowOf(clock);
    if (fresh) tail.length = 0;
    const a = tail.at(-1);
    if (a && Math.hypot(x - a.x, y - a.y) < 1.8) return;
    if (!a && !nodes.length) measure();
    if (tail.length === 24) tail.shift();
    tail.push({ x, y, at, col: colors[nodes.at(-1)?.i] || '#ffcd50' });
    fx.layer(paint);
  }
  function ribbon(g, now) {
    while (tail.length && now - tail[0].at > 211) tail.shift();
    const end = tail.at(-1);
    if (!end) return false;
    const age = unit((now - end.at) / 210);
    g.save();
    g.lineCap = 'round';
    for (let i = 1; i < tail.length; i++) {
      const a = tail[i - 1],
        b = tail[i],
        p = (1 - unit((now - a.at) / 211)) * Math.sqrt(i / tail.length);
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (!l || p <= 0) continue;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.strokeStyle = b.col;
      g.globalAlpha = 0.47 * p;
      g.lineWidth = k * (1 + 8 * p);
      g.stroke();
      g.strokeStyle = '#fffbe2';
      g.globalAlpha = 0.86 * p;
      g.lineWidth = k * (0.7 + 2 * p);
      g.stroke();
      if (i % 3 === 0 || l > 30) {
        const j = ((i % 2 ? 1 : -1) * k * (6 + (now - b.at) * 0.039)) / l;
        glint(
          g,
          (a.x + b.x) * 0.5 + (b.y - a.y) * j,
          (a.y + b.y) * 0.5 - (b.x - a.x) * j,
          k * (2.5 + 3 * p),
          b.col,
        );
      }
    }
    g.globalAlpha = 1 - age;
    spark(g, [end.x, end.y], end.col, (0.83 - 0.46 * age) * k, age * 2.3);
    g.restore();
    return true;
  }
  function clear() {
    charging = false;
    tail.length = 0;
    nodes = [];
    flight = null;
    fx.layer(null);
  }
  function press(i) {
    if (!nodes.length && !reduced) measure();
    const now = nowOf(clock);
    // Stagger keys that a single fast swipe crosses in the very same sample.
    const at = Math.max(now, (nodes.at(-1)?.at ?? -Infinity) + 38);
    nodes.push({ i, at, hit: null });
    audio.touch(i, (at - now) / 1000);
    if (!reduced) fx.layer(paint);
  }
  function landed(i) {
    const n = nodes.find((s) => s.i === i);
    if (n) n.hit = nowOf(clock);
  }
  function finish(values, index, skip, fast) {
    const lead = maxIndex(values),
      all = nodes.length === 6;
    if (reduced || skip || fast) {
      clear();
      return false;
    }
    measure();
    const bead = document.getElementById('timeline').children[index];
    if (!bead || !rect.width) return false;
    const r = bead.getBoundingClientRect();
    const target = [r.x + r.width / 2, r.y + r.height / 2];
    const order = all ? nodes.filter((s) => s.i !== lead).map((s) => s.i) : [];
    order.push(lead);
    const length = all ? 380 : 348,
      gap = all ? 47 : 0;
    flight = { at: nowOf(clock), lead, all, target, order, gap, length, index, lit: false };
    if (all) audio.gather(index);
    fx.layer(paint);
    return all;
  }
  function paint(g, time) {
    // Always draw behind the stop numbers, coins and promotion text.
    g.save();
    let moving = ribbon(g, time);
    const delta = flight ? time - flight.at : -1;
    const shine = flight ? 1 - unit(delta / 252) : 1;
    if (shine)
      for (let j = 0; j < nodes.length; j++) {
        const { i, at, hit } = nodes[j],
          age = time - at;
        if (age < 0) {
          moving = true;
          continue;
        }
        const ink = colors[i],
          place = source(i),
          [x, y] = center(i);
        const attack = unit(age / 180);
        const hitProgress = hit === null ? 0 : unit((time - hit) / 420);
        const strength = shine * (1 - (nodes.length === 6 ? 0.3 : 1) * hitProgress);
        if (hit === null || hitProgress < 1) moving = true;
        // Trace a rounded rim, leaving the entire number and gauge legible.
        const a = unit(age / 310);
        if (a < 1) {
          const r = 1 - Math.pow(1 - a, 3);
          g.globalAlpha = shine * (1 - a) * 0.78;
          orb(g, x, y, Math.min(w, h) * (0.05 + 0.48 * r), null, ink, (1 - r) * 6 + 1.6);
        }
        if (hit === null || hitProgress < 1) {
          g.globalAlpha = shine * (1 - hitProgress) * 0.93;
          const inset = 1.65 * k;
          box(
            g,
            x - w * 0.5 + inset,
            y - h * 0.5 + inset,
            w - 2 * inset,
            h - 2 * inset,
            10 * k,
            null,
            ink,
            (4 - attack) * k,
          );
          const radius = 8 * k;
          glint(g, x + (w * 0.5 - inset) * (2 * attack - 1), y + h * 0.5 - inset, radius, '#fffbe6');
        }
        if (j > 0) {
          const from = source(nodes[j - 1].i);
          g.globalAlpha = strength * (0.96 - 0.43 * attack);
          link(g, from, place, ink, k, smooth(unit(age / 106)));
        }
        const pop = 1 + 0.18 * Math.sin(attack * Math.PI) + 0.15 * Math.sin(hitProgress * Math.PI);
        g.globalAlpha = strength;
        spark(g, place, ink, k * pop, -0.3 * (1 - attack));
      }
    if (flight) moving = fly(g, delta);
    g.restore();
    return moving;
  }
  function fly(g, t) {
    const { target, order, lead, all, length, gap } = flight;
    for (let j = 0; j < order.length; j++) {
      const i = order[j],
        p = unit((t - j * gap) / length),
        ink = colors[i];
      if (p <= 0 || p >= 1) continue;
      const a = source(i);
      // Bend into the play area, including when the bead is at the
      // far edge of the timeline on a narrow phone.
      const bend = ((i % 3) - 1 || (i > 2 ? -1 : 1)) * Math.min(99, (i > 2 ? 0.73 : 0.47) * w);
      const arc = Math.max(
        -Math.min(a[0], target[0]) + 0.75 * k * 10,
        Math.min(bend, innerWidth - Math.max(a[0], target[0]) - 10 * k),
      );
      const q = p * p * (1.74 - 0.74 * p);
      g.globalAlpha = unit(p * 13) * 0.96;
      link(g, a, target, ink, k, q, arc, 0.26);
      spark(g, point(a, target, q, arc), ink, k * (0.7 + 0.35 * Math.sin(Math.PI * p)), p * TAU);
    }
    const [x, y] = target;
    const age = t - length - (order.length - 1) * gap;
    if (age < 0) return true;
    if (!flight.lit && age < 240) {
      flight.lit = true;
      audio.star(flight.index, lead, all);
    }
    const p = unit(age / (all ? 690 : 436));
    const ink = colors[lead],
      radius = (all ? 58 : 33) * k;
    const ease = 1 - (1 - p) ** 3;
    g.globalAlpha = (1 - p) ** 2;
    orb(g, x, y, radius * ease, null, '#fff5c7', k * (5 - 3 * ease));
    if (all) orb(g, x, y, radius * ease * 0.69, null, ink, 2 * k);
    for (let j = 0; j < (all ? 18 : 7); j++) {
      const a = j * 2.4,
        r = radius * (1 + (j % 4) * 0.18) * ease;
      glint(g, x + r * Math.cos(a), y + r * Math.sin(a), k * (5 + 2 * (j % 3)), colors[j % 6]);
    }
    g.globalAlpha = unit((1 - p) * 3);
    spark(g, target, ink, k * (all ? 2 : 1.35) * (1 - 0.64 * p + 0.2 * Math.sin(ease * Math.PI)), 0);
    return p < 1;
  }
  window.addEventListener('resize', () => {
    tail.length = 0;
    if (flight || charging) clear();
    else if (nodes.length) measure();
  });
  // The lights leave the chosen ability labels, not the center of the
  // machine. A newly earned prize meets the route light at its actual reel.
  function charge(index, lanes, chosen, header) {
    if (reduced || clock.paused || !lanes.length) return;
    measure();
    if (!rect.width || !rect.height) return;
    charging = true;
    const top = header.getBoundingClientRect();
    const start = top.width
      ? [top.x + top.width * 0.5, top.y + top.height * 0.5]
      : [rect.x + rect.width * 0.5, rect.y];
    const targets = lanes.map((lane, order) => {
      const i = lane.id,
        tag = chosen?.[i];
      const to = local(i, w * 0.5, grid.labelH * 0.52);
      const from = tag ?? start;
      const arc = (i % 3 === 0 ? -1 : 1) * Math.min(72, w * 0.41);
      return { i, lane, to, from, arc, twice: tag && lane.fresh, end: 334 + order * 80, hit: false };
    });
    const first = nowOf(clock);
    fx.layer((c, time) => {
      if (!charging) return false;
      const t = Math.max(0, time - first);
      if (t > targets.at(-1).end + 435) {
        charging = false;
        return false;
      }
      c.save();
      for (const target of targets) {
        const { i, lane, to, from, arc, end, twice } = target;
        const after = t - end;
        if (after < -323 || after > 435) continue;
        const ink = colors[i];
        if (after < 0) {
          const p = smooth(unit(1 + after / 323));
          link(c, from, to, ink, k, p, arc, 0.54);
          spark(c, point(from, to, p, arc), ink, k * (0.7 + 0.44 * p), p * 1.9);
          if (twice) {
            link(c, start, to, '#96ffe3', k, p, -arc, 0.49);
            spark(c, point(start, to, p, -arc), '#89ffcc', k * 0.88, -p * 2);
          }
        } else {
          if (!target.hit) {
            target.hit = true;
            // Skip sounds that would bunch together on a slow frame.
            if (after < 78) audio.charge(index, i, lane.level === 2);
          }
          const u = unit(after / 435),
            fade = (1 - u) ** 2;
          c.save();
          c.translate(...to);
          c.globalAlpha = 0.94 * fade;
          const width = w * 0.48 * (0.52 + 0.48 * Math.min(1, u * 4)),
            height = grid.labelH * 0.53;
          box(c, -width, -height, width * 2, height * 2, height * 0.75, ink + '47', '#fff8c8', 2.4 * k);
          const sweep = width * Math.sin(Math.PI * 0.5 * Math.min(1, u * 2.5));
          for (const side of [-1, 1]) {
            const x = side * sweep;
            bloom(c, x, 0, 26 * k, ink, 0.6);
            glint(c, x, 0, 16 * k * (1 - u));
            if (lane.level === 2) glint(c, x * 0.7, -height * 1.2, 10 * k * (1 - u), '#90fff5');
          }
          c.restore();
        }
      }
      c.restore();
      return true;
    });
  }
  return {
    charge,
    press,
    ink,
    rest() {
      tail.length = 0;
    },
    landed,
    finish,
    clear,
    get count() {
      return nodes.length;
    },
  };
}
