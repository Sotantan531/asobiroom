import { glow, disk, coinArt, gleam, fonts } from './art.js';
import { fit } from './theater.js';
import { reachName } from './display.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const tau = 2 * Math.PI;
export function cascade({ fx, stage, target, toast, reduced, audio }) {
  const c = fx.getContext('2d'),
    medals = [coinArt(false), coinArt(true)];
  const shine = [-1, -1, -1],
    aim = [-1, -1],
    stars = [],
    arcs = [],
    rims = [],
    pop = [];
  let x0 = 0,
    y0 = 0,
    w = 0,
    h = 0,
    scale = 1,
    dirty = false;
  let bankX = 0,
    bankY = 0,
    until = -1,
    priority = 0,
    flash = -1,
    bonus = -1,
    impact = -1,
    lastCoin = -1,
    lastPaid = -1;
  function resize() {
    fit(fx);
    const s = stage.getBoundingClientRect(),
      f = fx.getBoundingClientRect(),
      end = target.getBoundingClientRect();
    x0 = s.left - f.left;
    y0 = s.top - f.top;
    w = s.width;
    h = s.height;
    scale = clamp(Math.min(w, h) / 422, 0.57, 1.43);
    bankX = end.x - f.x + end.width / 2;
    bankY = end.y - f.y + end.height * 0.54;
  }
  function clear() {
    for (const q of [stars, arcs, rims, pop]) q.length = 0;
    c.clearRect(0, 0, fx.clientWidth, fx.clientHeight);
    shine.fill(-1);
    aim.fill(-1);
    bonus = until = flash = impact = lastCoin = lastPaid = -1;
    toast.hidden = true;
    dirty = false;
  }
  function banner(text, t, d = 1.1, importance = 1) {
    if (t < until && importance < priority) return;
    toast.textContent = text;
    toast.dataset.style = importance >= 5 ? 'big' : 'normal';
    toast.hidden = false;
    until = t + d;
    priority = importance;
  }
  function ring(p, t, color, n = 12, velocity = 1) {
    if (reduced) return;
    if (rims.length > 15) rims.shift();
    rims.push({ p, t, color });
    const count = Math.min(n, 150 - stars.length);
    for (let i = 0; i < count; i++) {
      const r = Math.random(),
        v = (50 + r * 163) * scale * velocity,
        theta = (i * tau) / count;
      stars.push({
        x: p.x,
        y: p.y,
        start: t,
        life: 0.31 + 0.34 * Math.random(),
        vx: Math.cos(theta) * v,
        vy: Math.sin(theta) * v - 46 * scale,
        color,
        r: (r * 4 + 2) * scale,
      });
    }
  }
  function note(p, t, text, color) {
    if (pop.length > 7) pop.shift();
    pop.push({ p, t, text, color });
  }
  function receive(e, frame, board) {
    const { type, n, at } = e,
      t = frame.info.time;
    if (type === 'collect') {
      const gold = n === 5,
        color = gold ? '#ffe666' : '#edfeff';
      const p = board.project(at.x, -0.375, Math.min(3.3, at.z));
      if (!reduced && arcs.length < 26) arcs.push({ start: t, d: 0.47 + 0.032 * (at.chain % 4), p, gold });
      if (t - lastCoin > 0.027 || gold) {
        audio.effect(type, n, at.chain);
        lastCoin = t;
      }
      if (gold || at.chain === 1) note(p, t, '+' + n, color);
      ring(p, t, color, gold ? 18 : 7);
      if (at.chain >= 2) banner(at.chain + ' 連続　＋' + at.chainValue + ' 枚', t, 0.92, 2);
      if (at.chain >= 4 || gold) impact = t;
      return;
    }
    if (type === 'payout') {
      if (t - lastPaid > 0.195) {
        lastPaid = t;
        audio.effect(type, n);
      }
      const p = board.project(at.x, at.y, at.z);
      ring(p, t, '#ffec81', 3, 0.6);
      return;
    }
    audio.effect(type, n, at);
    switch (type) {
      case 'launch':
        ring(board.handle(n), t, n ? '#71eaff' : '#ff889f', 5, 0.52);
        break;
      case 'refill':
        banner('手持ちを300枚に補充', t);
        break;
      case 'ball': {
        const p = board.project(at.x, -0.35, Math.min(3.2, at.z));
        ring(p, t, '#6dffef', 19, 1.2);
        banner('ボール獲得！', t, 1.3, 3);
        break;
      }
      case 'checker': {
        const p = board.checker(n, t);
        shine[n] = t + 0.65;
        ring(p, t, '#ffed8a', 18, 0.83);
        note(p, t, 'SPIN', '#ffdf69');
        break;
      }
      case 'reach':
        banner(reachName(n) + '！', t, 0.96, 3);
        break;
      case 'jpc':
        banner('JACKPOT CHANCE', t, 1.65, 5);
        break;
      case 'award': {
        const jp = n === 300;
        bonus = t + (jp ? 3.8 : 1.6);
        flash = t;
        impact = t;
        const text = (jp ? 'JACKPOT' : n === 50 && at === 'reels' ? '777' : '当たり') + '　' + n + ' 枚';
        banner(text, t, jp ? 3 : 1.8, jp ? 6 : 5);
        for (let i = 0; i < 2; i++)
          ring({ x: w * (0.21 + i * 0.58), y: h * 0.24 }, t, '#ffdc63', jp ? 58 : 27, jp ? 1.89 : 1.34);
      }
    }
  }
  function guide(board, i, angle, t) {
    const points = board.aim(i, angle),
      col = i ? '#77f7ff' : '#ff5673',
      p = points.at(-1);
    c.save();
    c.globalAlpha = clamp((aim[i] - t) * 5);
    disk(c, p.x, p.y, 11 * scale, col + '50', '#fffcca', 2);
    for (let j = 0; j < points.length; j += 2) {
      const q = points[j];
      disk(c, q.x, q.y, 3.15 * scale, col, '#24183a', 1.6);
    }
    c.restore();
  }
  function curve(q, u) {
    const { x, y } = q.p;
    const side = x < w / 2 ? -1 : 1,
      mid = x + side * Math.min(w, h) * 0.42;
    return {
      x: (1 - u) ** 2 * x + 2 * u * (1 - u) * mid + u * u * (bankX - x0),
      y: (1 - u) * y + u * (bankY - y0) - h * 0.21 * Math.sin(Math.PI * u),
    };
  }
  function draw(t, board, angles) {
    if (t >= until && !toast.hidden) toast.hidden = true;
    const trail = stars.length + arcs.length + rims.length + pop.length || aim[0] > t || aim[1] > t;
    if (!dirty && !trail) return;
    c.clearRect(0, 0, fx.clientWidth, fx.clientHeight);
    dirty = !!trail;
    if (!trail) return;
    c.save();
    c.translate(x0, y0);
    for (let i = 0; i < 2; i++) if (aim[i] > t) guide(board, i, angles[i], t);
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (t - flash < 0.39) {
      c.globalAlpha = 0.28 * (1 - (t - flash) / 0.39);
      glow(c, w * 0.5, h * 0.18, h * 0.63, '#f8b043');
    }
    for (let i = rims.length - 1; i >= 0; i--) {
      const a = rims[i],
        u = clamp((t - a.t) / 0.45);
      if (u >= 1) {
        rims.splice(i, 1);
        continue;
      }
      c.globalAlpha = (1 - u) ** 2;
      disk(c, a.p.x, a.p.y, (7 + 35 * u) * scale, null, a.color, scale * 3);
    }
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i],
        dt = Math.max(0, t - s.start),
        u = dt / s.life;
      if (u >= 1) {
        stars.splice(i, 1);
        continue;
      }
      const x = s.x + s.vx * dt,
        y = s.y + s.vy * dt + 153 * dt * dt * scale;
      c.globalAlpha = 1 - u;
      if (i % 3 === 0) gleam(c, x, y, s.r * 1.8);
      else disk(c, x, y, s.r * (1 - u * 0.78), s.color);
    }
    c.restore();
    for (let i = arcs.length - 1; i >= 0; i--) {
      const q = arcs[i],
        u = clamp((t - q.start) / q.d);
      if (u >= 1) {
        if (!i || Math.abs(arcs[i - 1].start - q.start) > 0.051) audio.effect('arrive', q.gold ? 5 : 1);
        ring({ x: bankX - x0, y: bankY - y0 }, t, '#ffe591', 5, 0.48);
        arcs.splice(i, 1);
        continue;
      }
      const p = curve(q, u),
        size = (18 + 16 * Math.sin(u * Math.PI)) * scale;
      for (let j = 0; j < 6; j++) {
        const tail = curve(q, clamp(u - 0.027 * (j + 1)));
        disk(c, tail.x, tail.y, scale * (6 - j), q.gold ? '#fae65292' : '#b8e7ff88');
      }
      c.save();
      c.translate(p.x, p.y);
      c.rotate(tau * u);
      c.scale(0.16 + 0.84 * Math.abs(Math.cos(3 * tau * u)), 1);
      c.beginPath();
      c.arc(0, 0, size * 0.478, 0, tau);
      c.clip();
      c.drawImage(medals[+q.gold], 0, 0, 256, 224, -size / 2, -size / 2, size, size);
      c.restore();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '1000 ' + 21 * scale + 'px ' + fonts;
    c.lineJoin = 'round';
    c.lineWidth = scale * 5;
    c.strokeStyle = '#331434';
    for (let i = pop.length - 1; i >= 0; i--) {
      const q = pop[i],
        u = clamp((t - q.t) / 0.65);
      if (u >= 1) {
        pop.splice(i, 1);
        continue;
      }
      c.globalAlpha = clamp(2.4 * (1 - u));
      const y = q.p.y - (28 + (reduced ? 0 : 52 * u)) * scale;
      c.strokeText(q.text, q.p.x, y);
      c.fillStyle = q.color;
      c.fillText(q.text, q.p.x, y);
    }
    c.restore();
  }
  return {
    receive,
    draw,
    clear,
    resize,
    shine,
    aim,
    banner,
    kick(t) {
      const d = clamp((t - impact) / 0.21);
      return !reduced && d < 1 ? 0.009 * (1 - d) * Math.sin(d * 12) : 0;
    },
    get bonus() {
      return bonus;
    },
  };
}
