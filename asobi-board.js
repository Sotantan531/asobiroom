// A board still has a perspective camera while the optional GPU view loads.
// Rotate the artwork in its plane once, then sample horizontal strips using
// inverse perspective. Every game keeps its own picking, time and rules.
function plate(ctx, view, buffer, art, width, depth, y = 0) {
  const { cx, cy, scale, s, c, yaw, distance } = view;
  const a = Math.abs(Math.sin(yaw)),
    b = Math.abs(Math.cos(yaw));
  const u = b * width + a * depth,
    v = a * width + b * depth;
  const ratio = ctx.getTransform().a;
  const w = Math.ceil(2 * u * scale * ratio);
  const h = Math.ceil(2 * v * scale * s * ratio);
  if (buffer.width !== w || buffer.height !== h) {
    buffer.width = w;
    buffer.height = h;
  }
  const plane = buffer.getContext('2d', { willReadFrequently: true });
  plane.setTransform(1, 0, 0, 1, 0, 0);
  plane.clearRect(0, 0, w, h);
  plane.translate(w * 0.5, h * 0.5);
  plane.scale(w / (2 * u), h / (2 * v));
  plane.rotate(-yaw);
  plane.imageSmoothingQuality = 'high';
  plane.drawImage(art, -width, -depth, 2 * width, 2 * depth);

  // Sample each destination row exactly once. Fractional overlapping rows
  // used to leave fine seams through high-contrast grid lines and numerals.
  const stripe = (z) => cy + (scale * (s * z - c * y)) / (1 - (c * z + s * y) / distance);
  const top = Math.max(0, Math.round(stripe(-v) * ratio));
  const bottom = Math.min(ctx.canvas.height, Math.round(stripe(v) * ratio));
  ctx.save();
  ctx.resetTransform();
  for (let j = top; j < bottom; j++) {
    const row = ((j + 0.5) / ratio - cy) / scale;
    const z = (row * (1 - (s * y) / distance) + c * y) / (s + (row * c) / distance);
    const l = (u * scale * ratio) / (1 - (c * z + s * y) / distance);
    const sample = Math.max(0, Math.min(h - 1, (0.5 + (0.5 * z) / v) * h - 0.5));
    ctx.drawImage(buffer, 0, sample, w, 1, cx * ratio - l, j, 2 * l, 1);
  }
  ctx.restore();
}

// Cache the board only, so lifting a piece never bakes it or its shadow
// into the next move. Drop both surfaces once WebGL takes over.
export function boardLayer(canvas, limit, paint) {
  const a = canvas.getContext('2d');
  const base = document.createElement('canvas'),
    buffer = document.createElement('canvas');
  const b = base.getContext('2d', { willReadFrequently: true });
  let prior, ratio;
  function begin(view) {
    const { w, h, s, yaw, cx, cy, scale } = view;
    const dpr = Math.min(devicePixelRatio || 1, limit);
    if (!prior || w !== prior.w || h !== prior.h || ratio !== dpr) {
      canvas.width = base.width = Math.max(1, Math.round(w * dpr));
      canvas.height = base.height = Math.max(1, Math.round(h * dpr));
      ratio = dpr;
      prior = null;
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (
      !prior ||
      s !== prior.s ||
      yaw !== prior.yaw ||
      cx !== prior.cx ||
      cy !== prior.cy ||
      scale !== prior.scale
    ) {
      b.clearRect(0, 0, w, h);
      paint(b, view, (art, width, depth, y) => plate(b, view, buffer, art, width, depth, y));
      prior = view;
    }
    a.resetTransform();
    a.globalCompositeOperation = 'copy';
    a.drawImage(base, 0, 0);
    a.globalCompositeOperation = 'source-over';
    a.setTransform(dpr, 0, 0, dpr, 0, 0);
    return a;
  }
  begin.release = () => {
    prior = null;
    canvas.width = base.width = buffer.width = 1;
    canvas.height = base.height = buffer.height = 1;
  };
  return begin;
}

// Keep the animation and game state in the caller. Only the renderer
// belongs to the WebGL context, which may disappear between any two frames.
export function boardContext(canvas, factory, change) {
  let stopped = false,
    lost = false,
    create,
    current;
  function activate() {
    if (stopped || lost || current || !create) return;
    try {
      current = create();
    } catch (e) {
      console.warn('盤面の互換描画を継続します', e.message);
    }
    if (current) change(current);
  }
  function fallback() {
    if (!current) return;
    const prev = current;
    current = null;
    change(null);
    // Three also receives the loss event. Let that dispatch finish first.
    queueMicrotask(() => prev.dispose());
  }
  function onLoss(event) {
    event.preventDefault();
    lost = true;
    fallback();
  }
  function onRestore() {
    lost = false;
    activate();
  }
  canvas.addEventListener('webglcontextlost', onLoss);
  canvas.addEventListener('webglcontextrestored', onRestore);
  factory
    .then((fn) => {
      create = fn;
      activate();
    })
    .catch((e) => console.warn('盤面の互換描画を継続します', e.message));
  return {
    fallback,
    dispose() {
      stopped = true;
      canvas.removeEventListener('webglcontextlost', onLoss);
      canvas.removeEventListener('webglcontextrestored', onRestore);
      current?.dispose();
      current = null;
    },
  };
}
