import * as T from 'three';
import { Clay, PI, TAU, v, offset, mix, tone, clamp, smooth, type Tint, type Point } from './mesh';

export interface Animal {
  /** Heads face local +Z. The origin is at the feet or mean water line. */
  root: T.Group;
  /** Seconds and action weight 0…1. Actions are additive to the breathing cycle. */
  pose: (time: number, action?: number) => void;
  dispose: () => void;
}
type Bone = T.Object3D;
type Draw = (d: Clay) => void;
function joint(parent: Bone, name: string, p = v()) {
  const o = new T.Group();
  o.name = name;
  o.position.copy(p);
  parent.add(o);
  return o;
}
function figure(name: string, roughness: number) {
  const root = new T.Group();
  root.name = name;
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0.035 });
  function part(parent: Bone, name: string, p: Point, draw: Draw) {
    const d = new Clay();
    draw(d);
    const o = d.finish(parent, mat, name);
    o.position.copy(p);
    return o;
  }
  const actor = (pose: (time: number, action: number) => void): Animal => ({
    root,
    pose: (t, a = 0) => pose(t, clamp(a, 0, 1)),
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      root.clear();
      mat.dispose();
    },
  });
  return { root, part, actor };
}

const white = 0xfff9ed,
  black = 0x180f18;
const eyeSpark = 0xffffff;
function eye(d: Clay, p: Point, s: number, iris: number, angle = 0) {
  d.place(p, angle, s, () => {
    const steps = 18;
    const rings: [number, number, Tint][] = [
      [-0.172, 0.37, black],
      [-0.122, 0.806, black],
      [-0.024, 1, black],
      [0.039, 0.98, black],
      [0.054, 0.925, white],
      [0.116, 0.785, white],
      [0.121, 0.765, black],
      [0.135, 0.715, iris],
      [0.17, 0.537, iris],
      [0.172, 0.51, black],
      [0.204, 0.239, black],
    ];
    for (const [j, [z, r, c]] of rings.entries()) {
      for (let i = 0; i <= steps; i++) {
        const a = (TAU * i) / steps;
        const k = d.vertex(
          v(Math.sin(a) * r * 0.253, Math.cos(a) * r * 0.293, z),
          c,
          0,
          i / steps,
          j / rings.length,
          1.12 - 0.065 * Math.cos(a),
        );
        if (i && j) d.quad(k - steps - 2, k - 1, k, k - steps - 1);
        if (i === steps) d.seam(k - steps, k);
      }
    }
    const center = d.vertex(v(0, 0, 0.21), black);
    for (let i = center - steps; i < center; i++) d.tri(center, i, i - 1);
    d.oval(v(-0.055, 0.087, 0.186), 0.055, 0.063, 0.026, tone(eyeSpark, 1.5), 0, 9, 4);
    d.oval(v(0.074, -0.044, 0.192), 0.023, 0.022, 0.017, eyeSpark, 0, 7, 3);
  });
}
function blink(time: number) {
  const off = time + Math.sin(time * 1.12) * 0.41;
  const phase = off % 3.857;
  return 1 - 0.89 * smooth(0.128, 0.018, Math.abs(phase - 1.533));
}
function smile(d: Clay, p: Point, w: number, lift: number, bow: number, r: number) {
  const points = [],
    width = [];
  for (let i = -5; i <= 5; i++) {
    const f = i / 5;
    points.push(offset(p, f * w, lift * f * f, -bow * f * f));
    width.push(r * (1 - 0.55 * f * f));
  }
  d.pipe(points, width, 0x461818, 0, 6);
}

/** A polished shell, eight contact legs and two independently rotating chelae. */
export function makeCrab(): Animal {
  const { root, part, actor } = figure('Oni crab', 0.24);
  const red = 0xec2413,
    light = 0xff4719,
    deep = 0x9a1208,
    belly = 0xffdfaa;
  const thorax = joint(root, 'Thorax', v(0, 1.035));
  part(thorax, 'Carapace', v(), (d) => {
    d.body(
      v(),
      [
        [-0.62, 0.81, 0.68, 0.52],
        [-0.44, 1.28, 0.93, 0.71],
        [-0.19, 1.52, 1.14, 0.77],
        [-0.08, 1.54, 1.17, 0.86],
        [0.025, 1.59, 1.19],
        [0.27, 1.415, 1.075],
        [0.54, 1.22, 0.882],
        [0.71, 0.89, 0.6],
        [0.784, 0.43, 0.315],
        [0.792, 0.12, 0.12],
      ],
      red,
      0,
      30,
    );
    d.oval(v(0, -0.311, 0.58), 1.018, 0.52, 0.732, belly, 0, 19, 8);
    smile(d, v(0, -0.299, 1.318), 0.52, 0.125, 0.103, 0.025);
    for (const k of [-1, 1]) {
      d.oval(v(k * 0.762, -0.181, 1.049), 0.151, 0.077, 0.077, 0xff9770, 0, 9, 4);
      for (let j = 0; j < 3; j++) {
        const p = v(k * (1.35 + 0.115 * j), 0.27 - 0.101 * j, 0.03 - 0.26 * j);
        d.post(p, offset(p, k * 0.17, 0.061, -0.1), 0.14, light, 0, 7, 0.021);
      }
      d.pipe(
        [v(0.405 * k, 0.594, 0.39), v(0.454 * k, 0.933, 0.43), v(0.513 * k, 1.253, 0.482)],
        [0.157, 0.103, 0.116],
        light,
        0,
        10,
      );
      d.oval(v(k * 0.509, 1.273, 0.476), 0.335, 0.349, 0.263, red, 0, 15, 7);
      d.oval(v(k * 0.72, 0.464, 0.765), 0.087, 0.066, 0.044, 0xffb14b, 0, 7, 3);
      d.oval(v(k * 0.91, 0.446, 0.665), 0.046, 0.045, 0.03, 0xffb14b, 0, 7, 3);
    }
  });
  const eyes = part(thorax, 'Stalk eyes', v(0, 1.272, 0.62), (d) => {
    for (const k of [-1, 1]) eye(d, v(0.508 * k, 0, 0.031), 1.1, 0x078dd5, k * 0.096);
  });
  const arms: Bone[] = [],
    fingers: Bone[] = [],
    legs: Bone[] = [];
  for (const k of [-1, 1]) {
    const shoulder = joint(thorax, 'Cheliped', v(k * 1.178, 0.12, 0.17));
    arms.push(shoulder);
    part(shoulder, 'Arm', v(), (d) => {
      const elbow = v(k * 0.821, 0.176, -0.024),
        wrist = v(k * 1.089, 0.788, 0.095);
      d.pipe([v(), v(k * 0.417, 0.071, 0.042), elbow], [0.223, 0.191, 0.148], deep, 0, 11);
      d.oval(elbow, 0.219, 0.226, 0.203, light, 0, 11, 5);
      d.pipe([elbow, v(k * 0.97, 0.41, -0.033), wrist], [0.178, 0.251, 0.197], red, 0, 11);
    });
    const claw = joint(shoulder, 'Palm', v(1.08 * k, 0.889, 0.093));
    claw.rotation.z = -k * 0.217;
    part(claw, 'Fixed claw', v(), (d) => {
      d.oval(v(0, 0.34), 0.61, 0.56, 0.428, red, 0, 18, 9);
      d.pipe(
        [
          v(0.285 * k, 0.395),
          v(0.449 * k, 0.749, 0.017),
          v(0.414 * k, 0.99, 0.074),
          v(0.225 * k, 1.242, 0.146),
          v(-0.024 * k, 1.394, 0.183),
          v(-0.26 * k, 1.457, 0.214),
        ],
        [0.347, 0.288, 0.213, 0.163, 0.096, 0.014],
        light,
        0,
        13,
      );
      d.oval(v(0.199 * k, 0.904, 0.079), 0.086, 0.116, 0.107, red, 0, 7, 4);
    });
    const thumb = part(claw, 'Pinching finger', v(-0.34 * k, 0.51, 0.096), (d) => {
      d.pipe(
        [
          v(),
          v(-0.072 * k, 0.181, 0.027),
          v(-0.06 * k, 0.351, 0.067),
          v(0.021 * k, 0.491, 0.099),
          v(0.151 * k, 0.589, 0.136),
        ],
        [0.216, 0.192, 0.142, 0.091, 0.015],
        0xff3814,
        0,
        11,
      );
    });
    fingers.push(thumb);
    const leg = joint(root, 'Walking legs', v(0.85 * k, 0.866));
    legs.push(leg);
    part(leg, 'Four segments', v(), (d) => {
      for (let j = 0; j < 4; j++) {
        const z = -0.96 + j * 0.628;
        const x = k * (1.011 + 0.439 * Math.sin((j / 3) * PI));
        const hip = v(0.057 * k, 0.14, z * 0.57),
          knee = v(x - 0.196 * k, 0.039, z),
          ankle = v(x, -0.347, z * 1.09);
        d.pipe([hip, v(0.743 * k, 0.246, z * 0.84), knee], [0.112, 0.178, 0.139], deep, 0, 8);
        d.oval(knee, 0.163, 0.171, 0.165, red, 0, 9, 4);
        d.pipe([knee, offset(knee, k * 0.136, -0.094), ankle], [0.142, 0.167, 0.111], light, 0, 9);
        d.pipe(
          [
            ankle,
            offset(ankle, k * 0.102, -0.185, 0.034),
            v(x + k * 0.07, -0.66, z * 1.13),
            v(x - 0.037 * k, -0.87, z * 1.15),
          ],
          [0.12, 0.127, 0.085, 0.012],
          red,
          0,
          8,
        );
      }
    });
  }
  return actor((time, action) => {
    const pulse = Math.sin(time * 2.65),
      snap = 0.5 + 0.5 * Math.cos(time * (3.7 + action * 8));
    thorax.position.y = 1.029 + 0.038 * pulse + action * 0.149;
    thorax.rotation.y = 0.071 * Math.sin(1.17 * time);
    thorax.rotation.z = 0.023 * Math.sin(3.4 * time);
    eyes.scale.y = blink(time);
    for (let i = 0; i < 2; i++) {
      const k = i === 0 ? -1 : 1;
      arms[i].rotation.z = 0.135 * pulse + k * (0.059 + action * 0.37);
      arms[i].rotation.x = 0.135 + 0.16 * Math.sin(2.38 * time + k * 0.56) + action * 0.462;
      fingers[i].rotation.z = k * (0.33 - snap * 0.689);
      legs[i].rotation.y = 0.032 * Math.sin(3.4 * time) + k * 0.042 * action;
    }
  });
}

/** Tapered loft in the long (Z) axis. Darker dorsal skin and a pale ventral band. */
function marine(
  d: Clay,
  sections: [number, number, number, number][],
  top: number,
  bottom: number,
  sides = 20,
) {
  const base = d.size;
  for (let j = 0; j < sections.length; j++) {
    const [z, y, w, h] = sections[j];
    for (let i = 0; i <= sides; i++) {
      const a = (TAU * i) / sides;
      const height = Math.cos(a);
      const tint = mix(top, bottom, smooth(-0.225, -0.51, height));
      const k = d.vertex(
        v(Math.sin(a) * w, y + height * h, z),
        tint,
        0,
        i / sides,
        j / sections.length,
        0.912 + 0.086 * height,
      );
      if (i && j) d.quad(k - sides - 2, k - 1, k, k - sides - 1);
      if (i === sides) d.seam(k - sides, k);
    }
  }
  for (const j of [0, sections.length - 1]) {
    const [z, y] = sections[j];
    const o = d.vertex(v(0, y, z), top);
    for (let i = 0; i < sides; i++) {
      const a = base + j * (sides + 1) + i;
      if (j === 0) d.tri(o, a, a + 1);
      else d.tri(o, a + 1, a);
    }
  }
}
function fin(d: Clay, rows: [Point, number, number][], col: Tint, vertical = false) {
  const n = 9;
  for (const [j, [p, depth, girth]] of rows.entries()) {
    for (let i = 0; i <= n; i++) {
      const a = (i * TAU) / n;
      const q = vertical
        ? offset(p, girth * Math.sin(a), 0, depth * Math.cos(a))
        : offset(p, 0, girth * Math.sin(a), depth * Math.cos(a));
      const k = d.vertex(q, col, 0, i / n, j / rows.length, 1 - 0.24 * Math.cos(a));
      if (i === n) d.seam(k - n, k);
      if (i && j) {
        const fwd = vertical || p.x < 0;
        if (fwd) d.quad(k - n - 2, k - n - 1, k, k - 1);
        else d.quad(k - n - 2, k - 1, k, k - n - 1);
      }
    }
  }
}

export function makeDolphin(): Animal {
  const { root, part, actor } = figure('Spotted dolphin', 0.24);
  const skin = 0x00a8d4,
    blue = 0x078bc6,
    pale = 0xe5fff4;
  const chest = joint(root, 'Lunge');
  part(chest, 'Body and rostrum', v(), (d) => {
    marine(
      d,
      [
        [-1.22, 0.004, 0.32, 0.392],
        [-0.88, 0.048, 0.488, 0.56],
        [-0.254, 0.06, 0.634, 0.717],
        [0.314, 0.056, 0.743, 0.814],
        [0.8, 0.026, 0.76, 0.842],
        [1.161, 0.014, 0.735, 0.814],
        [1.414, 0.018, 0.662, 0.731],
        [1.592, 0.007, 0.55, 0.616],
        [1.731, -0.028, 0.48, 0.507],
        [1.84, -0.07, 0.37, 0.347],
        [1.881, -0.11, 0.246, 0.216],
      ],
      skin,
      pale,
      28,
    );
    marine(
      d,
      [
        [1.29, -0.175, 0.494, 0.303],
        [1.655, -0.201, 0.442, 0.236],
        [2.126, -0.193, 0.301, 0.154],
        [2.424, -0.149, 0.263, 0.157],
        [2.527, -0.149, 0.203, 0.127],
        [2.596, -0.145, 0.082, 0.064],
      ],
      skin,
      pale,
      18,
    );
    for (const side of [-1, 1]) {
      d.pipe(
        [
          v(side * 0.689, -0.034, 1.112),
          v(side * 0.608, -0.169, 1.4),
          v(side * 0.418, -0.285, 1.717),
          v(side * 0.264, -0.242, 2.26),
          v(side * 0.166, -0.215, 2.55),
          v(0, -0.21, 2.6),
        ],
        [0.011, 0.026, 0.024, 0.019, 0.017, 0.014],
        0x0e4762,
        0,
        6,
      );
      d.oval(v(side * 0.548, -0.156, 1.505), 0.067, 0.052, 0.063, 0x73e2e0, 0, 9, 4);
      for (let j = 0; j < 4; j++) {
        const x = 0.568 - 0.061 * j;
        d.oval(v(side * x, 0.182 + 0.06 * (j % 2), -0.442 - 0.155 * j), 0.064, 0.046, 0.078, 0x6adddf, 0, 8, 3);
      }
    }
    fin(
      d,
      [
        [v(0, 0.517, -0.328), 0.593, 0.172],
        [v(0, 0.79, -0.423), 0.399, 0.117],
        [v(0, 1.026, -0.573), 0.239, 0.079],
        [v(0, 1.219, -0.788), 0.105, 0.05],
        [v(0, 1.286, -0.923), 0.013, 0.014],
      ],
      blue,
      true,
    );
    d.oval(v(0, 0.857, 0.706), 0.083, 0.019, 0.052, 0x075687, 0, 9, 4);
  });
  const eyes = part(chest, 'Curious eyes', v(0, 0.12, 1.339), (d) => {
    for (const side of [-1, 1]) eye(d, v(side * 0.569, 0, 0.026), 0.831, 0x04acd8, side * 1.072);
  });
  const fins: Bone[] = [];
  for (const side of [-1, 1]) {
    fins.push(
      part(chest, 'Pectoral fin', v(side * 0.53, -0.254, 0.61), (d) => {
        fin(
          d,
          [
            [v(), 0.38, 0.106],
            [v(side * 0.312, -0.11, -0.12), 0.346, 0.123],
            [v(side * 0.594, -0.267, -0.265), 0.223, 0.088],
            [v(side * 0.802, -0.343, -0.489), 0.138, 0.062],
            [v(side * 0.93, -0.352, -0.702), 0.019, 0.014],
          ],
          blue,
        );
      }),
    );
  }
  const tail = part(chest, 'Caudal peduncle', v(0, 0.029, -1.02), (d) => {
    marine(
      d,
      [
        [-1.54, -0.117, 0.142, 0.156],
        [-1.12, -0.139, 0.173, 0.209],
        [-0.784, -0.134, 0.202, 0.261],
        [-0.434, -0.108, 0.266, 0.316],
        [0.016, -0.008, 0.379, 0.451],
        [0.238, 0.021, 0.437, 0.494],
      ],
      skin,
      pale,
      16,
    );
  });
  const flukes = part(tail, 'Flukes', v(0, -0.104, -1.407), (d) => {
    for (const k of [-1, 1]) {
      fin(
        d,
        [
          [v(), 0.229, 0.138],
          [v(0.231 * k, 0.01, -0.01), 0.397, 0.132],
          [v(0.573 * k, 0.054, -0.107), 0.327, 0.097],
          [v(0.868 * k, 0.079, -0.298), 0.191, 0.06],
          [v(1.052 * k, 0.105, -0.479), 0.036, 0.017],
        ],
        blue,
      );
    }
  });
  return actor((t, a) => {
    const s = 4.1 * t;
    chest.rotation.x = 0.094 * Math.sin(s - 0.52) - 0.155 * a;
    chest.rotation.z = 0.058 * Math.sin(0.46 * s);
    chest.position.y = 0.093 * Math.sin(s * 0.7) + a * 0.112;
    eyes.scale.y = blink(t + 0.26);
    tail.rotation.x = (0.26 + 0.21 * a) * Math.sin(s);
    flukes.rotation.x = 0.271 * Math.sin(s - 1.25);
    fins[0].rotation.z = 0.118 * Math.sin(s) - 0.39 * a;
    fins[1].rotation.z = -fins[0].rotation.z;
  });
}

export function makeMonkey(): Animal {
  const { root, part, actor } = figure('Curious capuchin', 0.573);
  const fur = 0x98502c,
    dark = 0x682d1d,
    tuft = 0x7f3921,
    face = 0xffce84,
    peach = 0xf78f62;
  const trunk = joint(root, 'Torso', v(0, 0.78));
  part(trunk, 'Velvet coat', v(), (d) => {
    d.body(
      v(),
      [
        [-0.348, 0.29, 0.274],
        [-0.237, 0.437, 0.327],
        [-0.02, 0.479, 0.389],
        [0.231, 0.434, 0.327],
        [0.477, 0.42, 0.318],
        [0.645, 0.345, 0.264],
        [0.72, 0.235, 0.19],
      ],
      fur,
      0,
      17,
    );
    d.oval(v(0, 0.097, 0.217), 0.314, 0.419, 0.213, face, 0, 14, 7);
    d.body(
      v(),
      [
        [0.522, 0.4, 0.337],
        [0.603, 0.47, 0.394],
        [0.745, 0.461, 0.373],
        [0.768, 0.433, 0.369],
      ],
      0xc22a15,
      0,
      14,
    );
    d.pipe(
      [v(0.277, 0.611, -0.194), v(0.429, 0.46, -0.367), v(0.671, 0.37, -0.381), v(0.804, 0.245, -0.379)],
      [0.142, 0.17, 0.113, 0.015],
      0xfb5317,
      0,
      7,
    );
    d.oval(v(0, 0.552, 0.343), 0.099, 0.118, 0.051, 0xffc525, 0, 11, 4);
    d.badge(v(0, 0.554, 0.388), 0.08, 0.037, 0xffed83);
  });
  const neck = joint(trunk, 'Head', v(0, 1.23));
  part(neck, 'Tuft and cheek mask', v(), (d) => {
    d.oval(v(0, 0.016, -0.046), 0.798, 0.755, 0.684, tuft, 0, 20, 11);
    for (const k of [-1, 1]) {
      d.oval(v(k * 0.745, -0.076, -0.05), 0.321, 0.359, 0.197, fur, 0, 15, 7);
      d.oval(v(k * 0.777, -0.077, 0.034), 0.225, 0.265, 0.134, peach, 0, 14, 7);
      d.oval(v(k * 0.745, -0.091, 0.096), 0.117, 0.127, 0.069, 0xcd6745, 0, 9, 4);
      d.oval(v(k * 0.255, 0.045, 0.352), 0.434, 0.5, 0.334, face, 0, 16, 9);
      d.oval(v(k * 0.348, -0.23, 0.319), 0.337, 0.281, 0.285, face, 0, 14, 7);
      d.oval(v(k * 0.482, -0.168, 0.563), 0.094, 0.055, 0.046, peach, 0, 11, 5);
      d.pipe(
        [
          v(0.069 * k, 0.349, 0.566),
          v(0.18 * k, 0.398, 0.582),
          v(0.289 * k, 0.394, 0.563),
          v(0.378 * k, 0.341, 0.554),
        ],
        [0.021, 0.044, 0.047, 0.016],
        dark,
        0,
        7,
      );
      for (let i = 0; i < 2; i++) {
        const p = v(k * 0.54, -0.117 - i * 0.134, 0.061);
        d.pipe(
          [p, offset(p, k * 0.15, -0.135), offset(p, k * 0.211, -0.21)],
          [0.166, 0.103, 0.013],
          tuft,
          0,
          7,
        );
      }
    }
    d.oval(v(0, -0.271, 0.454), 0.491, 0.315, 0.353, face, 0, 17, 8);
    d.oval(v(0, -0.156, 0.782), 0.12, 0.082, 0.064, dark, 0, 11, 5);
    d.oval(v(-0.036, -0.128, 0.836), 0.029, 0.017, 0.009, 0xe89a6f, 0, 8, 3);
    smile(d, v(0, -0.325, 0.807), 0.24, 0.064, 0.052, 0.026);
    d.pipe(
      [
        v(-0.068, 0.512, 0.119),
        v(0.079, 0.716, 0.12),
        v(0.083, 0.869, 0.061),
        v(-0.011, 0.984, 0.011),
        v(-0.141, 1.029, -0.039),
      ],
      [0.295, 0.181, 0.119, 0.059, 0.012],
      fur,
      0,
      12,
    );
    d.pipe(
      [v(0.084, 0.501, 0.123), v(-0.167, 0.662, 0.179), v(-0.315, 0.844, 0.205)],
      [0.183, 0.149, 0.017],
      tuft,
      0,
      10,
    );
    d.pipe(
      [v(0.072, 0.584, 0.245), v(0.215, 0.71, 0.234), v(0.346, 0.829, 0.142)],
      [0.148, 0.102, 0.017],
      0xb5642e,
      0,
      10,
    );
  });
  const eyes = part(neck, 'Amber eyes', v(0, 0.068, 0.627), (d) => {
    for (const k of [-1, 1]) eye(d, v(k * 0.268, 0, 0), 0.824, 0xad641e, k * 0.146);
  });
  const shoulders: Bone[] = [],
    forearms: Bone[] = [];
  for (const k of [-1, 1]) {
    const shoulder = joint(trunk, 'Shoulder', v(0.384 * k, 0.422));
    shoulders.push(shoulder);
    part(shoulder, 'Arm', v(), (d) => {
      d.pipe(
        [v(0, 0.076), v(0, -0.069), v(k * 0.097, -0.236), v(k * 0.149, -0.377)],
        [0.109, 0.166, 0.141, 0.131],
        fur,
        0,
        10,
      );
    });
    const elbow = joint(shoulder, 'Elbow', v(k * 0.149, -0.341));
    forearms.push(elbow);
    part(elbow, 'Forearm and palm', v(), (d) => {
      d.oval(v(), 0.147, 0.144, 0.147, fur, 0, 9, 4);
      d.pipe([v(), v(0.04 * k, -0.196, 0.055), v(0.048 * k, -0.39, 0.129)], [0.139, 0.128, 0.106], fur, 0, 10);
      const palm = v(0.041 * k, -0.433, 0.178);
      d.oval(palm, 0.163, 0.164, 0.121, face, 0, 11, 5);
      for (let j = -1; j <= 1; j++) {
        const p = offset(palm, 0.082 * j, -0.055, 0.024);
        d.pipe(
          [p, offset(p, 0.027 * j, -0.109, 0.035), offset(p, 0.02 * j, -0.161 + 0.02 * j * j, 0.078)],
          [0.065, 0.057, 0.025],
          face,
          0,
          7,
        );
      }
      d.oval(offset(palm, -k * 0.126, -0.044, 0.071), 0.082, 0.095, 0.072, face, 0, 7, 4);
    });
    part(root, 'Bent hind leg', v(0.246 * k, 0.344, 0.014), (d) => {
      d.pipe(
        [
          v(0, 0.34),
          v(k * 0.073, 0.113, 0.129),
          v(k * 0.119, 0.042, 0.118),
          v(k * 0.095, -0.161, 0.023),
          v(k * 0.087, -0.248, 0.043),
        ],
        [0.184, 0.186, 0.164, 0.112, 0.102],
        fur,
        0,
        11,
      );
      d.oval(v(k * 0.089, -0.226, 0.113), 0.186, 0.127, 0.246, face, 0, 13, 5);
      for (let j = 0; j < 3; j++) {
        d.oval(v(k * 0.094 + 0.098 * (j - 1), -0.251, 0.292), 0.074, 0.077, 0.116, face, 0, 9, 4);
      }
    });
  }
  const tail = part(trunk, 'Prehensile tail', v(0, -0.037, -0.268), (d) => {
    const pts = [
      v(),
      v(-0.124, -0.105, -0.314),
      v(-0.429, -0.131, -0.551),
      v(-0.946, -0.076, -0.603),
      v(-1.226, 0.089, -0.54),
      v(-1.373, 0.358, -0.471),
      v(-1.344, 0.592, -0.419),
      v(-1.192, 0.756, -0.391),
      v(-0.971, 0.782, -0.366),
      v(-0.845, 0.664, -0.338),
      v(-0.821, 0.537, -0.347),
    ];
    d.pipe(pts, [0.139, 0.125, 0.12, 0.113, 0.106, 0.105, 0.097, 0.091, 0.083, 0.084, 0.08], fur, 0, 8);
    d.oval(pts.at(-1)!, 0.106, 0.139, 0.092, 0xffb361, 0, 9, 5);
  });
  return actor((t, a) => {
    const wave = (Math.sin(t * 4.54) + 1) * 0.5;
    trunk.position.y = 0.78 + 0.038 * wave + 0.157 * a;
    trunk.rotation.z = -0.04 + 0.062 * Math.sin(t * 2.37) + a * 0.063;
    neck.rotation.set(
      0.08 + 0.059 * Math.sin(t * 3.16),
      0.171 * Math.cos(t * 1.211),
      -0.079 + 0.043 * Math.sin(t * 2.66),
    );
    eyes.scale.y = blink(t);
    shoulders[0].rotation.z = -0.38 - 0.236 * wave - 0.697 * a;
    shoulders[1].rotation.z = 1.094 + 0.203 * wave + 0.152 * a;
    shoulders[0].rotation.x = -0.344;
    shoulders[1].rotation.x = -0.445;
    forearms[0].rotation.set(-1.063 + a * 0.45, 0, 0.49);
    forearms[1].rotation.set(-0.243, 0.043, 1.33 + 0.63 * Math.sin(t * 6.63));
    tail.rotation.set(0.16 * Math.sin(t * 2.4), 0.171 * Math.cos(t * 2.04), -0.239 * wave);
  });
}

export function makeCrocodile(): Animal {
  const { root, part, actor } = figure('Caiman', 0.453);
  const green = 0x559928,
    dark = 0x367925,
    light = 0x8dc838,
    belly = 0xffdc81;
  const body = joint(root, 'Body', v(0, 0.39));
  part(body, 'Scutes', v(), (d) => {
    marine(
      d,
      [
        [-1.381, 0.01, 0.295, 0.204],
        [-1.046, 0.057, 0.484, 0.298],
        [-0.598, 0.095, 0.618, 0.378],
        [-0.035, 0.091, 0.673, 0.418],
        [0.393, 0.061, 0.533, 0.369],
        [0.741, 0.041, 0.395, 0.283],
      ],
      green,
      belly,
      16,
    );
    for (let j = 0; j < 6; j++)
      for (const k of [-1, 1]) {
        const p = v(0.168 * k, 0.34 - 0.062 * Math.cos(j * 0.855), 0.381 - 0.268 * j);
        d.pipe(
          [p, offset(p, 0, 0.123, -0.082), offset(p, 0, 0.237, -0.154)],
          [0.155, 0.127, 0.021],
          light,
          0,
          6,
        );
      }
    for (const k of [-1, 1])
      for (const j of [-1, 1]) {
        const p = v(0.36 * k, 0, 0.532 * j - 0.155);
        const foot = offset(p, 0.473 * k, -0.211, -0.273);
        d.pipe(
          [p, offset(p, 0.302 * k, -0.03, -0.21), offset(p, 0.383 * k, -0.079, -0.31), foot],
          [0.177, 0.163, 0.136, 0.106],
          green,
          0,
          9,
        );
        d.oval(foot, 0.146, 0.11, 0.2, dark, 0, 8, 4);
        for (const q of [-1, 0, 1]) {
          d.post(offset(foot, q * 0.051), offset(foot, q * 0.103, -0.058, 0.231), 0.061, light, 0, 6, 0.022);
        }
      }
  });
  const tail = part(body, 'Rudder', v(0, 0.018, -1.061), (d) => {
    marine(
      d,
      [
        [-1.862, 0.1, 0.02, 0.04],
        [-1.582, 0.055, 0.086, 0.126],
        [-1.166, 0.031, 0.123, 0.179],
        [-0.678, 0.008, 0.236, 0.216],
        [-0.254, 0.011, 0.336, 0.255],
        [0.173, 0.002, 0.386, 0.276],
      ],
      green,
      belly,
      12,
    );
    for (let j = 0; j < 6; j++) {
      const p = v(0, 0.218 - j * 0.021, -j * 0.267);
      d.post(p, offset(p, 0, 0.221, -0.151), 0.132 - j * 0.012, light, 0, 6, 0.014);
    }
  });
  const head = part(body, 'Snout', v(0, 0.091, 0.459), (d) => {
    marine(
      d,
      [
        [-0.18, 0, 0.334, 0.208],
        [0.11, 0.082, 0.528, 0.328],
        [0.461, 0.041, 0.62, 0.327],
        [0.935, -0.017, 0.501, 0.232],
        [1.361, -0.063, 0.433, 0.197],
        [1.667, -0.054, 0.449, 0.207],
        [1.904, -0.059, 0.387, 0.184],
        [2.053, -0.086, 0.21, 0.101],
      ],
      green,
      dark,
      18,
    );
    for (const k of [-1, 1]) {
      d.oval(v(0.317 * k, 0.265, 0.537), 0.269, 0.311, 0.29, light, 0, 13, 6);
      d.oval(v(0.209 * k, 0.119, 1.697), 0.114, 0.118, 0.145, light, 0, 9, 4);
      d.oval(v(0.213 * k, 0.174, 1.799), 0.062, 0.046, 0.042, 0x24421d, 0, 8, 4);
      for (let j = 0; j < 5; j++) {
        const p = v(k * (0.418 - 0.024 * j), -0.087, 0.765 + j * 0.251);
        d.post(p, offset(p, 0, -0.229, 0), 0.085, white, 0, 7, 0.012);
      }
    }
  });
  const eyes = part(head, 'Watchful eyes', v(0, 0.321, 0.744), (d) => {
    for (const k of [-1, 1]) eye(d, v(0.324 * k, 0), 0.762, 0xffa314, 0.362 * k);
  });
  const jaw = part(head, 'Lower jaw', v(0, -0.247, 0.289), (d) => {
    marine(
      d,
      [
        [0, 0.04, 0.36, 0.069],
        [0.22, -0.038, 0.526, 0.16],
        [0.917, -0.04, 0.448, 0.137],
        [1.493, -0.03, 0.408, 0.106],
        [1.731, -0.04, 0.216, 0.078],
      ],
      0xa04334,
      belly,
      14,
    );
    d.oval(v(0, 0.034, 1.081), 0.315, 0.064, 0.612, 0xfa8a78, 0, 12, 5);
    for (let j = 0; j < 4; j++)
      for (const k of [-1, 1]) {
        const p = v(k * (0.412 - 0.031 * j), -0.018, 0.597 + j * 0.254);
        d.post(p, offset(p, 0, 0.176), 0.066, white, 0, 6, 0.014);
      }
  });
  return actor((t, a) => {
    body.position.y = 0.39 + 0.055 * Math.sin(2.14 * t);
    tail.rotation.y = 0.37 * Math.sin(3.3 * t);
    head.rotation.y = -0.056 * Math.sin(3.3 * t);
    head.rotation.x = -0.065 - 0.17 * a;
    jaw.rotation.x = 0.038 + 0.05 * (1 + Math.sin(2.17 * t)) + 0.49 * a;
    eyes.scale.y = blink(t - 0.317);
  });
}
