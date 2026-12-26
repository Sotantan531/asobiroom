import { ink, bronze, ivory, white } from './enamel.js';
import { diamond, heart } from './plates.js';

export function lotus(a) {
  const { place, bevel, flare, jewel } = a;
  for (let i = -3; i <= 3; i++)
    place(
      128,
      133,
      1,
      i * 0.45,
      () => {
        place(-128, -133, 1, 0, () =>
          bevel('M128 132Q79 75 128 15Q179 75 128 132', i % 2 ? 'jade' : 'rose', a.brass, 3),
        );
      },
      1 - Math.abs(i) * 0.06,
    );
  place(8, -5, 0.94, 0, () => bevel('M128 132Q79 75 128 15Q179 75 128 132', 'rose', a.brass, 3));
  jewel(128, 108, 26, 'gold');
  a.star(128, 106, 17, 'ruby');
  flare(118, 92, 19);
}
export function match(a) {
  const { g, place, shape, bevel, flare, jewel, oval, line, grad, brass } = a;
  bevel('M210 54Q150 22 56 17L92 45L15 26L60 79L23 73L115 138L197 125Z', 'blue', brass, 5);
  const m = g.createRadialGradient(134, 58, 11, 161, 85, 61);
  [white, '#fffee1', '#b6d6ed', '#537295'].forEach((c, i) => m.addColorStop(i / 3, c));
  oval(161, 85, 61, 61, m, ink, 6);
  oval(161, 85, 58, 58, null, brass, 3);
  for (let j = 0; j < 5; j++)
    place(161, 85, 1, (j * 2 * Math.PI) / 5, () => {
      shape('M-17 -51Q0 -60 17 -51L10 -42H-10Z', ink);
      line('M0 -42V-17M-16 -51L-33 -37', ink, 3);
    });
  shape('M161 63l22 16l-9 26h-26l-9 -26Z', ink);
  flare(142, 37, 17);
}
export function together(a) {
  a.place(-10, 43, 0.77, -0.25, () => heart(a, 'ruby'));
  a.place(91, 0, 0.76, 0.26, () => heart(a, 'rose'));
  a.star(124, 82, 17);
}
export function bolt(a) {
  const { bevel, flare, line, brass } = a;
  a.wings('ruby');
  bevel('M125 15H193L141 67H180L65 152L107 89H69Z', 'gold', brass, 5);
  line('M129 25H161L127 61M138 93L100 122', white, 4);
  flare(132, 24, 17);
}
export function invitations(a) {
  for (const [x, y, r, c] of [
    [80, 16, 0.34, 'rose'],
    [-13, 80, -0.38, 'blue'],
    [29, 58, 0, 'gold'],
  ])
    a.place(x, y, 0.76, r, () => {
      a.bevel(a.plate(28, 19, 198, 90), c, a.brass, 4);
      a.shape('M27 19H226L127 83Z', ivory, ink, 5);
      a.jewel(127, 77, 17, 'ruby');
    });
  a.flare(182, 72, 22);
}
export function stripes(a) {
  a.wings('blue');
  for (let i = 2; i >= 0; i--)
    a.place(0, 36 * i, 1, 0, () => {
      a.bevel('M67 43L128 12L189 43L177 69L128 46L79 69Z', ['gold', 'ruby', 'blue'][i], a.brass, 4, 14, 72);
      a.line('M80 46L128 23L176 46', white, 3);
    });
  a.flare(128, 18, 20);
}
export function rocket(a) {
  const { place, bevel, flare, line, brass, jewel, star } = a;
  place(96, -60, 1, 0.64, () => {
    bevel('M101 80Q68 83 75 139L106 116H150L181 139Q188 83 155 80Z', 'ruby', brass, 4);
    bevel('M128 5Q81 45 105 116H151Q175 45 128 5', 'ice', a.silver, 4);
    bevel('M104 43L128 6L152 43Z', 'ruby', brass, 3);
    jewel(128, 71, 19, 'blue');
    bevel('M111 123L128 174L145 123Z', 'gold', brass, 4);
    line('M129 129V149', white, 5);
  });
  star(74, 34, 15);
  star(172, 118, 18);
  flare(180, 20, 17);
}
export function reversal(a) {
  for (const s of [1, -1])
    a.place(s > 0 ? 0 : 256, s > 0 ? 0 : 168, 1, s > 0 ? 0 : Math.PI, () => {
      a.bevel(
        'M33 112C27 41 111 -5 171 36L184 17L194 83L128 68L146 53Q82 43 33 112',
        s > 0 ? 'ruby' : 'blue',
        a.brass,
        5,
      );
    });
  a.jewel(128, 84, 19, 'gold');
  a.flare(118, 77, 20);
}
export function sun(a) {
  for (let i = 0; i < 16; i++)
    a.place(128, 83, 1, (i * Math.PI) / 8, () => {
      a.shape('M-13 -36L-10 -58L0 -74L10 -58L13 -36Z', a.brass, ink, 4);
      a.shape('M0 -68V-37L-10 -52Z', ivory);
    });
  a.jewel(128, 83, 46, 'gold');
  a.line('M128 53V83L151 92', ink, 8);
  a.line('M128 53V83L151 92', ivory, 3);
  a.jewel(128, 83, 9);
  a.flare(106, 53, 24);
}
export function phoenix(a) {
  const { place, bevel, shape, flare, line, brass, jewel } = a;
  for (const s of [1, -1])
    place(
      s > 0 ? 0 : 256,
      0,
      s,
      0,
      () => {
        bevel('M111 65Q54 66 16 15Q21 65 61 79L25 64Q41 108 99 109L63 119Q92 146 145 111L138 78Z', 'ruby', brass, 4);
        shape('M34 49Q63 68 105 72L115 113L44 81L95 94Z', brass);
        line('M47 63L104 83', ivory, 4);
      },
      1,
    );
  bevel('M128 148Q87 76 135 47L125 23L146 41L176 19L164 44L181 54L149 63Q121 79 142 109Z', 'violet', brass, 4);
  jewel(148, 51, 7, 'ruby');
  place(78, 68, 0.39, 0, () => diamond(a, 'gold'));
  flare(111, 87, 21);
}
export function hourglass(a) {
  a.wings('violet');
  for (const s of [1, -1])
    a.place(s > 0 ? 0 : 256, s > 0 ? 0 : 168, 1, s > 0 ? 0 : Math.PI, () => {
      a.bevel('M81 25H175Q172 64 130 86H126Q84 64 81 25Z', 'blue', a.silver, 4);
      a.shape(s > 0 ? 'M100 47H156L128 82Z' : 'M92 29H164L128 63Z', a.brass, bronze, 2);
      a.bevel(a.plate(66, 14, 124, 18), 'gold', a.brass, 3, 14, 31);
    });
  a.line('M128 81V113', a.brass, 5);
  a.flare(107, 50, 17);
}
