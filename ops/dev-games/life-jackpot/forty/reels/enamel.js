// Original vector dies. Units: 256 x 168 per symbol. Keep the drawings independent
// of device fonts except intentional Japanese/Latin lettering on the plates.
export const ink = '#200f2c',
  bronze = '#772415',
  ivory = '#fff9d7',
  white = '#fff';
export const colors = {
  gold: ['#fff991', '#f6aa12', '#a04307', '#551621'],
  ruby: ['#ff8661', '#f41136', '#a20931', '#500530'],
  blue: ['#77faff', '#008dfd', '#1137b8', '#221369'],
  violet: ['#f3adff', '#ae52fd', '#4f1ea8', '#250b51'],
  rose: ['#ffb8ef', '#ff369b', '#cb0857', '#660736'],
  jade: ['#d7ff5b', '#50e525', '#048256', '#044842'],
  ice: ['#fff', '#c4eeff', '#5073a2', '#171d43'],
  navy: ['#6685aa', '#303b5c', '#131430', '#040923'],
};

export function atelier(g) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  function grad(x, y, a, b, ...list) {
    const m = g.createLinearGradient(x, y, a, b);
    list.forEach((col, i) => m.addColorStop(i / (list.length - 1), col));
    return m;
  }
  const brass = grad(
    0,
    10,
    0,
    158,
    '#ffea6d',
    '#fffeb6',
    '#df8201',
    '#fffbd1',
    '#ffbf20',
    '#ac4908',
    '#ffcb3a',
    '#ffffa7',
  );
  const silver = grad(0, 14, 0, 155, '#a6cffc', '#fff', '#475583', '#d2f3ff', '#788cac', '#e9ffff', '#47527b');
  const spec = grad(0, 15, 0, 118, '#ffffff99', '#ffffff35', '#ffffff00');
  function place(x, y, s, r, action, sy = s) {
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.scale(s, sy);
    action();
    g.restore();
  }
  function shape(d, fill, stroke, width = 2) {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke(p);
    }
    return p;
  }
  const line = (d, col, width) => shape(d, null, col, width);
  function oval(x, y, w, h, col, stroke, width = 2, r = 0) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, r, 0, 2 * Math.PI);
    return shape(p, col, stroke, width);
  }
  function plate(x, y, w, h, round = 4) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, round);
    return p;
  }
  function jewel(x, y, r, c = 'ruby') {
    const [a, b, d, e] = colors[c],
      m = g.createRadialGradient(x - 0.28 * r, y - 0.5 * r, 0.08 * r, x, y, 1.2 * r);
    [white, a, b, d, e].forEach((k, i) => m.addColorStop(i / 4, k));
    oval(x, y, r, r, m, ink, r * 0.32);
    oval(x, y, r * 0.98, r * 0.98, null, brass, r * 0.2);
    oval(x - 0.32 * r, y - 0.44 * r, 0.22 * r, 0.16 * r, white);
    line(
      'M' + (x - 0.4 * r) + ' ' + (y + 0.56 * r) + 'q' + 0.4 * r + ' ' + 0.24 * r + ' ' + 0.8 * r + ' 0',
      a,
      r * 0.11,
    );
  }
  function flare(x, y, r) {
    place(x, y, r / 20, -0.11, () => {
      shape('M0 -23C1 -4 3 -2 18 0C3 1 2 5 0 23C-2 5 -3 1 -18 0C-3 -2 -1 -4 0 -23', white, '#ffda6f78', 1.5);
    });
  }
  function bevel(d, c = 'ruby', rim = brass, edge = 5, start = 12, end = 144) {
    const [a, b, f, h] = colors[c];
    const p = typeof d === 'string' ? new Path2D(d) : d;
    place(-1, 4, 1, 0, () => shape(p, h, ink, edge * 2 + 4));
    shape(p, h, ink, edge * 2 + 4);
    line(p, rim, edge * 2);
    shape(p, grad(0, start, 0, end, a, b, f, b, h), h, 3);
    g.save();
    g.clip(p);
    line(p, '#fff6baaf', 6);
    shape('M-4 -9H264V37 Q130 94 -4 52Z', spec);
    g.restore();
    return p;
  }
  function type(str, x, y, w, size, fill, stroke = ink, width = 3, serif = false) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font =
      '900 ' + size + 'px ' + (serif ? '"Noto Serif CJK JP","YuMincho",serif' : 'Arial,"Noto Sans CJK JP",sans-serif');
    if (width) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.strokeText(str, x, y, w);
    }
    g.fillStyle = fill;
    g.fillText(str, x, y, w);
  }
  function star(x, y, r, c = 'gold') {
    const pt = (i, k) => [x + Math.sin((i * Math.PI) / 5) * k, y - Math.cos((i * Math.PI) / 5) * k];
    const rim = Array.from({ length: 10 }, (_, i) => pt(i, i % 2 ? r * 0.47 : r));
    const p = 'M' + rim.join('L') + 'Z';
    bevel(p, c, brass, r * 0.076, y - r, y + r);
    rim.forEach((point, i) =>
      shape(
        'M' + point + 'L' + rim[(i + 1) % 10] + 'L' + x + ',' + y + 'Z',
        (i % 2 ? ['#69203375', '#620f313d'] : ['#fffe9780', '#fffde479'])[+(i < 5)],
      ),
    );
    line('M' + pt(0, r * 0.78) + 'L' + pt(1, r * 0.38) + 'L' + pt(2, r * 0.78), white, r * 0.043);
  }
  function wings(c = 'blue') {
    const [a, b, f] = colors[c];
    for (const sign of [1, -1])
      place(
        sign > 0 ? 0 : 256,
        0,
        sign,
        0,
        () => {
          bevel(
            'M94 57Q57 54 9 24Q13 50 39 65L17 56Q23 80 52 90L29 84Q42 110 75 110L53 114Q68 129 108 126L113 76Z',
            c,
            brass,
            3,
          );
          for (let j = 0; j < 3; j++) {
            place(12 * j, 24 * j, 1, 0, () => {
              shape('M23 41Q48 54 81 61L95 75Q55 67 23 41', a);
              shape('M27 49Q47 64 99 75L93 80Q55 70 27 49', f);
              line('M30 47L57 58', white, 2);
            });
          }
          line('M21 38Q58 57 88 56', b, 2);
        },
        1,
      );
  }
  return { g, grad, place, shape, line, oval, plate, jewel, flare, bevel, type, star, wings, brass, silver, spec };
}
