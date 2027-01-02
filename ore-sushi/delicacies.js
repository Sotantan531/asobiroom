// Special orders use the stock fish atlases, so the knife grain, normal
// detail and marbling stay aligned with the underlying cut. Extra materials
// are created only on first inspection, not on every pass through the menu.
import * as T from '../billiards/vendor/three.module.min.js'

const cuts = new Map()
export function specialCut(index, source) {
  if (cuts.has(index)) return cuts.get(index)
  const fish = source.clone()
  const seared = index === 6
  fish.roughness = seared ? 0.172 : 0.127
  fish.envMapIntensity = seared ? 1.24 : 1.71
  fish.customProgramCacheKey = () => 'topping-' + index
  fish.onBeforeCompile = (shader) => {
    // Preserve the raw edge underneath a flame-seared top. The green
    // vertex channel stores exposure to the flame, red stores occlusion.
    const seasoning = seared
      ? `
      float fat = smoothstep(.062, .41, meat.g);
      // The existing egg atlas also has irregular heat marks and fine
      // bubbles. Break up the individual sweeps of the blowtorch with it.
      vec2 toastUv = vec2(.625,.474) + vec2(.105,-.447) * q;
      float toast = texture2D(map, toastUv).g;
      float flame = 6.5 * q.y + .51 * q.x - .123 * q.x * q.x + .137 * sin(9. * q.y + .67 * q.x);
      float stripe = abs(fract(flame + meat.r * .21) - .5);
      float toastMark = 1. - smoothstep(.037, .237, stripe);
      float heat = .325 * toastMark + .25 * (1.-meat.r) - .72 * toast + .08 * sin(7.*q.x + 24.*q.y);
      float caramel = smoothstep(-.205,.31,heat - .125*fat);
      vec3 warm = mix(vec3(.95,.276,.119), vec3(.97,.675,.42), fat);
      vec3 crust = mix(vec3(.59,.136,.031), vec3(.055,.009,.001), smoothstep(.088,.338,heat));
      meat = mix(meat, mix(warm * (.67 + .55 * meat.r), crust, caramel), .956 * crown);
    `
      : `
      float seam = smoothstep(.063, .55, meat.g);
      float fleck = abs(fract(q.x * 3.3 - q.y * 8.1 + .22 * meat.r) - .5);
      float lace = .39 * (1. - smoothstep(.01, .089, fleck));
      vec3 rich = vec3(.73,.019,.053) * (.34 + meat.r);
      vec3 pearl = mix(vec3(1.,.49,.44), vec3(1.,.88,.74), seam);
      meat = mix(meat, mix(rich, pearl, clamp(seam + lace + .1, 0., 1.)), .77);
    `
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      vec2 q = (vec2(vMapUv.x, 1. - vMapUv.y) * 1024. - vec2(${seared ? '6.5' : '518.5'},6.5)) / vec2(243.,499.);
      q.x = (q.x - .5) / .425;
      float crown = smoothstep(.06, .82, vColor.g / vColor.r);
      vec3 meat = diffuseColor.rgb;
      ${seasoning}
      vec2 offset = (q - vec2(0.,.466)) / vec2(.47,.098);
      diffuseColor.rgb = meat * vColor.r * (1. - .69 * crown * exp(-dot(offset, offset)));
    `,
    )
  }
  cuts.set(index, fish)
  return fish
}

// A single indexed mesh for all the garnishes on one cut. Anchor the pieces
// to the triangulated fish rather than a guessed height above the plate.
export function garnish(index, slice, random) {
  const greens = index === 6
  const pos = [],
    color = [],
    uv = [],
    indices = []
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
  const up = new T.Vector3(0, 1, 0),
    normal = new T.Quaternion()
  const center = new T.Vector3(),
    p = new T.Vector3(),
    c = new T.Color()
  function anchor(x, z) {
    ray.ray.origin.set(x / 1000, 0.1, z / 1000)
    const hit = ray.intersectObject(slice, false)[0]
    center.copy(hit.point)
    normal.setFromUnitVectors(up, hit.face.normal)
  }
  function point(x, y, z, tint, shade) {
    p.set(x, y, z).multiplyScalar(0.001).applyQuaternion(normal).add(center)
    pos.push(p.x, p.y, p.z)
    c.set(tint).multiplyScalar(shade)
    color.push(c.r, c.g, c.b)
    uv.push(0, 0)
  }
  if (greens) {
    // Oval, hollow scallion slices with darker outside skin and pale cuts.
    const profile = [
      [1, 0.14, 0x46810b],
      [0.98, 0.86, 0x65ad22],
      [0.88, 1, 0xc6ec67],
      [0.64, 0.93, 0xa7db3d],
      [0.58, 0.1, 0x4d9416],
      [0.76, 0, 0x3c6507],
    ]
    const cols = 13
    for (const [x, z, r, h, tilt, base] of [
      [-8, -4, 4.6, 2.6, 0.27, 0.43],
      [5, -7, 4.1, 3.3, -0.16, 0.12],
      [10, 2, 4.5, 3, 0.32, 0.28],
      [-6, 6, 5.3, 2.9, -0.23, 0.47],
      [0, 0, 5.1, 3.2, 0.24, 1.88],
      [2, 7, 4.5, 3.1, -0.58, 2.15],
      [-4, -3, 4.3, 3.8, 0.46, 2.92],
    ]) {
      anchor(x, z)
      const start = pos.length / 3
      for (const [radius, level, tint] of profile) {
        for (let i = 0; i < cols; i++) {
          const a = (i * Math.PI * 2) / cols
          const w = r * radius * (1 + 0.056 * Math.sin(3 * a + x))
          const dx = w * Math.sin(a),
            dz = w * Math.cos(a) * 0.81
          point(
            dx,
            base + h * level + tilt * dx + 0.27 * Math.sin(2 * a),
            dz,
            tint,
            0.57 + 0.4 * level + random() * 0.23,
          )
        }
      }
      for (let j = 0; j < profile.length; j++)
        for (let i = 0; i < cols; i++) {
          const a = start + j * cols,
            b = start + ((j + 1) % profile.length) * cols
          const k = (i + 1) % cols
          indices.push(a + i, a + k, b + k, a + i, b + k, b + i)
        }
    }
  } else {
    // Loose, creased edible gold with torn edges. Each flake has its own
    // silhouette and a folded underside. Keep the glints local to the fish.
    for (const [x, z, r, h] of [
      [-7, -4, 6.2, 3.4],
      [1, -8, 6, 3.3],
      [7, 3, 6.6, 2.7],
      [-5, 5, 5.8, 3.8],
      [0.3, 1, 6.7, 5.6],
      [5, 11, 2.8, 1.5],
      [-13, 3, 2.1, 1.6],
      [12, -5, 3, 2.3],
      [-5, -13, 2.3, 1.4],
      [2, 18, 1.7, 0.9],
      [13, 8, 1.8, 0.75],
      [-9, 13, 1.2, 0.62],
    ]) {
      anchor(x, z)
      const start = pos.length / 3
      point(0.12 * r, h * 0.75, 0, 0xffe074, 1.35)
      point(0, -0.53, 0, 0xbc5b07, 1)
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7
        const rad = r * (0.72 + random() * 0.53)
        const x = Math.sin(a) * rad,
          z = Math.cos(a) * rad
        point(x * 0.46, h * (0.54 + random() * 0.62), z * 0.46, 0xffc725, 0.86 + random() * 0.77)
        const tip = h * (0.06 + random() * 0.56)
        point(x, tip, z, 0xffba19, 0.79 + random() * 0.66)
        // Split the edge so lighting does not average the opposite faces
        // of this thin sheet into one almost-zero normal.
        point(x, tip, z, 0xeda116, 0.86)
        const j = start + 2 + i * 3,
          k = start + 2 + ((i + 1) % 14) * 3
        indices.push(start, j, k, start + 1, k + 2, j + 2, j, j + 1, k + 1, j, k + 1, k)
      }
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, data, n] of [
    ['position', pos, 3],
    ['color', color, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, n))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const finish = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: greens ? 0.29 : 0.18,
    metalness: greens ? 0 : 0.78,
    envMapIntensity: greens ? 1 : 1.87,
    flatShading: !greens,
  })
  const mesh = new T.Mesh(geo, finish)
  mesh.name = greens ? 'scallions' : 'leaf'
  return mesh
}

export function specialRice(type, body, kernels, colors, transforms, random) {
  const leaf = type === 6
  const tint = new T.Color(),
    glint = new T.Color()
  body.color.set(leaf ? 0xeedbb0 : 0x1f1553)
  kernels.emissive.set(leaf ? 0x48300c : 0x060036)
  kernels.envMapIntensity = leaf ? 1.83 : 1.66
  for (let i = 0; i < colors.count; i++) {
    const x = transforms.array[16 * i + 12] * 1000,
      y = transforms.array[16 * i + 13] * 1000,
      z = transforms.array[16 * i + 14] * 1000
    const k = colors.getX(i)
    const f = random()
    const vein = Math.sin(0.085 * z + 0.13 * y + 0.037 * x) + 0.34 * Math.sin(0.1 * x - 0.18 * z)
    if (leaf) {
      // A few patches of gilding, leaving the rice beneath them white.
      const coverage = 0.43 + 0.31 * Math.sin(vein * 5 + z * 0.19) - 0.41 * f
      colors.setXYZ(i, k, k * 0.91, 2 + coverage)
    } else {
      // Group the rice into little indigo clouds and luminous star fields.
      tint.set(vein > 0.42 ? 0x34118b : vein < -0.54 ? 0x100833 : 0x241696)
      tint.lerp(
        glint.set(vein > 0 ? 0xd45bff : 0x28e6ff),
        (0.17 + 0.77 * f) * Math.max(0, 1 - Math.abs(vein)),
      )
      if (f > 0.89) tint.lerp(glint.set(0x62b5fd), 0.19)
      tint.multiplyScalar(k)
      colors.setXYZ(i, tint.r, tint.g, tint.b)
    }
  }
  kernels.onBeforeCompile = grainFinish
}

function grainFinish(shader) {
  // Reuse the blue instance channel as coverage+2 on gilded grains.
  // Galaxy uses the full RGB colour (at most 0.68 per channel). One
  // program can render either finish without a separate star/foil draw.
  shader.vertexShader =
    'varying vec3 vGrain;\n' +
    shader.vertexShader.replace(
      '#include <color_vertex>',
      `
    #include <color_vertex>
    bool gold = instanceColor.b > 1.;
    float heft = gold ? (instanceColor.b - 2.) : -1. - fract(float(gl_InstanceID)*.618034);
    vGrain = vec3(position.xy*1000.,heft);
    if (gold) vColor.b = vColor.r * .81;
  `,
    )
  shader.fragmentShader =
    'varying vec3 vGrain;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float foil = 0.;
      if(vGrain.z>-.5) {
        float cut = dot(vGrain.xy,vec2(.2,.27)) + .058*sin(11.*vGrain.x+15.*vGrain.y) + .034*sin(18.*vGrain.x-9.*vGrain.y);
        foil = smoothstep(.27,.41,vGrain.z + cut);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.57,.032)*(.53 + vColor.r), foil);
      } else if(vGrain.z< -1.81) {
        float energy = (-vGrain.z - 1.81) * 5.;
        vec2 p = abs(vGrain.xy*vec2(1.,1.54)) / (.65 + .44*energy);
        float flare = max(0.,1. - 8.*p.x*p.y - .89*length(p));
        float core = max(0.,1. - 3.95*length(p));
        totalEmissiveRadiance += mix(vec3(.32,.6,1.),vec3(1.,.88,.54),energy*energy)
          * (energy+.37) * (flare*flare*flare + 2.8*core*core);
      }
    `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
      #include <metalnessmap_fragment>
      metalnessFactor = .77 * foil;
      roughnessFactor = mix(roughnessFactor,.142,foil);
    `,
      )
}
