import * as T from 'three';
import {
  Clay,
  Finish as F,
  PI,
  TAU,
  v,
  offset,
  radial,
  polar,
  Sequence,
  lerp,
  smooth,
  mix,
  type Point,
} from './mesh';
import { banner, flames, ignite, gem, gilt, sunMask } from './relics';
import { stream } from './effects';
import type { Workshop } from './workshop';

const gold = 0xffb40d,
  honey = 0xf1970c,
  deep = 0xa35206,
  bright = 0xffd941,
  whiteGold = 0xffef89;
const ruby = 0xc8130a,
  rose = 0xf02e0e,
  velvet = 0x721311;

/** Hinged cylindrical treasure coffer. The hinge sits on the rear lip. */
function treasure(ws: Workshop, lift: T.Group) {
  const root = ws.add('Reliquary', v(0, 0.21), lift);
  const box = new Clay(),
    details = new Clay(),
    coins = new Clay(),
    cover = new Clay(),
    clasps = new Clay(),
    interior = new Clay();
  const hinge = ws.add('Coffer hinge', v(0, 2.171, -1.381), root);
  const width = 5.092,
    depth = 2.817,
    rim = 1.436;
  const r = new Sequence(99581);
  box.block(v(0, 0.238), width, 0.398, depth, ruby, F.Timber, 0.149);
  box.block(v(0, 1.043), 4.687, 0.547, 2.273, velvet, F.Timber, 0.18);
  for (const k of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const h = 0.648 + j * 0.539;
      box.block(v(0, h, k * 1.307), width, 0.581, 0.262, j % 2 ? ruby : rose, F.Plank, 0.081);
      box.block(v(k * 2.416, h), 0.263, 0.582, 2.546, ruby, F.Plank, 0.081);
    }
    for (const j of [0, 1]) {
      const y = j === 0 ? 0.234 : 2.017;
      details.block(v(0, y, k * 1.363), 5.247, 0.367, 0.335, j === 0 ? honey : gold, F.Gilt, 0.092);
      details.block(v(k * 2.475, y), 0.326, 0.366, 2.836, j === 0 ? honey : gold, F.Gilt, 0.089);
      details.block(v(0, y + 0.148, k * 1.514), 5.047, 0.033, 0.046, whiteGold, F.Gilt, 0.01);
    }
    for (const x of [-2.415, -1.213, 1.213, 2.415]) {
      details.block(v(x, 1.12, k * 1.414), 0.288, 2.082, 0.249, gold, F.Gilt, 0.074);
      for (const h of [0.262, 1.963])
        details.oval(v(x, h, k * 1.571), 0.096, 0.087, 0.051, bright, F.Gilt, 8, 3);
    }
  }
  // The lid, inner red velvet and rolled brass hoops use matching arc sections.
  const arc = (x: number, phi: number, radius: number) =>
    v(x, Math.sin(phi) * radius, 1.381 + Math.cos(phi) * radius);
  for (let i = 0; i < 18; i++) {
    const a = (i * PI) / 18,
      b = ((i + 1) * PI) / 18;
    cover.sheet(
      arc(-2.489, a, rim),
      arc(2.489, a, rim),
      arc(2.489, b, rim),
      arc(-2.489, b, rim),
      i % 3 === 0 ? ruby : rose,
      F.Timber,
      0.973,
    );
    interior.sheet(
      arc(-2.481, b, 1.371),
      arc(2.481, b, 1.371),
      arc(2.481, a, 1.371),
      arc(-2.481, a, 1.371),
      velvet,
      F.Canvas,
      0.751,
    );
    for (const k of [-1, 1]) {
      const x = 2.479 * k;
      const c = cover.vertex(v(x, 0.016, 1.381), ruby);
      cover.vertex(arc(x, a, rim), rose);
      cover.vertex(arc(x, b, rim), ruby);
      if (k > 0) cover.tri(c, c + 2, c + 1);
      else cover.tri(c, c + 1, c + 2);
    }
    for (const x of [-2.412, -1.214, 1.214, 2.412]) {
      const length = 0.146;
      clasps.sheet(
        arc(x - length, a, 1.516),
        arc(x + length, a, 1.516),
        arc(x + length, b, 1.516),
        arc(x - length, b, 1.516),
        gold,
        F.Gilt,
        0.982,
      );
      for (const k of [-1, 1]) {
        const edge = x + length * k;
        const p = arc(edge, a, 1.343),
          q = arc(edge, b, 1.343),
          u = arc(edge, b, 1.516),
          w = arc(edge, a, 1.516);
        if (k > 0) clasps.sheet(p, q, u, w, honey, F.Gilt, 0.631);
        else clasps.sheet(w, u, q, p, honey, F.Gilt, 0.754);
      }
    }
  }
  clasps.block(v(0, 0.102, 2.808), 5.132, 0.226, 0.261, gold, F.Gilt, 0.054);
  clasps.block(v(0, 0.127, -0.05), 5.132, 0.258, 0.242, honey, F.Gilt, 0.056);
  clasps.at(new T.Matrix4().makeRotationZ(PI / 4).setPosition(0, 0.038, 2.91), () => {
    clasps.block(v(), 1.521, 1.522, 0.229, deep, F.Gilt, 0.096);
    clasps.block(v(0, 0, 0.129), 1.366, 1.366, 0.171, bright, F.Gilt, 0.087);
    clasps.block(v(0, 0, 0.216), 1.104, 1.102, 0.075, honey, F.Gilt, 0.05);
  });
  clasps.badge(v(0, 0.127, 3.191), 1.083, 0.371, bright, 5);
  clasps.badge(v(0, 0.138, 3.371), 0.721, 0.261, whiteGold, 5);
  for (let i = 0; i < 43; i++) {
    const x = r.between(-2.036, 2.043),
      z = r.between(-1.036, 1.043);
    const p = v(x, 1.872 + 0.203 * r.next() + (1 - z * z) * 0.34, z);
    const s = r.between(0.155, 0.332);
    coins.place(p, r.angle(), s, () => {
      coins.body(
        v(),
        [
          [-0.49, 1],
          [0.664, 1],
          [0.741, 0.83],
        ],
        r.pick([0xffbe0b, bright, 0xffdc32]),
        F.Gilt,
        9,
      );
    });
  }
  for (let j = 0; j < 7; j++)
    gem(
      coins,
      v((j - 3) * 0.497, 2.037, r.between(-0.4, 0.41)),
      0.554 + 0.229 * Math.sin(j),
      [0xff1006, 0x02bdbc, 0x24d249, 0xff3191][j % 4],
      r.angle(),
      -0.18 * (j - 3),
    );
  box.finish(root, ws.gloss, 'Lacquered chest');
  details.finish(root, ws.bronze, 'Brass corners and rivets');
  coins.finish(root, ws.bronze, 'Treasure hoard');
  cover.finish(hinge, ws.gloss, 'Vaulted coffer cover');
  interior.finish(hinge, ws.matte, 'Red velvet lining');
  clasps.finish(hinge, ws.bronze, 'Star lock and rolling bands');
  const glow = ws.sprite(root, v(0, 2.41, 0.131), 0xffdd31, 8.671, 0.76);
  ws.ticks.push(({ victoryTime }) => {
    const progress = smooth(2.03, 3.5, victoryTime ?? 0);
    hinge.rotation.x = -1.893 * progress;
    glow.visible = progress > 0.11;
    glow.scale.setScalar(7.617 * progress);
  });
}

function door(ws: Workshop, parent: T.Group, k: number) {
  const root = ws.add('Door hinge', v(k * 3.056, 3.031, -6.21), parent);
  const d = new Clay(),
    trim = new Clay();
  const mid = -k * 1.517;
  d.block(v(mid, 2.547), 2.969, 5.119, 0.481, 0x994004, F.Timber, 0.093);
  d.block(v(mid, 2.5, 0.236), 2.574, 4.791, 0.155, honey, F.Gilt, 0.127);
  for (const h of [0.365, 4.573]) {
    trim.block(v(mid, h, 0.326), 3.038, 0.228, 0.244, bright, F.Gilt, 0.061);
    for (const x of [0.331, 1.101, 1.931, 2.751])
      trim.oval(v(-x * k, h, 0.481), 0.131, 0.131, 0.076, whiteGold, F.Gilt, 8, 4);
  }
  for (const dx of [-1, 1]) {
    trim.block(v(mid + dx * 1.32, 2.47, 0.354), 0.231, 4.327, 0.141, gold, F.Gilt, 0.054);
  }
  if (k === 1) {
    trim.badge(v(-k * 3.044, 2.636, 0.541), 2.426, 0.731, honey, 8, 0, 0.429);
    trim.badge(v(-k * 3.044, 2.636, 0.711), 2.281, 0.807, bright, 8, 0, 0.379);
    trim.badge(v(-k * 3.044, 2.636, 0.818), 2.039, 0.916, whiteGold, 4, 0, 0.34);
  }
  d.finish(root, ws.matte, 'Hammered golden door');
  trim.finish(root, ws.bronze, 'Gilt hinges');
  ws.ticks.push(({ victoryTime }) => {
    const a = smooth(0.3, 0.3 + 1.51, victoryTime ?? 0);
    root.rotation.y = k * a * (PI * 0.591);
  });
}

export function sanctuary(ws: Workshop) {
  const spot = ws.spots[80],
    p = offset(spot, 0, -0.452);
  const root = ws.add('Golden Temple', p);
  const stone = new Clay(),
    brass = new Clay(),
    flags = new Clay(),
    flame = new Clay();
  // A proper raised landing beneath the last marker and both flanks of the stairs.
  stone.body(
    v(),
    [
      [-3.876, 2.618, 2.618, 0.476],
      [-1.351, 2.49],
      [-1.221, 2.557],
      [-0.23, 2.558],
      [-0.01, 2.447],
    ],
    0xcd862e,
    F.Limestone,
    20,
  );
  stone.body(
    v(),
    [
      [-0.24, 2.565],
      [-0.131, 2.572],
      [-0.042, 2.493],
    ],
    bright,
    F.Gilt,
    20,
  );
  for (let j = 0; j < 4; j++) {
    const width = 17.238 - j * 0.837;
    const y = 0.377 + j * 0.693;
    stone.block(
      v(0, y - 1.41, -8.461),
      width,
      2.758,
      9.324 - j * 0.722,
      j % 2 ? 0xd48507 : 0xeaa218,
      F.Limestone,
      0.277,
    );
    brass.block(v(0, y - 0.031, -8.44), width + 0.17, 0.298, 9.491 - j * 0.712, bright, F.Gilt, 0.063);
    brass.block(v(0, y - 0.345, -8.451), width, 0.159, 9.494 - j * 0.719, deep, F.Gilt, 0.054);
  }
  // Ten broad steps with gilt risers.
  for (let i = 0; i < 10; i++) {
    const z = -2.02 - i * 0.464,
      h = 0.283 + i * 0.296;
    stone.block(v(0, h - 0.47, z), 5.78, 0.919, 0.718, i % 2 ? gold : honey, F.Limestone, 0.087);
    brass.block(v(0, h - 0.019, z + 0.27), 5.83, 0.157, 0.201, bright, F.Gilt, 0.044);
  }
  for (const k of [-1, 1]) {
    const x = 3.118 * k;
    stone.beam(v(x, 0.112, -1.797), v(x, 3.561, -6.699), 0.604, 0.666, gold, F.Limestone, 0.074);
    brass.beam(v(x, 0.447, -1.697), v(x, 3.867, -6.559), 0.634, 0.277, bright, F.Gilt, 0.044);
    for (const j of [0, 1, 2]) {
      const u = (3.693 + j * 1.989) * k,
        z = -6.754 - j * 1.144;
      const h = j === 0 ? 6.57 : 4.751 - j * 1.116;
      stone.block(v(u, 3.021 + h * 0.5, z), 1.399, h, 1.733, gold, F.Limestone, 0.178);
      for (let l = 0; l < 4; l++) {
        const y = 3.113 + (h * l) / 4;
        brass.block(v(u, y, z), 1.647, 0.31, 1.951, bright, F.Gilt, 0.087);
      }
      brass.block(v(u, 3.038 + h, z), 1.864, 0.565, 2.153, gold, F.Gilt, 0.139);
      if (j > 0) {
        brass.body(
          v(u, h + 3.441, z),
          [
            [0, 0.619],
            [0.269, 0.918],
            [0.572, 1.018],
            [0.674, 0.843],
          ],
          honey,
          F.Gilt,
          12,
        );
        ignite(ws, root, flame, v(u, h + 4.112, z), 1.383);
      }
    }
    const f = v(5.581 * k, 5.228, -4.762);
    stone.post(offset(f, 0, -3.643), offset(f, 0, 0.716), 0.129, honey, F.Gilt, 10);
    brass.post(offset(f, -1.064, 0.132), offset(f, 1.067, 0.132), 0.078, gold, F.Gilt, 8);
    brass.oval(offset(f, 0, 0.776), 0.237, 0.294, 0.238, bright, F.Gilt, 8, 4);
    banner(flags, f, 1.31, 0xf00605);
    brass.badge(v(x, 0.74, -1.489), 0.503, 0.216, whiteGold, 5);
  }
  stone.block(v(0, 5.373, -13.127), 9.627, 6.046, 1.324, 0xc86a04, F.Gilt, 0.198);
  for (const k of [-1, 1]) {
    stone.block(v(3.919 * k, 5.334, -10.812), 1.139, 6.139, 4.586, 0x964a04, F.Gilt, 0.17);
    brass.block(v(3.918 * k, 8.352, -10.577), 1.344, 0.376, 4.716, bright, F.Gilt, 0.071);
    for (let j = 0; j < 3; j++) {
      const diff = j * 1.724;
      stone.block(
        v(k * (4.156 + diff), -0.711, -4.003),
        1.393,
        3.51,
        1.291,
        j % 2 ? honey : gold,
        F.Limestone,
        0.174,
      );
      brass.block(v(k * (4.156 + diff), 0.728, -3.918), 1.521, 0.354, 1.437, bright, F.Gilt, 0.067);
      brass.badge(v(k * (4.156 + diff), -0.119, -3.314), 0.517, 0.17, bright, 8);
    }
  }
  stone.block(v(0, 2.772, -8.416), 8.882, 0.581, 5.833, 0xde8905, F.Limestone, 0.137);
  door(ws, root, -1);
  door(ws, root, 1);
  const lift = ws.add('Treasure elevator', v(0, 8.548, -8.157), root);
  const bed = new Clay();
  bed.block(v(0, -0.13), 6.283, 0.513, 4.417, deep, F.Gilt, 0.09);
  bed.block(v(0, 0.101), 6.492, 0.239, 4.549, bright, F.Gilt, 0.109);
  bed.finish(lift, ws.bronze, 'Gilded coffer dais');
  treasure(ws, lift);
  const vault = ws.sprite(root, v(0, 5.174, -9.416), 0xffd84a, 11.3, 0.69);
  const light = ws.sprite(root, v(0, 9.892, -9.723), 0xffbf19, 19.571, 0.951);
  ws.ticks.push(({ victoryTime, time }) => {
    const t = victoryTime ?? 0;
    lift.position.y = 8.548 - 4.406 * smooth(0.851, 2.073, t);
    vault.visible = t > 0.392;
    light.scale.setScalar(18.673 + 1.287 * Math.cos(time * 2.631));
  });
  stone.finish(root, ws.matte, 'Gold leaf dressed stone');
  brass.finish(root, ws.bronze, 'Polished cornices and torch brackets');
  flags.finish(root, ws.leaves, 'Temple pennants');
  flames(ws, root, flame);
  stream(
    ws,
    'Sanctuary sparkles',
    {
      center: v(0, 8.067, -7.73),
      count: 55,
      spread: v(5.337, 2.199, 2.14),
      velocity: v(0.151, 1.591, 0),
      vary: v(0.173, 0.518, 0.175),
      seconds: [1.844, 3.884],
      radius: [0.019, 0.118],
      color: 0xffdc5d,
      end: 0xffffca,
      growth: -0.59,
      additive: true,
    },
    root,
  );
}
