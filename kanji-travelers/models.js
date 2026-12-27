import * as T from '../billiards/vendor/three.module.min.js'

const { sin, cos, PI } = Math
const colors = {
  hull: 0xeaf2ff,
  metal: 0x8696ac,
  shadow: 0x16223c,
  glass: 0x005494,
  red: 0xf41827,
  ember: 0xff6400,
  gold: 0xffb027,
  ice: 0x00ecff,
  white: 0xffffff,
  blue: 0x0048de,
  yellow: 0xffb700,
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

// Only for our Blender export: one identity mesh, packed float attributes, ushort indices.
async function fleet(index) {
  const response = await fetch(new URL('./ship' + index + '.glb', import.meta.url))
  if (!response.ok) throw Error('機体の読み込みに失敗しました')
  const data = await response.arrayBuffer(),
    length = new DataView(data).getUint32(12, true)
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, length)))
  function read(id, n) {
    const a = gltf.accessors[id],
      view = gltf.bufferViews[a.bufferView]
    const Type = n === 1 ? Uint16Array : Float32Array
    return new T.BufferAttribute(
      new Type(data, length + 28 + (view.byteOffset || 0) + (a.byteOffset || 0), a.count * n),
      n,
    )
  }
  const body = new T.Group()
  for (const p of gltf.meshes[0].primitives) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', read(p.attributes.POSITION, 3))
    g.setAttribute('normal', read(p.attributes.NORMAL, 3))
    g.setIndex(read(p.indices, 1))
    const name = gltf.materials[p.material].name,
      color = colors[name]
    const glow = name === 'ice' || name === 'white'
    mesh(
      body,
      g,
      new T.MeshStandardMaterial({
        color,
        emissive: glow ? color : 0,
        side: T.DoubleSide,
        metalness: name === 'metal' ? 0.52 : 0.23,
        roughness: name === 'glass' ? 0.09 : 0.3,
      }),
    )
  }
  return body
}

function plume(parent, x, y, z, r, tint) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color(tint) }, clock: { value: 0 } },
    vertexShader:
      'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v; uniform vec3 tint;uniform float clock;
    void main(){
      float d=abs(v.x-.5)*2., p=1.-v.y;
      float a=exp(-4.*d*d)*(1.-p);
      float core=exp(-45.*d*d)*(1.-smoothstep(.1,.86,p));
      gl_FragColor=vec4(tint*a*(1.45+.25*sin(clock+p*23.))+vec3(core), smoothstep(.0,.06,p));
    }`,
  })
  const beam = mesh(parent, new T.PlaneGeometry(r * 4, r * 8).translate(0, -r * 4, 0), mat, x, y, z)
  beam.rotation.x = -0.5
  return beam
}

export async function vehicle(course) {
  const frame = new T.Group(),
    body = await fleet(course)
  frame.add(body)
  body.rotation.x = [0.42, 0.44, 0.69, 0.31][course]
  const jets = [
    [[0.49, -0.05, 1.24, 0.3]],
    [[0.64, -0.05, 1.24, 0.3]],
    [
      [0.57, 0, 1.88, 0.25],
      [0, 0, 2, 0.41],
    ],
    [[1.05, -0.13, 1.11, 0.43]],
  ][course]
  const flames = []
  for (const [x, y, z, r] of jets) {
    for (const sign of x ? [-1, 1] : [1]) {
      const p = new T.Vector3(sign * x, y, z + 0.025).applyEuler(body.rotation)
      flames.push(plume(frame, p.x, p.y, p.z, r, course === 1 ? 0xff8200 : 0x00caff))
    }
  }
  frame.scale.setScalar(1 / [4.54, 3.68, 1.64, 2.98][course])
  const root = new T.Group()
  root.add(frame)
  root.userData.update = (t, u) => {
    for (const flame of flames) {
      flame.material.uniforms.clock.value = t * 28
      flame.scale.y = 0.92 + 0.1 * sin(t * 51) + u * 0.17
    }
    frame.rotation.z = 0.043 * sin(t * 1.8)
    frame.rotation.y = 0.05 * sin(t * 1.53)
  }
  return root
}

// Each encounter uses an individual shell, crest and appendage recipe.
const cast = [
  ['daruma', 'oni', 'tengu', 'mummy', 'scarab', 'sphinx', 'idol', 'knight', 'gargoyle', 'sun'],
  ['ptera', 'tri', 'rex', 'ninja', 'shogun', 'puppet', 'drone', 'bot', 'cannon', 'chrono'],
  ['beetle', 'stone', 'beast', 'bird', 'zeppelin', 'sky', 'meteor', 'ufo', 'cruiser', 'void'],
  ['puffer', 'crab', 'shark', 'eel', 'octopus', 'wreck', 'angler', 'squid', 'abyss', 'magma'],
]
const paints = [
  'd62516 197abb b3140d f7dbaa 088993 d59728 9595a9 b8cee1 4c527a ffb12d',
  'f47e2e 627842 46834a 3c4294 aa1830 99623d 98d5ff 325dd2 e5421d 505886',
  '7eac20 955a41 e23752 ffbb31 b9471e 1ecdd8 806677 829bb9 9d9dad 532788',
  'ffd924 f53a07 297ffc 15c99a ce4161 886454 424790 f3a4ce 117491 23345b',
]

export function enemy(course, questionIndex) {
  const root = new T.Group(),
    shell = new T.Group()
  root.add(shell)
  const type = cast[course][questionIndex],
    boss = questionIndex === 9
  const is = (...types) => types.includes(type)
  const color = parseInt(paints[course].split(' ')[questionIndex], 16)
  const fire = [0x00eaff, 0xff5200, 0xd82aff, 0xff3b00][course]
  const mats = new Map()
  function paint(c) {
    if (!mats.has(c))
      mats.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          metalness: 0.23,
          roughness: 0.34,
          emissive: c === fire || c === colors.white ? c : 0,
          side: T.DoubleSide,
        }),
      )
    return mats.get(c)
  }
  const gold = colors.gold,
    dark = 0x121127,
    ivory = 0xffedca
  const accent = course === 3 ? fire : gold
  const movers = [],
    jaw = []
  const smooth = new T.SphereGeometry(1, 18, 13),
    rough = new T.DodecahedronGeometry(1)
  function orb(x, y, z, w, h, d, c, facets = false) {
    const o = mesh(shell, facets ? rough : smooth, paint(c), x, y, z)
    o.scale.set(w, h, d)
    return o
  }
  // Tapered rings transported along the spine of each horn, fin, jaw or tentacle.
  function sweep(rows, c) {
    const pts = rows.map(([x, y, z]) => new T.Vector3(x, y, z))
    let side = new T.Vector3(0.14, 0.21, 1)
    const vertices = [],
      indices = []
    pts.forEach((p, i) => {
      const dir = pts[Math.min(i + 1, pts.length - 1)]
        .clone()
        .sub(pts[Math.max(i - 1, 0)])
        .normalize()
      const up = new T.Vector3().crossVectors(side, dir).normalize()
      side.crossVectors(dir, up).normalize()
      for (let j = 0; j < 10; j++) {
        const a = (j * PI) / 5,
          r = rows[i][3]
        vertices.push(
          ...p
            .clone()
            .addScaledVector(side, r * cos(a))
            .addScaledVector(up, r * sin(a))
            .toArray(),
        )
        const k = i * 10 + j,
          l = i * 10 + ((j + 1) % 10)
        if (i) indices.push(k - 10, l - 10, k, l - 10, l, k)
      }
    })
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return mesh(shell, g, paint(c))
  }
  function rim(r, y, z, w, c) {
    return mesh(shell, new T.TorusGeometry(r, w, 8, 52), paint(c), 0, y, z)
  }
  const rock = is('stone', 'meteor', 'idol', 'beast', 'gargoyle')
  const machine = is('puppet', 'bot', 'cannon', 'chrono', 'drone', 'cruiser')
  const dragon = is('sun', 'magma', 'sky', 'abyss')
  const flat = is('ufo', 'cruiser', 'drone', 'crab', 'wreck')
  const spikes = is('oni', 'puffer', 'meteor', 'tri', 'sky', 'magma', 'sun', 'beast', 'abyss')
  const wings = is('ptera', 'gargoyle', 'bird', 'scarab', 'beetle', 'sun', 'sky')
  const tall = is('squid', 'mummy', 'daruma', 'knight', 'octopus')
  const height = flat ? 0.52 : tall ? 1.2 : 0.88
  orb(0, 0, 0, 1, height, 0.9, color, rock || machine)
  orb(
    0,
    -height * 0.36,
    0.48,
    0.78,
    height * 0.58,
    0.54,
    is('mummy', 'daruma', 'shark', 'rex', 'puffer', 'sphinx') ? ivory : dark,
  )
  if (is('chrono', 'void', 'ufo')) {
    const ring = rim(boss ? 1.39 : 1.1, 0, 0, 0.12, accent)
    if (!boss) ring.rotation.x = 1.42
    if (boss) {
      rim(1.67, 0, -0.1, 0.04, fire)
      for (let i = 0; i < 12; i++) {
        const a = (i * PI) / 6
        const jewel = orb(1.37 * sin(a), 1.37 * cos(a), 0.12, 0.09, 0.18, 0.09, fire, true)
        jewel.rotation.z = -a
      }
    }
  }
  if (is('chrono')) {
    rim(0.43, -0.39, 1, 0.045, gold)
    orb(0, -0.39, 1.11, 0.07, 0.07, 0.06, fire)
    for (const x of [-0.26, 0.17])
      sweep(
        [
          [0, -0.39, 1.09, 0.04],
          [x, -0.18, 1.12, 0.005],
        ],
        colors.white,
      )
  }
  if (is('ninja', 'mummy', 'shogun', 'knight', 'sphinx', 'zeppelin', 'daruma', 'wreck')) {
    for (let j = 0; j < 3; j++) {
      const band = rim(0.99 - j * j * 0.032, j * 0.21, 0, 0.084, is('mummy') ? ivory : j === 1 ? gold : dark)
      band.rotation.x = 1.43
    }
    orb(0, 0.62, 0.75, 0.15, 0.23, 0.13, accent, true)
  }
  if (is('angler', 'beetle', 'tri', 'bird', 'tengu', 'ptera', 'rex', 'shark', 'wreck')) {
    sweep(
      [
        [0, 0.5, 0, 0.34],
        [0, 1, 0.07, 0.16],
        [0, 1.25, 0.42, 0.095],
        [0, 1.1, 1, 0.004],
      ],
      accent,
    )
    if (is('angler')) orb(0, 1.1, 1, 0.21, 0.21, 0.21, fire)
    if (is('bird', 'tengu', 'ptera'))
      sweep(
        [
          [0, 0.05, 0.88, 0.26],
          [0, -0.02, 1.32, 0.16],
          [0, -0.24, 1.6, 0.002],
        ],
        gold,
      )
  }
  if (dragon) {
    const rows = [],
      spines = []
    for (let j = 0; j <= 40; j++) {
      const t = j / 40,
        x = -2.55 * sin(t * 2 * PI),
        y = -t * 1.85 + 0.43 * sin(t * PI * 4),
        z = -0.78 - 0.64 * t
      const r = 0.018 + 0.5 * (1 - t * t)
      rows.push([x, y, z, r])
      spines.push([x, y + 0.09, z + r * 0.92, r * 0.12])
      if (j % 2 === 0) {
        const scale = sweep(
          [
            [x, y, z, r * 0.58],
            [x, y + r * 0.78, z, r * 0.35],
            [x + 0.28, y + r * 1.64, z - 0.2, 0.005],
          ],
          j % 4 ? accent : color,
        )
        movers.push([scale, 1, 0.08, 0])
      }
    }
    movers.push([sweep(rows, color), 1, 0.08, 0], [sweep(spines, accent), 1, 0.08, 0])
    for (let j = -2; j <= 2; j++)
      sweep(
        [
          [0.26 * j, 0.51, 0.26, 0.24],
          [0.23 * j, 0.82, 0.38, 0.17],
          [0.24 * j, 1.36 - Math.abs(j) * 0.23, 0.12, 0.001],
        ],
        j % 2 ? accent : color,
      )
    orb(0, 0.53, 0.69, 0.116, 0.21, 0.066, fire, true)
  }
  if (is('octopus', 'squid', 'eel', 'void')) {
    const n = 4
    for (const d of [-1, 1])
      for (let i = 0; i < n; i++) {
        const w = 0.9 + i * 0.31
        const tentacle = sweep(
          [
            [0.35 * d, -0.15, 0, 0.29],
            [d * w, -0.45, -0.3, 0.25],
            [d * (w + 0.38), -0.91 + i * 0.23, -0.56, 0.21],
            [d * (w + 0.32), -1.45 + i * 0.28, -0.19, 0.14],
            [d * w, -1.47 + i * 0.32, 0.16, 0.06],
            [d * (w - 0.25), -1.24 + i * 0.31, 0.3, 0.003],
          ],
          color,
        )
        movers.push([tentacle, d, 0.13, i])
      }
  }
  if (is('ufo', 'zeppelin')) {
    orb(0, -0.12, -0.15, 1.82, 0.26, 1.19, dark)
    for (let j = -4; j <= 4; j++) orb(j * 0.39, -0.12, 1.17 - 0.032 * j * j, 0.08, 0.067, 0.067, fire)
  }
  if (is('cruiser', 'wreck')) {
    sweep(
      [
        [-2, 0, 0, 0.06],
        [-1.31, -0.46, 0.04, 0.38],
        [0, -0.55, 0.2, 0.56],
        [1.31, -0.46, 0.04, 0.38],
        [2, 0, 0, 0.06],
      ],
      color,
    )
    for (const j of [-1, 1]) {
      const sail = orb(j * 1.11, 0.31, -0.19, 0.43, 0.91, 0.12, is('wreck') ? ivory : dark, true)
      sail.rotation.z = -j * 0.24
    }
  }
  if (is('puffer', 'meteor')) {
    for (let j = 0; j < 16; j++) {
      const x = cos((j * PI) / 8),
        y = sin((j * PI) / 8)
      sweep(
        [
          [x * 0.69, y * 0.69, 0.17, 0.25],
          [x * 1.41, y * 1.41, 0.32, 0.001],
        ],
        is('puffer') ? ivory : fire,
      )
    }
  }
  if (is('void')) {
    orb(0, -0.38, 1, 0.33, 0.33, 0.19, 0x000001)
    rim(0.31, -0.38, 1.1, 0.038, fire)
  }
  for (const s of [-1, 1]) {
    const eye = orb(s * 0.42, 0.13, 0.889, 0.245, 0.126, 0.114, fire)
    eye.rotation.z = s * 0.39
    orb(s * 0.397, 0.14, 0.99, 0.061, 0.085, 0.036, colors.white)
    const ridge = sweep(
      [
        [s * 0.07, 0.08, 0.96, 0.015],
        [s * 0.3, 0.29, 0.94, 0.112],
        [s * 0.62, 0.41, 0.77, 0.16],
        [s * 1.11, 0.74, 0.44, 0.003],
      ],
      dragon ? gold : dark,
    )
    movers.push([ridge, s, 0.05, 0])
    if (spikes || is('shogun', 'gargoyle', 'scarab')) {
      for (let j = 0; j < (dragon ? 4 : 1); j++) {
        const y = 0.46 - j * 0.27
        sweep(
          [
            [s * 0.51, y, 0.18, 0.27],
            [s * (0.93 + j * 0.07), y + 0.31, 0.27, 0.176],
            [s * (1.24 + j * 0.05), y + 0.61, 0.05, 0.079],
            [s * 1.31, y + 0.99, -0.26, 0.002],
          ],
          j % 2 ? accent : ivory,
        )
      }
    }
    if (wings) {
      for (let j = 0; j < 4; j++) {
        const y = 1.13 - j * 0.42
        movers.push([
          sweep(
            [
              [s * 0.56, 0.18, -0.25, 0.24],
              [s * 1.32, y * 0.57, -0.42, 0.3],
              [s * 1.84, y * 0.85, -0.56, 0.214],
              [s * (2.62 - j * 0.21), y, -0.74, 0.004],
            ],
            j % 2 ? accent : color,
          ),
          s,
          0.21,
          0,
        ])
      }
    }
    if (machine || is('crab', 'stone', 'idol', 'knight', 'shogun', 'tri', 'rex', 'shark', 'zeppelin')) {
      const arm = orb(s * 1.02, -0.26, 0.2, 0.42, 0.47, 0.5, color, true)
      movers.push([arm, s, 0.2, 1])
      orb(s * 1.02, -0.26, 0.63, 0.29, 0.29, 0.11, dark)
      orb(s * 1.02, -0.26, 0.72, 0.17, 0.17, 0.09, fire)
      if (is('crab', 'stone', 'rex'))
        for (let j = 0; j < 2; j++)
          sweep(
            [
              [s * 1.02, -0.26, 0.4, 0.17],
              [s * (1 + j * 0.46), 0.03, 0.64, 0.18],
              [s * 1.26, 0.42, 0.74, 0.002],
            ],
            color,
          )
    }
  }
  if (dragon || is('oni', 'angler', 'shark', 'beast', 'rex', 'eel', 'gargoyle')) {
    orb(0, -0.38, 1, 0.51, 0.42, 0.14, fire)
    orb(0, -0.28, 1.09, 0.44, 0.29, 0.1, dark)
    for (const s of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        const tooth = sweep(
          [
            [i * 0.18, -0.33 + s * 0.26, 1.17, 0.086],
            [i * 0.16, -0.33 + s * 0.063, 1.24, 0.002],
          ],
          ivory,
        )
        if (s < 0) jaw.push(tooth)
      }
    orb(0, 0.009, 1.14, 0.36, 0.16, 0.19, color, true)
    for (const s of [-1, 1]) {
      orb(0.17 * s, 0.04, 1.3, 0.057, 0.032, 0.04, dark)
      if (dragon)
        sweep(
          [
            [0.16 * s, 0, 1.2, 0.056],
            [0.74 * s, -0.15, 1.19, 0.041],
            [1.26 * s, 0.19, 1.13, 0.022],
            [1.68 * s, 0.1, 0.9, 0.002],
          ],
          gold,
        )
    }
  }
  shell.scale.setScalar(1 / new T.Box3().setFromObject(shell).getSize(new T.Vector3()).x)
  root.userData.update = (t, u) => {
    for (const o of jaw) o.position.y = -0.1 * (0.5 + 0.5 * sin(t * 5)) - 0.08 * u
    shell.rotation.y = 0.16 * sin(t * 2.42)
    shell.rotation.x = 0.09 * sin(t * 3.24)
    shell.position.y = 0.018 * cos(t * 3.24)
    paint(fire).emissiveIntensity = 0.84 + 0.3 * sin(t * 8) + u * 1.5
    for (const [obj, sign, range, phase] of movers) obj.rotation.z = sign * range * sin(t * 4 + phase)
  }
  return root
}
