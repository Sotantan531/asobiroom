import * as T from '../billiards/vendor/three.module.min.js'
import { vehicle, enemy } from './models.js'
import { fracture, bullion } from './fracture.js'
import { world } from './world.js'
const { sin, cos, min, max, PI } = Math
const clamp = (x) => min(1, max(0, x))
function remove(obj) {
  obj?.removeFromParent()
  obj?.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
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
// Noto CFF contours can place counters before AND after their exterior.
// ShapePath.toShapes assumes an ordering and can discard entire holes (園, 目).
// Match each negative ring to its smallest positive enclosing ring instead.
function glyphShapes(path) {
  const shells = [],
    holes = []
  for (const sub of path.subPaths) {
    const ring = sub.getPoints(5)
    const area = T.ShapeUtils.area(ring)
    if (area > 0) {
      const shape = new T.Shape()
      shape.curves = sub.curves
      shells.push({ ring, area, shape })
    } else if (area < 0) holes.push(sub)
  }
  shells.sort((a, b) => a.area - b.area)
  for (const hole of holes) {
    const point = hole.curves[0].getPoint(0)
    const parent = shells.find(({ ring }) => {
      let inside = false
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i],
          b = ring[j]
        if (a.y > point.y === b.y > point.y) continue
        const crossX = a.x + ((point.y - a.y) * (b.x - a.x)) / (b.y - a.y)
        if (point.x < crossX) inside = !inside
      }
      return inside
    })
    if (!parent) throw new Error('文字の輪郭を読み込めませんでした')
    parent.shape.holes.push(hole)
  }
  return shells.map(({ shape }) => shape)
}

export function letter(paths, complex) {
  const path = new T.ShapePath()
  for (const [[x, y], ...rest] of paths) {
    path.moveTo(x, y)
    for (const p of rest) p.length === 2 ? path.lineTo(...p) : path.bezierCurveTo(...p)
    path.currentPath.closePath()
  }
  const geo = new T.ExtrudeGeometry(glyphShapes(path), {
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
  const mesh = new T.Mesh(geo, bullion())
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
  group.userData.shards = fracture(group)
  group.add(group.userData.shards)
  group.name = text
  return group
}
export async function view(canvas, manual = false) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.autoClear = false
  const gl = renderer.getContext()
  let fence,
    previousPhase,
    draws = 0
  // Avoid queuing increasingly stale frames on slow GPUs. Keep the clock,
  // controls and shot compositor independent while a draw is in flight.
  function busy(phase) {
    if (manual) return false
    if (fence) {
      if (phase === previousPhase && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return true
      gl.deleteSync(fence)
      fence = null
    }
    previousPhase = phase
    return false
  }
  // Render distant scenery alone to a smaller buffer under sustained load.
  // The cockpit, enemies, letters and edge geometry stay at panel resolution.
  let farScale = 1
  const farTarget = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const composite = new T.Scene(),
    flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const plane = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({ map: farTarget.texture, depthWrite: false, depthTest: false }),
  )
  plane.position.z = -1
  composite.add(plane)

  const background = new T.Scene(),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(56, 1, 0.1, 300)
  const sun = new T.DirectionalLight(0xfff1de, 2.4)
  sun.position.set(-6, 9, 5)
  const rim = new T.DirectionalLight(0x87ddff, 2)
  rim.position.set(3, 4, -5)
  scene.add(sun, rim, new T.HemisphereLight(0xfffaff, 0xbfc7ed, 2))
  background.add(...scene.children.map((o) => o.clone()))
  // Fetch the selected level first, then read ahead one level. A missing
  // response must never let the timer start on an invisible question.
  const fonts = new Map(),
    waiting = new Map()
  function preload(level) {
    if (fonts.has(level)) return Promise.resolve()
    if (!waiting.has(level)) {
      const pending = fetch('./glyphs' + level + '.json')
        .then((res) => {
          if (!res.ok) throw new Error('字形データを取得できませんでした')
          return res.json()
        })
        .then((font) => {
          fonts.set(level, font)
        })
        .finally(() => waiting.delete(level))
      waiting.set(level, pending)
    }
    return waiting.get(level)
  }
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
    next,
    retrying,
    reduced = false
  const shards = new T.InstancedMesh(
    new T.TetrahedronGeometry(1),
    new T.MeshStandardMaterial({ color: 0xffad11, emissive: 0x613000 }),
    180,
  )
  const temp = new T.Object3D()
  const impact = new T.PointLight(0xffac41, 0, 12)
  scene.add(impact)
  const spark = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xfff497 }),
    70,
  )
  const wave = new T.Mesh(
    new T.RingGeometry(0.97, 1, 80),
    new T.MeshBasicMaterial({ color: 0xffdd77, transparent: true, blending: T.AdditiveBlending }),
  )
  shards.frustumCulled = spark.frustumCulled = false
  scene.add(shards, spark, wave)
  function resize() {
    const w = max(1, canvas.clientWidth),
      h = max(1, canvas.clientHeight)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    renderer.setPixelRatio(quality || min(devicePixelRatio, res))
    renderer.setSize(w, h, false)
    const ratio = renderer.getPixelRatio() * (quality ? 1 : farScale)
    farTarget.setSize(Math.ceil(w * ratio), Math.ceil(h * ratio))
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function prepare(text, level) {
    const font = fonts.get(level)
    if (!font) return
    if (next?.name === text) return
    remove(next)
    next = wordMesh(text, font)
    next.name = text
  }
  return {
    motion(flag) {
      reduced = flag
    },
    quality(n) {
      quality = n
      resize()
    },
    preload,
    ready: (level) => fonts.has(level),
    async load(c, level) {
      const [model] = await Promise.all([vehicle(c), preload(level)])
      remove(ship)
      ship = model
      scene.add(ship)
      course = c
      area = -1
    },
    question(i, text, retry) {
      index = i
      retrying = retry
      const stage = Math.floor(i / 3)
      if (area !== stage) {
        env?.dispose()
        env = world(background, course, stage)
        area = stage

        if (stage < 3) preload(stage + 2).catch(() => {})
      }
      if (!retry || !foe) {
        remove(foe)
        foe = enemy(course, i)
        scene.add(foe)
      }
      if (!retry || !word || word.name !== text) {
        prepare(text, stage + 1)
        remove(word)
        word = next
        next = null
        scene.add(word)
      }
      previousPhase = undefined
      if (!retry) renderer.compile(scene, cam)
    },
    prepare,
    release() {
      env?.dispose()
      env = null
      for (const obj of [next, word, foe, ship]) remove(obj)
      next = word = foe = ship = null
      if (fence) {
        gl.deleteSync(fence)
        fence = null
      }
      farTarget.dispose()
      renderer.renderLists.dispose()
      renderer.clear()
    },
    stats() {
      return { ...renderer.info.memory, programs: renderer.info.programs.length, draws, farScale }
    },
    draw(now, phase, age, left, miss) {
      const progress = 1 - left / 16000,
        boss = index === 9
      const y = (boss ? 0.012 : 0.109) - progress ** 5 * (boss ? 0.011 : 0.062)
      const target = 0.5 - y / 1.063
      if (busy(phase)) return target
      const dt = max(0, (now - last) / 1000)
      last = now
      const step = min(dt, 0.26)
      time += step

      if (!manual && !quality && phase === 'play' && dt > 0 && dt < 2) {
        elapsed += dt
        frames++
      }
      if (elapsed > 1.5 && frames >= 3) {
        const fps = frames / elapsed,
          old = res
        const oldFar = farScale
        res = fps < 18 ? 1 : fps < 38 ? max(1, res - 0.2) : fps > 56 ? min(2, res + 0.1) : res
        farScale =
          fps < 20 ? 0.72 : fps < 35 ? min(0.85, farScale) : fps > 52 ? min(1, farScale + 0.14) : farScale
        if (oldFar !== farScale || Math.min(devicePixelRatio, old) !== Math.min(devicePixelRatio, res))
          resize()
        elapsed = frames = 0
      }
      const hit = phase === 'hit',
        win = phase === 'win',
        intro = phase === 'intro'
      const a = age / 1000,
        urgency = clamp(1 - left / 5000)
      const t = time,
        fit = min(cam.aspect, 1.08),
        launch = clamp((a - (boss ? 3.55 : 1.55)) / 0.45)
      const slow = boss && win && a > 1.4 && a < 2.6
      const boost = win ? (slow ? 0.24 : 1 + 4 * clamp((a - 0.13) * 2)) : 1 + urgency
      env.update(t, step, boost, (index % 3) + progress, cam.aspect, quality ? 1 : farScale)
      const shake = reduced
        ? 0
        : hit
          ? 0.09 * clamp(1 - a)
          : win
            ? 0.036 * clamp(1 - 2 * a)
            : boss && intro
              ? 0.012
              : urgency ** 3 * 0.006
      cam.position.set(shake * sin(t * 91), shake * sin(t * 76), 0)
      const evasion = boss ? progress ** 3 : 0
      const shipHeight = course === 2 ? (boss ? -0.078 : 0.11) : 0
      const dash = win ? (boss ? clamp((a - 2.9) / 1.45) : clamp((a - 0.24) / 1.2)) : 0
      const shipY = -1.3 + shipHeight + 0.031 * cos(t * 3) - evasion * 0.09
      ship.position.set(sin(t * 1.7) * 0.077, shipY, -4.15 - dash * 1.18)
      ship.scale.setScalar(
        [0.53, 0.46, boss ? 0.155 : 0.185, boss ? 0.412 : 0.44][course] * fit * 4.1 * (1 - evasion * 0.08),
      )
      ship.rotation.z = 0.042 * sin(t * 2) + (hit ? 0.35 * sin(a * 13) : 0)
      ship.userData.update(t, win ? 1 : urgency)
      const entrance = intro && !(boss && retrying) ? clamp(a / (boss ? 2.2 : 1)) : 1
      // The cast finishes before input unlocks. The boss stays through retries.
      const exit = boss ? 0 : intro ? clamp((launch - 0.15) / 0.85) : 1
      const recoil = win && boss ? clamp((a - 1.14) * 4) : 0
      foe.visible = exit < 1 && !(win && boss && a > 2.8)
      foe.position.set(
        exit * 14 + recoil * 0.2 * sin(a * 51),
        (boss ? 2.06 : 0.68) + sin(t * 2) * 0.12 + exit * 4,
        -10 - 35 * (1 - entrance) ** 2 - recoil * 0.65,
      )
      foe.scale.setScalar(
        (boss ? (course === 0 || course === 3 ? 9 : 5.8) : 3.6) *
          fit *
          (1 + (intro ? 0.09 * sin(a * 9) : 0.02 * sin(t * 4))) *
          (win && boss ? clamp((2.8 - a) * 1.6) : 1),
      )
      if (foe.visible) foe.userData.update(t, urgency, phase)
      foe.rotation.z = recoil * 0.12 * sin(a * 11)
      impact.position.set(0, hit ? -1.1 : boss && win && a > 1 ? 2 : 0.18, boss && win && a > 1 ? -6 : -2.2)
      impact.color.set(hit ? 0xff3400 : boss && win && a > 1 ? 0x78faff : 0xffba41)
      impact.intensity = reduced
        ? 0
        : hit
          ? 17 * clamp(1 - a)
          : win
            ? boss && a > 1 && a < 2.75
              ? 52
              : 10 * clamp(1 - a * 3)
            : intro
              ? launch * 13
              : miss < 250
                ? 7 * (1 - miss / 250)
                : 0
      const width = Array.from(word.name).length,
        scale =
          min(width === 1 ? (boss ? 0.32 : 0.39) : 0.324, (0.748 * fit) / width) *
          (0.7 + 0.29 * progress + 0.24 * progress ** 4)
      const d = 7.7 - 2.9 * progress - 1.1 * progress ** 4

      word.position.set(0, y * d + (intro ? (1 - launch) * 1.2 : 0), -d - (intro ? (1 - launch) * 2 : 0))
      word.scale.setScalar(scale * d * (intro ? launch : 1))
      word.rotation.set(0, 0, 0)
      word.visible = (!intro || launch > 0) && (!win || a < 1.22) && (!hit || a < 0.16)
      const burst = win && a >= 0.158
      const pieces = word.userData.shards
      pieces.visible = burst
      pieces.material.uniforms.age.value = max(0, a - 0.158)
      for (const glyph of word.children) {
        if (glyph === pieces) continue
        glyph.visible = !burst
        const u = glyph.material.uniforms
        u.time.value = t
        u.damage.value = win ? clamp(a / 0.155) : 0
        u.urgency.value = urgency
      }
      if (hit) {
        word.position.y -= a * 9
        word.position.z += a * 8
      }
      const explosion = win && boss && a > 2.6 ? a - 2.6 : hit ? a : win ? a - 0.12 : -1
      shards.visible = (hit || (boss && win && a > 2.6)) && explosion >= 0 && explosion < 1.5
      if (shards.visible) {
        const u = explosion
        for (let i = 0; i < shards.count; i++) {
          const angle = i * 2.4,
            r = u * (1.5 + (i % 9) * 0.6)
          temp.position.set(
            cos(angle) * r,
            (hit ? -1.3 : 0.95) + sin(angle) * r - u * u * 2,
            -5 + u * (i % 8),
          )
          temp.rotation.set(i + u * 6, i * u, angle)
          temp.scale.set(0.028, 0.08, 0.047).multiplyScalar(1 - u * 0.55)
          temp.updateMatrix()
          shards.setMatrixAt(i, temp.matrix)
        }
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
      const scaleBackground = !quality && farScale < 1
      if (scaleBackground) renderer.setRenderTarget(farTarget)
      renderer.clear()
      renderer.render(background, cam)
      if (scaleBackground) {
        renderer.setRenderTarget(null)
        renderer.render(composite, flat)
      }
      renderer.clearDepth()
      renderer.render(scene, cam)
      draws++
      if (!manual) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      return target
    },
  }
}
