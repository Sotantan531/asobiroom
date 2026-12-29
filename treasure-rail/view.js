import * as T from '../billiards/vendor/three.module.min.js'
import { lens, forest, shrine, ruins, mine, center, routeFrame, forkX, forkShortening } from './course.js'
import { gate, smooth, clamp } from './ride.mjs'
import { trackKit } from './track.js'
import { createWorld } from './world.js'
import { surfaces } from './surface.js'
import { createTemple } from './temple.js'
import { particles, streaks, effects } from './atmosphere.js'

export async function createView(canvas, manual) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.info.autoReset = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info')
  const cpu = ext && /SwiftShader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(59, 1, 0.063, 166),
    camera = lens(cam)
  const temple = createTemple(),
    surface = await surfaces()
  const kit = new T.Group()
  const route = trackKit(surface.material),
    scenery = createWorld(kit, surface.material),
    smoke = particles(kit),
    post = streaks()
  const { uniforms } = surface

  scene.add(kit, temple.group)
  scene.background = new T.Color()
  const sky = new T.Color()
  let quality = 0,
    cap = Math.min(devicePixelRatio, 1.54),
    draws = 0,
    prev = 0,
    elapsed = 0,
    frames = 0,
    fence = null
  const clear = () => {
    if (fence) gl.deleteSync(fence)
    fence = null
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    const maxPixels = quality
      ? [0, 420000, 1100000, 1850000, 3456000][[0, 1, 1.5, 2, 2.5].indexOf(quality)]
      : cpu && !manual
        ? 280000
        : 1920000
    const scale = Math.min(quality || cap, Math.sqrt(maxPixels / (w * h)))
    if (renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale)
    if (canvas.width !== Math.floor(w * scale) || canvas.height !== Math.floor(h * scale))
      renderer.setSize(w, h, false)
    cam.aspect = w / h
  }
  resize()
  const watcher = new ResizeObserver(resize)
  watcher.observe(canvas)
  function draw(f, force = false) {
    if (!force && fence && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return
    clear()
    const { d, time } = f
    const dt = time - prev
    if (!quality && !manual && prev && dt > 0 && dt < 1 && f.phase !== 'HOME') {
      elapsed += dt
      frames++
      if (elapsed > 1.6 && frames >= 5) {
        const fps = frames / elapsed
        cap =
          fps < 33
            ? Math.max(0.74, cap - 0.15)
            : fps > 56
              ? Math.min(1.86, devicePixelRatio, cap + 0.08)
              : cap
        resize()
        frames = elapsed = 0
      }
    }
    prev = time
    routeFrame(f.routes)
    camera(f, manual || force)
    const daylight = smooth((d - forest + 12) / 15)
    const height = smooth((d - ruins + 15) / 45)
    const golden = smooth((d - shrine + 37) / 54)
    sky
      .set(d < mine ? 0x160b11 : 0x411714)
      .lerp(new T.Color(0xc1efe8), daylight)
      .lerp(new T.Color(0xffedc6), height)
      .lerp(new T.Color(0xe2a461), golden)
    scene.background.copy(sky)
    sky.convertLinearToSRGB()
    // The radial pass samples a linear target containing display-ready shader
    // colors. Use the same encoding for its clear value and the far fog.
    if (d < shrine - 32 && quality !== 1) scene.background.copy(sky)
    uniforms.haze.value.set(sky.r, sky.g, sky.b)
    uniforms.air.value = daylight
    uniforms.range.value = d < mine ? 43 : d < forest ? 65 : d < ruins ? 49 : 104
    uniforms.clock.value = time
    // A wrong exit from the falls reveals the lower river beyond the lip.
    const gorge = f.stage === 2 && (f.cliff || f.phase === 'WRONG')
    if (gorge) uniforms.range.value = 88
    scenery(d, uniforms.range.value, gorge)
    route(kit, f)
    smoke(f, canvas.height)
    temple.group.visible = d > shrine - 80
    if (temple.group.visible) {
      const forkSide = f.routes[4] || 0
      temple.group.position.copy(center(gate))
      temple.group.position.x -= forkSide * forkX
      if (forkSide) temple.group.position.z -= forkShortening
      temple.update({ ...f, s: d - gate, forkSide, forkX, forkShortening })
    }
    renderer.info.reset()
    if (d < shrine - 32 && quality !== 1) post.draw(renderer, scene, cam, f, canvas.width, canvas.height)
    else renderer.render(scene, cam)
    if (!manual) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    effects(f)
    draws++
  }
  await temple.ready
  return {
    draw,
    quality(v) {
      quality = v
      resize()
    },
    still(f) {
      resize()
      draw(f, true)
    },
    stats() {
      return {
        ...renderer.info.memory,
        draws,
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
        ratio: renderer.getPixelRatio(),
        width: canvas.width,
        height: canvas.height,
      }
    },
    dispose() {
      clear()
      watcher.disconnect()
      temple.dispose()
      surface.dispose()
      post.dispose()
      kit.traverse((m) => {
        m.geometry?.dispose()
        if (m.material && m.material !== surface.material) m.material.dispose()
      })
      renderer.dispose()
    },
  }
}
