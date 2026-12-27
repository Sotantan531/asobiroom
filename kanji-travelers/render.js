import * as T from '../billiards/vendor/three.module.min.js'
import { vehicle, enemy } from './models.js'
import { world } from './world.js'
const { sin, cos, min, max, PI } = Math
const clamp = (x) => min(1, max(0, x))
function remove(obj) {
  obj?.removeFromParent()
  obj?.traverse((o) => {
    o.geometry?.dispose()
    for (const m of [o.material].flat()) {
      m?.map?.dispose()
      m?.dispose()
    }
  })
}
// A rounded stroke on both the outer contour and counters. The gold
// front covers the inner half, so the black edge cannot eat thin strokes.
function contour(path, radius) {
  const points = [],
    triangles = []
  for (const sub of path.subPaths) {
    const ring = sub.getPoints(5)
    let prev
    for (const v of [...ring, ring[0]]) {
      if (prev && prev.distanceToSquared(v) > 0.01) {
        const n = new T.Vector2(v.y - prev.y, prev.x - v.x).setLength(radius)
        const i = points.length / 3
        for (const p of [prev, v]) points.push(p.x + n.x, p.y + n.y, 0, p.x - n.x, p.y - n.y, 0)
        triangles.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
        for (let j = 0; j < 8; j++)
          points.push(v.x + radius * cos((j * PI) / 4), v.y + radius * sin((j * PI) / 4), 0)
        for (let j = 1; j < 7; j++) triangles.push(i + 4, i + 4 + j, i + 5 + j)
      }
      prev = v
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setIndex(triangles)
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ color: 0x0b0712, side: T.DoubleSide, fog: false }))
}
function letter(paths, complex) {
  const path = new T.ShapePath()
  for (const [[x, y], ...rest] of paths) {
    path.moveTo(x, y)
    for (const p of rest) p.length === 2 ? path.lineTo(...p) : path.bezierCurveTo(...p)
    path.currentPath.closePath()
  }
  const geo = new T.ExtrudeGeometry(path.toShapes(true), {
    depth: 158,
    bevelSegments: 2,
    bevelSize: 7,
    bevelThickness: 10,
    curveSegments: 5,
  })
  geo.computeBoundingBox()
  const center = geo.boundingBox.getCenter(new T.Vector3())
  const stroke = contour(path, complex ? 12 : 17)
  stroke.position.set(-center.x, -center.y, geo.boundingBox.max.z - center.z - 8)
  geo.center()
  // Recede the back edge downward without changing the reading plane.
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - (89 - pos.getZ(i)) * (complex ? 0.13 : 0.26))
  geo.computeVertexNormals()
  const colors = [],
    v = geo.attributes.position,
    n = geo.attributes.normal
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i) + v.getX(i) * 0.34
    const shine = Math.exp(-(((y - 200) / 86) ** 2))
    const c =
      n.getZ(i) > 0.98
        ? new T.Color(0xffb500).lerp(new T.Color(0xfffede), clamp(0.48 + y * 0.00076 + shine * 0.45))
        : n.getZ(i) > 0.01
          ? new T.Color(n.getY(i) > 0 ? 0xfff399 : 0xe47b08)
          : new T.Color(0x130f27).lerp(
              new T.Color(0xb9510d),
              clamp(0.38 + v.getZ(i) * 0.007 + n.getY(i) * 0.35),
            )
    colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mesh = new T.Mesh(
    geo,
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 32, specular: 0x734917, fog: false }),
  )
  mesh.add(stroke)
  mesh.scale.setScalar(0.001)
  return mesh
}
function wordMesh(text, font) {
  const group = new T.Group()
  Array.from(text).forEach((c, i) => {
    const mesh = letter(font[c], font[c].reduce((n, p) => n + p.length, 0) > 125 || text.length >= 3)
    mesh.position.x = i - (text.length - 1) / 2
    group.add(mesh)
  })
  return group
}
export async function view(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.autoClear = false
  const background = new T.Scene(),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(56, 1, 0.1, 300)
  const sun = new T.DirectionalLight(0xfff1de, 2.4)
  sun.position.set(-6, 9, 5)
  const rim = new T.DirectionalLight(0x87ddff, 2)
  rim.position.set(3, 4, -5)
  scene.add(sun, rim, new T.HemisphereLight(0xfffaff, 0xbfc7ed, 2))
  background.add(...scene.children.map((o) => o.clone()))
  const font = await (await fetch('./glyphs.json')).json()
  let ship,
    foe,
    word,
    env,
    course,
    index,
    area = -1,
    last = 0,
    time = 0,
    res = 1.6,
    elapsed = 0,
    frames = 0,
    quality = 0,
    next
  const shards = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshStandardMaterial({ color: 0xffad11, emissive: 0x613000 }),
    180,
  )
  const temp = new T.Object3D(),
    points = []
  const spark = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xfff497 }),
    70,
  )
  const wave = new T.Mesh(
    new T.RingGeometry(0.97, 1, 80),
    new T.MeshBasicMaterial({ color: 0xffdd77, transparent: true, blending: T.AdditiveBlending }),
  )
  scene.add(shards, spark, wave)
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    renderer.setPixelRatio(quality || min(devicePixelRatio, res))
    renderer.setSize(w, h, false)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function prepare(text) {
    if (next?.name === text) return
    remove(next)
    next = wordMesh(text, font)
    next.name = text
  }
  return {
    quality(n) {
      quality = n
      resize()
    },
    async load(c) {
      const model = await vehicle(c)
      remove(ship)
      ship = model
      scene.add(ship)
      course = c
      area = -1
    },
    question(i, text, retry) {
      index = i
      const stage = Math.floor(i / 3)
      if (area !== stage) {
        env?.dispose()
        env = world(background, course, stage)
        area = stage
      }
      if (!retry || !foe) {
        remove(foe)
        foe = enemy(course, i)
        scene.add(foe)
      }
      prepare(text)
      remove(word)
      word = next
      next = null
      scene.add(word)
      points.length = 0
      for (let k = 0; k < shards.count; k++) {
        const mesh = word.children[k % text.length],
          p = mesh.geometry.attributes.position
        const v = new T.Vector3().fromBufferAttribute(p, Math.floor(Math.random() * p.count))
        points.push(v.multiplyScalar(0.001).add(mesh.position))
      }
      renderer.compile(scene, cam)
    },
    prepare,
    draw(now, phase, age, left, miss) {
      const dt = max(0, (now - last) / 1000)
      last = now
      time += min(dt, 0.1)
      if (dt < 0.3) {
        elapsed += dt
        frames++
      }
      if (elapsed > 2) {
        const fps = frames / elapsed,
          old = res
        res = fps < 32 ? max(1, res - 0.2) : fps > 54 ? min(2, res + 0.1) : res
        if (!quality && old !== res) resize()
        elapsed = frames = 0
      }
      const boss = index === 9,
        hit = phase === 'hit',
        win = phase === 'win',
        intro = phase === 'intro'
      const a = age / 1000,
        progress = 1 - left / 16000,
        urgency = clamp(1 - left / 5000)
      const t = time,
        fit = min(cam.aspect, 1.08),
        launch = clamp((a - (boss ? 3.55 : 1.55)) / 0.45)
      env.update(t, min(dt, 0.1), win ? 4 : 1 + urgency)
      const shake = hit
        ? 0.09 * clamp(1 - a)
        : win
          ? 0.036 * clamp(1 - 2 * a)
          : boss && intro
            ? 0.012
            : urgency ** 3 * 0.006
      cam.position.set(shake * sin(t * 91), shake * sin(t * 76), 0)
      ship.position.set(sin(t * 1.7) * 0.09, -1.32 + 0.035 * cos(t * 3) + (course === 2 ? 0.17 : 0), -4.15)
      ship.scale.setScalar([0.53, 0.46, 0.19, 0.44][course] * fit * 4.1)
      ship.rotation.z = 0.042 * sin(t * 2) + (hit ? 0.35 * sin(a * 13) : 0)
      ship.userData.update(t, win ? 1 : urgency)
      const entrance = intro ? clamp(a / (boss ? 2.2 : 1)) : 1
      const exit = boss || intro ? 0 : clamp(a / 0.45)
      foe.visible = exit < 1 && !(win && boss && a > 2.8)
      foe.position.set(
        exit * 14,
        (boss ? 2.02 : 0.68) + sin(t * 2) * 0.12 + exit * 4,
        -10 - 35 * (1 - entrance) ** 2,
      )
      foe.scale.setScalar(
        (boss ? (course === 0 || course === 3 ? 9 : 5.8) : 3.6) *
          fit *
          (1 + (intro ? 0.09 * sin(a * 9) : 0.02 * sin(t * 4))) *
          (win && boss ? clamp((2.8 - a) * 1.6) : 1),
      )
      foe.userData.update(t, urgency)
      const width = word.children.length,
        scale =
          min(width === 1 ? 0.395 : 0.324, (0.716 * fit) / width) *
          (0.7 + 0.29 * progress + 0.24 * progress ** 4)
      const d = 7.7 - 2.9 * progress - 1.1 * progress ** 4
      const y = (boss ? 0.004 : 0.111) - progress ** 5 * 0.066
      word.position.set(0, y * d + (intro ? (1 - launch) * 1.2 : 0), -d - (intro ? (1 - launch) * 2 : 0))
      word.scale.setScalar(scale * d * (intro ? launch : 1))
      word.rotation.set(0, 0, 0)
      word.visible = (!intro || launch > 0) && (!win || a < 0.14) && (!hit || a < 0.16)
      if (hit) {
        word.position.y -= a * 9
        word.position.z += a * 8
      }
      const explosion = win && boss && a > 2.6 ? a - 2.6 : hit ? a : win ? a - 0.12 : -1
      shards.visible = explosion >= 0 && explosion < 1.5
      if (shards.visible) {
        const u = explosion
        points.forEach((v, i) => {
          const angle = i * 2.4,
            r = u * (1.5 + (i % 9) * 0.6)
          temp.position.set(
            v.x * scale * 5 + cos(angle) * r,
            (hit ? -1.3 : y * 5) + v.y * scale * 5 + sin(angle) * r - u * u * 2,
            -5 + u * (i % 8),
          )
          temp.rotation.set(i + u * 6, i * u, angle)
          temp.scale.set(0.028, 0.08, 0.047).multiplyScalar(1 - u * 0.55)
          temp.updateMatrix()
          shards.setMatrixAt(i, temp.matrix)
        })
        shards.instanceMatrix.needsUpdate = true
      }
      const flash = win || hit ? explosion : miss < 500 ? miss / 1000 : intro ? launch * 0.3 - 0.22 : a + 0.08
      wave.visible = flash >= 0 && flash < 0.46
      wave.position.set(0, hit ? -1.27 : y * 4, -4)
      wave.scale.setScalar(0.13 + flash * 6)
      wave.material.opacity = clamp(1 - flash * 2.2)
      spark.visible = word.visible || flash < 0.6
      for (let i = 0; i < spark.count; i++) {
        const f = (t * 0.64 + i * 0.637) % 1,
          r = flash >= 0 && flash < 0.6 ? flash * 4 : (0.39 + f * 0.36) * scale * 4
        temp.position.set(r * cos(i * 2.4) * min(width, 2), y * 4 + r * sin(i * 2.4), -4)
        temp.rotation.set(0, 0, i * 2.4)
        temp.scale.set(0.032, 0.008, 0.009).multiplyScalar(sin(f * PI))
        temp.updateMatrix()
        spark.setMatrixAt(i, temp.matrix)
      }
      spark.instanceMatrix.needsUpdate = true
      renderer.clear()
      renderer.render(background, cam)
      renderer.clearDepth()
      renderer.render(scene, cam)
      return 0.5 - y / 1.063
    },
  }
}
