import { ink, bronze, white, ivory, colors } from './enamel.js';
import { diamond, heart } from './plates.js';

export function shield(a, title, c, feather) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, star } = a;
  if (feather) wings(feather);
  else
    for (let i = 0; i < 24; i++)
      place(128, 82, 1, (i * Math.PI) / 12, () => {
        shape('M-8 -44L0 -71L8 -44Z', i % 2 ? brass : silver, ink, 3);
      });
  bevel('M128 10L211 45L198 112L128 151L58 112L45 45Z', c, brass, 4);
  for (let i = 0; i < 14; i++)
    place(128, 82, 1, (i * Math.PI) / 7, () => {
      shape('M-13 -2L0 -52L13 -2Z', i % 2 ? '#ffeab334' : '#110e303d');
    });
  shape('M128 14L203 48L186 105L128 149L74 114L52 48Z', '#24072c52');
  line('M62 48L128 22L194 48M65 107L128 140L191 107', brass, 4);
  place(128, 82, 1, -0.12, () => {
    type(title, 1, 3, 166, 80, ink, ink, 17, true);
    type(title, 0, 0, 166, 80, ivory, brass, 11, true);
    type(title, 0, -1, 166, 80, grad(0, -32, 0, 32, white, ivory, '#ffca2c', white), colors[c][3], 4, true);
  });
  jewel(128, 18, 10, c);
  jewel(128, 144, 9, c);
  flare(67, 42, 21);
  flare(196, 95, 12);
}
export function bar(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  bevel(plate(19, 36, 218, 99, 13), 'navy', brass, 6);
  line('M34 49H222M34 121H222', brass, 4);
  type('BAR', 128, 91, 189, 75, '#e50f30', ink, 9);
  type('BAR', 128, 86, 189, 75, silver, white, 3);
  for (const x of [33, 223]) {
    jewel(x, 49, 6);
    jewel(x, 121, 6);
  }
  flare(66, 58, 16);
  flare(214, 117, 21);
}
export function replay(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  for (const s of [1, -1])
    place(s === 1 ? 0 : 256, s === 1 ? 0 : 168, 1, s === 1 ? 0 : Math.PI, () => {
      bevel('M55 78C73 26 156 13 195 47L206 35L217 72L159 68L175 56C132 34 80 46 55 78', 'blue', silver, 4);
    });
  place(128, 84, 1, -0.04, () => {
    type('REPLAY', 0, 4, 207, 48, ink, ink, 15);
    type('REPLAY', 0, 0, 207, 48, grad(0, -22, 0, 16, '#a8fdff', '#09afff', '#0345ca'), white, 6);
  });
  flare(151, 32, 18);
}
export function eclipse(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  bevel('M28 80L87 45L128 57L169 45L228 80L166 113L128 102L90 113Z', 'navy', silver, 4);
  for (const x of [65, 191]) line('M' + x + ' 80h' + (x < 128 ? 30 : -30), silver, 3);
  oval(128, 81, 37, 37, ink, silver, 4);
  shape('M145 53A31 31 0 1 0 149 105A30 30 0 0 1 145 53', silver);
  flare(143, 76, 15);
}
export function cash(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  place(-9, 45, 1, -0.31, () => {
    bevel(plate(38, 44, 178, 84), 'gold', brass, 5);
    for (let y = 111; y < 127; y += 4) line('M42 ' + y + 'h171', ivory, 2);
    shape(plate(38, 30, 178, 82), grad(0, 30, 0, 110, '#b8ff87', '#47d69d', '#058260'), ink, 5);
    line(plate(46, 38, 162, 66), ivory, 3);
    oval(128, 70, 31, 27, '#068757', ivory, 4);
    type('¥', 128, 73, 55, 52, ivory, ink, 2);
    for (const x of [68, 188]) oval(x, 71, 12, 12, ivory, '#005742', 3);
    shape('M79 29H102V130H79Z', brass, bronze, 3);
    flare(80, 28, 17);
    flare(186, 109, 12);
  });
}
export function letter(a, kind) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  const c = kind === 'pass' ? 'ruby' : 'blue';
  bevel(plate(38, 49, 180, 90, 6), c, brass, 5);
  shape('M38 55L128 13L218 55V116H38Z', brass, ink, 5);
  shape(plate(58, 19, 140, 105), grad(0, 23, 0, 121, white, '#fffdcc', '#e8ce81'), ink, 5);
  line(plate(66, 26, 124, 83), brass, 2);
  type(kind === 'pass' ? '合格' : '内定', 128, 62, 108, 49, colors[c][2], colors[c][2], 2, true);
  shape('M40 64L127 106L216 64V137H40Z', grad(0, 70, 0, 135, ...colors[c]), ink, 4);
  line('M41 131L102 98M215 131L155 98', brass, 4);
  jewel(128, 109, 19, 'gold');
  a.star(128, 110, 12, c);
  flare(187, 26, 20);
}
export function campus(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  bevel(plate(44, 72, 168, 53), 'navy', brass, 4);
  for (let x = 54; x < 220; x += 30) {
    shape(plate(x - 7, 64, 14, 61), silver, ink, 3);
    line('M' + x + ' 66v53', white, 3);
    shape(plate(x - 10, 114, 20, 10), brass, ink, 2);
  }
  bevel('M26 68L128 16L231 68Z', 'ruby', brass, 6);
  bevel(plate(33, 125, 190, 15), 'ice', brass, 4);
  jewel(128, 45, 16, 'gold');
  line('M128 35V45L137 49', ink, 4);
  flare(70, 48, 17);
}
export function towers(a, startup = false) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  for (const [x, y, c] of [
    [38, 62, 'blue'],
    [147, 43, 'ice'],
    [91, 22, startup ? 'jade' : 'blue'],
  ]) {
    bevel('M' + x + ' 137V' + (y + 14) + 'l42 -14l28 16V137Z', c, silver, 4, y, 140);
    shape('M' + (x + 42) + ' ' + y + 'l27 16V137h-27Z', '#14193995');
    for (let j = y + 23; j < 129; j += 14) {
      line('M' + (x + 7) + ' ' + j + 'l30 -8', '#fffcaa', 5);
      line('M' + (x + 49) + ' ' + (j - 5) + 'l14 6', '#85ecff', 4);
    }
  }
  if (startup) a.star(129, 89, 41);
  else {
    bevel(plate(107, 110, 49, 26), 'navy', brass, 3);
    line('M131 110V135', brass, 3);
  }
  flare(133, 24, 22);
}
export function ring(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  place(-24, 32, 1, -0.23, () => {
    oval(128, 93, 55, 47, null, ink, 29);
    oval(
      128,
      93,
      55,
      47,
      null,
      grad(57, 58, 174, 137, '#bc4804', '#ffda1c', '#fffea5', '#965011', '#ffc72a', '#fffaca', '#b95010'),
      20,
    );
    oval(128, 93, 62, 54, null, ivory, 3);
    place(46, 4, 0.63, 0, () => diamond(a));
    flare(175, 119, 18);
  });
}
export function study(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  place(0, 27, 1, -0.19, () => {
    bevel(plate(64, 22, 120, 119), 'jade', brass, 4);
    shape(plate(69, 116, 111, 21), ivory, ink, 4);
    line('M78 28V111', brass, 6);
    type('A+', 130, 70, 85, 60, white, ink, 6);
  });
  place(218, 13, 1, 0.4, () => {
    shape('M-10 9H10V101L0 124L-10 101Z', brass, ink, 5);
    shape(plate(-10, 0, 20, 17), colors.ruby[1], ink, 4);
    line('M-10 98H10M0 112V120', ink, 4);
  });
  flare(64, 39, 19);
}
export function card(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  place(-19, 27, 1, -0.23, () => {
    bevel(plate(36, 33, 181, 106, 10), 'ice', brass, 4);
    shape(plate(42, 39, 169, 94, 6), ivory);
    shape('M42 45H107V131H42Z', colors.blue[2]);
    a.star(73, 83, 26);
    for (const [y, w] of [
      [70, 54],
      [92, 73],
      [104, 65],
    ])
      line('M120 ' + y + 'h' + w, ink, y === 70 ? 10 : 4);
    flare(160, 35, 20);
  });
}
export function bouquet(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  bevel('M42 57L113 142L162 133L206 45L127 105Z', 'ice', brass, 4);
  for (const [x, y, r, c] of [
    [71, 59, 31, 'rose'],
    [124, 40, 34, 'ruby'],
    [179, 54, 29, 'gold'],
    [134, 78, 26, 'rose'],
  ]) {
    for (let j = 0; j < 5; j++)
      place(x, y, r / 32, (j * 2 * Math.PI) / 5, () => {
        oval(1, -18, 18, 17, grad(0, -34, 0, 0, ...colors[c]), ink, 3);
        line('M-10 -27Q-7 -32 2 -30', white, 2);
      });
    jewel(x, y, 13, 'gold');
  }
  bevel('M129 118L97 107L99 138L129 124L166 132L161 101Z', 'ruby', brass, 3);
  jewel(129, 119, 10, 'gold');
  flare(87, 35, 17);
}
export function contract(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  bevel('M55 17H185V142H55Z', 'gold', brass, 5);
  shape(plate(61, 23, 118, 113), ivory);
  type('契約', 117, 48, 90, 36, ink, ink, 1, true);
  for (let y = 73; y <= 92; y += 9) line('M78 ' + y + 'H146', bronze, 3);
  line('M77 118Q114 75 90 122L117 109L115 122L129 120', '#1d2e79', 3);
  oval(156, 115, 12, 12, null, '#ac0000', 3);
  place(212, 32, 1, 0.64, () => {
    bevel('M-9 0H9L10 70L0 98L-10 70Z', 'navy', brass, 3);
    line('M-10 70H10M0 0V31', brass, 4);
  });
  flare(60, 18, 19);
}
export function chart(a) {
  const { grad, bevel, shape, place, oval, flare, line, jewel, wings, brass, type, silver, plate } = a;
  for (let i = 0; i < 4; i++) bevel(plate(45 + i * 44, 109 - 21 * i, 29, 30 + 21 * i), 'jade', brass, 3);
  bevel('M22 103L85 44L135 59L171 28L158 16H222L212 67L195 49L140 89L91 72Z', 'ruby', brass, 4);
  flare(207, 26, 18);
}
