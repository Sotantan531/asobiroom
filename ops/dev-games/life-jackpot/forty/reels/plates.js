import { ink, bronze, ivory, white, colors } from './enamel.js';

export function seven(a, id) {
  const { g, shape, grad, line, place, flare, brass, bevel, jewel, star } = a;
  const c = { red7: 'ruby', blue7: 'blue', gold7: 'gold', rainbow7: 'violet' }[id];
  // Swept kick, inset triangles and an open lower counter, milled as one solid.
  const d = 'M32 19L52 29Q112 5 182 25L222 13L211 46Q155 91 148 145L67 145Q105 87 162 53Q113 67 70 56L44 82Z';
  if (id === 'gold7' || id === 'rainbow7') a.wings(id === 'gold7' ? 'ruby' : 'violet');
  bevel(d, c, brass, 7, -12, 127);
  const p = new Path2D(d);
  g.save();
  g.clip(p);
  if (id === 'rainbow7') {
    shape(p, grad(95, 134, 184, 11, '#c433ec', '#265eff', '#29f9ff', '#00cd5d', '#ffde16', '#f75b12', '#ef2662'));
    line(p, '#5a086389', 10);
    line(p, white, 3);
  }
  shape('M32 19L53 29Q112 7 182 25L222 13L190 41Q99 17 63 40L50 63Z', '#fff8aa3a');
  shape('M206 39L214 23Q134 104 106 130L74 142Q114 84 206 39', '#fff8dc61');
  shape('M71 144L103 130L134 130L148 145Z', '#ffe18885');
  shape('M131 128Q144 81 214 38L162 141L148 150Z', '#5a063851');
  shape('M30 16L51 59L44 83Z', '#770a4266');
  line('M54 36Q89 18 129 26M100 112L139 78', ivory, 4);
  line('M116 130L129 130Q138 100 155 86', '#fff09a', 2.5);
  line('M55 43Q98 26 148 35', '#fff', 2);
  g.restore();
  if (c === 'gold') star(62, 44, 12, 'ruby');
  if (c === 'violet') jewel(65, 43, 11, 'gold');
  flare(45, 29, 21);
  flare(150, 135, 17);
  flare(205, 29, 12);
}

export function bell(a) {
  const { grad, oval, bevel, shape, line, place, flare, brass, jewel } = a;
  place(26, -23, 1, 0.24, () => {
    oval(126, 30, 17, 17, null, ink, 13);
    oval(126, 30, 17, 17, null, brass, 7);
    bevel('M41 115C78 102 49 38 117 29Q174 22 184 79Q193 106 211 111L213 124L43 128Z', 'gold', brass, 4);
    shape(
      'M59 111C90 83 68 45 119 34Q157 27 175 68Q179 94 200 109Z',
      grad(65, 0, 183, 0, '#b33e04', '#ffe04b', '#fffdd8', '#ffdf42', '#ffa405', '#8d3209', '#ffc025'),
    );
    shape('M130 36C155 41 158 64 161 94L187 100C171 74 182 39 130 36', '#8c46153f');
    line('M80 86Q130 75 173 85', bronze, 4);
    line('M81 82Q126 72 172 81', '#ffd432', 3);
    line('M82 94Q125 80 174 90', '#fff8c3', 4);
    oval(128, 120, 86, 19, brass, ink, 5);
    oval(128, 124, 77, 11, grad(0, 112, 0, 139, ink, '#5c1908', '#fc982e'), bronze, 3);
    jewel(128, 133, 15, 'gold');
    line('M59 117Q109 96 197 113', white, 4);
    flare(95, 57, 22);
  });
}

export function cherries(a) {
  const { grad, g, oval, place, shape, line, flare, brass } = a;
  line('M83 102Q119 68 126 18Q167 38 173 88', ink, 14);
  line('M83 102Q119 68 126 18Q167 38 173 88', brass, 8);
  shape('M132 22Q94 -8 41 37Q101 63 132 22', grad(74, 16, 86, 47, '#e5ff53', '#3bc605', '#007a31'), ink, 5);
  line('M58 35Q94 24 122 24', '#e3ff7a', 3);
  line('M73 32L91 39M87 29L100 17M97 27L108 32', '#eeff775e', 2);
  for (const [x, y, r] of [
    [175, 101, 0.22],
    [83, 110, -0.17],
  ])
    place(x, y, 1, r, () => {
      const m = g.createRadialGradient(-24, -20, 3, 0, -4, 58);
      ['#ffb5a1', '#ff3829', '#e70523', '#c80642', '#570733', '#ff2748'].forEach((v, i) => m.addColorStop(i / 5, v));
      const p = 'M0 -37C-51 -52 -69 18 -22 38Q6 49 35 32C68 2 39 -55 0 -37';
      shape(p, m, ink, 8);
      line(p, '#ffdd50', 2.4);
      shape('M-40 1Q-16 19 34 -12Q29 -30 4 -33Q-31 -34 -40 1', '#fff6c429');
      line('M-10 -33Q0 -25 13 -33', '#6d1920', 4);
      line('M10 35Q29 31 35 20', '#ff979e', 3);
      oval(-24, -17, 12, 7, white, null, 0, -0.6);
      oval(-19, -5, 4, 3, white);
    });
  flare(151, 82, 16);
}

export function melon(a) {
  const { grad, oval, place, shape, line, flare, brass } = a;
  place(-12, 28, 1, -0.23, () => {
    const p = 'M25 50Q115 31 230 50Q221 143 128 147Q36 144 25 50';
    shape(p, grad(0, 52, 0, 145, '#64ca18', '#0fb33f', '#006049'), ink, 8);
    line(p, brass, 2);
    shape('M34 52H221Q204 132 130 134Q53 131 34 52', '#e3ff9d');
    shape('M40 55H216Q190 126 129 127Q65 123 40 55', grad(0, 51, 0, 134, '#ff8683', '#ee0732', '#a00a37'));
    for (let i = 0; i < 10; i++) {
      const t = 0.47 + i * 0.244;
      oval(128 + Math.cos(t) * 70, 50 + Math.sin(t) * 53, 7, 3.6, ink, '#ff6868', 1, t);
      if (i % 2) oval(128 + Math.cos(t) * 43, 50 + Math.sin(t) * 32, 5, 2.5, ink, null, 0, t);
    }
    shape('M28 51L85 21Q171 14 226 50Q155 72 28 51', '#ff4f38', ink, 5);
    line('M57 48Q128 59 205 48', '#ffdb99', 4);
    for (let i = 0; i < 7; i++) oval(92 + 16 * i, 34 + (i % 2) * 7, 4, 2, '#62082b');
    flare(64, 47, 15);
  });
}
export function diamond(a, c = 'blue') {
  const { grad, g, shape, line, flare, brass, bevel } = a;
  const [A, B, C, D] = colors[c];
  bevel('M70 20H186L224 58L128 146L32 58Z', c, brass, 5);
  const top = [
    [35, 58],
    [72, 22],
    [91, 58],
    [106, 22],
    [128, 58],
    [150, 22],
    [165, 58],
    [185, 22],
    [221, 58],
  ];
  for (let i = 0; i < 7; i++)
    shape('M' + top.slice(i, i + 3).join('L') + 'Z', [B, A, white, C, A, B, D][i], ivory, 1.5);
  const base = [
    [35, 58],
    [65, 58],
    [91, 58],
    [128, 58],
    [165, 58],
    [192, 58],
    [221, 58],
  ];
  for (let i = 0; i < 6; i++)
    shape(
      'M128 143L' + base[i] + 'L' + base[i + 1] + 'Z',
      grad(0, 58, 0, 143, [A, C, B, white, C, B][i], [D, A, white, B, B, D][i]),
      white,
      1,
    );
  shape('M36 56L71 20L171 21L81 101Z', '#ffffff38');
  line('M40 58H215', white, 4);
  flare(71, 26, 26);
  flare(172, 88, 14);
}

export function heart(a, c = 'rose') {
  const { g, grad, shape, line, oval, flare, bevel, brass } = a;
  const p = bevel('M128 146C120 138 19 103 37 48Q53 0 111 28L128 42C170 -8 232 29 218 75Q213 103 128 146', c, brass, 7);
  g.save();
  g.clip(p);
  shape('M39 51Q76 159 217 48Q189 133 128 158Q45 117 39 51', '#5c00343d');
  shape('M48 64Q47 19 94 29Q66 29 48 64M138 47Q174 3 207 48Q174 38 138 47', white);
  line('M143 125Q200 96 206 72', colors[c][0], 4);
  oval(72, 44, 17, 8, '#fffada', null, 0, -0.5);
  oval(53, 60, 5, 5, white);
  g.restore();
  flare(187, 31, 23);
  flare(90, 120, 12);
}

export function crown(a) {
  const { g, grad, shape, line, oval, jewel, flare, bevel, brass, star } = a;
  bevel('M36 51L77 80L83 33L109 70L128 21L151 70L178 30L181 82L221 52L200 133Q128 146 55 133Z', 'gold', brass, 4);
  shape(
    'M56 86L83 97L89 62L111 88L128 49L145 88L171 59L178 96L203 85L195 116Q130 103 63 116Z',
    grad(0, 57, 0, 115, '#ff2532', '#980631', '#400635'),
    bronze,
    3,
  );
  for (const [x, y] of [
    [36, 51],
    [83, 33],
    [128, 21],
    [178, 30],
    [221, 52],
  ])
    jewel(x, y, x === 128 ? 13 : 10, x === 128 ? 'ruby' : 'gold');
  star(128, 89, 28);
  jewel(128, 88, 10, 'blue');
  for (let i = -3; i <= 3; i++) jewel(128 + i * 20, 125 + 0.55 * i * i, 7, i % 2 ? 'ruby' : 'blue');
  flare(80, 30, 20);
  flare(199, 102, 15);
}

export function cup(a) {
  const { grad, shape, line, oval, flare, bevel, brass, star, plate } = a;
  const ears = 'M63 39H34Q33 95 100 96M190 39H222Q220 95 158 96';
  line(ears, ink, 18);
  line(ears, brass, 12);
  line(ears, '#fff5aa', 3);
  bevel('M64 24H192Q190 89 139 102L145 126H111L117 102Q72 95 64 24', 'gold', brass, 4);
  shape(
    'M69 31Q79 94 125 100Q170 97 187 30Z',
    grad(68, 0, 192, 0, '#d2340b', '#ffdf52', '#fffdc5', '#fcb411', '#ae3400', '#ffd313'),
  );
  oval(128, 23, 64, 10, bronze, ink, 5);
  oval(128, 23, 63, 9, null, brass, 4);
  bevel(plate(80, 121, 96, 24, 4), 'navy', brass, 4);
  shape(plate(103, 126, 50, 13), brass, ink, 1);
  star(128, 61, 27, 'ruby');
  flare(93, 36, 23);
  flare(205, 74, 13);
}
export function book(a) {
  const { grad, shape, line, oval, flare, bevel, brass, star, place, jewel } = a;
  bevel('M21 43L117 38L230 43V135Q178 127 128 148Q72 128 21 135Z', 'ruby', brass, 4);
  for (const sign of [1, -1])
    place(
      sign > 0 ? 0 : 256,
      0,
      sign,
      0,
      () => {
        shape('M32 45V122Q85 116 128 137V45Z', brass, ink, 3);
        shape(
          'M33 24Q97 14 128 43V131Q76 107 33 114Z',
          grad(33, 0, 128, 0, '#d49b52', '#fffdd9', '#fff', '#f6d889', '#a26d43'),
          ink,
          4,
        );
        for (let y = 48; y <= 100; y += 12)
          line('M46 ' + y + 'q34 -4 65 8', y === 48 ? '#941832' : '#916954', y === 48 ? 6 : 3);
      },
      1,
    );
  shape('M145 42L163 35V144L152 131L141 149Z', '#cf1130', ink, 2);
  jewel(127, 79, 23, 'blue');
  star(127, 79, 12);
  flare(40, 25, 14);
}
