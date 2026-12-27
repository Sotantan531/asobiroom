import * as T from 'three';
import { Clay, Finish as F, v, offset, polar } from '../world/mesh';
import { Kit, arc, hoop, letter, group, ivory, white, gold, honey, wood, navy, ink, red, teal } from './sculpt';
import type { District } from './flight.mjs';

const sea = 0x63bd70,
  shell = 0x387c67,
  mint = 0xa9df76,
  cream = 0xffdfa2;
const feather = 0x1b2554,
  quill = 0x2c4489,
  orange = 0xff8424;
const fur = 0xdf7238,
  stripe = 0x8e3928,
  blush = 0xfc8666;
const sides = [-1, 1];
const trunk = [sea, feather, fur];
const scarf = [0xe34523, 0x1aaca9, 0x386bd4];

// Pupils and eyelids share a pivot through the centres of the eyes. Natural
// asymmetry comes from the gaze target rather than individual eye scaling.
function gaze(kit: Kit, head: T.Group, id: District) {
  const eyes = group(head, 'Gaze', 0, 0.012, 0);
  const pupils = group(eyes, 'Irises');
  const x = id === 1 ? 0.233 : 0.207,
    z = id === 1 ? 0.355 : 0.403;
  kit.sculpt(eyes, 'Eye whites', (c) => {
    for (const s of sides) {
      c.oval(v(s * x, 0, z), 0.112, 0.145, 0.074, ink, F.Plain, 19, 11);
      c.oval(v(s * x, -0.003, z + 0.009), 0.101, 0.132, 0.074, white, F.Plain, 18, 11);
      arc(c, v(s * x, 0.046, z + 0.032), 0.126, 0.91, 2.19, 0.014, id === 0 ? shell : ink, 7);
    }
  });
  kit.sculpt(
    pupils,
    'Dark irises',
    (c) => {
      for (const s of sides) {
        const p = v(s * (x - 0.009), -0.006, z + 0.07);
        c.oval(p, 0.083, 0.116, 0.041, ink, F.Plain, 18, 10);
        c.oval(
          offset(p, 0, -0.017, 0.012),
          0.076,
          0.089,
          0.038,
          [teal, 0xa16027, 0x5c7a5a][id],
          F.Plain,
          16,
          9,
        );
        c.oval(offset(p, 0, 0.006, 0.023), 0.065, 0.088, 0.032, ink, F.Plain, 18, 10);
        c.oval(offset(p, -0.023, 0.041, 0.052), 0.026, 0.03, 0.011, white, F.Plain, 10, 6);
        c.oval(offset(p, 0.031, -0.021, 0.056), 0.011, 0.012, 0.008, white, F.Plain, 8, 4);
      }
    },
    kit.gloss,
  );
  return (t: number, blink: number) => {
    eyes.scale.y = blink;
    pupils.position.set(Math.sin(0.91 * t) * 0.01, 0.005 * Math.cos(0.57 * t), 0);
  };
}

function turtle(c: Clay) {
  c.body(
    v(),
    [
      [-0.355, 0.141, 0.174],
      [-0.304, 0.319, 0.302],
      [-0.174, 0.47, 0.415],
      [0.015, 0.501, 0.452],
      [0.18, 0.452, 0.419],
      [0.296, 0.336, 0.331],
      [0.364, 0.151, 0.17],
    ],
    sea,
    F.Plain,
    26,
  );
  c.oval(v(0, -0.159, 0.26), 0.409, 0.183, 0.263, cream, F.Plain, 24, 11);
  c.oval(v(0, -0.084, 0.39), 0.242, 0.102, 0.156, mint, F.Plain, 22, 9);
  for (const s of sides) {
    c.oval(v(s * 0.063, -0.045, 0.533), 0.012, 0.018, 0.013, shell);
    c.oval(v(s * 0.316, -0.144, 0.438), 0.061, 0.03, 0.023, blush);
    for (let i = 0; i < 3; i++) {
      const x = 0.338 + i * 0.029;
      c.oval(v(s * x, 0.04 + 0.041 * i, 0.322 - 0.03 * i), 0.026, 0.037, 0.03, mint);
    }
  }
  c.pipe(
    [v(-0.13, -0.181, 0.502), v(-0.07, -0.202, 0.516), v(0.019, -0.208, 0.52), v(0.11, -0.181, 0.504)],
    [0.007, 0.012, 0.011, 0.007],
    ink,
  );
}
function toucan(c: Clay) {
  c.oval(v(), 0.445, 0.428, 0.402, feather, F.Plain, 28, 16);
  for (const s of sides) {
    c.oval(v(s * 0.174, -0.041, 0.24), 0.219, 0.25, 0.186, ivory, F.Plain, 20, 13);
    c.oval(v(s * 0.258, -0.133, 0.406), 0.071, 0.033, 0.029, orange);
    c.pipe(
      [v(s * 0.39, -0.126, 0.02), v(s * 0.439, -0.133, 0.066), v(s * 0.48, -0.071, 0.073)],
      [0.055, 0.037, 0.006],
      quill,
    );
  }
  // Split beak, gold upper, small hooked black tip and a darker mandible.
  c.pipe(
    [v(0, -0.096, 0.354), v(0, -0.084, 0.441), v(0, -0.096, 0.589), v(0, -0.128, 0.734), v(0, -0.16, 0.772)],
    [0.149, 0.164, 0.14, 0.086, 0.054],
    0xffb42a,
    F.Plain,
    19,
  );
  c.pipe(
    [v(0, -0.107, 0.625), v(0, -0.124, 0.704), v(0, -0.157, 0.768)],
    [0.139, 0.111, 0.083],
    orange,
    F.Plain,
    19,
  );
  c.pipe(
    [v(0, -0.17, 0.762), v(0, -0.198, 0.814), v(0, -0.258, 0.832)],
    [0.079, 0.048, 0.015],
    ink,
    F.Plain,
    16,
  );
  c.oval(v(0, -0.212, 0.531), 0.126, 0.059, 0.173, 0xc24528, F.Plain, 16, 8);
  for (const s of sides) {
    c.oval(v(0.08 * s, 0.052, 0.476), 0.021, 0.013, 0.033, wood);
    c.pipe(
      [v(0.139 * s, -0.15, 0.455), v(0.131 * s, -0.16, 0.572), v(0.102 * s, -0.19, 0.709)],
      0.008,
      ink,
      F.Plain,
      5,
    );
  }
}
function lynx(c: Clay) {
  c.oval(v(0, 0, -0.01), 0.48, 0.421, 0.431, fur, F.Plain, 26, 15);
  c.oval(v(0, -0.176, 0.248), 0.394, 0.204, 0.184, ivory, F.Plain, 24, 11);
  for (const s of sides) {
    const m = new T.Matrix4().makeRotationZ(-s * 0.28).setPosition(s * 0.315, 0.238, -0.037);
    c.at(m, () => {
      c.body(
        v(),
        [
          [-0.096, 0.199, 0.131],
          [0.031, 0.166, 0.132],
          [0.292, 0.063, 0.061],
          [0.36, 0.012, 0.021],
        ],
        fur,
        F.Plain,
        14,
      );
      c.body(
        v(0, 0.003, 0.062),
        [
          [0.02, 0.117, 0.077],
          [0.13, 0.077, 0.065],
          [0.282, 0.011, 0.007],
        ],
        blush,
        F.Plain,
        13,
      );
      c.pipe(
        [v(0, 0.314, 0), v(0.007 * s, 0.369, -0.002), v(0.044 * s, 0.427, -0.04)],
        [0.048, 0.031, 0.004],
        stripe,
      );
    });
    c.oval(v(s * 0.104, -0.148, 0.388), 0.154, 0.104, 0.091, white, F.Plain, 17, 8);
    c.oval(v(s * 0.271, -0.159, 0.385), 0.053, 0.031, 0.019, blush);
    for (let i = 0; i < 3; i++) {
      const y = -0.147 - 0.043 * i;
      c.pipe(
        [v(s * 0.168, y, 0.469), v(s * 0.273, y - 0.005, 0.444), v(s * 0.396, y + 0.043 - i * 0.03, 0.412)],
        [0.006, 0.006, 0.0015],
        stripe,
        F.Plain,
        5,
      );
    }
    c.pipe(
      [
        v(0, -0.169, 0.486),
        v(s * 0.034, -0.212, 0.48),
        v(s * 0.089, -0.206, 0.47),
        v(s * 0.123, -0.183, 0.456),
      ],
      [0.008, 0.011, 0.01, 0.006],
      ink,
    );
    for (let i = 0; i < 2; i++)
      c.pipe(
        [
          v(s * 0.464, -i * 0.089, 0.046),
          v(s * 0.427, -0.04 - i * 0.086, 0.154),
          v(s * 0.38, -0.074 - i * 0.074, 0.258),
        ],
        [0.047, 0.043, 0.009],
        stripe,
      );
  }
  c.oval(v(0, -0.123, 0.465), 0.065, 0.042, 0.039, ink, F.Plain, 13, 7);
}
function cap(c: Clay, id: District) {
  if (id === 2) {
    // Brass glassblower's goggles with oxidised bands and inset blue lenses.
    for (const s of sides) {
      c.post(v(0.25 * s, 0.263, 0.327), v(0.345 * s, 0.249, 0.176), 0.035, wood);
      c.oval(v(0.121 * s, 0.285, 0.306), 0.119, 0.117, 0.053, 0x17435c, F.Plain, 16, 9);
      hoop(c, v(0.121 * s, 0.285, 0.345), 0.116, 0.023, gold, 21);
      c.oval(v(0.121 * s - 0.034, 0.327, 0.356), 0.038, 0.02, 0.008, 0x91f3fd);
    }
    return;
  }
  const postal = id === 0;
  const color = postal ? 0x2361ad : 0xe5a658;
  c.body(
    v(0, 0.23, 0),
    [
      [-0.029, 0.395, 0.38],
      [0.024, 0.416, 0.39],
      [0.112, 0.39, 0.34],
      [0.203, 0.257, 0.261],
      [0.223, 0.097, 0.097],
    ],
    color,
    F.Canvas,
    22,
  );
  c.body(
    v(0, 0.255, 0),
    [
      [-0.032, 0.411, 0.385],
      [0.01, 0.42, 0.398],
      [0.031, 0.419, 0.391],
    ],
    postal ? navy : 0x985822,
    F.Canvas,
    22,
  );
  c.oval(
    v(0, 0.223, 0.164),
    postal ? 0.397 : 0.511,
    0.031,
    postal ? 0.341 : 0.436,
    postal ? 0x154580 : cream,
    F.Canvas,
    22,
    6,
  );
  if (!postal) {
    c.pipe(
      [v(0.297, 0.279, -0.026), v(0.434, 0.46, -0.097), v(0.517, 0.548, -0.11)],
      [0.066, 0.054, 0.004],
      red,
    );
    c.pipe(
      [v(0.31, 0.298, -0.026), v(0.441, 0.417, 0.014), v(0.534, 0.454, 0.014)],
      [0.052, 0.033, 0.002],
      gold,
    );
  }
  c.oval(v(0, 0.327, 0.353), 0.078, 0.078, 0.029, gold);
  c.badge(v(0, 0.327, 0.382), 0.066, 0.017, ivory);
}

function torso(c: Clay, id: District) {
  const body = trunk[id];
  c.body(
    v(),
    [
      [-0.361, 0.144, 0.126],
      [-0.31, 0.3, 0.244],
      [-0.2, 0.353, 0.282],
      [0.044, 0.346, 0.269],
      [0.301, 0.238, 0.213],
    ],
    body,
    F.Plain,
    20,
  );
  c.oval(v(0, -0.039, 0.154), 0.271, 0.29, 0.153, id === 1 ? white : cream, F.Plain, 18, 9);
  if (id === 0) {
    c.oval(v(0, 0.014, -0.161), 0.417, 0.454, 0.226, honey, F.Plain, 20, 10);
    c.oval(v(0, 0.02, -0.213), 0.396, 0.419, 0.218, shell, F.Plain, 20, 11);
    for (const i of [0, 1, 2, 3, 4, 5]) {
      const a = (i * Math.PI) / 3;
      c.post(
        v(0.181 * Math.cos(a), 0.162 * Math.sin(a), -0.363),
        v(0.38 * Math.cos(a), 0.406 * Math.sin(a), -0.226),
        0.017,
        mint,
      );
    }
  }
  if (id === 2) {
    c.pipe(
      [
        v(0.188, -0.207, -0.13),
        v(0.422, -0.245, -0.313),
        v(0.611, -0.135, -0.264),
        v(0.633, 0.057, -0.221),
        v(0.586, 0.198, -0.201),
      ],
      [0.08, 0.094, 0.105, 0.101, 0.06],
      fur,
      F.Plain,
      12,
    );
    c.pipe(
      [v(0.629, 0.082, -0.22), v(0.595, 0.169, -0.204), v(0.55, 0.22, -0.204)],
      [0.105, 0.086, 0.025],
      stripe,
      F.Plain,
      13,
    );
  }
  if (id === 1)
    for (const s of sides)
      c.pipe(
        [v(0, -0.145, -0.21), v(s * 0.11, -0.315, -0.333), v(s * 0.152, -0.397, -0.625)],
        [0.099, 0.12, 0.021],
        quill,
        F.Plain,
        11,
      );
  for (const s of sides) {
    c.oval(v(0.155 * s, -0.318, 0), 0.114, 0.155, 0.121, body);
    const feet = id === 1 ? orange : id === 0 ? mint : ivory;
    c.oval(v(0.164 * s, -0.417, 0.083), 0.143, 0.087, 0.191, feet, F.Plain, 14, 7);
    for (let j = -1; j <= 1; j++) c.oval(v(0.166 * s + 0.068 * j, -0.429, 0.21), 0.043, 0.057, 0.072, feet);
  }
  c.pipe(
    [
      v(0.204, 0.267, 0.138),
      v(0.123, 0.166, 0.256),
      v(-0.069, 0.007, 0.287),
      v(-0.148, -0.052, 0.254),
      v(-0.286, -0.186, 0.172),
    ],
    0.048,
    wood,
    F.Canvas,
    8,
  );
  c.block(v(-0.194, -0.158, 0.296), 0.334, 0.251, 0.136, wood, F.Timber, 0.12);
  c.block(v(-0.194, -0.096, 0.373), 0.353, 0.139, 0.049, 0xbc6a31, F.Timber, 0.18);
  c.oval(v(-0.192, -0.144, 0.408), 0.033, 0.035, 0.014, gold);
  c.body(
    v(0, 0.241, 0.015),
    [
      [-0.055, 0.274, 0.281],
      [0.003, 0.327, 0.322],
      [0.078, 0.301, 0.32],
    ],
    scarf[id],
    F.Canvas,
    18,
  );
  c.badge(v(0, 0.235, 0.341), 0.083, 0.03, gold);
}
function hand(c: Clay, id: District, s: number) {
  if (id === 1) {
    c.oval(v(s * 0.061, -0.115, 0), 0.132, 0.189, 0.138, feather, F.Plain, 14, 7);
    for (let j = -1; j <= 1; j++)
      c.pipe(
        [
          v(0, -0.022, 0.069 * j),
          v(0.119 * s, -0.185, 0.094 * j),
          v(0.116 * s, -0.355 - 0.057 * (1 - Math.abs(j)), 0.121 * j),
        ],
        [0.075, 0.078, 0.019],
        j === 0 ? quill : feather,
      );
  } else {
    const m = new T.Matrix4().makeRotationZ(s * 0.43);
    c.at(m, () => {
      c.oval(v(0, -0.114, 0), 0.111, 0.21, 0.12, trunk[id], F.Plain, 13, 8);
      c.oval(
        v(0, -0.276, 0.017),
        0.126,
        0.099,
        id === 0 ? 0.157 : 0.127,
        id === 0 ? mint : ivory,
        F.Plain,
        14,
        7,
      );
      if (id === 2) c.oval(v(0, -0.288, 0.135), 0.047, 0.048, 0.021, blush);
    });
  }
}

export function resident(kit: Kit, owner: T.Group, id: District) {
  const root = group(owner, 'Postmaster ' + id, 0, 0.504, 0);
  kit.sculpt(root, 'Postmaster and satchel', (c) => torso(c, id));
  const head = group(root, 'Expression', 0, 0.657, 0.054);
  kit.sculpt(head, 'Muzzle and markings', (c) => [turtle, toucan, lynx][id](c));
  kit.sculpt(head, 'Headwear', (c) => cap(c, id), kit.gloss);
  const expression = gaze(kit, head, id);
  const hands = sides.map((s) => {
    const part = group(root, 'Wave', s * 0.287, 0.124, 0.04);
    kit.sculpt(part, 'Flipper, wing or paw', (c) => hand(c, id, s));
    return part;
  });
  // Pivot at the grip. Keep the moving wrist and the tips of the feathers
  // behind the paper, leaving the wax seal in the centre unobstructed.
  const mail = group(hands[1], 'Post', 0.121, -0.269, 0.198);
  kit.sculpt(mail, 'Stamped envelope', (c) => {
    letter(c, v(0.168, 0, 0), 0.4);
    const grip = [mint, feather, ivory][id];
    c.oval(v(-0.043, 0, -0.011), 0.039, 0.053, 0.066, grip, F.Plain, 10, 5);
    c.oval(v(-0.016, 0, 0.029), 0.048, 0.046, 0.032, grip, F.Plain, 10, 5);
  });
  return (time: number, greeting: number, motion: boolean) => {
    const t = motion ? time : 0;
    const bounce = motion
      ? 0.018 * Math.sin(2.75 * t + id) + 0.077 * Math.pow(Math.sin(Math.PI * greeting), 2)
      : 0;
    const wave = Math.sin(Math.PI * greeting);
    root.position.y = 0.504 + Math.max(0, bounce);
    root.scale.y = 1 + 0.69 * Math.min(0, bounce);
    head.rotation.set(
      0.031 * Math.cos(2.4 * t) + 0.018 * wave,
      0.08 * Math.sin(1.4 * t),
      -0.039 + 0.05 * Math.sin(1.89 * t) + 0.13 * wave,
    );
    const blink = (t + id * 0.57) % 3.79;
    expression(t, motion && blink > 3.58 ? Math.max(0.054, Math.abs(blink - 3.685) / 0.105) : 1);
    hands[0].rotation.z = -0.43 - 0.07 * Math.sin(t * 2.4) - wave * (1.11 + 0.29 * Math.sin(greeting * 22));
    hands[1].rotation.set(-0.49, 0, 0.17 + wave * 0.51 + 0.06 * Math.cos(1.97 * t));
    mail.rotation.set(0.33, 0.02, -0.21 - hands[1].rotation.z * 0.87);
  };
}
