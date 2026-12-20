import { engrave } from './brass.js?v=20261220b';
import { TAU, clamp, rng, smooth } from './forms.js?v=20261220';
import { getLockWindow, circleDistance, LOCK } from './rules.js?v=20261220';

const $ = (id) => document.getElementById(id);
const displayTime = (s) => s.time + s.escape + s.scare;
const polar = (turn, r) => [r * Math.sin(turn * TAU), -r * Math.cos(turn * TAU)];
const rotate = (el, t) => el.setAttribute('transform', 'rotate(' + t * 360 + ' 150 150)');

function speedBand(el, width) {
  el.setAttribute('stroke-dasharray', width * 100 + ' ' + (100 - width * 100));
  el.setAttribute('stroke-dashoffset', width * 50);
}
function streak(g, t, r0, r1, color, width) {
  const [a, b] = polar(t, r0),
    [x, y] = polar(t, r1);
  g.beginPath();
  g.moveTo(a, b);
  g.lineTo(x, y);
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
}
function particles(needle, kind, win) {
  const random = rng(1 + Math.floor(needle * 763001));
  const perfect = kind === 'perfect',
    miss = kind === 'miss';
  const count = win ? 92 : perfect ? 39 : miss ? 13 : 23;
  return Array.from({ length: count }, (_, i) => {
    const t = win && i % 2 ? random() : needle;
    const [x, y] = polar(t, win ? 136 : 101);
    const [vx, vy] = polar(t + (random() - 0.5) * (win ? 0.38 : 0.53), (win ? 430 : 320) * (0.29 + random()));
    const color = miss
      ? i % 2
        ? '#fc7759'
        : '#ffded2'
      : perfect || win
        ? i % 4
          ? '#ffcf56'
          : '#ffffca'
        : i % 2
          ? '#c8afff'
          : '#f2eeff';
    return {
      x,
      y,
      vx,
      vy,
      size: 0.76 + random() * 1.65,
      life: (0.29 + 0.44 * random()) * (win ? 1.41 : 1),
      color,
    };
  });
}
export function lockFace(prefs) {
  engrave();
  const canvas = $('sparks'),
    g = canvas.getContext('2d');
  canvas.width = 900;
  canvas.height = 900;
  g.setTransform(1.5, 0, 0, 1.5, 450, 450);
  const track = $('track'),
    hand = $('needle'),
    target = $('window'),
    judge = $('judgment'),
    wait = $('cooldown');
  const machine = $('machine'),
    hook = $('shackle');
  let active, needle, goal, level, lastWait;
  function reset() {
    active = null;
    goal = needle = level = lastWait = undefined;
    judge.textContent = '';
    machine.style.cssText = hook.style.cssText = '';
    delete track.dataset.idle;
    g.clearRect(-300, -300, 600, 600);
  }
  function hit(s, angle, kind, amount) {
    const win = s.progress >= 100;
    active = {
      at: displayTime(s),
      needle: angle,
      kind,
      win,
      motes: prefs.reduce ? [] : particles(angle, kind, win),
    };
    const n = document.createElement('b');
    n.textContent = '+' + amount + '%';
    judge.dataset.kind = kind;
    judge.style.opacity = '1';
    judge.replaceChildren(kind.toUpperCase(), ...(amount ? [n] : []));
    if (kind === 'miss') track.dataset.idle = 'miss';
  }
  function animate(s) {
    if (!active) return;
    const { needle, win, kind, motes, at } = active;
    const t = displayTime(s) - at,
      miss = kind === 'miss',
      gilt = kind === 'perfect' || win;
    const hold = miss ? 0.724 : win ? 0.53 : 0.351,
      life = win ? 1.27 : miss ? 0.986 : 0.788;
    if (t >= life) {
      reset();
      return;
    }
    if (t >= hold + 0.12) judge.textContent = '';
    else {
      const opacity = 1 - smooth((t - hold) / 0.12);
      judge.style.opacity = String(opacity);
      if (!prefs.reduce) {
        const size = 1 - 0.28 * Math.exp(-t * 24) * Math.cos(39 * t);
        judge.style.transform = 'translate(-50%,-50%) scale(' + size + ')';
      }
    }
    if (prefs.reduce) {
      if (win) machine.style.opacity = String(1 - smooth((t - 0.08) / 0.6));
      return;
    }
    const kick = prefs.bob * (miss ? 5.3 : 2.4) * Math.exp(-t * 21);
    const shake = kick * Math.sin(t * 112);
    const punch = 1 + (gilt ? 0.055 : 0.032) * Math.exp(-t * 14) * Math.sin(t * 35);
    if (win) {
      const pull = smooth((t - 0.098) / 0.201),
        fall = clamp((t - 0.3) / 0.691);
      hook.style.transform = 'translateY(' + -24 * pull + '%) rotate(' + -48 * pull + 'deg)';
      const rise = -6 * Math.sin(Math.PI * clamp(t / 0.309)) + fall * fall * 114;
      machine.style.transform = 'translateY(' + rise + '%) rotate(' + -26 * fall + 'deg) scale(' + punch + ')';
      machine.style.opacity = String(1 - smooth((t - 0.472) / 0.412));
    } else
      machine.style.transform = 'translateX(' + shake + 'px) rotate(' + shake * 0.27 + 'deg) scale(' + punch + ')';
    g.clearRect(-300, -300, 600, 600);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const burst = miss ? '#ff6448' : gilt ? '#ffca59' : '#be9cef';
    const [x, y] = polar(needle, 99);
    if (t < 0.39) {
      g.globalAlpha = clamp(1 - t / 0.39);
      // Residual image of the hand at the input frame. The live hand keeps
      // sweeping, so the next interaction and all threats remain on time.
      streak(g, needle, 39, 122, burst, 4);
      const halo = g.createRadialGradient(x, y, 0, x, y, 57);
      halo.addColorStop(0, '#ffffd6');
      halo.addColorStop(0.23, burst + 'be');
      halo.addColorStop(1, burst + '00');
      g.fillStyle = halo;
      g.fillRect(x - 57, y - 57, 114, 114);
      for (let i = 0; i < 4; i++) {
        const a = 0.016 + (TAU * i) / 4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.sin(a) * 69, y + Math.cos(a) * 69);
        g.lineWidth = 1.16;
        g.strokeStyle = '#fffcc7';
        g.stroke();
      }
      const r = 111 + 93 * smooth(t / 0.39);
      g.globalAlpha *= 0.66;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.lineWidth = gilt ? 2.7 : 1.4;
      g.strokeStyle = burst;
      g.stroke();
    }
    for (const p of motes) {
      if (t > p.life) continue;
      const k = 1 - t / p.life;
      const x = p.x + p.vx * t,
        y = p.y + p.vy * t + 245 * t * t;
      g.globalAlpha = clamp(k * 2);
      g.strokeStyle = p.color;
      g.lineWidth = p.size * k;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - p.vx * 0.034 * k, y - (p.vy + 490 * t) * 0.034 * k);
      g.stroke();
    }
    g.restore();
  }
  function draw(s) {
    const range = getLockWindow(s.level),
      win = s.phase === 'escape';
    if (level !== s.level) {
      speedBand($('aura'), range + 0.018);
      speedBand($('target'), range);
      speedBand($('perfect'), range * 0.36);
      level = s.level;
    }
    if (!win && goal !== s.target) {
      goal = s.target;
      rotate(target, goal);
    }
    if (!win && needle !== s.needle) {
      needle = s.needle;
      hand.style.transform = 'rotate(' + needle * 360 + 'deg)';
      track.classList.toggle('aligned', circleDistance(needle, s.target) <= range * 0.5);
    }
    if (lastWait !== s.lockCooldown) {
      lastWait = s.lockCooldown;
      const miss = s.lockCooldown > LOCK.cooldown || track.dataset.idle === 'miss';
      const fraction = clamp(lastWait / (miss ? LOCK.missCooldown : LOCK.cooldown));
      wait.setAttribute('stroke-dasharray', 100 * fraction + ' 100');
      if (lastWait > 0) track.dataset.idle = miss ? 'miss' : 'good';
      else delete track.dataset.idle;
    }
    const disabled = String(!!lastWait || s.charging || win);
    if (track.getAttribute('aria-disabled') !== disabled) track.setAttribute('aria-disabled', disabled);
    animate(s);
  }
  return {
    reset,
    hit,
    draw,
    get needle() {
      return needle;
    },
  };
}
