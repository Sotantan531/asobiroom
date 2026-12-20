// Small set pieces for each venue. Opaque parts join the static batches.
export function decorate(stage, kit) {
  const { T, root, colors: c, M, emit, warm, cool, mesh, box, cyl, lathe, sphere } = kit;
  const red = M(0xc53124),
    amber = emit(0xff7338),
    blue = emit(0x79dfff),
    pearl = emit(0xffedcb);
  const pine = M(0x153349),
    navy = M(0x1b274b);

  const lights = [];
  function halo(x, y, z, r = 0.55) {
    lights.push([x, y, z, r]);
  }
  function bakeLights() {
    if (!lights.length) return;
    const position = [],
      offset = [];
    for (const [x, y, z, r] of lights) {
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        position.push(x, y, z);
        offset.push(u, v, r);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geometry.setAttribute('offset', new T.Float32BufferAttribute(offset, 3));
    const glow = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute vec3 offset; varying vec2 disc;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);
          disc=offset.xy;p.xy+=disc*offset.z;p.z+=.32;
          gl_Position=projectionMatrix*p;}`,
        fragmentShader: `varying vec2 disc;
        void main(){float d=length(disc);float w=1.-smoothstep(.01,1.,d);
          gl_FragColor=vec4(1.,.53,.14,w*w*.45);}`,
      }),
    );
    glow.frustumCulled = false;
    root.add(glow);
  }
  const curve = (pts, r, material, n = 22) => {
    const arc = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
    return mesh(new T.TubeGeometry(arc, n, r, 6), material, 0, 0, 0);
  };
  function lantern(x, y, z, s, lit) {
    halo(x, y, z, s * 0.72);
    const g = new T.Group();
    root.add(g);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    lathe(
      [
        [0.099, -0.236],
        [0.161, -0.19],
        [0.198, -0.082],
        [0.202, 0.05],
        [0.173, 0.167],
        [0.122, 0.226],
      ],
      lit ? warm : amber,
      0,
      0,
      0,
      g,
    );
    for (let i = -2; i <= 2; i++) cyl(0.205 - i * i * 0.009, 0.009, red, 0, i * 0.071, 0, g);
    for (const side of [-1, 1]) cyl(0.125, 0.059, c.dark, 0, side * 0.228, 0, g);
    cyl(0.006, 0.18, c.dark, 0, 0.34, 0, g);
    cyl(0.022, 0.095, c.gold, 0, -0.29, 0, g);
    cyl(0.031, 0.095, red, 0, -0.374, 0, g);
  }
  function stars() {
    const points = [];
    for (let i = 0; i < 310; i++)
      points.push(Math.random() * 110 - 55, Math.random() * 35 + 0.15, -49 - Math.random() * 24);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    const lights = new T.Points(
      geo,
      new T.PointsMaterial({ size: 0.13, color: 0xffeed7, fog: false, toneMapped: false }),
    );
    root.add(lights);
  }
  function roofline() {
    for (const x of [-3.3, 3.3]) halo(x, 1.54, -0.9, 0.93);
    // Infill, sliding screens and ridge. The two facilities share the gate.
    box(5.85, 0.25, 3.32, c.darkwood, 0, 0.15, -6.24);
    box(5.55, 0.22, 0.25, c.red, 0, 2.51, -4.92);
    for (let j = -2; j <= 2; j++) {
      box(0.88, 1.58, 0.09, warm, j * 1.04, 1.44, -4.97);
      for (let m = -2; m <= 2; m++) box(0.047, 1.68, 0.09, c.darkwood, j * 1.04 + m * 0.18, 1.44, -4.9);
      for (const y of [0.64, 1.19, 1.69, 2.24]) box(0.93, 0.059, 0.09, c.darkwood, j * 1.04, y, -4.89);
    }
    for (let j = -3; j <= 3; j++) box(0.155, 2.48, 0.15, red, j * 0.836, 1.46, -4.795);
    box(0.24, 0.17, 4.36, c.gold, 0, 3.95, -6.4);
    for (const x of [-1.85, -1.165, 1.165, 1.85]) lantern(x, 2.04, -4.39, 1.12, true);
    const sag = (x) => 2.12 + 0.104 * x * x;
    curve(
      Array.from({ length: 9 }, (_, j) => [(j - 4) * 0.55, sag((j - 4) * 0.55), -2.61]),
      0.043,
      M(0xcc8d45),
    );
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.78,
        h = sag(x);
      for (let j = 0; j < 4; j++)
        box(0.08, 0.094, 0.01, c.white, x + (j % 2) * 0.04, h - 0.085 - j * 0.066, -2.594).rotation.z = 0.41;
    }
    for (const x of [-2.25, 2.25]) {
      box(0.32, 0.17, 0.28, c.gold, x, 2.755, -2.55);
      cyl(0.233, 0.044, c.gold, x, 0.22, -2.8);
      cyl(0.229, 0.05, c.gold, x, 2.53, -2.8);
      for (let j = -1; j < 2; j++) {
        const z = -0.82 + j * 2;
        const side = Math.sign(x);
        const lx = x + side * 1.78;
        cyl(0.045, 2.6, c.darkwood, lx, 1.3, z);
        box(0.65, 0.084, 0.09, c.darkwood, lx - side * 0.18, 2.48, z);
        lantern(lx - side * 0.44, 2.06, z, 1, false);
      }
    }
    box(0.5, 0.6, 0.052, c.gold, 0, 3.106, -2.479);
    box(0.43, 0.53, 0.052, navy, 0, 3.106, -2.454);
    box(0.17, 0.17, 0.052, c.gold, 0, 3.106, -2.422).rotation.z = Math.PI / 4;
    if (stage === 2) {
      mesh(new T.TorusGeometry(0.17, 0.039, 8, 24), c.gold, 0, 2.299, -4.5);
      for (const y of [1.08, 1.84]) cyl(y < 1.2 ? 0.584 : 0.419, 0.042, c.gold, 0, y, -4.5);
      const log = cyl(0.117, 1.9, c.darkwood, 1.46, 1.22, -4.17);
      log.rotation.z = Math.PI / 2;
      for (const a of [0.84, 2.04]) {
        curve(
          [
            [a, 1.15, -4.31],
            [a, 1.09, -4.18],
            [a, 1.23, -4.05],
            [a, 2.66, -4.42],
          ],
          0.026,
          c.tatami,
        );
      }
    }
    for (let i = 0; i < 34; i++) {
      const x = i % 2 ? 3.15 + i * 0.63 : -3.15 - i * 0.63,
        z = -6 - Math.random() * 6;
      const s = 1.45 + Math.random() * 2.65;
      cyl(0.15, s * 0.5, c.darkwood, x, s * 0.25, z);
      for (let j = 0; j < 3; j++) {
        const top = mesh(
          new T.ConeGeometry(s * (0.46 - j * 0.094), s * 0.85, 9),
          j % 2 ? pine : c.green,
          x,
          s * (0.59 + j * 0.31),
          z,
        );
        top.rotation.y = j * 0.38;
      }
    }
  }
  function interior() {
    halo(4.4, 1.99, -3.69, 1);
    // Paper screen with the night city visible through it.
    box(2.95, 1.59, 0.021, navy, -3, 2.45, -4.792);
    const moon = sphere(0.206, pearl, -2.6, 2.89, -4.772);
    moon.scale.z = 0.037;
    for (let i = -6; i <= 6; i++) {
      const x = -3 + i * 0.215,
        h = 0.24 + Math.abs(Math.sin(i * 4)) * 0.4;
      box(0.214, h, 0.024, c.dark, x, 1.641 + h / 2, -4.766);
      for (let j = 0; j < h - 0.1; j += 0.13)
        box(0.054, 0.064, 0.012, (j * 13 + i) % 2 > 1 ? cool : warm, x - 0.035, 1.74 + j, -4.747);
    }
    box(3.26, 0.114, 0.33, c.darkwood, -3, 1.56, -4.729);
    for (const x of [-4.63, -1.37]) box(0.155, 2, 0.15, c.darkwood, x, 2.42, -4.766);
    for (const y of [3.43, 4.08]) box(12.8, 0.12, 0.2, c.darkwood, 0, y, -4.797);
    for (let j = -3; j <= 3; j++) box(0.14, 0.18, 10, c.darkwood, j * 1.94, 4.17, 0);
    if (stage === 8) {
      for (let i = 0; i < 4; i++) {
        const x = -4.6 + i * 1.4;
        box(1.34, 0.28, 0.58, c.white, x, 2.23, -4.38);
        box(1.34, 0.086, 0.61, [blue, amber][i % 2], x, 2.26, -4.37);
      }
      for (const x of [1.95, 3.51, 5.07]) {
        box(1.48, 2.92, 0.6, c.metal, x, 1.46, -4.51);
        box(1.33, 2.43, 0.11, c.glass, x, 1.47, -4.165);
        for (let i = 0; i < 5; i++) {
          box(1.36, 0.044, 0.15, cool, x, 0.29 + i * 0.499, -4.12);
          for (let j = -2; j <= 2; j++)
            cyl(0.082, 0.253, i % 2 ? c.white : red, x + j * 0.238, 0.44 + i * 0.499, -4.144);
        }
        box(0.045, 0.54, 0.06, c.white, x + 0.59, 1.45, -4.035);
      }
      box(12, 0.13, 0.11, blue, 0, 3.18, -4.639);
      box(12, 0.061, 0.11, amber, 0, 3.05, -4.639);
      return;
    }
    // A framed first sunrise print, made from planar inlays.
    const x = stage === 4 ? 0.74 : 0.34;
    box(1.89, 1.37, 0.075, c.darkwood, x, 2.4, -4.786);
    box(1.806, 1.28, 0.03, c.white, x, 2.4, -4.732);
    const sun = cyl(0.273, 0.017, red, x + 0.264, 2.62, -4.707);
    sun.rotation.x = Math.PI / 2;
    for (let k = 0; k < 2; k++) {
      const outline = new T.Shape();
      outline.moveTo(-0.76, 0);
      outline.lineTo(-0.138, 0.57);
      outline.lineTo(0.13, 0.57);
      outline.lineTo(0.76, 0);
      outline.closePath();
      const a = mesh(
        new T.ShapeGeometry(outline),
        k ? c.white : navy,
        x,
        2.01 + (k ? 0.389 : 0),
        -4.694 + k * 0.006,
      );
      if (k) a.scale.set(0.306, 0.32, 1);
    }
    for (let k = 0; k < 4; k++) box(1.54, 0.03, 0.022, k % 2 ? navy : c.glass, x, 1.937 + k * 0.047, -4.675);
    // Bright television scene and the cabinet below.
    for (let j = 0; j < 4; j++) {
      box(0.457, 0.33, 0.034, c.wood, 2.67 + j * 0.485, 0.231, -4.023);
      box(0.13, 0.02, 0.028, c.gold, 2.67 + j * 0.485, 0.329, -3.984);
    }
    const screen = cyl(0.213, 0.01, amber, 3.744, 1.1, -4.204);
    screen.rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++)
      box(0.54, 0.014, 0.01, pearl, 3.54 + Math.sin(i * 0.63) * 0.19, 0.681 + i * 0.033, -4.185);
    if (stage !== 7) {
      for (let j = -6; j <= 6; j++) box(0.018, 0.32, 1.428, c.gold, j * 0.2, 0.33, -2.55);
      for (const y of [0.255, 0.359]) box(2.679, 0.023, 1.434, c.gold, 0, y, -2.55);
      for (const x of [-1, 1]) box(0.79, 0.074, 0.62, c.red, x, 0.069, -1.372);
    } else {
      for (const side of [-1, 1]) box(0.1, 2.12, 0.45, c.wood, -4.32 + side * 0.75, 1.06, -3.2);
      for (let j = 0; j < 5; j++) {
        box(1.5, 0.062, 0.45, c.wood, -4.32, 0.1 + j * 0.47, -3.2);
        for (let k = 0; k < 8; k++)
          box(
            0.126,
            0.28 + 0.048 * (k % 3),
            0.23,
            [red, c.gold, navy, c.white][(j * 2 + k) % 4],
            -4.91 + k * 0.156,
            0.29 + j * 0.47,
            -3.17,
          );
      }
    }
    if (stage === 4) {
      curve(
        [
          [-5, 3.71, -3.98],
          [-1, 3.28, -3.6],
          [2, 3.21, -3.6],
          [5, 3.71, -3.98],
        ],
        0.014,
        navy,
      );
      for (let j = -7; j <= 7; j++) {
        const px = 0.68 * j;
        sphere(
          0.079,
          [blue, amber, warm, pearl][(j + 8) % 4],
          px,
          3.18 + 0.021 * px * px,
          -3.58 - 0.016 * px * px,
        );
        halo(px, 3.18 + 0.021 * px * px, -3.58 - 0.016 * px * px, 0.32);
      }
      lantern(-2.843, 2.91, -1.46, 1.41, true);
      lantern(2.843, 2.91, -1.46, 1.41, false);
    }
  }
  function moon() {
    // A blue, painted globe with continents and atmospheric limb.
    const g = new T.SphereGeometry(3.18, 48, 32);
    const surface = new T.ShaderMaterial({
      vertexShader: `varying vec3 vWorld; varying vec3 n;
        void main(){ vWorld=normal; n=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vWorld; varying vec3 n;
        void main(){
          vec3 a=normalize(vWorld);
          float edge=1.-max(0.,normalize(n).z);
          float coast=sin(8.*a.x+2.*a.y)+cos(8.*a.y-5.*a.z)
            +.67*sin(11.*a.y+5.*a.x+a.z)+.32*sin(22.*a.z)+.12*cos(54.*a.x+19.*a.y);
          vec3 rgb=mix(vec3(.015,.133,.51),vec3(.06,.4,.28),smoothstep(.74,.80,coast));
          float t=a.y+.095*sin(3.*a.x+2.*a.z)+.029*sin(11.*a.z+2.*a.y);
          float cloud=sin(27.*t+1.6*sin(5.*a.x)+1.4*a.z)+.25*sin(47.*a.z+9.*a.y+.6*sin(56.*a.y));
          float bands=.52+.27*cos(6.*a.x+7.*a.y)+.22*cos(9.*a.z-4.*a.y);
          rgb=mix(rgb,vec3(.88,.94,1.),max(smoothstep(.83,.92,abs(a.y)),bands*smoothstep(.66,1.07,cloud)));
          float sun=smoothstep(-.25,.48,dot(a,normalize(vec3(-.4,.68,.56))));
          rgb*=.08+.97*sun;
          gl_FragColor=vec4(mix(rgb,vec3(.33,.79,1.),pow(edge,3.1)),1.);
          #include <colorspace_fragment>
        }`,
    });
    const globe = mesh(g, surface, -9.86, 4.05, -25);
    globe.userData.packed = true;
    globe.userData.own = true;
    globe.userData.globe = true;
    globe.castShadow = false;
    for (let i = 0; i < 21; i++) {
      const x = -23 + i * 2.44;
      const peak = mesh(new T.IcosahedronGeometry(1, 0), c.stone, x, -0.5, -16 - Math.random() * 4);
      peak.scale.set(2 + Math.random() * 3, 1 + Math.random() * 2, 3);
    }
    for (const [x, z, r] of [
      [-2, -2.53, 1.11],
      [2.52, -4.14, 1.43],
      [-1.08, 0.94, 0.42],
      [3, 1, 1.03],
      [0.57, -1, 0.28],
    ]) {
      lathe(
        [
          [0, 0.004],
          [0.55 * r, 0.009],
          [0.75 * r, 0.108 * r],
          [0.85 * r, 0.113 * r],
          [0.95 * r, 0.063 * r],
          [1.25 * r, 0.001],
        ],
        c.stone,
        x,
        0,
        z,
      );
    }
    cyl(0.019, 1.75, c.metal, 1.76, 0.875, -2.32);
    box(0.65, 0.394, 0.025, c.white, 2.11, 1.51, -2.32);
    cyl(0.124, 0.02, c.red, 2.11, 1.51, -2.305).rotation.x = Math.PI / 2;
  }
  function snowTown() {
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = s * (5 + j * 0.2),
          z = -j * 5 + 0.043;
        box(4.29, 0.14, 4.4, c.snow, x, 3.037, z - 2);
        box(0.83, 2.04, 0.073, c.darkwood, x - 0.984, 1.02, z);
        box(0.6, 0.38, 0.075, warm, x - 0.984, 1.62, z + 0.019);
        box(0.061, 1, 0.075, c.wood, x, 1.68, z);
        box(0.973, 0.061, 0.075, c.wood, x, 1.68, z);
        box(1.154, 0.096, 0.242, c.snow, x, 1.23, z);
        for (const side of [-1, 1]) box(0.095, 3, 0.1, c.wood, x + side * 1.913, 1.5, z);
        const facing = x - s * 2.022;
        for (const dz of [-1, -2.98]) {
          box(0.051, 0.84, 1.16, warm, facing, 1.72, z + dz);
          for (const dy of [-0.42, 0, 0.42]) box(0.093, 0.054, 1.235, c.darkwood, facing, 1.72 + dy, z + dz);
          for (const dw of [-0.57, 0, 0.57]) box(0.093, 0.84, 0.051, c.darkwood, facing, 1.72, z + dz + dw);
          box(0.23, 0.075, 1.34, c.snow, facing, 1.245, z + dz);
        }
        for (let k = 0; k < 7; k++) {
          const pile = sphere(0.394, c.snow, s * (2.68 + Math.random() * 0.3), 0, z + 0.52 - k * 0.72);
          pile.scale.set(1, 0.7 + Math.random() * 0.3, 1.6);
        }
      }
  }
  if ([0, 4, 7, 8].includes(stage)) interior();
  else {
    stars();
    if (stage === 1 || stage === 2) roofline();
    if (stage === 5) snowTown();
    if (stage === 9) moon();
    if (stage === 3 || stage === 6) {
      for (let j = -3; j <= 3; j++) {
        box(0.39, 0.16, 0.36, c.metal, j * 1.726, 1.376, -4.627);
        cyl(0.096, 0.19, j % 2 ? amber : pearl, j * 1.726, 1.556, -4.627);
        halo(j * 1.726, 1.556, -4.627, 0.51);
      }
      if (stage === 6) for (let j = -3; j <= 3; j++) box(0.126, 1.35, 0.126, c.dark, j * 1.726, 0.675, -4.627);
    }
  }
  bakeLights();
}
