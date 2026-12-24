import {
  gate,
  gardenProps,
  gardenSize,
  gardenDepth,
  walls,
  mapScale,
  relativeSound,
} from './layout.js?v=20261223garden';
// Heading-up, player-centred local radar. Positive world Z is forward at yaw zero.
const miniSize = 280,
  miniCenter = 140,
  miniRadius = 135,
  miniRange = 6.5,
  miniScale = miniRadius / miniRange;
function miniPoint(x, z, origin, yaw) {
  const dx = x - origin.x,
    dz = z - origin.z,
    { right, front } = relativeSound(dx, dz, yaw);
  return { x: miniCenter + right * miniScale, y: miniCenter - front * miniScale };
}
function nearestShard(origin, items) {
  let best = null,
    dist = Infinity;
  for (const s of items) {
    if (s.on) continue;
    const d = Math.hypot(s.x - origin.x, s.z - origin.z);
    if (d < dist) {
      dist = d;
      best = s;
    }
  }
  return best;
}
function navigationArc(origin, yaw, items, exit = gate) {
  const shard = nearestShard(origin, items),
    target = shard || exit;
  if (!target || !items.length) return null;
  const { right, front } = relativeSound(target.x - origin.x, target.z - origin.z, yaw);
  return { angle: Math.atan2(-front, right), exit: !shard };
}

export { nearestShard, navigationArc, miniPoint };
export function compass(el) {
  const g = el.getContext('2d');
  el.width = el.height = miniSize + 48;
  let miniBackground = null,
    previous = null;
  return function chart(game, debug = false) {
    const { angle, p, hunters, switches, detector, found, clock } = game;
    // Static while standing still, except during a live scan.
    if (
      !debug &&
      detector.status !== 'active' &&
      previous?.switches === switches &&
      previous.x === p.x &&
      previous.z === p.z &&
      previous.angle === angle &&
      previous.status === detector.status &&
      previous.found === found &&
      previous.debug === debug
    )
      return;
    previous = { switches, x: p.x, z: p.z, angle, status: detector.status, found, debug };
    const C = miniCenter,
      R = miniRadius,
      k = miniScale;
    // Cache the whole layout once at local-map resolution, then rotate and crop it.
    if (!miniBackground) {
      miniBackground = document.createElement('canvas');
      miniBackground.width = Math.ceil(gardenSize * k);
      miniBackground.height = Math.ceil(gardenDepth * k);
      const bg = miniBackground.getContext('2d'),
        yy = (z) => miniBackground.height - z * k;
      bg.fillStyle = '#162a2d';
      bg.fillRect(0.32 * mapScale * k, yy(gardenDepth), 45.66 * mapScale * k, (gardenDepth - 0.32 * mapScale) * k);
      bg.fillStyle = '#96ada4';
      for (const [a, b, c, d] of walls)
        bg.fillRect(a * k, yy(d), Math.max(1, (c - a) * k), Math.max(1, (d - b) * k));
      for (const prop of gardenProps) {
        const [a, b, c, d] = prop.rect.map((v) => v * mapScale);
        bg.fillStyle = prop.kind === 'fountain' ? '#67b8d6' : '#6c8585';
        bg.fillRect(a * k, yy(d), (c - a) * k, (d - b) * k);
      }
    }

    g.save();
    g.clearRect(0, 0, el.width, el.height);
    g.translate(24, 24);
    const brass = g.createLinearGradient(0, 0, 280, 280);
    brass.addColorStop(0, '#fff0c5');
    brass.addColorStop(0.5, '#795a3f');
    brass.addColorStop(1, '#c4a268');
    g.fillStyle = '#071519ed';
    g.strokeStyle = brass;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(C, C, R + 24, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.save();
    g.translate(C, C);
    g.rotate(-angle);
    for (let j = 0; j < 60; j++) {
      g.beginPath();
      g.moveTo(0, -R - 4);
      g.lineTo(0, -R - (j % 5 ? 9 : 18));
      g.lineWidth = j % 5 ? 1.5 : 3;
      g.strokeStyle = j % 5 ? '#a28c65' : '#ebce93';
      g.stroke();
      g.rotate(Math.PI / 30);
    }
    g.restore();
    g.save();
    g.beginPath();
    g.arc(C, C, R, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#071510ed';
    g.fillRect(0, 0, miniSize, miniSize);
    g.save();
    g.translate(C, C);
    g.rotate(-angle);
    g.drawImage(miniBackground, -p.x * k, -(miniBackground.height - p.z * k));
    g.restore();

    if (detector.status === 'active') {
      const r = ((clock * 0.76) % 1) * R;
      g.strokeStyle = 'rgba(115,233,239,' + 0.74 * (1 - r / R) + ')';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(C, C, r, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#67e3ed0d';
      g.fill();
    }
    const point = (x, z) => miniPoint(x, z, p, angle);
    const local = (q) => Math.hypot(q.x - C, q.y - C) < R + 9;
    const diamond = (q, r, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(q.x, q.y - r);
      g.lineTo(q.x + r, q.y);
      g.lineTo(q.x, q.y + r);
      g.lineTo(q.x - r, q.y);
      g.closePath();
      g.fill();
    };
    for (const s of switches) {
      if (s.on) continue;
      const q = point(s.x, s.z);
      if (local(q)) diamond(q, 8, '#ffdc64');
    }
    if (detector.status === 'ground') {
      const q = point(detector.x, detector.z);
      if (local(q)) diamond(q, 9, '#65f3f2');
    }
    if (detector.status === 'active' || debug) {
      for (const h of hunters) {
        const q = point(h.x, h.z);
        if (!local(q)) continue;
        g.beginPath();
        g.arc(q.x, q.y, 7, 0, Math.PI * 2);
        g.fillStyle = debug ? (h.frozen ? '#8cc9ff' : h.motion === 'REPLAN' ? '#ffcc58' : '#ff514a') : '#ff514a';
        g.fill();
        g.strokeStyle = '#31100e';
        g.lineWidth = 2;
        g.stroke();
        if (debug) {
          g.font = 'bold 10px monospace';
          g.fillStyle = '#fff';
          g.fillText(h.frozen ? 'V' : h.motion === 'REPLAN' ? 'R' : 'M', q.x + 8, q.y - 5);
        }
      }
    }
    const exit = point(gate.x, gate.z);
    if (local(exit)) {
      g.save();
      g.translate(exit.x, exit.y);
      g.rotate(-angle);
      g.fillStyle = found === switches.length ? '#abf9c2' : '#aaaea3';
      g.fillRect(-8, -3, 16, 6);
      g.restore();
    }
    // Local radar grid rings and fixed heading-up player arrow.
    g.strokeStyle = '#d3e8d121';
    g.lineWidth = 1;
    for (const r of [R * 0.46, R * 0.76]) {
      g.beginPath();
      g.arc(C, C, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#06120fd9';
    g.beginPath();
    g.arc(C, C, 31, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#e5f2e756';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(C, C, 27, 0, Math.PI * 2);
    g.stroke();
    const arc = navigationArc(p, angle, switches);
    if (arc !== null) {
      g.save();
      g.strokeStyle = arc.exit ? '#65e4ff' : '#ffe36a';
      g.lineWidth = 8;
      g.lineCap = 'round';
      g.shadowColor = arc.exit ? '#45d7ff' : '#ffd440';
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(C, C, 27, arc.angle - Math.PI / 6, arc.angle + Math.PI / 6);
      g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = arc.exit ? '#d4faff' : '#fff3ab';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
    }
    g.fillStyle = '#eafff3';
    g.beginPath();
    g.moveTo(C, C - 16);
    g.lineTo(C + 10, C + 11);
    g.lineTo(C, C + 3);
    g.lineTo(C - 10, C + 11);
    g.closePath();
    g.fill();
    g.restore();
    g.beginPath();
    g.arc(C, C, R, 0, Math.PI * 2);
    g.strokeStyle = '#cda46d';
    g.lineWidth = 3;
    g.stroke();
    // Compass N follows world north, while player heading stays up.
    const nx = C - Math.sin(angle) * (R + 11),
      ny = C - Math.cos(angle) * (R + 11);
    g.fillStyle = '#102017e6';
    g.beginPath();
    g.arc(nx, ny, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f0eade';
    g.font = 'bold 22px Georgia';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', nx, ny);
    g.restore();
  };
}
