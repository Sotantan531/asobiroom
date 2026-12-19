// The same original artwork is used on the solid board and the 2D fallback.
export function surface(n, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  paint(c.getContext('2d', { willReadFrequently: true }), n);
  return c;
}
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function dust(a, n, seed, strength) {
  const rand = random(seed),
    image = a.getImageData(0, 0, n, n),
    d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = strength * (rand() - 0.5);
    d[i] += v;
    d[i + 1] += v;
    d[i + 2] += v;
  }
  a.putImageData(image, 0, 0);
}
export function makeFelt(a, n) {
  const g = a.createRadialGradient(n * 0.45, n * 0.33, 1, n * 0.5, n * 0.5, n * 0.73);
  g.addColorStop(0, '#29976f');
  g.addColorStop(0.55, '#1d805e');
  g.addColorStop(0.95, '#156447');
  g.addColorStop(1, '#114b3a');
  a.fillStyle = g;
  a.fillRect(0, 0, n, n);
  const d = n / 8;
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * d,
      y = Math.floor(i / 8) * d;
    a.fillStyle = ((i % 8) + Math.floor(i / 8)) % 2 ? '#caffdb09' : '#10272106';
    a.fillRect(x, y, d, d);
    a.strokeStyle = '#062e24';
    a.lineWidth = 3.9;
    a.strokeRect(x, y, d, d);
    a.strokeStyle = '#ddfbe426';
    a.lineWidth = 1.45;
    a.beginPath();
    a.moveTo(x + d - 2, y + 2.5);
    a.lineTo(x + 2.5, y + 2.5);
    a.lineTo(x + 2.5, y + d - 2);
    a.stroke();
  }
  for (const x of [n / 4, n * 0.75])
    for (const y of [n / 4, n * 0.75]) {
      a.fillStyle = '#0b352b';
      a.beginPath();
      a.arc(x, y, 9, 0, Math.PI * 2);
      a.fill();
      a.fillStyle = '#e3c693';
      a.beginPath();
      a.arc(x - 1, y - 1, 4, 0, Math.PI * 2);
      a.fill();
    }
  for (let i = 0; i < 4; i++) {
    const edge = a.createLinearGradient(0, 0, 0, n * 0.025);
    edge.addColorStop(0, '#02170e61');
    edge.addColorStop(1, '#02170e00');
    a.fillStyle = edge;
    a.fillRect(0, 0, n, n * 0.025);
    a.translate(n, 0);
    a.rotate(Math.PI / 2);
  }
  dust(a, n, 882, 16);
}
export function makeFrame(a, n) {
  const rand = random(8168);
  a.fillStyle = '#804328';
  a.fillRect(0, 0, n, n);
  const unit = n / 9,
    gap = 0.5 * unit;
  // Sample only the four rails, avoiding thousands of overlapping vector
  // strokes or a readback of the invisible centre under the playfield.
  const depth = Math.ceil(gap * 1.12);
  const wood = a.createImageData(n, n),
    pixels = wood.data;
  const grain = new Float32Array(2048);
  for (let i = 0; i < grain.length; i++) grain[i] = (rand() - 0.5) * 18 + 4 * Math.sin(i * 0.15);
  for (let side = 0; side < 4; side++) {
    for (let x = 0; x < n; x++) {
      const bend = 4 * Math.sin(x * 0.011 + side) + 3 * Math.sin(x * 0.005 - side);
      const sun = 13 * Math.sin(x * 0.009 - 1) + 7 * Math.sin(x * 0.0027 + side);
      const rows = Math.min(depth, x + 1, n - x);
      for (let y = 0; y < rows; y++) {
        const u = y + bend * (0.46 + y / depth) + 2 * Math.sin(0.078 * y - 0.0035 * x);
        const line = grain[(Math.floor(2 * u) + side * 270 + 64) & 2047];
        const v =
          128 + line + sun + 6 * Math.sin(1.65 * u) + 8 * (rand() - 0.5) - (x === y || x + y === n - 1 ? 54 : 0);
        const i =
          4 *
          (side === 0
            ? n * y + x
            : side === 1
              ? n * x + n - 1 - y
              : side === 2
                ? (n - 1 - y) * n + n - 1 - x
                : (n - 1 - x) * n + y);
        pixels[i] = v;
        pixels[i + 1] = v * 0.515;
        pixels[i + 2] = v * 0.278;
        pixels[i + 3] = 255;
      }
    }
  }
  a.putImageData(wood, 0, 0);
  for (const [inset, width, color] of [
    [0.082, 3, '#311707'],
    [0.094, 2.8, '#ffce77'],
    [0.127, 1.1, '#eac17e'],
    [0.444, 1.6, '#51250d'],
    [0.456, 2, '#f6c36c'],
    [0.481, 3, '#2d1208'],
  ]) {
    a.strokeStyle = color;
    a.lineWidth = width;
    a.strokeRect(inset * unit, inset * unit, n - 2 * inset * unit, n - 2 * inset * unit);
  }
  a.font = 'bold ' + unit * 0.244 + 'px Georgia,serif';
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  a.shadowColor = '#301905';
  a.shadowOffsetY = 1.5;
  a.shadowBlur = 2;
  for (const v of [0.292 * unit, n - 0.292 * unit]) {
    a.fillStyle = '#ffebbc';
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) * unit;
      a.fillText(String.fromCharCode(65 + i), k, v + 2);
      a.fillText(String(i + 1), v, k + 2);
    }
    for (const t of [0.292 * unit, n - 0.292 * unit]) {
      a.save();
      a.translate(t, v);
      a.rotate(Math.PI / 4);
      a.fillStyle = '#ffcc73';
      a.fillRect(-9, -9, 18, 18);
      a.fillStyle = '#51301c';
      a.fillRect(-5, -5, 10, 10);
      a.restore();
    }
  }
}
export function makeShadow(a, n) {
  const g = a.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.49);
  g.addColorStop(0, '#020705cb');
  g.addColorStop(0.58, '#04120fdc');
  g.addColorStop(0.72, '#04120f83');
  g.addColorStop(0.87, '#00100928');
  g.addColorStop(1, '#00100900');
  a.fillStyle = g;
  a.fillRect(0, 0, n, n);
}
