import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  LinearFilter,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
} from 'three';

type Brush = 'star' | 'glow' | 'ray' | 'shadow' | 'spray';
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
  g.fillRect(0, 0, 128, 128);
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
