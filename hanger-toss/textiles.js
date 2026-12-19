// Small sRGB surfaces painted once at startup. Keep them between rooms.
export function textures(T) {
  let seed = 353;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const textures = {};
  function paint(id, w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'), w, h);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    textures[id] = tex;
  }
  function rectangle(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function disc(c, color, x, y, r, h = r, a = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, h, a, 0, Math.PI * 2);
    c.fill();
  }
  function grade(c, height, ...stops) {
    const g = c.createLinearGradient(0, 0, 0, height);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  paint('wood', 512, 256, (c, w, h) => {
    rectangle(c, '#fff5ea', 0, 0, w, h);
    for (let j = 0; j < 620; j++) {
      const y = random() * h,
        x = random() * w * 0.7 - 120;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 125, y + 4, x + 179, y - 5, x + random() * 500 + 36, y + random() * 3 - 1);
      c.lineWidth = 0.55 + random() * 1.6;
      c.strokeStyle = random() > 0.48 ? 'rgba(131,78,40,.075)' : 'rgba(255,255,255,.39)';
      c.stroke();
    }
    for (let i = 0; i < 9; i++) {
      c.strokeStyle = '#82603318';
      c.lineWidth = 0.82;
      const x = random() * w,
        y = random() * h;
      for (let j = 1; j <= 3; j++) {
        c.beginPath();
        c.ellipse(x, y, j * 17, j * 2, -0.02, 0, 2 * Math.PI);
        c.stroke();
      }
    }
  });
  paint('cloth', 256, 256, (c, w, h) => {
    rectangle(c, '#fbfbf6', 0, 0, w, h);
    for (let y = 0; y < h; y += 2) rectangle(c, '#a3958540', 0, y, w, 0.8);
    for (let x = 0; x < w; x += 2) rectangle(c, '#82756930', x, 0, 0.72, h);
  });
  paint('rug', 512, 512, (c, w, h) => {
    rectangle(c, '#416d70', 0, 0, w, h);
    for (const r of [5, 15, 27, 32]) {
      c.lineWidth = r === 15 ? 6 : 2;
      c.strokeStyle = '#ddcbac';
      c.strokeRect(r, r, w - 2 * r, h - 2 * r);
    }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const x = 60 + 56 * i,
          y = 60 + 56 * j;
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.lineWidth = 1.9;
        c.strokeStyle = '#668e89';
        c.strokeRect(-17, -17, 34, 34);
        c.fillStyle = (i + j) % 2 ? '#ddb681' : '#84a49d';
        c.fillRect(-4, -4, 8, 8);
        c.restore();
      }
    for (let i = 0; i < w; i += 2) rectangle(c, '#f2e8c121', i, 0, 0.86, h);
  });
  paint('window', 512, 384, (c, w, h) => {
    rectangle(c, grade(c, h, '#8fd2f6', '#e5f8fe', '#fff8df'), 0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = random() * w,
        y = 28 + random() * 151;
      disc(c, '#fafcf7bb', x, y, 39, 8);
      disc(c, '#fbfcf8bc', x - 12, y + 4, 38, 7);
    }
    for (let i = 0; i < 22; i++) {
      const x = i * 24,
        y = 168 + random() * 71;
      rectangle(c, ['#bad6dd', '#d0dadd', '#f0e9d1'][i % 3], x, y, 30, 120);
      for (let j = 0; j < 6; j++) rectangle(c, '#adc6cf88', x + 5, y + 7 + j * 11, 8, 5);
    }
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 26; i++) {
        const x = i * 22,
          y = 226 + random() * 34 + j * 43;
        disc(c, ['#b9da9e', '#9ecf95', '#7fb584', '#62997a'][j], x, y, 18 + random() * 22);
      }
    for (let j = 0; j < 2; j++) {
      const x = j ? 470 : 21;
      c.strokeStyle = '#637b66';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x, 400);
      c.lineTo(x, 110);
      c.moveTo(x, 276);
      c.lineTo(x + (j ? -78 : 78), 202);
      c.stroke();
      for (let i = 0; i < 82; i++) {
        const hue = ['#a5cc76', '#cfde8e', '#8dc984', '#6daf77'][i % 4];
        disc(c, hue, x + random() * 134 - 68, 115 + random() * 128, 4 + random() * 23);
      }
    }
    for (let i = 0; i < 7; i++) rectangle(c, '#ecfeff55', i * 103 - 95, 0, 27, h);
  });
  for (let k = 0; k < 3; k++)
    paint('art' + k, 256, 320, (c, w, h) => {
      const palette = ['#df7e50', '#1f7070', '#dfae4b'];
      rectangle(c, '#ffefd2', 0, 0, w, h);
      disc(c, palette[k], k === 1 ? 99 : 163, 97, 54);
      disc(c, palette[(k + 1) % 3], 58, 292, 119, 132, 0.7);
      disc(c, palette[(k + 2) % 3], 237, 310, 151, 98, -0.62);
      c.strokeStyle = '#173e3a';
      c.lineWidth = 4.6;
      c.beginPath();
      c.moveTo(128, 290);
      c.quadraticCurveTo(126, 143, 83, 60);
      c.stroke();
      for (let j = 0; j < 5; j++) {
        const x = 87 + 5 * j,
          y = 85 + 36 * j;
        disc(c, '#184840', x - 12, y, 24, 9, 0.92);
        disc(c, '#24645c', x + 30, y + 9, 34, 10, -0.64);
      }
      rectangle(c, '#f4d99c', 17, 23, 22, 5);
      rectangle(c, '#17463e', 17, 33, 32, 3);
    });
  paint('contact', 128, 128, (c, w, h) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#161117bc');
    g.addColorStop(0.32, '#25162a68');
    g.addColorStop(0.72, '#4238391a');
    g.addColorStop(1, '#413e3c00');
    rectangle(c, g, 0, 0, w, h);
  });
  paint('reflection', 512, 256, (c, w, h) => {
    rectangle(c, grade(c, h, '#abd1e6', '#fff1cd', '#635f56', '#15252a', '#a38a6b'), 0, 0, w, h);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        rectangle(c, '#fafdfd', 9 + 35 * i, 67 + 52 * j, 32, 48);
        rectangle(c, '#cceefd', 348 + 36 * i, 73 + 34 * j, 32, 31);
      }
    rectangle(c, '#f9daab', 218, 81, 17, 57);
    rectangle(c, '#fffdeb', 165, 27, 69, 35);
    rectangle(c, '#142e31', 130, 105, 35, 88);
    rectangle(c, '#343034', 276, 82, 43, 62);
  });
  textures.reflection.mapping = T.EquirectangularReflectionMapping;
  return textures;
}
