import * as T from 'three'
import type { Pose, Throw } from './physics.ts'
import { CastBatch, dieViews, movingDie } from './motion.ts'
import { SPEC, tuning } from './dimensions.ts'
import { cup, materials, shade, shadeMap, table, RACK, SLOT } from './workshop.ts'
import { floorBounce, lightStage } from './light.ts'

export type Quality = 'auto' | 'ultra' | 'high' | 'standard' | 'low'
const Y = new T.Vector3(0, 1, 0)
const UP = [
  Y,
  Y,
  new T.Vector3(1, 0, 0),
  new T.Vector3(0, 0, 1),
  new T.Vector3(0, 0, -1),
  new T.Vector3(-1, 0, 0),
  new T.Vector3(0, -1, 0),
]
const HALF: number = SPEC.half
const tau = Math.PI * 2
const GRAB = 0.21
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const lerp = T.MathUtils.lerp
function faceUp(face: number, yaw = 0) {
  return new T.Quaternion()
    .setFromUnitVectors(UP[face], Y)
    .premultiply(new T.Quaternion().setFromAxisAngle(Y, yaw))
}
function pose(m: T.Object3D): Pose {
  return { position: m.position.clone(), rotation: m.quaternion.clone() }
}
function resting(x: number, z: number, face: number, yaw: number, y = HALF): Pose {
  return { position: { x, y, z }, rotation: faceUp(face, yaw) }
}
function slot(i: number, face: number, side: boolean) {
  const u = SLOT(i)
  // Account for parallax between felt and the top of the 20 mm cube.
  return side
    ? resting(RACK.center - 0.002, u * 0.982 + 0.0036, face, 0, 0.014)
    : resting(u * 0.976, RACK.center + 0.003, face, 0, 0.014)
}
const tempRotation = new T.Quaternion()
const liftAxis = new T.Vector3()
const tumbleAxis = new T.Vector3()
const tumble = new T.Quaternion()
const previewRotation = new T.Quaternion()
const previewOffset = new T.Vector3()
function blend(obj: T.Object3D, a: Pose, b: Pose, t: number) {
  obj.position.copy(a.position).lerp(b.position, t)
  obj.quaternion.copy(a.rotation).slerp(tempRotation.copy(b.rotation), t)
}
type Piece = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
type Foot = T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
type Move = { from: Pose; to: Pose; start: number; land?: () => void }

export class Studio {
  readonly ready: Promise<void>
  private web: T.WebGLRenderer
  private scene = new T.Scene()
  private deck = new T.Group()
  private actors = new T.Group()
  private rack!: T.Group
  private lip!: T.Mesh
  private side = false
  private backdrop?: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private cached = true
  private original!: T.BufferGeometry
  private movingGeometry!: T.BufferGeometry
  private staticViews: T.BufferGeometry[] = []
  private movingViews: T.BufferGeometry[] = []
  private settled = false
  private changed = 0
  private previousMotion?: T.Box3
  private region = new T.Box3()
  private sweep = new T.Box3()
  private oldBounds = new T.Box3()
  private lastBounds = new T.Box3()
  private cameraMatrix = new T.Matrix4()
  private bounds = Array.from({ length: 5 }, () => new T.Box3())
  private cupToLocal = new T.Matrix4()
  private local = new T.Vector3()
  private shadowDirty = true
  private slowFrames = 0
  private eye = new T.PerspectiveCamera(35, 1, 0.007, 1.4)
  private key: T.DirectionalLight
  private ray = new T.Raycaster()
  private dice: Piece[] = []
  private cup!: T.Group
  private occlusion: Foot[] = []
  private projected: Foot[] = []
  private cast!: CastBatch
  private patches: Foot[] = []
  private halos: Foot[] = []
  private loaded = false
  invalidate?: () => void
  now?: () => number
  private _dirty = true
  private get dirty() {
    return this._dirty
  }
  private set dirty(value: boolean) {
    this._dirty = value
    if (value) this.invalidate?.()
  }
  get moving() {
    return (
      this.mode === 'title' ||
      !!this.cameraFrom ||
      !!this.toss ||
      typeof this.charging === 'number' ||
      this.moves.some(Boolean) ||
      this.dirty
    )
  }
  private mode: 'title' | 'cover' | 'play' = 'title'
  private width = 0
  private height = 0
  private clock = 0
  private lastDraw = -Infinity
  private animStart = -Infinity
  private cameraFrom?: { position: T.Vector3; rotation: T.Quaternion }
  private quality: Quality = 'auto'
  private scale = 1
  private ms = 16
  private samples = 0
  private cameraZoom = 0
  private accents: number[] = []
  private faces = [1, 2, 3, 4, 5]
  private held: boolean[] = []
  private home: Pose[] = []
  private moves: (Move | null)[] = []
  private toss?: Throw
  private liftAt = Infinity
  private slideAt = Infinity
  private grab: Pose[] = []
  private charging: number | 'released' | null = null
  private pressedAt = 0
  private drag = new T.Vector2()
  private cupStart?: Pose
  private loadedFromHold = false
  private insertCup = false
  private pullBack = 0
  private disposed = false

  private canvas: HTMLCanvasElement
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.web = new T.WebGLRenderer({
      canvas,
      antialias: true,
      // Keep untouched pixels between partial redraws of a fixed view.
      preserveDrawingBuffer: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.web.outputColorSpace = T.SRGBColorSpace
    this.web.toneMapping = T.ACESFilmicToneMapping
    this.web.toneMappingExposure = 0.86
    this.web.shadowMap.enabled = true
    this.web.shadowMap.autoUpdate = false
    this.web.shadowMap.type = T.PCFShadowMap
    this.key = lightStage(this.scene)
    this.ready = materials().then((m) => {
      this.original = m.die
      this.movingGeometry = movingDie(m.die)
      this.staticViews = dieViews(this.original)
      this.movingViews = dieViews(this.movingGeometry)
      const contact = shadeMap()
      this.scene.add(this.deck, this.actors)
      const { rack, rail } = table(this.deck, m, contact)
      this.rack = rack
      // Retain the exact depth edge when the walnut appearance is cached.
      this.lip = new T.Mesh(rail, new T.MeshBasicMaterial({ colorWrite: false }))
      this.lip.visible = false
      this.actors.add(this.lip)
      this.cup = cup(this.actors, m)
      const square = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
      for (let i = 0; i < 6; i++) {
        const foot = new T.Mesh(square, shade(i < 5 ? contact : shadeMap(true)))
        this.actors.add(foot)
        this.occlusion.push(foot)
        const shadow = new T.Mesh(square, shade(foot.material.map!))
        this.actors.add(shadow)
        this.projected.push(shadow)
        if (i === 5) break
        const halo = new T.Mesh(square, shade(contact))
        halo.material.blending = T.AdditiveBlending
        halo.renderOrder = 1
        this.actors.add(halo)
        this.halos.push(halo)
        const piece = new T.Mesh(m.die, m.ivory.clone())
        piece.material.onBeforeCompile = floorBounce
        piece.castShadow = piece.receiveShadow = true
        this.dice.push(piece)
        this.actors.add(piece)
      }
      this.cast = new CastBatch(contact)
      this.actors.add(this.cast)
      this.patches = [...this.occlusion.slice(0, 5), ...this.projected.slice(0, 5)]
      m.ivory.dispose()
      this.loaded = true
      this.layoutTitle()
      if (this.disposed) this.release()
      else if (this.web.extensions.has('KHR_parallel_shader_compile')) {
        // Queue both shader variants while the player is on the title.
        this.web.compile(this.scene, this.eye)
        if (this.cached && this.web.shadowMap.enabled) {
          this.web.shadowMap.enabled = false
          this.web.compile(this.actors, this.eye, this.scene)
          this.web.shadowMap.enabled = true
        }
      }
    })
    this.canvas.addEventListener('webglcontextrestored', this.recover)
  }

  private recover = () => {
    this.discardBackdrop()
    this.shadowDirty = true
    this.dirty = true
  }
  setQuality(value: Quality) {
    this.quality = value
    this.cached = value !== 'ultra' && value !== 'high'
    this.slowFrames = 0
    this.samples = 0
    this.ms = 16
    this.scale = 1
    this.resize()
    this.dirty = true
  }

  private resize() {
    this.discardBackdrop()
    this.shadowDirty = true
    this.width = Math.max(1, this.canvas.clientWidth)
    this.height = Math.max(1, this.canvas.clientHeight)
    const { width: w, height: h, quality: q } = this
    this.eye.aspect = w / h
    this.eye.updateProjectionMatrix()
    const cap = { ultra: 3, high: 2, standard: 1.5, low: 1, auto: 2 }[q]
    const pixels = { ultra: 6, high: 3, standard: 1.65, low: 0.75, auto: 2.5 }[q] * 1e6
    this.web.setPixelRatio(Math.min(cap, devicePixelRatio, Math.sqrt(pixels / (w * h))) * this.scale)
    this.web.setSize(w, h, false)
    this.web.shadowMap.enabled = q !== 'low'
    const resolution = q === 'ultra' ? 2048 : q === 'standard' ? 512 : 1024
    if (this.key.shadow.mapSize.x !== resolution) {
      this.key.shadow.mapSize.setScalar(resolution)
      this.key.shadow.map?.dispose()
      this.key.shadow.map = null
    }
    if (this.loaded) {
      if (this.mode !== 'play') this.layoutTitle()
      else this.placeRack()
    }
    this.dirty = true
  }

  title(cover = false) {
    this.mode = cover ? 'cover' : 'title'
    this.toss = undefined
    this.charging = null
    this.moves = []
    this.held = []
    this.cameraFrom = undefined
    this.pullBack = 0
    this.highlight([])
    this.focus(0)
    if (this.loaded) this.layoutTitle()
  }

  private placeRack() {
    if (!this.rack) return
    this.rack.visible = this.mode === 'play'
    const side = this.eye.aspect > 1.01
    this.rack.rotation.y = side ? -Math.PI / 2 : 0
    this.rack.position.set(side ? RACK.center : 0, 0, side ? 0 : RACK.center)
    if (side !== this.side) {
      this.side = side
      this.held.forEach((h, i) => {
        if (!h) return
        const target = slot(i, this.faces[i], side)
        const move = this.moves[i]
        if (move) move.to = target
        else this.dice[i].position.copy(target.position)
      })
    }
  }

  private layoutTitle() {
    this.shadowDirty = true
    this.placeRack()
    const cover = this.mode === 'cover'
    const locations = cover
      ? [
          [-0.054, 0.016, -0.29],
          [-0.027, 0.008, 0.27],
          [0, 0.019, -0.06],
          [0.027, 0.012, 0.19],
          [0.054, 0.022, -0.24],
        ]
      : [
          [-0.011, 0.011, -0.38],
          [0.014, 0.003, 0.19],
          [0.037, 0.023, -0.4],
          [0.011, 0.039, 0.27],
          [0.062, 0.041, 0.3],
        ]
    this.faces = cover ? [6, 6, 6, 6, 6] : [5, 2, 1, 6, 4]
    this.dice.forEach((m, i) => {
      const [x, z, yaw] = locations[i]
      m.position.set(cover ? x : x - 0.034, HALF, z)
      m.quaternion.copy(faceUp(this.faces[i], yaw))
    })
    this.cup.visible = !cover
    this.cup.position.set(0.027, 0, -0.026)
    this.cup.rotation.set(0, -0.1, 0)
    this.dirty = true
  }

  reset(values: number[] = [], held: boolean[] = []) {
    const empty = !values.length
    if (empty) values = [1, 2, 3, 4, 5]
    if (this.mode === 'title') {
      this.animStart = this.now?.() ?? this.clock
      this.cameraFrom = { position: this.eye.position.clone(), rotation: this.eye.quaternion.clone() }
    }
    this.shadowDirty = true
    this.mode = 'play'
    this.placeRack()
    this.pullBack = 0
    this.toss = undefined
    this.moves = []
    this.charging = null
    this.faces = values.slice()
    this.accents = []
    this.held = this.faces.map((_, i) => Boolean(held[i]))
    this.highlight([])
    this.focus(0)
    this.cup.visible = empty && !this.held.some(Boolean)
    this.cup.rotation.set(0, 0, 0)
    this.cup.position.set(-0.025, 0, 0)
    const pattern = [
      [0.014, -0.045, -0.22],
      [0.045, -0.035, 0.15],
      [0.031, -0.004, -0.33],
      [0.05, 0.024, 0.36],
      [0.017, 0.04, -0.23],
    ]
    this.home = this.dice.map((m, i) => {
      const [x, z, yaw] = pattern[i]
      const p = resting(x, z, values[i], yaw)
      const to = this.held[i] ? slot(i, values[i], this.side) : p
      m.position.copy(to.position)
      m.quaternion.copy(to.rotation)
      return p
    })
    this.dirty = true
  }

  keep(index: number, held: boolean, land?: () => void) {
    if (!this.dice[index] || this.held[index] === held) return
    if (!held && this.held[index]) this.reserveHome(index)
    this.shadowDirty = true
    // A newly moving die can start anywhere, including outside the other
    // dice's previous update rectangle after a multi-touch interruption.
    this.previousMotion = undefined
    this.held[index] = held
    this.moves[index] = {
      from: pose(this.dice[index]),
      to: held ? slot(index, this.faces[index], this.side) : this.home[index],
      start: this.now?.() ?? this.clock,
      land,
    }
    this.dirty = true
  }

  // A later throw may occupy a held die's old location. Pick the nearest
  // empty landing before starting to move it, reserving concurrent returns.
  private reserveHome(i: number) {
    const item = this.home[i]
    const { x, z } = item.position
    const safe = (a: number, b: number) =>
      this.home.every(
        ({ position: p }, k) => k === i || this.held[k] || Math.hypot(a - p.x, b - p.z) > 0.0284,
      )
    if (safe(x, z)) return
    let best = Infinity
    for (let j = -3; j <= 3; j++)
      for (let k = -3; k <= 3; k++) {
        const a = j * 0.017,
          b = k * 0.017,
          d = (x - a) ** 2 + (z - b) ** 2
        if (d < best && safe(a, b)) {
          best = d
          item.position = { x: a, y: HALF, z: b }
        }
      }
  }

  shake(strength: number | null, dx = 0, dy = 0) {
    this.drag.set(Math.tanh(dx / 100) * 0.024, Math.tanh(dy / 100) * 0.019)
    if (strength !== null && this.charging === null) {
      this.grab = this.dice.map(pose)
      this.insertCup = !this.cup.visible
      this.pressedAt = this.now?.() ?? this.clock
    }
    if (strength === null && this.charging !== null && !this.toss) {
      this.cup.visible = !this.insertCup
      this.cup.rotation.set(0, 0, 0)
      this.cup.position.set(-0.025, 0, 0)
      this.previousMotion = undefined
      this.dice.forEach((m, i) => {
        if (!this.held[i]) {
          this.moves[i] = { from: pose(m), to: this.home[i], start: this.now?.() ?? this.clock }
        }
      })
    }
    this.shadowDirty = true
    this.charging = strength
    this.dirty = true
  }

  // Stop shaking immediately on release, including while the opening
  // ticket, the physics worker or a room response is still in flight.
  releaseCup() {
    if (this.charging !== null) this.charging = 'released'
  }

  private gather(i: number, t: number, end: Pose) {
    const m = this.dice[i],
      from = this.grab[i]
    const p = smooth(t / 0.71)
    blend(m, from, end, p)
    // Lift over the mouth before settling into the moving hollow cup.
    const top = 0.108 + Math.max(0, end.position.y - 0.03) * 0.38
    m.position.y = lerp(
      lerp(from.position.y, top, smooth(t / 0.48)),
      end.position.y,
      smooth((t - 0.61) / 0.39),
    )
  }

  private enter(t: number) {
    if (this.insertCup && t < 0.115) {
      const slide = 1 - smooth(t / 0.115)
      this.cup.position.x -= slide * 0.145
      this.cup.position.y += slide * 0.069
    }
  }

  // The taper widens toward the opening. After inversion and the last
  // measured contact the vessel can lift axially without sweeping a die.
  // Delay the lateral flourish until every bounding sphere clears the rim.
  private withdraw(result: Throw) {
    this.liftAt = this.slideAt = Infinity
    if (result.release === undefined) return
    this.liftAt = 0.6 / tuning[result.version].cupRate
    for (const event of result.impacts)
      if (event.kind === 'cup') this.liftAt = Math.max(this.liftAt, event.time)
    const margin = SPEC.cupHeight + Math.sqrt(3) * HALF + 0.001
    for (const frame of result.frames) {
      if (frame.time <= this.liftAt) continue
      liftAxis.copy(Y).applyQuaternion(tempRotation.copy(frame.cup.rotation))
      const rise = this.rise(frame.time)
      const p = frame.cup.position
      if (
        frame.dice.every(
          ({ position: d }) =>
            liftAxis.x * (d.x - p.x) + liftAxis.y * (d.y - p.y) + liftAxis.z * (d.z - p.z) + rise > margin,
        )
      ) {
        this.slideAt = frame.time
        break
      }
    }
  }

  private rise(t: number) {
    return 0.043 * smooth((t - this.liftAt) / 0.034)
  }

  throwStart(result: Throw) {
    // An immediate first roll or restored throw already needs the play
    // framing. Never animate a title-camera sweep across a falling die.
    this.cameraFrom = undefined
    this.previousMotion = undefined
    this.withdraw(result)
    this.shadowDirty = true
    this.toss = result
    this.insertCup = !this.cup.visible
    this.loadedFromHold = this.charging !== null && this.clock - this.pressedAt > GRAB * 1000
    this.cupStart = this.cup.visible ? pose(this.cup) : undefined
    this.grab = this.dice.map(pose)
    this.charging = null
    this.cup.visible = true
    this.throwAt(0)
  }

  throwAt(seconds: number) {
    if (!this.toss) return
    this.shadowDirty = true
    const { frames, duration, faces } = this.toss
    const t = Math.max(0, Math.min(seconds, duration))
    const j = Math.min(frames.length - 2, Math.floor(t / frames[1].time))
    const a = frames[j],
      b = frames[j + 1]
    const alpha = (t - a.time) / (b.time - a.time)
    blend(this.cup, a.cup, b.cup, alpha)
    if (t > this.liftAt) {
      this.cup.position.add(liftAxis.set(0, -this.rise(t), 0).applyQuaternion(this.cup.quaternion))
      const out = smooth((t - this.slideAt) / 0.049)
      this.cup.position.x -= 0.104 * out
      this.cup.position.z -= 0.023 * out
    }
    this.enter(t)
    if (this.cupStart && t < 0.11) blend(this.cup, this.cupStart, b.cup, smooth(t / 0.11))
    this.cup.visible = t < duration
    this.pullBack = smooth(t / 0.15) * (1 - smooth((t - 0.76) / 0.24))
    if (t === duration) this.pullBack = 0
    let k = 0
    this.dice.forEach((m, i) => {
      if (this.held[i]) return
      this.moves[i] = null
      const hit = a.landings?.[k]
      if (hit && t < hit.time) blend(m, a.dice[k], hit, (t - a.time) / (hit.time - a.time))
      else if (hit) blend(m, hit, b.dice[k], (t - hit.time) / (b.time - hit.time))
      else if (t < GRAB && !this.loadedFromHold) this.gather(i, t / GRAB, b.dice[k])
      else if (t < 0.11 && this.loadedFromHold) blend(m, this.grab[i], b.dice[k], smooth(t / 0.11))
      else blend(m, a.dice[k], b.dice[k], alpha)
      if (t === duration) {
        this.faces[i] = faces[k]
        this.home[i] = pose(m)
      }
      k++
    })
    if (t === duration) this.toss = undefined
    this.dirty = true
  }

  private preview(dt: number, strength: number) {
    const u = dt * 0.031
    const lift = smooth(dt / 330)
    const sway = (0.5 + strength * 0.5) * lift
    this.cup.visible = true
    this.cup.position.set(
      -0.025 * (1 - lift) + 0.011 * sway * Math.sin(u) + this.drag.x * lift,
      0.019 * lift + 0.007 * sway * Math.sin(u + 0.55),
      0.009 * sway * Math.sin(u + 0.67) + this.drag.y * lift,
    )
    this.enter(dt / 1000)
    this.cup.rotation.set(0.115 * sway * Math.sin(u), 0, 0.14 * sway * Math.cos(u))
    // Unscored hold preview. Stack three below two so each rounded cube
    // can tumble end over end without clipping a neighbour or the rim.
    let slot = 0
    this.dice.forEach((m, i) => {
      if (this.held[i]) return
      const k = slot++
      const a = k < 3 ? (tau * k) / 3 : tau / 12 + (k - 3) * Math.PI
      previewOffset.set(
        0.019 * Math.sin(a),
        0.023 + (k < 3 ? 0 : 0.033) + 0.0016 * Math.sin(u + k),
        0.019 * Math.cos(a),
      )
      previewOffset.applyQuaternion(this.cup.quaternion).add(this.cup.position)
      const angle = dt * (0.008 + 0.0007 * k) + 0.18 * sway * Math.sin(u + k)
      tumbleAxis.set(Math.cos(a), 0, Math.sin(a))
      tumble.setFromAxisAngle(tumbleAxis, k % 2 ? -angle : angle)
      previewRotation
        .copy(this.cup.quaternion)
        .multiply(tumble)
        .multiply(tempRotation.copy(this.grab[i].rotation))
      this.gather(i, dt / (GRAB * 1000), { position: previewOffset, rotation: previewRotation })
    })
  }

  highlight(indices: number[], color = 0xffb733, group2: number[] = []) {
    for (let i = 0; i < this.dice.length; i++) {
      const next = group2.includes(i) ? 0x34d6c0 : indices.includes(i) ? color : 0
      if (this.accents[i] !== next) {
        this.changed |= 1 << i
        this.accents[i] = next
        this.dirty = true
      }
    }
  }

  focus(amount: number) {
    if (this.cameraZoom === amount) return
    this.cameraZoom = amount
    this.web.toneMappingExposure = 0.86 - 0.22 * amount
    this.dirty = true
  }

  private aimed(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    const p = new T.Vector2(
      (2 * (clientX - rect.left)) / rect.width - 1,
      1 - (2 * (clientY - rect.top)) / rect.height,
    )
    this.ray.setFromCamera(p, this.eye)
    return p
  }

  pick(clientX: number, clientY: number) {
    const p = this.aimed(clientX, clientY)
    const [hit] = this.ray.intersectObjects(this.dice, false)
    if (hit) return this.dice.indexOf(hit.object as Piece)
    let nearest = -1
    let best = Math.max(20, this.width * 0.048)
    this.dice.forEach((m, i) => {
      const projected = m.position.clone().project(this.eye)
      const d = Math.hypot((projected.x - p.x) * this.width, (projected.y - p.y) * this.height) / 2
      if (d < best) {
        nearest = i
        best = d
      }
    })
    return nearest
  }

  cupHit(clientX: number, clientY: number) {
    this.aimed(clientX, clientY)
    return this.cup?.visible && this.ray.intersectObject(this.cup, true).length > 0
  }

  points() {
    return this.dice.map((m) => {
      const p = m.position.clone().project(this.eye)
      return { x: ((1 + p.x) * this.width) / 2, y: ((1 - p.y) * this.height) / 2 }
    })
  }

  private camera(now: number) {
    const e = this.eye,
      aspect = e.aspect
    const portrait = aspect < 1
    if (this.mode !== 'play' && e.zoom !== 1) {
      e.zoom = 1
      e.updateProjectionMatrix()
    }
    if (this.mode === 'title') {
      const pan = Math.sin(now * 0.00029)
      const cx = (portrait ? 0.032 : 0.029 - 0.024 * aspect) - 0.034
      const cy = portrait ? 0.011 : 0.012
      const cz = portrait ? 0.03 + 0.036 / aspect : 0.023
      const range = portrait ? 0.118 / aspect : Math.max(0.124, 0.18 / aspect)
      const d = range / (2 * Math.tan((e.fov * Math.PI) / 360))
      e.position.set(
        cx + d * ((portrait ? 0.045 : 0.09) + 0.036 * pan),
        cy + d * (portrait ? 0.81 : 0.753),
        cz + d * (portrait ? 0.58 : 0.653),
      )
      e.lookAt(cx, cy, cz)
      return
    }
    if (this.mode === 'cover') {
      const d = Math.max(0.107, 0.168 / aspect) / (2 * Math.tan((e.fov * Math.PI) / 360))
      e.position.set(0, 0.74 * d, -0.007 + 0.67 * d)
      e.lookAt(0, 0.008, -0.007)
      return
    }
    // A longer lens lets the lifted cup pass above the tray without
    // filling the frame or hiding the landing. Keep the resting faces large.
    const range = this.side ? Math.max(0.174, 0.22 / aspect) : Math.max(0.212, 0.182 / aspect)
    const lens = 1.95
    // In a fixed view use optical zoom. The backdrop and the live PBR
    // meshes then share an exact projection, including the inlaid rail.
    const optical = this.cached && this.backdrop && !this.cameraFrom ? this.cameraZoom : 0
    const d =
      ((range * lens) / (2 * Math.tan((e.fov * Math.PI) / 360))) *
      (1 + 0.057 * this.pullBack - 0.089 * (this.cameraZoom - optical))
    const cx = this.side ? 0.021 : 0,
      cz = (this.side ? 0.002 : 0.022) - 0.006 * this.pullBack
    e.position.set(cx, 0.009 + 0.96 * d, cz + 0.28 * d)
    e.lookAt(cx, 0.009, cz)
    const t = this.cameraFrom ? 1 - smooth((now - this.animStart) / 550) : 0
    if (this.cameraFrom) {
      e.position.lerp(this.cameraFrom.position, t)
      e.quaternion.slerp(this.cameraFrom.rotation, t)
      if (!t) this.cameraFrom = undefined
    }
    const zoom = lerp(lens / (1 - 0.089 * optical), 1, t)
    if (e.zoom !== zoom) {
      e.zoom = zoom
      e.updateProjectionMatrix()
    }
  }

  private shadows(motion: boolean) {
    this.dice.forEach((m, i) => {
      const foot = this.occlusion[i]
      const floor = (this.side ? m.position.x : m.position.z) > 0.083 ? 0.004 : 0
      const height = Math.max(0, m.position.y - HALF - floor)
      foot.position.set(m.position.x, floor + 0.00009, m.position.z)
      foot.visible = height < 0.04 && Math.abs(m.position.x) < 0.126
      foot.scale.setScalar(0.034 + height * 0.9)
      foot.material.opacity = 0.86 / (1 + height * 400)
      foot.rotation.y = m.rotation.y
      if (height < 0.002) {
        const v = this.local.set(1, 0, 0).applyQuaternion(m.quaternion)
        if (Math.abs(v.y) > 0.7) v.set(0, 1, 0).applyQuaternion(m.quaternion)
        foot.rotation.y = -Math.atan2(v.z, v.x)
      }
      const active = this.accents[i]
      const halo = this.halos[i]
      const accent = active || (this.held[i] ? 0xffb536 : 0)
      halo.visible = !!accent && foot.visible
      if (halo.visible) {
        halo.position.copy(foot.position)
        halo.rotation.copy(foot.rotation)
        halo.scale.setScalar(active ? 0.045 : 0.04)
        halo.material.color.setHex(accent)
        halo.material.opacity = (active ? 0.65 : 0.26) / (1 + height * 120)
      }
      m.material.emissive.setHex(accent)
      m.material.emissiveIntensity = active ? 0.34 : 0.07
    })
    const shadow = this.occlusion[5],
      c = this.cup.position
    shadow.visible = this.cup.visible && c.y < 0.05
    shadow.position.set(c.x, 0.00009, c.z)
    shadow.scale.setScalar(0.118 + c.y)
    shadow.material.opacity = 0.69 / (1 + 200 * c.y)
    // Preserve a soft cast shadow in cached views without rerendering the
    // table's PBR materials or a full PCF map for every physical substep.
    const light = this.key.position
    this.projected.forEach((shade, i) => {
      const die = i < 5,
        contact = this.occlusion[i]
      const actor = die ? this.dice[i] : this.cup
      const height = actor.position.y - contact.position.y
      shade.visible = motion && actor.visible && height < 0.09
      if (!shade.visible) return
      const y = height + (die ? 0.004 : 0.034)
      shade.position.copy(contact.position)
      shade.position.x -= (y * light.x) / light.y
      shade.position.z -= (y * light.z) / light.y
      shade.rotation.y = contact.rotation.y
      shade.scale.setScalar(die ? 0.033 + height * 0.22 : 0.124 + y * 0.15)
      shade.material.opacity = (die ? 0.41 : 0.36) * (1 - smooth(height / 0.09))
    })
  }

  private animateKeeps(now: number) {
    this.moves.forEach((m, i) => {
      if (!m) return
      const t = smooth((now - m.start) / 305)
      const obj = this.dice[i]
      blend(obj, m.from, m.to, t)
      obj.position.y = lerp(obj.position.y, 0.052, Math.sin(Math.PI * t) ** 0.58)
      if (t >= 1) {
        this.changed |= 1 << i
        this.moves[i] = null
        m.land?.()
      }
    })
  }

  private discardBackdrop() {
    this.previousMotion = undefined
    this.settled = false
    if (!this.backdrop) return
    this.scene.remove(this.backdrop)
    this.backdrop.geometry.dispose()
    this.backdrop.material.uniforms.frame.value.dispose()
    this.backdrop.material.dispose()
    this.backdrop = undefined
  }

  private visibleFaces(m: Piece, compact: boolean) {
    const q = tempRotation.copy(m.quaternion).invert()
    const p = this.local.subVectors(this.eye.position, m.position).applyQuaternion(q)
    return (compact ? this.movingViews : this.staticViews)[
      (p.x > 0 ? 1 : 0) | (p.y > 0 ? 2 : 0) | (p.z > 0 ? 4 : 0)
    ]
  }

  // Bounds of a die and all of its translucent contact, cast and halo
  // geometry. The halo can disappear between frames, so include its old
  // footprint even when it is not currently visible.
  private crop(moving: boolean) {
    const previous = this.previousMotion && this.oldBounds.copy(this.previousMotion)
    this.previousMotion = undefined
    this.eye.updateMatrixWorld()
    const vp = this.cameraMatrix.multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse)
    const area = this.region.makeEmpty()
    for (const [i, m] of this.dice.entries()) {
      const box = this.bounds[i].makeEmpty()
      const pad = Math.max(0.033, this.occlusion[i].visible ? this.occlusion[i].scale.x * 0.71 : 0)
      const p = m.position
      box.min.set(p.x - pad, 0, p.z - pad)
      box.max.set(p.x + pad, p.y + 0.018, p.z + pad)
      const shade = this.projected[i]
      if (shade.visible) {
        const r = shade.scale.x * 0.71
        box.max.x = Math.max(box.max.x, shade.position.x + r)
        box.max.z = Math.max(box.max.z, shade.position.z + r)
      }
      box.applyMatrix4(vp)
      if ((this.toss && !this.held[i]) || this.moves[i] || (this.changed & (1 << i)) !== 0) area.union(box)
    }
    if (moving) {
      // Include both the old and the new footprint. The camera is locked
      // here, so the rack and distant portions of the table can stay intact.
      if (this.cup.visible) {
        const box = this.sweep
        this.cup.updateMatrix()
        box.min.set(-0.044, -0.002, -0.044)
        box.max.set(0.044, 0.077, 0.044)
        area.union(box.applyMatrix4(this.cup.matrix).applyMatrix4(vp))
        for (const patch of [this.occlusion[5], this.projected[5]]) {
          if (!patch.visible) continue
          const r = patch.scale.x * 0.72
          box.min.set(-r, -0.001, -r)
          box.max.set(r, 0.001, r)
          area.union(box.translate(patch.position).applyMatrix4(vp))
        }
      }
      this.previousMotion = this.lastBounds.copy(area)
      if (!previous) return
      area.union(previous)
    }
    if (area.isEmpty()) return
    const a = area.min,
      b = area.max
    const x = Math.floor((a.x + 1) * this.width * 0.5) - 2
    const y = Math.floor((a.y + 1) * this.height * 0.5) - 2
    this.web.setScissor(
      x,
      y,
      Math.ceil((b.x + 1) * this.width * 0.5) - x + 2,
      Math.ceil((b.y + 1) * this.height * 0.5) - y + 2,
    )
    this.web.setScissorTest(true)
    // Match the guard band around the scissor before culling other dice.
    area.expandByVector(this.local.set(6 / this.width, 6 / this.height, 0))
    for (const [i, m] of this.dice.entries()) {
      if (!this.bounds[i].intersectsBox(area)) {
        m.visible = false
        this.projected[i].visible = this.halos[i].visible = this.occlusion[i].visible = false
      }
    }
  }

  // Capture the empty table when the title transition finishes. No
  // shadow-map rebuild or framebuffer allocation on the first cup move.
  private captureTable() {
    this.actors.visible = false
    this.web.shadowMap.needsUpdate = true
    this.web.render(this.scene, this.eye)
    // The default framebuffer contains display-encoded RGBA8 already.
    // Copy the bytes without an incompatible SRGB8 conversion on ANGLE.
    const frame = new T.FramebufferTexture(this.canvas.width, this.canvas.height)
    frame.minFilter = frame.magFilter = T.LinearFilter
    this.web.copyFramebufferToTexture(frame)
    this.backdrop = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { frame: { value: frame }, zoom: { value: 1 }, light: { value: 1 } },
        vertexShader:
          'varying vec2 v; uniform float zoom;void main(){v=vec2(.5)+(uv-vec2(.5))*zoom;gl_Position=vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;uniform sampler2D frame;uniform float light;void main(){gl_FragColor=light==1.?texelFetch(frame,ivec2(gl_FragCoord.xy),0):vec4(texture2D(frame,v).rgb*light,1.);}',
      }),
    )
    this.backdrop.frustumCulled = false
    this.backdrop.renderOrder = -100
    this.scene.add(this.backdrop)
    this.actors.visible = true
    this.backdrop.visible = false
    this.shadowDirty = true
  }

  private motionFrame() {
    if (!this.backdrop) return
    const uniforms = this.backdrop.material.uniforms
    uniforms.zoom.value = 1 - 0.089 * this.cameraZoom
    uniforms.light.value = 1 - 0.13 * this.cameraZoom
    const shadows = this.web.shadowMap.enabled
    this.web.shadowMap.enabled = false
    this.backdrop.visible = true
    this.deck.visible = false
    this.lip.visible = true
    // Dice fully inside an inverted cup are occluded by leather. Avoid
    // submitting them until either the rim or the camera can reveal them.
    let inverted = false
    if (this.cup.visible) {
      this.cup.updateMatrix()
      this.cupToLocal.copy(this.cup.matrix).invert()
      inverted = this.local.copy(this.eye.position).applyMatrix4(this.cupToLocal).y < 0.075
    }
    const compact = (this.canvas.height * 0.02) / (this.side ? 0.174 : 0.212) < 92
    this.dice.forEach((m, i) => {
      const p = this.local.copy(m.position).applyMatrix4(this.cupToLocal)
      m.visible &&= !inverted || p.y < 0 || p.y > 0.057 || p.x * p.x + p.z * p.z > 0.0009
      if (m.visible) m.geometry = this.visibleFaces(m, compact && !this.cameraZoom && !this.held[i])
    })
    this.cast.pack(this.patches)
    this.web.render(this.scene, this.eye)
    this.cast.visible = false
    this.deck.visible = true
    this.lip.visible = false
    this.backdrop.visible = false
    this.web.shadowMap.enabled = shadows
  }

  render(now: number) {
    if (!this.loaded || this.disposed || document.hidden) return
    this.clock = now
    if (this.canvas.clientWidth !== this.width || this.canvas.clientHeight !== this.height) this.resize()
    const delta = now - this.lastDraw
    if (!this.dirty && !this.cameraFrom && this.charging === null && !this.moves.some(Boolean)) {
      if (this.mode !== 'title' || delta < (this.slowFrames >= 5 ? 180 : 1000 / 32)) return
    }
    if (this.quality === 'auto' && this.mode === 'title') {
      this.slowFrames = delta > 55 ? this.slowFrames + 1 : 0
    }
    // Keep a stable backing store throughout each throw. If the device
    // missed several frames, adjust supersampling only between throws.
    if (this.quality === 'auto' && this.toss && delta > 0 && delta < 150) {
      this.ms += 0.09 * (delta - this.ms)
      this.samples++
    }
    if (!this.toss && this.samples > 40) {
      const target = this.ms > 22 ? 0.84 : this.ms < 18 ? 1.08 : 1
      const next = Math.min(1, Math.max(0.69, 1 / devicePixelRatio, this.scale * target))
      if (this.scale !== next) {
        this.scale = next
        this.resize()
      }
      this.samples = 0
    }
    this.lastDraw = now
    if (this.moves.some(Boolean) || this.charging !== null) this.shadowDirty = true
    this.animateKeeps(now)
    if (typeof this.charging === 'number') this.preview(now - this.pressedAt, this.charging)
    const motion =
      this.cached &&
      this.mode === 'play' &&
      !this.cameraFrom &&
      (this.toss || this.charging !== null || this.moves.some(Boolean) || (this.cameraZoom && this.backdrop))
    if (motion) this.pullBack = 0
    this.camera(now)
    if (
      this.cached &&
      this.mode === 'play' &&
      !this.cameraFrom &&
      !this.backdrop &&
      !this.cameraZoom &&
      !this.pullBack
    )
      this.captureTable()
    this.shadows(!!motion)
    const stable =
      this.mode === 'play' &&
      !this.cameraFrom &&
      !this.cameraZoom &&
      !this.toss &&
      !this.moves.some(Boolean) &&
      this.charging === null
    const clipped = !!motion && !this.cameraZoom && this.charging === null
    if (clipped || (this.settled && stable && !this.shadowDirty && this.changed)) this.crop(clipped)
    else this.previousMotion = undefined
    if (motion && this.backdrop) this.motionFrame()
    else {
      this.web.shadowMap.needsUpdate = this.shadowDirty
      if (!this.shadowDirty)
        for (const m of this.dice) if (m.visible) m.geometry = this.visibleFaces(m, false)
      this.web.render(this.scene, this.eye)
      this.shadowDirty = false
    }
    if (this.web.getScissorTest()) this.web.setScissorTest(false)
    for (const m of this.dice) {
      m.visible = true
      m.geometry = this.original
    }
    this.changed = 0
    this.settled = stable
    this.dirty = false
  }

  private release() {
    this.discardBackdrop()
    const resources = new Set<T.Material | T.BufferGeometry | T.Texture>([
      this.movingGeometry,
      ...this.staticViews,
      ...this.movingViews,
    ])
    this.scene.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if (!(obj instanceof T.Mesh)) return
      resources.add(obj.geometry)
      for (const m of [obj.material].flat()) {
        resources.add(m)
        for (const v of Object.values(m)) if (v instanceof T.Texture) resources.add(v)
      }
    })
    for (const r of resources) r.dispose()
    this.scene.environment?.dispose()
    this.key.shadow.dispose()
    this.web.dispose()
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.canvas.removeEventListener('webglcontextrestored', this.recover)
    if (this.loaded) this.release()
  }
}
