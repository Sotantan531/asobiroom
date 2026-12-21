// Canvas fallback, using the screen coordinates of the WebGL board even
// when the 3D library cannot load. Do not read pixels back from the canvas.
import { boardLayer } from '../asobi-board.js?v=1';
import { row, radius, outline, front, uvIndex, taper, thickness, half } from './craft.js?v=20261220';
import { pieceAt } from './movement.js?v=20261220';

function polygon(a, shape) {
  a.beginPath();
  for (const [x, y] of shape) a.lineTo(x, y);
  a.closePath();
}
function signedArea(shape) {
  let sum = 0;
  for (let i = 0; i < shape.length; i++) {
    const [x, y] = shape[i],
      [u, v] = shape[(i + 1) % shape.length];
    sum += x * v - y * u;
  }
  return sum * 0.5;
}

// Match the YXZ transform in board.js. The two faces have opposite UVs.
// Project all ten corners to keep real end grain visible halfway through a flip.
export function wedge(view, p) {
  const c = Math.cos(p.roll),
    s = Math.sin(p.roll),
    ct = Math.cos(p.tilt),
    st = Math.sin(p.tilt);
  const xy = (x, z, face) => {
    const y = face * (thickness + taper * z),
      b = s * x + c * y;
    return view.xy(
      p.x + p.side * p.size * (c * x - s * y),
      p.z + p.side * p.size * (st * b + ct * z),
      p.y + p.size * (ct * b - st * z),
    );
  };
  const up = outline.map(([x, z]) => xy(x, z, 1)),
    down = outline.map(([x, z]) => xy(x, z, -1));
  const flip = signedArea(up) <= 0;
  const sign = flip ? -1 : 1;
  const origin = xy(0, 0, sign);
  const u = xy(sign * 0.5, 0, sign),
    v = xy(0, 0.5, sign);
  const transform = [
    2 * (u[0] - origin[0]),
    2 * (u[1] - origin[1]),
    2 * (v[0] - origin[0]),
    2 * (v[1] - origin[1]),
    ...origin,
  ];
  return { up, down, flip, transform };
}

function grain(a, view, item, p, atlas) {
  const { up, down, flip, transform } = wedge(view, p);
  const line = Math.max(0.52, view.scale * p.size * 0.023);
  a.lineJoin = 'round';
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    const edge = [up[i], up[j], down[j], down[i]];
    if (signedArea(edge) >= 0) continue;
    polygon(a, edge);
    a.fillStyle = i === 2 ? '#aa6234' : i === 1 || i === 3 ? '#c38548' : '#a16538';
    a.fill();
    a.lineWidth = line * 0.82;
    a.strokeStyle = '#62320e';
    a.stroke();
  }
  const face = flip ? down : up;
  // When both faces turn away, only the side walls are visible.
  if ((flip ? -1 : 1) * signedArea(face) < 0.02) return;
  const glyph = uvIndex(flip ? item.t : front(item));
  a.save();
  polygon(a, face);
  a.clip();
  a.save();
  a.transform(...transform);
  a.drawImage(atlas, (glyph % 4) * 256, Math.floor(glyph / 4) * 288, 256, 288, -0.5, -0.54, 1, 1.08);
  a.restore();
  a.lineWidth = line * 3.3;
  a.strokeStyle = '#ffe9a4';
  a.stroke();
  a.restore();
  a.lineWidth = line;
  a.strokeStyle = '#834419';
  a.stroke();
}
export function makePrint(canvas, art) {
  const clear = boardLayer(canvas, 2, (a, view, plate) => {
    // Foot and bevel below the playing surface.
    for (const [y, r, tone] of [
      [-0.51, -0.09, '#613921'],
      [-0.45, 0.005, '#8b5128'],
      [-0.41, 0.045, '#b77239'],
      [-0.04, 0.045, '#dfac71'],
      [-0.015, 0.024, '#ffde9a'],
    ]) {
      const x = radius + r,
        z = radius * row + r;
      polygon(a, [view.xy(-x, -z, y), view.xy(x, -z, y), view.xy(x, z, y), view.xy(-x, z, y)]);
      a.fillStyle = tone;
      a.fill();
    }
    plate(art.board, radius, radius * row);
  });
  function draw(view, b, anim, t, selected, lift) {
    const a = clear(view),
      chips = [];
    a.imageSmoothingQuality = 'high';
    for (let i = 0; i < 81; i++) {
      const item = b[i];
      if (!item) continue;
      const p = pieceAt(item, i, anim, t, selected === i ? lift : 0);
      const height = p.y - half * p.size,
        r = p.side * p.size * (1 - height * 0.29);
      const x = p.x + 0.04 + height * 0.13,
        z = p.z + 0.05 + height * 0.18;
      polygon(
        a,
        outline.map(([u, v]) => view.xy(x + r * u, z + r * v)),
      );
      a.lineWidth = Math.max(0.5, view.scale * 0.09);
      a.strokeStyle = '#5e260023';
      a.stroke();
      a.fillStyle = height > 0.28 ? '#49200c5a' : '#40200c85';
      a.fill();
      chips.push({ item, p, height });
    }
    // An airborne drop can cross occupied squares in either index order.
    chips.sort((a, b) => a.height - b.height);
    for (const { item, p } of chips) grain(a, view, item, p, art.chips);
  }
  draw.release = clear.release;
  return draw;
}
