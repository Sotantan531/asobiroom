type Context = CanvasRenderingContext2D;
const red = '#cf2b23',
  blue = '#10549b',
  dark = '#19273e',
  paper = '#fff4d0';
const paint = (ctx: Context, colour: string, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
};
const family = '"Hiragino Maru Gothic ProN","Noto Sans JP","Yu Gothic UI",sans-serif';
function type(
  c: Context,
  value: string,
  colour: string,
  x: number,
  y: number,
  size: number,
  max: number,
  align: CanvasTextAlign = 'left',
) {
  c.fillStyle = colour;
  c.font = '900 ' + size + 'px ' + family;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(value, x, y, max);
}
function line(c: Context, colour: string, x1: number, y1: number, x2: number, y2: number, size: number) {
  c.strokeStyle = colour;
  c.lineWidth = size;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}
function frame(c: Context, w: number, h: number) {
  paint(c, paper, 0, 0, w, h);
  c.save();
  const edges = [
    [0, 0, w],
    [w, 0, h],
    [w, h, w],
    [0, h, h],
  ];
  edges.forEach(([x, y, len], i) => {
    c.save();
    c.translate(x, y);
    c.rotate((i * Math.PI) / 2);
    for (let a = -95; a < len; a += 142) {
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        c.moveTo(a + j * 71, 0);
        c.lineTo(a + 42 + j * 71, 0);
        c.lineTo(a + 17 + j * 71, 26);
        c.lineTo(a - 25 + j * 71, 26);
        c.closePath();
        c.fillStyle = j ? red : blue;
        c.fill();
      }
    }
    c.restore();
  });
  c.restore();
}
function seal(c: Context, x: number, y: number, station: string, date: string, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(-0.274);
  c.strokeStyle = red;
  for (const r of [103, 91]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    if (r === 103) {
      c.fillStyle = 'rgba(255,251,229,.89)';
      c.fill();
    }
    c.lineWidth = r === 103 ? 9 : 3;
    c.stroke();
  }
  type(c, 'AIR MAIL', red, 0, -44, 27, 156, 'center');
  type(c, station, red, 0, 0, 33, 159, 'center');
  type(c, date, red, 0, 47, 23, 143, 'center');
  for (const s of [-1, 1]) line(c, red, -85, 24 * s, 85, 24 * s, 3);
  c.restore();
}
function atlas(c: Context, x: number, y: number, width: number) {
  c.save();
  c.translate(x, y);
  c.scale(width / 800, width / 800);
  c.lineCap = 'round';
  c.strokeStyle = '#077c94';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(9, 120);
  c.bezierCurveTo(110, 5, 252, 2, 364, 92);
  c.bezierCurveTo(510, 209, 625, 82, 740, 55);
  c.setLineDash([12, 18]);
  c.stroke();
  c.setLineDash([]);
  c.translate(739, 55);
  c.rotate(-0.317);
  c.fillStyle = red;
  c.beginPath();
  c.moveTo(58, -5);
  c.lineTo(-38, -47);
  c.lineTo(-16, -5);
  c.lineTo(-43, 43);
  c.closePath();
  c.fill();
  line(c, paper, -20, 0, 40, -5, 4);
  c.restore();
}
export const formats = ['正方形', '縦長', '横長'] as const;
const pixels = [
  [1080, 1080],
  [1080, 1920],
  [1200, 630],
] as const;
export const pictures = [
  [77, 65, 926, 595],
  [77, 210, 926, 795],
  [72, 67, 607, 496],
] as const;
export type Note = {
  place: string;
  resident: string;
  status: string;
  message: string;
  quantity: string;
  date: string;
};
function shot(c: Context, src: HTMLCanvasElement, size: number) {
  const [left, top, width, height] = pictures[size];
  if (!src.width || !src.height) throw Error('Frame not ready');
  paint(c, '#d1a257', left - 14, top - 11, width + 28, height + 32);
  paint(c, '#fffefa', left - 14, top - 14, width + 28, height + 28);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(src, left, top, width, height);
  return { left, top, width, height };
}

// Called inside the render pass, before WebGL releases the default buffer.
// A full-size copy exists only while the player is viewing the postcard.
export function compose(canvas: HTMLCanvasElement, src: HTMLCanvasElement, size: number, note: Note) {
  const c = canvas.getContext('2d', { alpha: false });
  if (!c) throw Error('No card context');
  const [w, h] = pixels[size];
  canvas.width = w;
  canvas.height = h;
  frame(c, w, h);
  const tall = size === 1,
    wide = size === 2;
  const box = shot(c, src, size);
  const x = wide ? 727 : 78;
  const width = wide ? w - x - 53 : w - x * 2;
  seal(
    c,
    box.left + box.width - (wide ? 38 : 73),
    box.top + box.height - (wide ? 28 : 59),
    note.place,
    note.date,
    wide ? 0.69 : 1.12,
  );
  const header = tall ? 113 : wide ? 98 : 734;
  paint(c, blue, x, header - (tall ? 42 : 33), width, tall ? 89 : 64);
  type(
    c,
    'ASOBI ISLAND    •    AIR POST',
    paper,
    x + width / 2,
    header,
    tall ? 47 : wide ? 28 : 34,
    width - 32,
    'center',
  );
  if (tall) atlas(c, 90, 991, 960);
  const base = tall ? 1263 : wide ? 205 : 842;
  type(c, note.place + '郵便局', dark, x, base, tall ? 88 : wide ? 52 : 65, width);
  type(c, note.resident + ' より', blue, x, base + (tall ? 114 : 77), tall ? 53 : wide ? 31 : 41, width);
  line(c, '#d8ad65', x, base + (tall ? 181 : 112), x + width, base + (tall ? 181 : 112), 4);
  if (!wide && !tall) {
    type(c, note.status + '　' + note.quantity, red, x, 1003, 35, width);
    return;
  }
  type(c, note.status, red, x, base + (tall ? 237 : 159), tall ? 58 : wide ? 36 : 46, width);
  type(c, note.quantity, dark, x, base + (tall ? 342 : 225), tall ? 46 : wide ? 29 : 42, width);
  type(c, note.message, dark, x, base + (tall ? 454 : 307), tall ? 45 : wide ? 27 : 37, width);
  if (tall) {
    line(c, red, x, 1800, x + width, 1800, 5);
    type(c, 'ASOBIROOM    /    島の郵便局', blue, x + width / 2, 1841, 28, width, 'center');
  }
}
export function print(canvas: HTMLCanvasElement) {
  return new Promise<File>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], 'asobi-island-postcard.png', { type: 'image/png' }))
          : reject(Error('Cannot encode')),
      'image/png',
    );
  });
}
export function save(file: File) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(file);
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
