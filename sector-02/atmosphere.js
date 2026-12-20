// A small transparent layer over the room. Glow anchors use the camera
// that actually reached the screen, including when a worker is painting.
import { rng, clamp, smooth } from './forms.js?v=20261220';
const $ = (id) => document.getElementById(id);

export function atmosphere(prefs) {
  const canvas = $('motes'),
    g = canvas.getContext('2d'),
    flash = $('light-flash'),
    view = $('view');
  const random = rng(616948),
    dust = Array.from({ length: 52 }, () => ({
      x: random(),
      y: random(),
      r: random() ** 3 * 1.46 + 0.44,
      rate: random() * 0.77 + 0.28,
      phase: random() * 23,
    }));
  let W,
    H,
    scale,
    previous,
    stamp = -1,
    flare = 0,
    still = false,
    progress;
  function glow(x, y, r, tint, alpha) {
    const spot = g.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, tint);
    spot.addColorStop(0.13, tint + 'a3');
    spot.addColorStop(0.45, tint + '45');
    spot.addColorStop(1, tint + '00');
    g.fillStyle = spot;
    g.globalAlpha = alpha;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function resize(w, h) {
    W = w;
    H = h;
    scale = Math.min(1, Math.sqrt(596000 / (W * H)));
    canvas.width = Math.max(1, Math.round(W * scale));
    canvas.height = Math.max(1, Math.round(H * scale));
    g.setTransform(scale, 0, 0, scale, 0, 0);
    previous = null;
  }
  function update(s, lit, t) {
    const shake = prefs.reduce ? 0 : prefs.bob;
    const factor = s.phase === 'play' ? s.flashTime : 0;
    const intensity = factor ** 3 * (prefs.reduce ? 0.24 : 1.23);
    if (flare !== intensity) {
      flare = intensity;
      flash.style.opacity = String(flare);
    }
    const steady = s.phase === 'play' && s.look === 0;
    if (
      previous === lit &&
      progress === s.progress &&
      ((prefs.reduce && still) || t - stamp < (steady ? 1 / 20 : 1 / 27))
    )
      return;
    previous = lit;
    stamp = t;
    progress = s.progress;
    still = prefs.reduce;
    const play = s.phase === 'play';
    if (shake && play && s.look !== 0) {
      const x = Math.sin(t * 1.6) * 1.06 + factor ** 4 * 30 * Math.sin(t * 86),
        y = Math.sin(t * 0.75) * 0.68;
      view.style.transform = 'translate3d(' + x * shake + 'px,' + y * shake + 'px,0) scale(1.017)';
    } else if (view.style.transform) view.style.transform = '';
    g.clearRect(0, 0, W, H);
    if (s.phase === 'scare') {
      if (!prefs.reduce) {
        const u = 1 - smooth(s.scare / 0.21);
        g.fillStyle = '#faf1ce';
        g.globalAlpha = 0.21 * u;
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 11; i++) {
          g.fillStyle = i % 2 ? '#a03b4c' : '#2d1727';
          const y = ((dust[i].phase + t * dust[i].rate) % 1) * H;
          g.globalAlpha = (0.26 + 0.58 * u) * dust[i].rate * 0.33;
          g.fillRect(0, y, W, 1 + u * 19);
        }
      }
      return;
    }
    g.globalCompositeOperation = 'lighter';
    let j = 0;
    for (const lamp of lit.lights || []) {
      const { x, y, z } = lamp;
      if (z < 0.48) continue;
      const size = Math.min(H * 0.42, (H * 0.609) / z),
        flicker = prefs.reduce ? 1 : 0.92 + 0.061 * Math.sin(6.7 * t + j * 3) + 0.022 * Math.cos(17 * t + j);
      if (lit.face && lit.face.z < z) {
        const span = lit.cover ? 0.31 : 0.32 / lit.face.z;
        if (Math.hypot(((lit.face.x - x) * W) / H, lit.face.y - y) < span) continue;
      }
      glow(x * W, y * H, size, lit.night ? '#b8a4df' : '#ff973f', (lit.night ? 0.073 : 0.265) * flicker);
      glow(x * W, y * H, size * 0.39, lit.night ? '#eee6ff' : '#ffb953', (lit.night ? 0.109 : 0.37) * flicker);
      j++;
    }
    if (lit.moon) glow(lit.moon.x * W, lit.moon.y * H, H * 0.322, '#bad7ff', 0.41);
    if (lit.seam && s.progress && play && s.look === 0) {
      // The on-axis line is projected from the actual door. Advancing it
      // doesn't require submitting the rest of the room to WebGL again.
      const [low, high] = lit.seam,
        k = 0.15 + (0.85 * s.progress) / 100;
      const x = (low.x + k * (high.x - low.x)) * W,
        y = (low.y + k * (high.y - low.y)) * H;
      g.lineWidth = Math.max(1, H * 0.0025);
      g.strokeStyle = '#e1caff';
      g.globalAlpha = 0.81;
      g.beginPath();
      g.moveTo(low.x * W, low.y * H);
      g.lineTo(x, y);
      g.stroke();
      glow(x, y, H * 0.066, '#b9a1eb', 0.42);
    }
    if (lit.key) glow(lit.key.x * W, lit.key.y * H, H * 0.073, '#b9a1eb', 0.32);
    if (factor && lit.face && lit.face.z >= 4.25) {
      const x = lit.face.x * W,
        y = lit.face.y * H;
      glow(x, y, (H * 0.39) / lit.face.z, '#c0d9ff', factor * 0.41);
    }
    if (s.phase === 'escape') {
      const k = smooth((s.escape - 1) / 2.6);
      glow(W * 0.5, H * 0.42, H * (0.224 + 0.57 * k), '#c5dffc', 0.143 * Math.sin(s.escape * 0.56));
    }
    if (!prefs.reduce) {
      const a = s.phase === 'menu' ? 0.31 : 0.195;
      for (const p of dust) {
        const life = t * p.rate;
        const y = H * (1 - ((p.y + 0.022 * life) % 1));
        const x = W * p.x + Math.sin(p.phase + life * 0.93) * 19 + Math.cos(p.phase + life * 0.24) * 17;
        g.globalAlpha = clamp(
          a *
            (0.37 +
              0.29 * Math.sin(p.phase + life * 2.7) +
              0.27 * Math.cos(p.phase + life * 1.684) +
              factor * 0.51),
        );
        g.fillStyle = p.rate > 0.45 ? '#c6b8de' : '#c3e9ff';
        g.beginPath();
        g.arc(x, y, p.r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  return { resize, update };
}
