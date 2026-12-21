// Each line is a chapter, each column is one of its five original story outcomes.
// These are visual choices only. Reopening a stamp never advances a random stream.
import { STAGES } from './catalog.js';
import { locations, postcard } from './postcard.js';
import { mascot, wardrobes } from './stars.js';
import { glint, gemStar, path, box, orb, bloom, vertical, line, stamp, TAU } from './paint.js';
export const frames = [
  'home/sleep/wallet home/sleep/fork hill/sleep/leaf island/sleep/heart home/sleep/music',
  'field/hood/heart town/hood/clover home/hood/hammer books/hood/book workshop/hood/bolt',
  'hill/cap/home field/cap/sun campus/cap/chat field/cap/ring city/cap/star',
  'campus/beret/pen workshop/beret/hammer field/band/bolt stage/bow/music stadium/band/cup',
  'campus/cap/book town/cap/leaf field/grad/clover stage/grad/heart campus/grad/pen',
  'books/phones/pen stadium/band/sun workshop/beret/wrench studio/phones/chat city/phones/star',
  'hill/hood/sign town/scarf/compass island/scarf/sun field/scarf/heart campus/scarf/album',
  'town/scarf/home campus/cap/chat cafe/visor/fork studio/phones/bolt lab/goggle/flask',
  'flight/grad/plane books/grad/pen hill/grad/sign office/grad/chat rail/grad/bell',
  'home/beret/pen rail/phones/train office/beret/chart stage/bow/mic city/beret/planet',
  'island/suite/compass cafe/suite/coffee studio/suite/code rail/suite/bag space/space/star',
  'hill/suite/clover city/suite/heart office/suite/chat hotel/suite/bag stage/suite/star',
].map((line) => line.split(' '));
export function picture(step, entry, job = null) {
  if (job) {
    const [hat, prop] = wardrobes[job.id - 1].split(' ');
    return { step: 12, world: locations[job.id - 1], id: job.id, hat, prop, tier: 4, job, bright: true };
  }
  const tier = Math.max(0, STAGES[step][3].indexOf(entry.value));
  const [world, hat, prop] = frames[step][tier].split('/');
  const exam = entry.exam,
    match = entry.battle;
  const medal = match?.win || exam?.pass;
  const challenge = !!(exam || match);
  const bright = challenge ? !!medal : tier >= 3;
  return {
    step,
    world,
    id: 102 + step * 6 + tier,
    hat: exam ? 'grad' : hat,
    prop: medal ? 'cup' : exam ? 'book' : prop,
    tier,
    challenge,
    bright,
    fever: entry.fever,
    freeze: entry.freeze,
  };
}

const wine = '#452244',
  gold = '#ffbf48',
  fresh = '#fffcdb',
  berry = '#ec4e72',
  blue = '#305593',
  aqua = '#71e0de';
export const W = 836,
  H = 536;
const { sin, cos, PI } = Math;
function at(c, x, y, turn, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  draw();
  c.restore();
}
function triangle(c, x, y, color) {
  path(c, `M${x - 37} ${y}l37 -48 37 48Z`, color, wine, 4);
}
function kite(c, x, y, t) {
  at(c, x, y, 0.43 + 0.19 * sin(t * PI), () => {
    path(c, 'M0 43 Q-21 71 9 91 T12 140', null, fresh, 4);
    for (let j = 0; j < 3; j++)
      at(c, j % 2 ? -3 : 12, 69 + 31 * j, j * 0.4, () =>
        path(c, 'M-13 -6L13 6V-7L-13 6Z', j === 1 ? gold : berry, wine, 2),
      );
    path(c, 'M0 -49L41 -4L0 53L-41 -4Z', berry, wine, 5);
    path(c, 'M0 -46L38 -5H0V50L-38 -5H0Z', gold);
    gemStar(c, 0, 0, 16);
  });
}
function letter(c, x, y, a) {
  at(c, x, y, a, () => {
    box(c, -67, -47, 134, 94, 10, '#f3d195', wine, 5);
    path(c, 'M-65 42L0 -15L65 42', fresh, wine, 2);
    path(c, 'M-65 -42L0 12L65 -42', fresh, wine, 3);
    orb(c, 0, 10, 19, berry, wine, 3);
    gemStar(c, 0, 10, 12);
  });
}
function bouquet(c, x, y, t) {
  at(c, x, y, 0.27 + 0.05 * sin(t * PI), () => {
    path(c, 'M-72 -80L3 76L76 -80L2 -45Z', fresh, wine, 5);
    for (let j = 0; j < 8; j++) {
      const a = (PI * j) / 7;
      orb(c, -55 * cos(a), -65 - 37 * sin(a), 26, j % 3 ? [berry, '#ff8da8'][j % 2] : gold, wine, 4);
      orb(c, -55 * cos(a), -65 - 37 * sin(a), 9, fresh);
    }
    path(c, 'M-62 -54L37 -11L1 75Z', '#8fe4c8', wine, 4);
    path(c, 'M-41 -1L37 20V-6L-40 21Z', berry, wine, 3);
    orb(c, 0, 10, 10, gold, wine, 3);
  });
}
function mapSign(c, x, y, a) {
  at(c, x, y, a, () => {
    box(c, -10, -148, 20, 179, 6, '#aa5636', wine, 4);
    for (let s of [1, -1]) {
      c.save();
      c.scale(s, 1);
      c.translate(0, s === 1 ? -121 : -67);
      path(c, 'M-66 -21H60L83 0L60 21H-66Z', s === 1 ? '#2e7e88' : blue, fresh, 5);
      stamp(c, 2, 0, 36, s === 1 ? 'sun' : 'star', fresh, 2.4);
      c.restore();
    }
  });
}
function paperPlane(c, x, y, a) {
  at(c, x, y, a, () => {
    path(c, 'M-47 -33 L70 0 L-45 35 L-28 5Z', fresh, blue, 4);
    path(c, 'M-28 6 L70 0 L-21 17 L-14 45Z', '#a1d0f9', blue, 3);
    path(c, 'M-16 44 L-7 21 L-22 17Z', blue);
  });
}
function spotlight(c, x, t, hue) {
  c.save();
  c.globalCompositeOperation = 'screen';
  const d = 90 * sin(t * PI * 0.36 + x);
  path(c, `M${x} 0h32L${528 + d} 436H${293 + d}Z`, vertical(c, 0, 440, '#fffbd6b0', hue + '35', hue + '00'));
  bloom(c, x + 12, 10, 68, hue, 0.83);
  c.restore();
}
function pig(c, x, y, t) {
  at(c, x, y, 0.05 * sin(t * PI), () => {
    for (const s of [-1, 1]) box(c, s * 32 - 10, 32, 22, 29, 7, berry, wine, 4);
    path(c, 'M-68 0Q-96 6 -91 -14 Q-84 -31 -77 -14 Q-75 -6 -100 -7', null, wine, 5);
    c.save();
    c.scale(1.23, 1);
    orb(c, 0, 0, 56, '#ff96a0', wine, 4);
    c.restore();
    path(c, 'M13 -42Q16 -76 38 -64L47 -33', berry, wine, 4);
    line(c, -33, -46, -2, -46, wine, 8);
    orb(c, 37, -7, 6, wine);
    box(c, 47, -2, 42, 28, 12, berry, wine, 5);
    for (let k of [58, 74]) orb(c, k, 11, 3, wine);
    const q = (t % 2) / 2;
    if (q < 0.92)
      at(c, -17, -155 + 113 * q * q, 0.42 * t, () => {
        orb(c, 0, 0, 23, gold, wine, 3);
        gemStar(c, 0, 0, 16);
      });
  });
}
function keys(c, x, y, t) {
  at(c, x, y, -0.06, () => {
    box(c, -111, -51, 222, 97, 13, wine, gold, 6);
    for (let i = 0; i < 10; i++) {
      box(c, i * 21 - 104, -32, 19, 65, 3, i === Math.floor(t * 4) % 10 ? '#ffbf4b' : fresh);
      if (i % 3 && i !== 9) box(c, i * 21 - 90, -33, 13, 39, 3, '#211737');
    }
    for (let j = 0; j < 3; j++) {
      const u = (t * 0.48 + j / 3) % 1;
      c.save();
      c.globalAlpha = sin(PI * u);
      stamp(c, -54 + j * 49 + 12 * sin(4 * u), -60 - u * 131, 48, 'music', fresh, 3);
      c.restore();
    }
  });
}
function robot(c, x, y, t) {
  at(c, x, y + 3 * cos(PI * t), 0.09 * sin(PI * t), () => {
    for (let s of [-1, 1]) {
      box(c, 31 * s - 14, 13, 28, 43, 7, blue, wine, 4);
      box(c, 37 * s - 24, 49, 48, 21, 7, berry, wine, 4);
      orb(c, s * 53, -66, 26, berry, wine, 5);
    }
    line(c, 0, -83, 0, -119, wine, 7);
    orb(c, 0, -121, 12, gold, wine, 4);
    box(c, -76, -83, 152, 110, 26, aqua, wine, 6);
    box(c, -58, -62, 116, 60, 13, blue, wine, 4);
    for (let s of [-1, 1]) box(c, s * 25 - 7, -46, 14, 26, 7, fresh);
    for (let j = 0; j < 3; j++) orb(c, -20 + 20 * j, 13, 6, [berry, gold, fresh][j]);
  });
}
function blockTower(c, x, y, t) {
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const a = x + (2 * i + row - 2) * 31,
        b = y - row * 55 - 29;
      box(c, a - 30, b - 27, 60, 54, 5, [aqua, gold, berry][(row + i) % 3], wine, 4);
      stamp(c, a, b, 32, ['star', 'sun', 'heart'][i], wine);
    }
  }
  triangle(c, x, y - 166 - 24 * Math.max(0, sin(PI * t)), berry);
}

function skyDance(c, state, t) {
  const { step, tier, challenge, bright } = state;
  if (step === 0) {
    // A pendulum mobile across the crib
    at(c, 421, -12, 0.06 * sin((t * PI) / 2), () => {
      path(c, 'M-310 136 Q-10 -26 310 136', null, fresh, 7);
      for (let j = -2; j <= 2; j++) {
        const l = j === 0 ? 86 : 116 + Math.abs(j) * 27;
        line(c, j * 151, 48 + j * j * 21, j * 151, l, fresh, 3);
        gemStar(
          c,
          j * 151,
          l,
          22 + j * j * 2,
          fresh,
          j % 2 ? aqua : gold,
          j % 2 ? blue : '#e67245',
          0.32 * sin(PI * 0.68 * t + j),
        );
      }
    });
  }
  if (step === 1 || step === 2 || (step === 5 && tier === 1) || (step === 7 && tier === 3)) {
    path(c, 'M0 39Q418 153 836 39', null, fresh, 4);
    for (let i = 0; i < 16; i++)
      at(c, 22 + i * 53, 40 + 58 * sin(((i + 0.5) / 16) * PI), 0.17 * sin(t * PI + i * 0.42), () => {
        path(c, 'M-21 0L-2 42L20 0Z', [berry, gold, aqua, fresh][i % 4], wine, 2);
      });
  }
  if (
    (step === 2 && tier === 4) ||
    (step === 5 && tier === 4) ||
    step === 10 ||
    step === 11 ||
    (bright && challenge)
  ) {
    for (let i = 0; i < 4; i++) {
      const q = (t * 0.42 + i * 0.48) % 1;
      c.save();
      c.globalAlpha = sin(PI * q);
      at(c, 900 - 1100 * q, 42 + i * 44 + 85 * q, -0.3, () => {
        path(c, 'M0 -4L136 0L0 4Z', vertical(c, -4, 8, '#fff7c800', '#fff7c8', '#fff7c800'));
        glint(c, 0, 0, 18);
      });
      c.restore();
    }
  }
  if ((bright && (step >= 3 || challenge)) || step === 11) {
    spotlight(c, 112, t, '#ffe897');
    spotlight(c, 695, t, '#ffd9e1');
  }
}
function memento(c, s, t) {
  const { step, tier } = s;
  const bob = sin(t * PI) * 7;
  switch (step) {
    case 0:
      if (!tier) pig(c, 204, 346, t);
      if (tier === 1) {
        // Rice, miso and two chopsticks on a tray.
        at(c, 198, 365, -0.035, () => {
          box(c, -99, -6, 205, 19, 8, '#852329', wine, 4);
          for (let x of [-37, 48]) {
            orb(c, x, -44, 39, x < 0 ? fresh : '#c97849', wine, 3);
            path(c, `M${x - 49} -48q11 49 49 49q40 0 49 -49Z`, x < 0 ? blue : berry, wine, 4);
            line(c, x - 33, -24, x + 34, -24, gold, 3);
            for (let i = 0; i < 3; i++)
              at(c, x - 20 + i * 20, -100 + bob, -0.09, () =>
                path(c, 'M0 8 Q-11 -8 2 -23T-1 -50', null, '#fffeefb3', 5),
              );
          }
          for (const x of [0, 13]) line(c, x + 60, -62, x + 96, -145, fresh, 5);
        });
      }
      if (tier === 2) {
        const u = 219 + sin(0.56 * PI * t) * 51;
        for (let j of [-1, 1]) line(c, 218 + j * 56, 101, u + j * 56, 336, fresh, 5);
        box(c, u - 74, 333, 148, 22, 7, berry, wine, 4);
        orb(c, u, 306, 26, aqua, wine, 4);
      }
      if (tier === 3)
        at(c, 174, 290 + bob, 0.08 * sin(t * PI), () => {
          path(c, 'M-73 -10H74L48 25H-42Z', fresh, blue, 5);
          path(c, 'M-6 -124L-6 -21H-61Z', berry, wine, 4);
          path(c, 'M4 -101L4 -21H53Z', gold, wine, 4);
        });
      if (tier === 4) keys(c, 195, 340, t);
      break;
    case 1:
      if (tier <= 1) {
        for (let side of [-1, 1]) {
          const x = 183 + 44 * side;
          at(c, x, 349 - 10 * side + bob * side, side * 0.33, () => {
            path(c, 'M-38 -18Q-46 -73 -15 -76H17L29 -35Q65 -25 60 5H-36Z', side < 0 ? berry : blue, wine, 5);
            box(c, -42, -4, 106, 18, 8, fresh, wine, 4);
            for (let j = 0; j < 3; j++) line(c, 7 + j * 5, -53 + j * 12, 25 + j * 5, -52 + j * 12, fresh, 4);
          });
        }
      } else if (tier === 2) blockTower(c, 206, 405, t);
      else if (tier === 3)
        at(c, 213, 329 + bob, -0.19, () => {
          path(c, 'M0 62 Q-55 26 -91 50V-45Q-43 -71 0 -40 Q49 -67 91 -45V50Q56 27 0 62Z', fresh, wine, 6);
          line(c, 0, -40, 0, 62, wine, 3);
          gemStar(c, -45, -6, 30);
          for (let j = 0; j < 4; j++) line(c, 15, -18 + j * 14, 74, -19 + j * 14, blue, 4);
        });
      else robot(c, 191, 337, t);
      break;
    case 2:
      if (tier === 0)
        at(c, 197, 387, 0, () => {
          path(c, 'M-106 0L7 -153L109 0Z', gold, wine, 6);
          path(c, 'M-45 -3L5 -88L44 -3Z', blue, wine, 4);
          line(c, 6, -153, 6, -217, wine, 5);
          path(c, `M10 -216L77 ${-194 + bob}L10 -176Z`, berry, wine, 3);
        });
      else if (tier === 3) kite(c, 210 + bob, 198 + bob, t);
      break;
    case 3:
      if (tier === 1) blockTower(c, 184, 406, t);
      else if (tier === 2) {
        const k = t % 1,
          height = 4 * k * (1 - k);
        at(c, 206 + 13 * bob * 0.33, 373 - 125 * height, PI * t * 0.42, () => {
          orb(c, 0, 0, 54, '#ffd189', wine, 5);
          stamp(c, 0, 0, 124, 'ring', wine, 1);
        });
      } else if (tier === 3) keys(c, 190, 351, t);
      else if (!tier) paperPlane(c, 182 + 17 * sin(t * PI), 213 + bob, -0.39);
      break;
    case 4:
      if (!tier || tier === 4) letter(c, 209, 277 + bob, -0.15 - 0.05 * sin(PI * t));
      else bouquet(c, 203, 333, t);
      break;
    case 5:
      if (!tier || tier === 4)
        paperPlane(c, 269 + 128 * sin(0.35 * PI * t - 1.9), 220 + 48 * cos(0.65 * t * PI), -0.35);
      else if (tier === 2) robot(c, 203, 336, t);
      break;
    case 6:
      if (tier <= 2) mapSign(c, 197, 368, -0.12);
      else if (tier === 4) letter(c, 203, 281 + bob, -0.11);
      break;
    case 7:
      if (!tier) mapSign(c, 184, 371, -0.12);
      if (tier === 2) coffee(c, 210, 365, t);
      if (tier === 4) robot(c, 187, 335, t);
      break;
    case 8:
      if (!tier || tier === 3) paperPlane(c, 174 + 42 * sin(t), 242 + bob, -0.49);
      if (tier === 1) letter(c, 203, 301 + bob, -0.21);
      if (tier === 2) mapSign(c, 208, 367, 0.08);
      if (tier === 4)
        at(c, 205, 326 + bob, -0.14 + 0.07 * sin(TAU * t * 3), () => {
          box(c, -44, -92, 88, 148, 16, blue, wine, 5);
          box(c, -36, -79, 72, 108, 10, aqua);
          orb(c, 0, 43, 6, fresh);
          stamp(c, 0, -28, 54, 'bell', wine, 2);
        });
      break;
    case 9:
      if (!tier) letter(c, 214, 328 + bob, -0.25);
      if (tier === 2 || tier === 4) paperPlane(c, 218 + bob * 3, 285 + bob, -0.22);
      if (tier === 3) bouquet(c, 181, 318, t);
      break;
    case 10:
      if (!tier || tier === 3) mapSign(c, 174, 365, -0.11);
      if (tier === 2) robot(c, 207, 338, t);
      if (tier === 4) orb(c, 183, 226 + bob, 65, vertical(c, 178, 114, '#fdfec8', '#fd9054', '#802578'), fresh, 4);
      break;
    case 11:
      if (tier <= 1) mapSign(c, 191, 352, -0.09);
      if (tier === 2) letter(c, 177, 325 + bob, -0.12);
      if (tier >= 3) bouquet(c, 175, 349, t);
      break;
  }
}
function coffee(c, x, y, t) {
  at(c, x, y, 0, () => {
    orb(c, 65, -57, 31, null, fresh, 12);
    path(c, 'M-71 -91H66 Q60 -8 0 -8 Q-64 -8 -71 -91Z', '#ec7284', wine, 6);
    box(c, -74, -96, 144, 16, 8, '#62353e', fresh, 6);
    gemStar(c, 0, -50, 25);
    box(c, -95, -10, 181, 17, 8, fresh, wine, 4);
    for (let j = 0; j < 3; j++)
      at(c, -28 + 34 * j, -113 + sin(t * PI + j) * 9, 0.18, () =>
        path(c, 'M0 3 Q-10 -22 0 -34T0 -63', null, '#ffffdcbe', 7),
      );
  });
}

function party(c, s, beat) {
  const colors = s.freeze ? ['#fff0ff', '#98eaff', '#fcafff', fresh] : [gold, berry, aqua, fresh];
  const joy = s.fever || s.freeze || s.job || s.bright;
  const flower = s.step === 4 || s.step === 6 || s.step === 8;
  for (let j = 0; j < (joy ? 34 : flower ? 24 : 11); j++) {
    const q = (j * 0.381 + beat * (0.057 + (j % 3) * 0.05)) % 1;
    const x = ((j * 349.5) % W) + 24 * sin(4 * q + j);
    const y = joy || flower ? H * q : H * (1 - q);
    if (x > 280 && x < 556 && y > 115 && y < 390) continue;
    if (flower || joy) {
      at(c, x, y, q * 8 + j, () => {
        if (flower) {
          c.scale(0.77 + 0.21 * sin(q * 8), 1);
          path(c, 'M0 -7 Q-13 -15 -8 3Q-4 11 2 17Q13 -3 7 -12Z', '#ffd6e6', fresh, 1.4);
        } else box(c, -6, -9, 12, 17 * Math.abs(cos(j + q * 7)) + 1, 1, colors[j % 4]);
      });
    } else glint(c, x, y, 10 * sin(PI * q));
  }
}
function trophy(c, t) {
  at(c, 647, 309 - 7 * sin(PI * t), -0.17 + 0.1 * sin(t * PI), () => {
    bloom(c, 0, -24, 124, '#ffe884', 0.74);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      path(c, 'M44 -59H86Q86 -5 32 -5', null, wine, 19);
      path(c, 'M44 -59H86Q86 -5 32 -5', null, gold, 10);
      c.restore();
    }
    path(
      c,
      'M-60 -80H60Q57 9 12 9V41H38V63H-38V41H-12V9Q-57 9 -60 -80Z',
      vertical(c, -80, 140, fresh, gold, '#b4661c', gold),
      wine,
      6,
    );
    box(c, -52, 52, 104, 23, 5, blue, wine, 4);
    gemStar(c, 0, -35, 33);
    glint(c, 51, -66, 24 + 8 * cos(2 * PI * t));
  });
}
function friend(c, x, y, size, id, t) {
  const beat = PI * t;
  c.save();
  c.translate(x, y);
  if (x > W / 2) c.scale(-1, 1);
  mascot(c, 0, 0, size, id % 2 ? 'beret' : 'bow', id % 2 ? 'sun' : 'heart', id, beat * 0.58, {
    wave: sin(beat * 2.3),
    look: 0.6,
    cheer: true,
    hop: Math.max(0, 18 * sin(beat)),
  });
  c.restore();
}
function hero(c, s, t) {
  const { step, tier, bright } = s;
  const pals =
    (step === 2 && [1, 2, 4].includes(tier)) ||
    (step === 5 && tier === 3) ||
    (step === 6 && tier === 3) ||
    (step === 7 && [1, 3].includes(tier)) ||
    (step === 10 && tier === 1);
  const group = pals && ((step === 2 && tier === 2) || (step === 7 && tier === 3));
  const walk = ['town', 'field', 'hill', 'island', 'rail'].includes(s.world) && step > 0;
  const beat = t * PI;
  const x = 418 + (pals && !group ? -66 : 0) + (walk ? 31 * sin(beat * 0.35 - 1.08) : 0);
  const size = s.job ? 313 : [223, 255, 274, 282, 290, 296, 303, 308, 307, 308, 317, 319][step];
  const y = 394 - 0.424 * size;
  if (pals) {
    friend(c, 611, 295, 218, 31, t + 0.26);
    if (group) friend(c, 211, 305, 199, 18, t + 0.33);
  }
  const style = {
    gait: walk ? sin(beat * 2) : 0,
    wave: 0.55 + 0.65 * sin(2 * beat - 0.7),
    look: pals && !group ? 1 : step < 3 ? -0.75 + 0.37 * sin(beat) : 0.7 * sin(0.5 * beat),
    blink: t > 1.7 && t < 1.83,
    cheer: bright && sin(beat) > 0.34,
    pensive: !!(s.challenge && !bright && t < 1.18),
    hop: step === 0 ? 0 : bright ? Math.max(0, 32 * sin(beat)) : walk ? 5 * Math.abs(sin(2 * beat)) : 0,
  };
  // The tiny star in the first chapter rocks in a wicker moon.
  if (step === 0) {
    at(c, x, 351, 0.065 * sin(beat * 0.72), () => {
      path(c, 'M-158 -61Q-38 15 148 -60Q132 67 -10 67Q-139 56 -158 -61Z', gold, wine, 7);
      mascot(c, 0, y - 359, size, s.hat, s.prop, s.id, beat, style);
      path(
        c,
        'M-162 -43Q-41 42 156 -52Q122 65 -4 68Q-133 63 -162 -43Z',
        vertical(c, -32, 97, '#fff7b3', '#ebb362', '#a14b2e'),
        wine,
        7,
      );
      path(c, 'M-141 -12Q8 94 128 -19', null, fresh, 6);
      gemStar(c, 0, 33, 24);
    });
  } else mascot(c, x, y, size, s.hat, s.prop, s.id, beat, style);
  if ((s.challenge && bright) || (step === 3 && tier === 4)) trophy(c, t);
  if (s.job) {
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + t * 0.24;
      glint(c, 418 + cos(a) * 258, 260 + sin(a) * 144, 16 + 6 * sin(beat + i));
    }
  }
}
export function scenery(s, canvas = document.createElement('canvas')) {
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const c = canvas.getContext('2d', { alpha: false });
  postcard(c, s.id, s.world);
  if (s.step === 0) box(c, 0, 0, W, H, 0, '#43164240');
  if (s.freeze) box(c, 0, 0, W, H, 0, '#2319cd55');
  const halo = s.freeze ? '#a4ddff' : s.fever ? '#ff9325' : '#fff796';
  bloom(c, 418, 245, 247, halo, 0.48);
  box(c, 0, 0, W, H, 0, vertical(c, 0, H, '#1607297e', '#16072900', '#16072900', '#1607290e', '#160729af'));
  return canvas;
}
// Keep the detailed fixed background off the animation path. A beat is a
// quarter note of the player's own song. Size is set by the caller.
export function paintPicture(c, s, t, background, width = W, height = H, miniature = false) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const scale = Math.max(width / W, height / H);
  // A narrow prize panel can crop the scenery, but keep the entire protagonist in shot.
  const portrait = Math.min(width / (miniature ? 512 : 703), height / 508);
  const zoom = Math.min(scale, portrait);
  c.translate(width / 2, height / 2);
  c.drawImage(background, (-W * scale) / 2, (-H * scale) / 2, W * scale, H * scale);
  c.scale(zoom, zoom);
  c.translate(-W / 2, -H / 2);
  c.beginPath();
  c.rect(-1, -1, W + 2, H + 2);
  c.clip();
  skyDance(c, s, t);
  memento(c, s, t);
  hero(c, s, t);
  party(c, s, t);
  c.restore();
}
