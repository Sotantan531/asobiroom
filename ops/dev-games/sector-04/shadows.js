import { meshTools } from '../../asobi-mesh.js';
import { clamp } from './route.js';

// A jointed figure with irregular sockets, recessed jaws and two rows of
// nineteen teeth. Build the rigid parts once. Each of the four patrols can
// lean, turn, crawl and open its jaw without deforming a flat picture.
export function shadows(T, scene) {
  const Batch = meshTools(T);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const ctx = tile.getContext('2d'),
    map = ctx.createImageData(192, 192);
  let seed = 321;
  const f = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
  for (let y = 0; y < 192; y++)
    for (let x = 0; x < 192; x++) {
      const i = (y * 192 + x) * 4;
      const s = Math.sin(x * 0.71 + Math.sin(y * 0.27) * 0.6 + Math.cos(y * 0.106) * 1.2);
      const v = 139 + f() * 78 + 31 * s + 18 * Math.sin(x * 0.19 + y * 0.21);
      map.data.set([v, v, v, 255], i);
    }
  ctx.putImageData(map, 0, 0);
  for (let i = 0; i < 52; i++) {
    const x = f() * 192,
      y = f() * 192;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 14, y + 21, x + 15, y + 5, x + f() * 8, y + f() * 43);
    ctx.lineWidth = 0.36 + f() * 0.76;
    ctx.strokeStyle = i % 3 ? '#17192199' : '#fff9';
    ctx.stroke();
  }
  const grain = new T.CanvasTexture(tile);
  const skin = new T.MeshPhongMaterial({
    color: 0xffffff,
    map: grain,
    shininess: 11,
    specular: 0x394146,
    fog: false,
  });
  const iris = new T.MeshBasicMaterial({ fog: false });
  const sphere = new T.SphereGeometry(1, 18, 13);
  const rough = sphere.clone();
  const points = rough.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i);
    const k = 1 + 0.065 * Math.sin(x * 12 + y * 9) * Math.cos(z * 11) + 0.015 * Math.cos(x * 46);
    points.setXYZ(i, x * k, y * k, z * k);
  }
  rough.computeVertexNormals();
  const cone = new T.ConeGeometry(1, 1, 7);
  const flesh = 0x28303a,
    bone = 0x958673,
    voidInk = 0x030508;
  function oval(set, ink, p, s, rotation = [0, 0, 0], geo = sphere) {
    set.add(geo, ink, p, rotation, s);
  }
  const eyeFactory = new Batch();
  oval(eyeFactory, 0xc5e7de, [0, 0, 0], [1, 1.13, 0.46]);
  oval(eyeFactory, 0x91a5a2, [0, 0, -0.31], [0.51, 0.62, 0.22]);
  oval(eyeFactory, 0x0a1116, [0, 0, -0.42], [0.126, 0.338, 0.173]);
  oval(eyeFactory, 0xf2ffff, [0.14, 0.25, -0.53], [0.079, 0.079, 0.066]);
  eyeFactory.tube(
    0xcfeae7,
    [
      [0.62, -0.69, -0.22],
      [0.4, -0.9, -0.196],
      [0.09, -0.98, -0.21],
    ],
    0.033,
    6,
    6,
  );
  const eyeModel = eyeFactory.mesh(new T.Group(), iris);
  function arch(a, side) {
    const x = -0.43 + 0.86 * a;
    const k = 1 - (x / 0.448) ** 2;
    return [x, side === 1 ? -0.06 - 0.013 * k : -0.141 - 0.235 * k, -0.313 - 0.045 * k];
  }
  function buildHead() {
    const pivot = new T.Group();
    pivot.name = 'mask';
    const shell = new Batch(),
      jaw = new Batch();
    oval(shell, flesh, [0.008, -0.008, 0.009], [0.521, 0.583, 0.312], [0.09, -0.09, 0.03], rough);
    // The face is hollowed beneath the bone ridges.
    oval(shell, 0x0d0d15, [0, -0.186, -0.249], [0.49, 0.277, 0.088]);
    oval(shell, voidInk, [0, -0.182, -0.279], [0.468, 0.229, 0.067]);
    for (const side of [-1, 1]) {
      const which = side === 1 ? shell : jaw;
      const line = Array.from({ length: 24 }, (_, n) => arch(n / 23, side));
      which.tube(0x492e35, line, 0.024, 7, 32);
      for (let i = 0; i < 19; i++) {
        const [x, y, z] = arch(i / 18, side);
        const len = 0.039 + (0.051 + 0.078 * (1 - Math.abs(x / 0.45))) * (0.53 + 0.47 * Math.sin(i * 8.1 + side));
        const rot = [0.1 * side, 0, side === 1 ? Math.PI + x * 0.71 : x * 0.71];
        const w = 0.016 + 0.005 * Math.sin(i * 0.8);
        which.add(
          cone,
          i % 4 === 0 ? 0x716851 : bone,
          [x + 0.004 * Math.sin(i * 13), y - side * len * 0.414, z - 0.012],
          rot,
          [w, len, 0.017],
        );
      }
      // Tendons overlap the corners of the jaw, preserving a cavity.
      for (let i = 0; i < 4; i++) {
        const x = side * (0.444 + 0.017 * i);
        shell.tube(
          0x201b25,
          [
            [x, 0.021, -0.285],
            [x + 0.035 * side, -0.103, -0.297],
            [x, -0.195 - i * 0.009, -0.279],
          ],
          0.009,
          5,
          7,
        );
      }
    }
    for (const [i, [x, y, r]] of [
      [-0.247, 0.184, 0.079],
      [0.212, 0.221, 0.06],
    ].entries()) {
      oval(shell, 0x12141b, [x, y, -0.219], [0.166, 0.155, 0.1], [0, 0, 0.17], rough);
      oval(shell, 0x020509, [x, y, -0.262], [0.121, 0.124, 0.072]);
      shell.tube(
        0x333a42,
        [
          [x - 0.137, y + 0.04, -0.26],
          [x - 0.04, y + 0.137, -0.268],
          [x + 0.095, y + 0.125, -0.261],
          [x + 0.14, y + 0.04, -0.245],
        ],
        0.024,
        8,
        14,
      );
      const eye = eyeModel.clone();
      eye.position.set(x, y, -0.336);
      eye.scale.set(r, r, r * 0.8);
      eye.name = 'eye' + i;
      pivot.add(eye);
      // Narrow streaks under the eye and chips in the mask.
      for (let j = 0; j < 3; j++) {
        const at = x + (j - 1) * 0.047;
        shell.tube(
          j === 1 ? 0x39424c : 0x1c2129,
          [
            [at, y - 0.058, -0.287],
            [at + 0.018, y - 0.114, -0.321],
            [at - 0.014, y - 0.216, -0.299],
          ],
          0.007 + j * 0.002,
          5,
          7,
        );
      }
    }
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * 0.058;
      const z = -(0.26 - x * x * 0.73);
      shell.tube(
        0x20272e,
        [
          [x, 0.275, z],
          [x * 0.91, 0.38 + Math.cos(i) * 0.02, z + 0.058],
          [x * 0.78, 0.462, z + 0.121],
        ],
        0.013,
        5,
        8,
      );
    }
    shell.mesh(pivot, skin);
    const lower = jaw.mesh(pivot, skin);
    lower.name = 'jaw';
    return pivot;
  }
  const original = new T.Group(),
    spine = new Batch();
  const head = buildHead();
  original.add(head);
  oval(spine, flesh, [0, 1.164, 0.07], [0.328, 0.553, 0.234], [-0.29, 0, 0], rough);
  oval(spine, 0x141c26, [0, 0.684, 0.215], [0.22, 0.358, 0.169], [0.37, 0, 0.29], rough);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      // Long strands hang from the shoulder. They do not count as a hit.
      const d = 0.1 + i * 0.046;
      spine.tube(
        0x17252d,
        [
          [d * s, 0.89, 0.108],
          [d * 1.25 * s, 0.675, 0.061],
          [d * 1.43 * s, 0.245 - 0.06 * Math.cos(i * 4), 0.13],
        ],
        0.021,
        6,
        12,
      );
    }
    spine.tube(
      0x202830,
      [
        [s * 0.412, 1.371, 0],
        [s * 0.247, 1.41, 0.05],
        [s * 0.069, 1.32, -0.097],
      ],
      0.084,
      8,
      10,
    );
    for (let i = 0; i < 5; i++)
      spine.tube(
        0x343945,
        [
          [s * 0.012, 1.28 - i * 0.083, -0.154],
          [s * 0.205, 1.23 - i * 0.082, -0.136],
          [s * 0.282, 0.97 - i * 0.067, 0.063],
        ],
        0.017,
        6,
        8,
      );
  }
  spine.mesh(original, skin);
  for (const s of [-1, 1]) {
    const arm = new Batch(),
      leg = new Batch();
    oval(arm, flesh, [0, 0, 0], [0.104, 0.138, 0.109]);
    arm.tube(
      flesh,
      [
        [0, 0, 0],
        [s * 0.131, -0.234, 0.051],
        [s * 0.29, -0.56, 0.172],
      ],
      0.082,
      8,
      12,
    );
    arm.tube(
      0x1c222b,
      [
        [s * 0.29, -0.56, 0.172],
        [s * 0.38, -0.87, -0.105],
        [s * 0.46, -1.13, -0.261],
      ],
      0.061,
      8,
      12,
    );
    oval(arm, 0x21252c, [s * 0.461, -1.173, -0.272], [0.097, 0.143, 0.057], [0.2, 0.3, -0.18 * s], rough);
    for (let i = -2; i <= 2; i++) {
      const x = s * (0.463 + 0.032 * i),
        d = 0.091 - 0.018 * Math.abs(i);
      arm.tube(
        0x33383c,
        [
          [x, -1.239, -0.294],
          [x + 0.021 * i, -1.26 - d, -0.312],
          [x + 0.028 * i, -1.279 - d, -0.379],
        ],
        0.014,
        6,
        8,
      );
    }
    const a = arm.mesh(original, skin);
    a.position.set(0.365 * s, 1.38, 0);
    a.name = 'arm' + s;
    leg.tube(
      0x131b26,
      [
        [0, 0, 0],
        [0.079 * s, -0.284, -0.09],
        [0.088 * s, -0.675, 0.054],
      ],
      0.074,
      8,
      10,
    );
    oval(leg, 0x1c2029, [0.081 * s, -0.688, -0.027], [0.102, 0.067, 0.176]);
    const l = leg.mesh(original, skin);
    l.position.set(s * 0.115, 0.736, 0.14);
    l.name = 'leg' + s;
  }
  const shade = new T.Mesh(
    new T.CircleGeometry(0.62, 24),
    new T.MeshBasicMaterial({ color: 0x010407, transparent: true, opacity: 0.61, depthWrite: false }),
  );
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.013;
  shade.scale.y = 0.68;
  original.add(shade);
  const models = [
    [1, 1],
    [1.6, 0.78],
    [0.72, 1.65],
    [1.05, 1.25],
  ].map(([sx, sy], i) => {
    const figure = original.clone();
    const skull = figure.getObjectByName('mask');
    skull.scale.set(1.24 * sx, 1.12 * sy, 1.15);
    const eyes = [0, 1].map((n) => figure.getObjectByName('eye' + n));
    if (i > 0)
      for (const eye of eyes) {
        eye.position.x *= i === 1 ? 1.16 : 0.87;
        eye.scale.multiplyScalar(i === 3 ? 1.52 : i === 2 ? 0.75 : 1);
      }
    const jaw = figure.getObjectByName('jaw');
    const arms = [-1, 1].map((s) => figure.getObjectByName('arm' + s));
    const legs = [-1, 1].map((s) => figure.getObjectByName('leg' + s));
    scene.add(figure);
    function pose(t, active, danger, still) {
      const phase = (still ? 0.46 : t * (active ? 11 : 1.82)) + i * 1.67;
      const reach = clamp((4 - danger) * 0.29);
      const sway = 0.013 * Math.sin(phase);
      skull.position.set(
        sway,
        1.861 + (active ? 0.056 * Math.sin(phase * 2) : sway) - reach * 0.08,
        -reach * 0.146 - 0.07,
      );
      skull.rotation.set(
        -0.056 + Math.cos(phase) * 0.03,
        Math.sin(0.43 * phase) * 0.11,
        0.126 * Math.cos(0.57 * phase) + reach * 0.145,
      );
      jaw.position.y = -0.033 - 0.025 * Math.sin(1.4 * phase) - reach * 0.065;
      for (let n = 0; n < 2; n++) {
        const s = n === 0 ? -1 : 1;
        arms[n].rotation.set(
          0.12 + s * Math.cos(phase) * 0.215 + reach * 0.92,
          0.045 * s,
          s * (0.075 + reach * 0.11),
        );
        legs[n].rotation.x = active ? -0.36 * s * Math.cos(phase) : 0;
      }
    }
    return { figure, pose };
  });
  return models;
}
