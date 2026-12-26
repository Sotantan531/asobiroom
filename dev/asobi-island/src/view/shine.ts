import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  LinearFilter,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
} from 'three';

type Brush = 'star' | 'glow' | 'ray' | 'shadow' | 'spray' | 'trail';
const cache = new Map<Brush, CanvasTexture>();
function brush(type: Brush) {
  if (cache.has(type)) return cache.get(type)!;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const colors =
    type === 'shadow'
      ? [
          [0, 1],
          [0.4, 0.68],
          [0.72, 0.18],
          [1, 0],
        ]
      : type === 'glow'
        ? [
            [0, 1],
            [0.22, 0.79],
            [0.56, 0.36],
            [0.78, 0.104],
            [1, 0],
          ]
        : [
            [0, 1],
            [0.2, 0.47],
            [0.54, 0.094],
            [1, 0],
          ];
  const grad = g.createRadialGradient(64, 64, 1, 64, 64, 64);
  for (const [t, a] of colors) grad.addColorStop(t, 'rgba(255,255,255,' + a + ')');
  g.fillStyle = grad;
  if (type === 'trail') {
    g.translate(64, 64);
    g.lineCap = 'round';
    for (let i = 0; i < 44; i++) {
      const u = i / 44,
        angle = -0.56 + u * 2.08;
      const taper = Math.sin(Math.PI * u);
      g.beginPath();
      g.ellipse(0, 0, 53, 41, -0.31, angle, angle + 0.052);
      g.shadowColor = '#ffaf15';
      g.shadowBlur = 8;
      g.strokeStyle = 'rgba(255,217,95,' + taper + ')';
      g.lineWidth = 0.45 + 3.2 * taper;
      g.stroke();
      g.shadowBlur = 1;
      g.strokeStyle = 'rgba(255,255,250,' + taper + ')';
      g.lineWidth = 0.25 + 1.43 * taper;
      g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      g.arc(
        33 + 16 * Math.sin(5.72 * i),
        21 + 18 * Math.sin(1.82 * i),
        0.44 + (0.72 * (i % 3)) / 3,
        0,
        Math.PI * 2,
      );
      g.fillStyle = '#fff6a3';
      g.fill();
    }
  } else g.fillRect(0, 0, 128, 128);
  if (type === 'star' || type === 'ray') {
    g.translate(64, 64);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      g.moveTo(62, 0);
      g.quadraticCurveTo(4, 4, 0, 62);
      g.lineTo(0, 0);
      g.rotate(Math.PI * 0.5);
    }
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
  } else if (type === 'spray') {
    g.beginPath();
    g.arc(64, 64, 34, 0, Math.PI * 2);
    g.fillStyle = '#fff';
    g.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.minFilter = LinearFilter;
  cache.set(type, tex);
  return tex;
}
export function glint(type: Brush, col: number, size = 1) {
  const m = new SpriteMaterial({
    map: brush(type),
    color: new Color(col),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  if (type !== 'shadow') m.blending = AdditiveBlending;
  const sprite = new Sprite(m);
  sprite.scale.setScalar(size);
  return sprite;
}
export function clearBrushes() {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
}
