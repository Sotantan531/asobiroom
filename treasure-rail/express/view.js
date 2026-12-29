import * as T from '../../billiards/vendor/three.module.min.js'
import { createCart } from './cart.js'
import { createTrack } from './track.js'
import { createWorld } from './world.js'
import { sample, clamp, smooth } from './ride.mjs'
const { sin, cos, min, max, PI } = Math
function chest(scene) {
  const root = new T.Group(),
    lid = new T.Group()
  const metal = new T.MeshStandardMaterial({ color: 0xffae13, metalness: 0.36, roughness: 0.26 })
  const timber = new T.MeshStandardMaterial({ color: 0x782214 })
  const inset = new T.MeshStandardMaterial({ color: 0x18112b })
  const pieces = new T.MeshBasicMaterial({ color: 0xffec78 })
  const block = (g, m, w, h, d, x, y, z) => {
    const box = new T.Mesh(new T.BoxGeometry(w, h, d), m)
    box.position.set(x, y, z)
    g.add(box)
    return box
  }
  block(root, timber, 2.16, 1, 1.44, 0, 0.52, 0)
  block(root, inset, 2.15, 0.04, 1.46, 0, 1, 0)
  for (const y of [0.12, 1.04]) block(root, metal, 2.33, 0.16, 1.6, 0, y, 0)
  for (const s of [-1, 1]) {
    block(root, metal, 0.23, 0.98, 1.56, s * 0.86, 0.53, 0)
    for (const y of [0.32, 0.72])
      block(root, pieces, 0.095, 0.095, 0.08, s * 0.86, y, 0.79).rotation.z = 0.785
  }
  // Brass-edged slats, enamel medallion, glowing inlay and corner studs.
  const cherry = new T.MeshStandardMaterial({ color: 0x9c3826, roughness: 0.6 })
  for (let i = 0; i < 4; i++)
    block(root, i % 2 ? timber : cherry, 1.46, 0.19, 0.04, 0, 0.26 + 0.21 * i, 0.731)
  for (let i = 0; i < 2; i++) {
    const m = block(
      root,
      i ? inset : metal,
      0.54 - i * 0.08,
      0.54 - i * 0.08,
      0.055,
      0,
      0.6,
      0.77 + i * 0.042,
    )
    m.rotation.z = 0.785
  }
  const core = new T.Mesh(
    new T.OctahedronGeometry(0.18),
    new T.MeshStandardMaterial({ color: 0x2adacb, emissive: 0x10a098 }),
  )
  core.position.set(0, 0.59, 0.85)
  root.add(core)
  for (const s of [-1, 1]) {
    for (const i of [-1, 1]) block(lid, metal, 0.11, 0.16, 1.65, s * (0.52 + 0.23 * i), 0.02, 0.75)
    for (let i = 0; i < 5; i++)
      block(root, pieces, 0.048, 0.048, 0.052, s * (0.26 + 0.093 * i), 0.19, 0.829).rotation.z = 0.785
  }
  root.add(lid)
  lid.position.set(0, 1.1, -0.75)
  for (const s of [0, -1, 1]) {
    const r = s ? 0.8 : 0.76
    const panel = new T.Mesh(
      new T.CylinderGeometry(r, r, s ? 0.22 : 2.21, 18, 1, false, -PI / 2, PI),
      s ? metal : timber,
    )
    panel.rotation.z = -PI / 2
    panel.rotation.x = -PI / 2
    panel.position.set(s * 0.86, 0, 0.75)
    lid.add(panel)
  }
  block(lid, metal, 2.35, 0.13, 1.63, 0, 0.06, 0.75)
  block(lid, metal, 0.52, 0.42, 0.21, 0, -0.03, 1.54)
  block(lid, inset, 0.17, 0.18, 0.07, 0, -0.05, 1.66).rotation.z = 0.785
  const coins = new T.InstancedMesh(new T.CylinderGeometry(0.13, 0.13, 0.046, 10), metal, 88),
    dummy = new T.Object3D()
  for (let i = 0; i < 88; i++) {
    dummy.position.set(0.84 * sin(i * 14.44), 1.18 + 0.11 * cos(i * 6.2), 0.55 * cos(i * 8.31))
    dummy.rotation.set(0.32 * sin(i * 7), i * 0.64, 0.37 * cos(i * 82))
    dummy.updateMatrix()
    coins.setMatrixAt(i, dummy.matrix)
  }
  root.add(coins)
  scene.add(root)
  const star = new T.Shape()
  for (let i = 0; i <= 10; i++) {
    const a = (i * PI) / 5,
      r = i % 2 ? 0.38 : 0.78
    star[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r)
  }
  const prize = new T.Mesh(
    new T.ExtrudeGeometry(star, { bevelSegments: 3, bevelSize: 0.046, bevelThickness: 0.06, depth: 0.12 }),
    new T.MeshStandardMaterial({
      color: 0xffcf16,
      metalness: 0.36,
      roughness: 0.2,
      emissive: 0xff8400,
      emissiveIntensity: 0.62,
    }),
  )
  const starCore = new T.Mesh(new T.OctahedronGeometry(0.26), core.material)
  starCore.position.z = 0.19
  prize.add(starCore)
  root.add(prize)
  const shine = new T.PointLight(0xffc558, 0, 6)
  root.add(shine)
  root.visible = false
  return (t, d, x) => {
    root.visible = t > 0
    if (!root.visible) return
    root.position.set(x, 0, -d)
    const opening = smooth(t / 0.6)
    lid.rotation.x = -opening * 1.72
    shine.position.y = 1.53
    shine.intensity = opening * (4 + 2 * sin(6 * t))
    const up = smooth((t - 0.21) / 0.71)
    prize.position.set(0, 1.15 + up * (1.1 + 0.12 * sin(4 * t)), 0.32)
    prize.scale.setScalar(up * 0.92)
    prize.rotation.y = 0.12 + 0.51 * sin(3 * t)
  }
}
function debris(scene) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0.22 }),
    100,
  )
  mesh.frustumCulled = false
  const o = new T.Object3D()
  scene.add(mesh)
  return (t, s, x, d, success) => {
    mesh.visible = t > 0 && t < 2.7
    if (!mesh.visible) return
    for (let i = 0; i < mesh.count; i++) {
      const k = success ? clamp(t - i * 0.008, 4) : t,
        ang = i * 2.4,
        rad = (success ? 3.6 : 2.2) * k
      o.position.set(
        x + sin(ang) * rad,
        (success ? 1.2 : 0) + k * (success ? 7 + 4 * sin(i) : 3 * cos(i * 32)) - k * k * (success ? 4.6 : 6),
        -d + cos(ang) * rad - (success ? 0 : k * 2),
      )
      o.scale.set(...(success ? [0.095, 0.18, 0.025] : [0.18 + 0.24 * cos(i * 37) ** 2, 0.115, 0.11]))
      o.rotation.set(i + 4 * k, ang + 8 * k, k * ((i % 7) - 4))
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      mesh.setColorAt(
        i,
        new T.Color(
          (success
            ? [0xffc51d, 0x2efff6, 0xff6868, 0xffed9c, 0xff9205]
            : [0xa75926, 0x732915, 0x39262b, 0xd58234])[i % (success ? 5 : 4)],
        ),
      )
    }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
}
export function createView(canvas, manual, soft=false) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !soft,
    alpha: false,
    powerPreference: 'high-performance',
  })
  // Don't let a GPU backlog queue up old camera poses ahead of new input.
  // Poll once, without a blocking wait. Logic and controls continue on every tick.
  const gl = renderer.getContext()
  let pending = null
  const clearFence = () => {
    if (pending) gl.deleteSync(pending)
    pending = null
  }
  canvas.addEventListener('webglcontextlost', () => {
    pending = null
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(54, 1, 0.08, 245)
  const sun = new T.DirectionalLight(0xffedce, 2.35),
    hemi = new T.HemisphereLight(0xfffbf4, 0xe1b5a4, 1.7),
    rim = new T.DirectionalLight(0xadeaff, 0.84)
  sun.position.set(-8, 13, 6)
  rim.position.set(1, 4, -5)
  scene.add(sun, hemi, rim)
  const cart = createCart(),
    treasure = chest(scene),
    bits = debris(scene)
  scene.add(cart.root)
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d'),
    gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#05040af2')
  gradient.addColorStop(0.63, '#0f030daa')
  gradient.addColorStop(1, '#14071100')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.8, 3.4).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }),
  )
  scene.add(shadow)
  let W,
    H,
    quality = 0,
    cap = 1.65,
    world,
    track,
    zone = -1,
    elapsed = 0,
    frames = 0,
    prev = 0,
    draws = 0,
    lean = 0
  let stars,extension=null
  // Software rasterizers spend most of their time on multi-sample shading.
  // Preserve native detail on capable hardware and in explicit presets.
  function budget(){
    if(!soft||quality)return Infinity
    return Math.max(.32,Math.min(.85,Math.sqrt(230000/Math.max(1,W*H))))
  }
  const V = new T.Vector3(),
    aim = new T.Vector3(),
    camera = new T.Vector3()
  const resize = () => {
    W = max(1, canvas.clientWidth)
    H = max(1, canvas.clientHeight)
    const asked=quality || min(devicePixelRatio, cap, budget())
    const ratio=Math.max(.1,Math.min(asked,Math.sqrt(7000000/(W*H))))
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    if (canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio))
      renderer.setSize(W, H, false)
    // Size and viewport round fractional DPR differently in Three.
    // Keep the viewport inside the actual drawing buffer on every resize.
    renderer.setViewport(0,0,canvas.width/ratio,canvas.height/ratio)
    cam.aspect = W / H
  }
  resize()
  const watcher = new ResizeObserver(resize)
  watcher.observe(canvas)
  function load(index) {
    if (index === zone) return
    world?.dispose()
    track?.dispose()
    zone = index
    world = createWorld(scene, index, soft&&!quality)
    track = createTrack(scene, index, soft&&!quality)
    sun.color.set([0xffedce, 0xffd49e, 0xb7dfff, 0xffd3b4, 0xffecd3][zone])
    hemi.groundColor.set([0xe1b5a4, 0xe18461, 0x8470d2, 0xfc6023, 0xaaaadb][zone])
    rim.color.set([0xadeaff, 0xffd88c, 0x55ffff, 0xff631e, 0xb9faff][zone])
    rim.intensity = [0.84, 1.15, 1.8, 1.85, 0.9][zone]
    prev = frames = elapsed = 0
  }
  function draw({
    t,
    d,
    speed,
    side,
    turn,
    mood,
    home = 0,
    fall = 0,
    success = false,
    crack = 0,
    finish = 0,
    celebrate = 0,
    reduced = false,
    boost = 0,
    night = null,
    replay = false,
    lens = 0,
  }) {
    if (pending) {
      if (gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) return
      clearFence()
    }
    const aspect = cam.aspect,
      wide = aspect >= 1.15
    const dt = !replay&&prev ? clamp(t - prev) : 0
    prev = t
    if (!manual && !quality && dt > 0 && (home === 0||soft)) {
      elapsed += dt
      frames++
      if (elapsed > 2 && frames >= 5) {
        const fps = frames / elapsed
        const minimum=soft ? budget()*.8 : .86
        const next = fps < 30 ? max(minimum,min(cap,budget()) - 0.22) : fps > 56 ? min(1.9, cap + 0.12) : cap
        if (cap !== next) {
          cap = next
          resize()
        }
        elapsed = frames = 0
      }
    }
    lean = replay ? side : lean+(side-lean)*(1-Math.exp(-dt*12))
    const path = sample(d, turn, zone)
    const { x, y } = path
    const tilt = clamp((d - 53) / 22),
      bank = 0.11 * sin(tilt * PI * 2) * turn
    const vibration = reduced ? 0 : min(1, speed / 14) * 0.015
    const drop = min(17, fall * fall * 8.2)
    cart.root.position.set(x, y + 0.003 + vibration * (1 + sin(t * 65)) - drop, -d)
    cart.root.rotation.set(
      path.pitch - 0.94 * fall,
      path.yaw + 0.52 * fall,
      bank - 0.026 * lean - 0.82 * fall,
      'YXZ',
    )
    cart.update(t, speed, side, mood, replay?d:null)
    shadow.position.set(x, y + 0.014, -d)
    shadow.rotation.set(path.pitch, path.yaw, 0, 'YXZ')
    shadow.visible = !fall
    world.update(t, d, x, !!night,renderer.getPixelRatio())
    cart.root.visible=!night?.show
    if(night?.show)shadow.visible=false
    if(night&&extension&&!stars)stars=extension(T,scene)
    stars?.move(night,t,d,x,y,turn,mood,fall,finish,reduced)
    track.update(t, turn || side, crack > 0, crack, success, d)
    const edge = side ? 73 : 56
    bits(success ? celebrate : fall, side, x, success ? (zone === 4 ? 94 : 82) : edge, success)
    treasure(finish, 94, x)
    const jiggle = reduced ? 0 : boost
    const yaw = path.yaw * 0.73
    const zoom = clamp((0.75 - aspect) * 4)
    const distance = 6.8 + zoom * 1.36
    camera.set(
      x + sin(yaw) * distance + lean * 0.13,
      y + 3.54 + sin(t * 32) * vibration,
      -d + cos(yaw) * distance,
    )
    aim.set(x - sin(yaw) * 5 + lean * 0.48, y + 1.39, -d - cos(yaw) * 5)
    let fov = (wide ? 54 : 58) + 4 * jiggle
    if (fall > 0) {
      const k = smooth(fall * 1.45)
      camera.x += k * 2.9
      camera.y += k * 1.65
      camera.z += k * 1.45
      aim.lerp(V.set(x, y + 1 - drop, -d), k)
      fov += 5 * k
    }
    if (finish > 0) {
      const k = smooth(finish / 0.82)
      camera.lerp(V.set(x + 0.66, 3.04, -88.5), k)
      aim.lerp(V.set(x, 1.67, -94), k)
    }
    if (home > 0) {
      const sway = reduced ? 0 : sin(t * 0.47)
      const factor = clamp((0.74 - aspect) * 4)
      camera.lerp(
        V.set(1.72 + sway * 0.2, 2.11 + (reduced ? 0 : cos(t) * 0.047), (wide ? 4.36 : 6.13) + factor * 1.62),
        home,
      )
      aim.lerp(V.set(0, 1.16, 0), home)
      fov += ((wide ? 49 : 52) - fov) * home
    }
    if(night?.show){
      const display=4*Math.max(1,.72/aspect)
      camera.set(x,y+2.22,-d+display)
      aim.set(x,y+2.14,-d)
      fov=53
    }else if(replay && lens && !home) {
      // Keep the chosen rail-side camera engaged through the final chest
      // and the collapse. The normal chase camera remains untouched.
      const dive=smooth(fall*2),prize=smooth(finish*1.23)
      if(lens===1){
        // The rider turns to celebrate or to call for help. Cut on that
        // exact pose to keep the face in the shot when pausing or seeking.
        const riding=mood==='ride'
        const lateral=riding?2.01:.86
        camera.set(x+lateral,2.12+y+.41*dive,-d+(riding?-4.46-1.54*zoom:3.62+2.06*zoom))
        aim.set(x,1.28+y-drop,-d)
        fov=wide?50:58
      }else if(lens===2){
        camera.set(x+1.1,9.4+y,-d+6.8)
        aim.set(x,.56+y-drop,-d-4.2+4.2*dive)
        fov=wide?55:63
      }else{
        camera.set(x+sin(yaw)*1.3+dive*4,y+3.02,-d+cos(yaw)*1.3-1.48*prize+dive*2)
        aim.set(x-sin(yaw)*7,y+1.19-drop+.35*prize,-d-cos(yaw)*7+7*dive+1.65*prize)
        fov=wide?62:68
      }
    }
    cam.position.copy(camera)
    cam.lookAt(aim)
    if (!reduced) cam.rotateZ(bank * 0.52 + lean * 0.014 + sin(t * 67) * vibration * 0.11)
    cam.fov = fov
    if (home > 0)
      cam.setViewOffset(
        W,
        H,
        wide ? -W * 0.208 * home : 0,
        wide ? -H * 0.014 * home : -H * 0.012 * home,
        W,
        H,
      )
    else if(night?.show){
      const aside=W>H||W>900
      cam.setViewOffset(W,H,aside?W*.23:0,aside?0:min(H*.216,125),W,H)
    }else cam.clearViewOffset()
    cam.updateProjectionMatrix()
    renderer.render(scene, cam)
    if (!manual) pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    draws++
  }
  return {
    draw,
    load,
    extend(fn) { extension=fn },
    still(frame) {
      clearFence()
      resize()
      draw(frame)
    },
    quality(n) {
      const rebuild=soft && (Boolean(quality)!==Boolean(n)) && zone>=0
      quality = n
      if(rebuild){const current=zone;zone=-1;load(current)}
      resize()
    },
    stats() {
      return {
        ...renderer.info.memory,
        draws,
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
        ratio: renderer.getPixelRatio(),
      }
    },
    dispose() {
      clearFence()
      watcher.disconnect()
      stars?.dispose()
      extension=null
      world?.dispose()
      track?.dispose()
      const resources=new Set()
      scene.traverse(o=>{
        if(o.isInstancedMesh)o.dispose()
        if(o.geometry)resources.add(o.geometry)
        if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
      })
      for(const item of resources)item.dispose()
      scene.clear()
      renderer.dispose()
    },
  }
}
