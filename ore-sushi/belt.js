import * as T from '../billiards/vendor/three.module.min.js'
import { LENGTH, track, mod } from './rules.js'

function canvasTexture(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Ceiling softboxes and warm, dark bands of cabinetry reflected in the rails.
export function lightRoom(scene, renderer) {
  scene.background = new T.Color(0xc79368)
  scene.fog = new T.FogExp2(0xa17f69, 0.074)
  const sun = new T.DirectionalLight(0xfff2e5, 1.9)
  sun.position.set(-2, 4, -1)
  scene.add(sun, new T.HemisphereLight(0xfff5ed, 0xb37e68, 1.03))
  scene.add(sun.target)
  sun.shadow.mapSize.set(512, 512)
  Object.assign(sun.shadow.camera, {
    left: -0.45,
    right: 0.45,
    bottom: -0.45,
    top: 0.45,
    near: 3.4,
    far: 5.4,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00022
  sun.shadow.normalBias = 0.0013
  sun.shadow.intensity = 0.82
  sun.shadow.radius = 2.5
  renderer.shadowMap.type = T.PCFSoftShadowMap
  // Square-root radiance encoded in a PNG. Restore the half floats with
  // a LUT and upload directly; no floating-point framebuffer is needed.
  new T.ImageLoader().load(new URL('./reflection.png', import.meta.url).href, (image) => {
    const { width, height } = image,
      c = document.createElement('canvas')
    c.width = width
    c.height = height
    const ctx = c.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, width, height).data
    const values = new Uint16Array(pixels.length),
      decode = new Uint16Array(256)
    for (let i = 0; i < 256; i++) decode[i] = T.DataUtils.toHalfFloat((i / 64) ** 2)
    for (let i = 0; i < pixels.length; i++) values[i] = decode[i % 4 === 3 ? 64 : pixels[i]]
    const cube = new T.DataTexture(values, width, height, T.RGBAFormat, T.HalfFloatType)
    cube.mapping = T.CubeUVReflectionMapping
    cube.minFilter = cube.magFilter = T.LinearFilter
    cube.colorSpace = T.LinearSRGBColorSpace
    cube.needsUpdate = true
    scene.environment = cube
    scene.environmentIntensity = 0.52
  })
  // Keep the light's direction fixed in the room. Only the small patch
  // of belt and counter beneath the approaching hand needs a depth map.
  return (plate, detail) => {
    renderer.shadowMap.enabled = sun.castShadow = detail
    if (!detail) return
    sun.target.position.copy(plate)
    sun.position.set(plate.x - 2, plate.y + 4, plate.z - 1)
  }
}

const ao = canvasTexture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [x, a] of [
    [0, 1],
    [0.43, 0.93],
    [0.6, 0.7],
    [0.75, 0.27],
    [1, 0],
  ])
    g.addColorStop(x, 'rgba(26,8,3,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
})
const plane = new T.PlaneGeometry(1, 1)
export function shadow(w, d, opacity = 0.86) {
  const mesh = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({ map: ao, transparent: true, opacity, depthWrite: false, toneMapped: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(w, d, 1)
  return mesh
}

// Sweep a cross-section through the whole loop, including both tangent seams.
function sweep(profile, mat, repeat = 1) {
  const xyz = [],
    uv = [],
    indices = []
  const n = 384,
    m = profile.length
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j < m; j++) {
      const [offset, y, t] = profile[j],
        p = track((LENGTH * i) / n, offset)
      xyz.push(p.x, y, p.z)
      uv.push(t, (repeat * i) / n)
      if (i && j) {
        const a = i * m + j
        indices.push(a - m - 1, a - m, a, a - m - 1, a, a - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  // Keep the fine sections and normals at the four tangents. Along each
  // straight the cross section and texture gradient are constant, so a
  // single strip can span the run of collinear edges. Retain a few cuts
  // to bound the extra length when the camera is partway down a straight.
  const strips = [],
    section = []
  const step = LENGTH / n
  for (let i = 0; i < n;) {
    const d = (i * step) % (LENGTH / 2)
    const stride = d >= step && d + 13 * step < 6 ? 12 : 1
    for (let k = 0; k < stride; k++) section.push(strips.length)
    for (let j = 1; j < m; j++) {
      const a = i * m + j,
        b = a + stride * m
      strips.push(a - 1, a, b, a - 1, b, b - 1)
    }
    i += stride
  }
  // Repeat indices only, so one draw range can cross the loop seam.
  const perSlice = (m - 1) * 6
  g.setIndex(strips.concat(strips))
  g.userData.window = (d) => {
    const start = Math.min(n - 1, Math.floor(mod(d - 1, LENGTH) / step))
    const last = start + Math.ceil(11.8 / step) - 1
    const end = section[last % n] + perSlice + (last >= n ? strips.length : 0)
    g.setDrawRange(section[start], end - section[start])
  }
  return new T.Mesh(g, mat)
}
export function makeBelt(scene) {
  let seed = 9
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const rubber = canvasTexture(512, 1024, (c, w, h) => {
    for (let y = 0; y < h; y++) {
      const v = 63 + random() * 6 + 4 * Math.sin(y * 0.082)
      c.fillStyle = 'rgb(' + v + ',' + (v - 5) + ',' + (v - 5) + ')'
      c.fillRect(0, y, w, 1)
    }
    const grad = c.createLinearGradient(0, 0, w, 0)
    for (const [p, a] of [
      [0, 0.72],
      [0.08, 0.22],
      [0.26, 0],
      [0.7, 0],
      [0.95, 0.26],
      [1, 0.72],
    ])
      grad.addColorStop(p, 'rgba(14,4,0,' + a + ')')
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = random() > 0.5 ? '#0000000b' : '#ffeeee09'
      c.fillRect(random() * w, random() * h, 0.7, random() * 92)
    }
    for (let i = 0; i < 8; i++) {
      const y = i * 128
      c.fillStyle = '#100d0d'
      c.fillRect(0, y, w, 3)
      c.fillStyle = '#928782'
      c.fillRect(0, y + 3, w, 1)
      c.fillStyle = '#251f1e'
      c.fillRect(0, y + 126, w, 2)
    }
  })
  rubber.wrapT = T.RepeatWrapping
  rubber.anisotropy = 4
  const steel = canvasTexture(128, 512, (c, w, h) => {
    for (let i = 0; i < w; i++) {
      c.fillStyle = 'hsl(22 12% ' + (66 + random() * 23) + '%)'
      c.fillRect(i, 0, 1, h)
      if (i % 31 < 3) {
        c.fillStyle = '#fffbee'
        c.fillRect(i, 0, 1, h)
      }
      if (i % 37 < 2) {
        c.fillStyle = '#745a4e'
        c.fillRect(i, 0, 1, h)
      }
    }
    // A brushed return and the soft bands from the lamps along the
    // underside of the counter canopy. Preserve the grain through them.
    for (let i = 0; i < 5; i++) {
      const cx = 12 + random() * (w - 24),
        cy = ((i + 0.5) * h) / 5
      c.save()
      c.translate(cx, cy)
      c.scale(1, 0.63)
      const flare = c.createRadialGradient(0, 0, 0, 0, 0, 48)
      flare.addColorStop(0, '#fff9ecc4')
      flare.addColorStop(0.26, '#fff3e085')
      flare.addColorStop(1, '#fff3e000')
      c.fillStyle = flare
      c.fillRect(-48, -48, 96, 96)
      c.restore()
    }
    c.fillStyle = '#52423e'
    c.fillRect(0, 0, w, 1)
  })
  steel.wrapT = T.RepeatWrapping
  steel.anisotropy = 4
  const metal = new T.MeshStandardMaterial({
    map: steel,
    bumpMap: steel,
    bumpScale: 0.025,
    metalness: 0.79,
    roughness: 0.122,
    envMapIntensity: 3.15,
  })
  const band = new T.MeshStandardMaterial({
    map: rubber,
    metalness: 0.31,
    roughness: 0.245,
    envMapIntensity: 1.07,
    bumpMap: rubber,
    bumpScale: 0.093,
  })
  // Broadened glints from the lights directly over the curved steel
  // surrounds. A longitudinal falloff keeps the rail from reading as
  // a single bright wire running around the restaurant.
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec2 rail=vMapUv;
      float light=abs(fract(rail.y*2.+.12*sin(rail.y*3.14159))-.5);
      float shine=pow(max(0.,1.-2.*light),5.);
      float crown=1.-smoothstep(.04,.26,abs(rail.x-.24));
      float spec=pow(1.-abs(normal.y),2.);
      outgoingLight+=vec3(.81,.692,.604)*shine*(.18+.88*crown)*(.22+1.2*spec);
      #include <opaque_fragment>
    `,
    )
  }
  const pieces = [
    sweep(
      [
        [-0.242, 0, 0],
        [0.242, 0, 1],
      ],
      band,
      32,
    ),
  ]
  for (const side of [-1, 1]) {
    const profile = [
      [0.207, 0.0001, 0.08],
      [0.209, 0.00048, 0.11],
      [0.232, 0.00048, 0.48],
      [0.234, 0.00012, 0.52],
      [0.236, 0.00012, 0.02],
      [0.237, 0.009, 0.06],
      [0.239, 0.015, 0.12],
      [0.245, 0.021, 0.24],
      [0.25, 0.022, 0.29],
      [0.255, 0.022, 0.36],
      [0.26, 0.021, 0.48],
      [0.265, 0.017, 0.59],
      [0.269, 0.011, 0.66],
      [0.269, 0.008, 0.7],
      [0.268, 0.006, 0.74],
      [0.269, 0.003, 0.78],
      [0.269, -0.067, 1],
    ].map(([x, y, t]) => [x * side, y, t])
    if (side < 0) profile.reverse()
    pieces.push(sweep(profile, metal, 24))
  }
  for (const piece of pieces) piece.receiveShadow = true
  scene.add(...pieces)
  return (d) => {
    for (const piece of pieces) piece.geometry.userData.window(d)
    rubber.offset.y = (((-d * 32) / LENGTH) * 0.19) % 1
  }
}
