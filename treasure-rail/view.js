import * as T from '../billiards/vendor/three.module.min.js'
import { lens, forest, shrine, mine, station, routeFrame, forkX, forkShortening } from './course.js'
import {
  gate,
  legs,
  mouth,
  panelTime,
  pose,
  shaftLight,
  smooth,
  riverRail,
  tuning,
  waterDepth,
} from './ride.mjs'
import { trackKit } from './track.js'
import { basins } from './basin.js'
import { chasms } from './chasm.js'
import { submerged } from './underwater.js'
import { createWorld } from './world.js'
import { barrier } from './barrier.js'
import { lakeBreak } from './lake.js'
import { parcels } from './parcels.js'
import { surfaces } from './surface.js'
import { createTemple } from './temple.js'
import { particles, streaks, effects, skyDome } from './atmosphere.js'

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
  const kit = new T.Group(),
    land = new T.Group()
  const riverbed = submerged(surface.material)
  kit.add(land, riverbed)
  const route = trackKit(surface.material),
    shore = basins(kit, surface.material),
    ravine = chasms(kit, surface.material),
    scenery = createWorld(land, surface.material),
    chain = barrier(kit),
    fracture = lakeBreak(kit, surface.uniforms),
    gifts = parcels(surface.uniforms),
    smoke = particles(kit),
    post = streaks()
  const { uniforms } = surface
  uniforms.platform.value.copy(station(mouth).origin)

  scene.add(kit, temple.group)
  skyDome(kit, uniforms)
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
    gifts.resize()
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
    const visual = position(f, manual || force)
    renderer.info.reset()
    const filtered = d < riverRail.wall + 0.9 && quality !== 1
    if (filtered) post.draw(renderer, scene, cam, visual, canvas.width, canvas.height)
    else renderer.render(scene, cam)
    gifts.draw(renderer, f)
    if (!manual) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    effects(visual === f ? f : { ...f, boost: visual.boost }, filtered)
    draws++
  }
  function position(f, snap) {
    // Let the first slivers reveal the gallery beneath the lake before
    // the camera falls through it. Keep game time and the sound cue intact.
    if (f.breakIce && f.age > tuning.plunge - 0.084) {
      f = {
        ...f,
        phase: 'RESCUE',
        cliff: false,
        age: 0,
        fractureTime: f.age - tuning.plunge,
        d: riverRail.start,
      }
    }
    const { d, time } = f
    routeFrame(f.routes, f.triple)
    camera(f, snap)
    const grove = smooth((d - forest + 23) / 26)
    const daylight = grove
    const rescue = f.phase === 'RESCUE'
    const templeRun =
      f.stage === 4 || rescue || (f.stage === 3 && (f.phase === 'CORRECT' || f.phase === 'TRANSITION'))
    f.immersion = rescue ? waterDepth(d) : 0
    const golden = templeRun ? smooth((d - riverRail.hit) / 12) : 0
    sky
      .set(0x160b11)
      .lerp(new T.Color(0x56241b), smooth((d - mine + 40) / 46))
      .lerp(new T.Color(f.ice && !templeRun ? 0xb5eaff : 0xc1efe8), daylight)
      .lerp(new T.Color(f.ice ? 0xaccfea : 0x08618a), f.immersion)
      .lerp(new T.Color(f.ice ? 0xb3e2ff : 0xe2a461), golden)
    sky.convertLinearToSRGB()
    uniforms.haze.value.set(sky.r, sky.g, sky.b)
    uniforms.air.value = daylight
    uniforms.woodland.value = templeRun ? 0 : grove
    uniforms.ice.value = f.ice && !templeRun ? grove : 0
    uniforms.castle.value = f.ice && templeRun ? 1 : 0
    const cavern = f.cliff && f.stage < 2 ? smooth(f.age / 0.68) : 0
    uniforms.range.value = 43 + 9 * daylight + 26 * cavern
    uniforms.shaft.value = d < 0 ? shaftLight(d) : 0
    uniforms.mine.value = smooth(d / 18) * (1 - grove) * (1 - cavern)
    // Aim the shadow down the length of track still visible from the
    // current sleeper. At the bottom of the ramp the tangent alone
    // points beneath the oncoming rails.
    const lamp =
      d < 0
        ? station(d + 14)
            .origin.sub(station(d).origin)
            .normalize()
        : null
    uniforms.slope.value.set(lamp ? -lamp.z : 1, lamp ? -lamp.y : 0)
    uniforms.immersion.value = f.immersion
    uniforms.clock.value = time
    riverbed.visible = rescue && d < shrine + 5
    if (riverbed.visible) {
      const start = station(riverRail.arcEnd)
      riverbed.position.copy(start.origin)
      riverbed.quaternion.copy(start.q)
      riverbed.update(f)
    }
    land.visible = !templeRun
    if (land.visible) scenery(f, 43 + 9 * daylight)
    shore(f)
    fracture(f)
    if (cavern) uniforms.gorge.value = cavern * 0.69
    ravine(f)
    route(kit, f)
    chain.update(f, canvas.height)
    smoke(f, canvas.height)
    temple.group.visible = templeRun && d >= (f.ice ? riverRail.start : riverRail.hit)
    if (temple.group.visible) {
      const forkSide = f.routes[4] || 0
      const entry = station(legs[4].fork)
      // Keep the 8 m hall bays aligned across the shortened straight.
      const skip = f.skippedDistance || 0
      const offset =
        f.stage === 4 && f.phase === 'ANSWER_LOCKED'
          ? (skip - 8 * Math.round(skip / 8)) * (1 - smooth(f.age / panelTime(f.side)))
          : 0
      temple.group.position.copy(entry.at(0, 0, gate - legs[4].fork + offset))
      temple.group.quaternion.copy(entry.q)
      temple.update({ ...f, s: d - gate - offset, forkSide, forkX, forkShortening })
    }
    return f
  }
  await temple.ready
  // The break crosses from the water effect to the antialiased canvas.
  // Drivers can defer shader work until the first draw on each target.
  // Warm both at tiny resolution under the loading screen, before the
  // clock starts. This never runs a game step, UI, audio or haptics.
  const age = tuning.rockHit + 0.27
  const splash = { phase: 'RESCUE', stage: 3, age, time: 0, routes: [], ...pose(3, 'RESCUE', age) }
  renderer.setSize(4, 4, false)
  cam.aspect = Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight)
  position(splash, true)
  post.draw(renderer, scene, cam, splash, canvas.width, canvas.height)
  renderer.render(scene, cam)
  renderer.clear()
  resize()
  const watcher = new ResizeObserver(resize)
  watcher.observe(canvas)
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
      gifts.dispose()
      chain.dispose()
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
