import * as T from '../billiards/vendor/three.module.min.js'
import { makeBelt, lightRoom, shadow } from './belt.js'
import { createPets } from './pets.js'
import { pursuit, delivery } from './bosses.js'
import { approach, trail, rimInSeat, plateHeight, carriedHeight } from './motion.js'
import { lens } from './lens.js'
import { createPerson, secondServing } from './people.js'
import { createRoom } from './room.js'
import { createDish } from './food.js'
import { signals } from './highlights.js'
import { LENGTH, STEP, R, seats, track, mod, types, isPet, smooth, clamp } from './rules.js'

const lerp = T.MathUtils.lerp
function place(o, d, x, y = 0, forward = 0) {
  const p = track(d, x, forward)
  o.position.set(p.x, y, p.z)
  o.rotation.set(0, p.yaw, 0, 'YXZ')
}
function ripple() {
  // The second stroke appears exactly when the reach closes. This shape
  // change survives muted sound, reduced motion and low colour contrast.
  const g = new T.RingGeometry(0.079, 0.132, 32, 1, -0.82, 1.64)
  const m = new T.ShaderMaterial({
    uniforms: { pulse: { value: 1 }, closing: { value: 0 } },
    transparent: true,
    side: T.DoubleSide,
    toneMapped: false,
    depthWrite: false,
    depthTest: false,
    vertexShader:
      'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float pulse,closing;
        void main(){
          float r=length(v);
          float d=min(abs(r-.112),abs(r-.094)+.032*(1.-closing));
          float taper=1.-smoothstep(.036,.73*r,abs(v.y));
          // Darken the rim and keep a minimum opacity over well-lit hands.
          float line=1.-smoothstep(.0022,.0054,d);
          float halo=1.-smoothstep(.005,.012,d);
          float core=closing*(1.-smoothstep(.00085,.0029,d));
          vec3 red=mix(vec3(.065,.001,0.),vec3(1.64,.048,.004),line);
          gl_FragColor=vec4(mix(red,vec3(2.,.52,.046),core),(.87*halo+.13*line)*taper*(.76+.24*pulse));
          #include <colorspace_fragment>
        }`,
  })
  const mesh = new T.Mesh(g, m)
  mesh.renderOrder = 10
  return mesh
}

// A small manga-style glint at the *next* guest's rail, visually distinct
// from the red arcs at the plate. No indication of which button to press.
function glint() {
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: `varying vec2 v;
      void main(){
        v=position.xy;
        vec4 seat=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);
        float side=sign(modelMatrix[0][0]);
        float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 unit=min(vec2(1.),vec2(1./aspect,aspect));
        vec2 point=seat.xy/seat.w;
        // A guest beyond a bend may still be offscreen. Keep the rays
        // just inside the relevant rail, away from the foreground arcs.
        point.x=side*clamp(side*point.x,.45*unit.x,.81);
        point.y=clamp(point.y,.055,.235);
        point+=v*unit*vec2(modelMatrix[0][0],modelMatrix[1][1]);
        gl_Position=vec4(point,0.,1.);
      }`,
    fragmentShader: `varying vec2 v;
      float ray(vec2 p,vec2 a,vec2 b){
        float t=clamp(dot(p-a,b-a)/dot(b-a,b-a),0.,1.);
        return length(p-mix(a,b,t))-.042-.051*t;
      }
      void main(){
        float d=ray(v,vec2(-.47,-.22),vec2(-.47,.45));
        d=min(d,ray(v,vec2(-.2,-.25),vec2(.26,.63)));
        d=min(d,ray(v,vec2(.01,-.5),vec2(.61,-.18)));
        float aa=max(fwidth(d)*.76,.015);
        vec3 color=mix(vec3(1.8,.86,.115),vec3(.73,.068,.009),smoothstep(-aa,aa,d));
        gl_FragColor=vec4(color,1.-smoothstep(.055-aa,.055+aa,d));
        #include <colorspace_fragment>
      }`,
  })
  const mark = new T.Mesh(new T.PlaneGeometry(2, 2), m)
  mark.frustumCulled = false
  mark.renderOrder = 9
  return mark
}
export function makeScene(canvas, settings) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    // The final full-screen pass resolves edges once in linear light.
    // Avoid allocating an additional multisample colour and depth buffer.
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.01, 18)
  const lighting = lightRoom(scene, renderer)
  const belt = makeBelt(scene),
    render = lens(renderer)
  const speedLines = trail(scene),
    quiet = matchMedia('(prefers-reduced-motion:reduce)')
  const chef = createPerson(18)
  chef.root.position.set(-0.1, 0.09, -9.05)
  chef.root.rotation.y = Math.PI / 2
  chef.pose({ kind: '店員', far: true })
  scene.add(chef.root)
  const room = createRoom(track, LENGTH, seats)
  scene.add(room.root)
  const rig = new T.Group()
  scene.add(rig)
  rig.add(camera)
  const contact = shadow(0.27, 0.26),
    armShadow = shadow(0.28, 0.18, 0.61)
  scene.add(contact)
  const cast = Array.from({ length: 20 }, (_, i) => {
    const p = createPerson((i * 7 + 3) % 20)
    p.dark = armShadow.clone()
    p.dark.material = armShadow.material.clone()
    p.base = shadow(0.295, 0.49, 0.23)
    p.base.position.set(0.495, -0.0286, 0)
    p.root.add(p.dark, p.base)
    scene.add(p.root)
    return p
  })
  const pets = createPets()
  const bosses = pursuit(scene, pets, shadow)
  function addPet(pet) {
    pet.dark = shadow(0.158, 0.127, 0.49)
    pet.brace = shadow(0.14, 0.135, 0.54)
    pet.base = shadow(0.38, 0.33, 0.57)
    pet.root.add(pet.dark, pet.base, pet.brace)
    scene.add(pet.root)
    return pet
  }
  const kennels = { cat: [addPet(pets.cat)], dog: [addPet(pets.dog)] }
  function nextPet(move) {
    const pool = kennels[move]
    for (const pet of pool) if (!pet.root.visible) return pet
    // More than one cat can occupy the visible portion of the belt.
    const pet = addPet(pets[move].another())
    pool.push(pet)
    return pet
  }
  const heroes = [],
    obstacles = [],
    waves = [ripple(), ripple()],
    sparks = [glint(), glint()]
  scene.add(...waves, ...sparks)
  // Write depth for the plate, guests and belt before drawing the tables
  // and far wall behind them. Three normally sorts by shader/material
  // first, which shades much of the same area two or three times.
  room.root.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.renderOrder = 2
  })
  renderer.info.autoReset = false
  let hero,
    auto = 1.55,
    congested = 0,
    exportMode = null,
    w,
    h,
    camX = 0,
    camY = 0,
    frames = 0,
    total = 0,
    previousRun = null
  const gaze = new T.Vector3(),
    target = new T.Vector3(),
    bite = new T.Vector3()
  const procession = new T.Vector3()
  let processionTilt
  function resize() {
    w = exportMode ? 360 : canvas.clientWidth
    h = exportMode ? 640 : canvas.clientHeight
    const quality = { low: 0.85, medium: 1.25, high: 2.2, auto }[settings.quality] || 1
    const ratio =
      exportMode === 'poster'
        ? settings.quality === 'low'
          ? 2
          : 3
        : exportMode === 'movie'
          ? clamp(quality, 1.25, 2)
          : Math.min(devicePixelRatio, quality, Math.sqrt(2400000 / (w * h)))
    // setPixelRatio also resizes to the previous dimensions. Update both
    // in one go, skipping reallocations while clamped at the device DPR.
    if (
      renderer.getPixelRatio() !== ratio ||
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      renderer.setDrawingBufferSize(w, h, ratio)
    camera.aspect = w / h
    const wide = clamp((camera.aspect - 0.6) / 0.8)
    const rise = 0.352 + 0.042 * wide
    processionTilt = 0.119 - 0.019 * wide
    // Frame the nearest edge at 80% height across portrait, 4:3 and
    // landscape. Reserve room for the bounce and the near-miss zoom.
    const lens = Math.max(Math.tan((24 * Math.PI) / 180), 0.313 / camera.aspect)
    procession.set(0, rise, Math.max(0.716, R + rise / Math.tan(processionTilt + Math.atan(0.596 * lens))))
    camera.updateProjectionMatrix()
  }
  resize()
  function adapt(dt) {
    if (settings.quality !== 'auto' || dt <= 0) return
    total += Math.min(dt, 0.4)
    frames++
    if (frames === 90 || (total > 1.2 && frames >= 4)) {
      // At sustained frame times above 145 ms, avoid a series of costly
      // intermediate buffer allocations. The HUD remains at native size.
      const mean = total / frames
      // Allow one further step only after persistent pressure at the
      // normal floor. Keep HTML controls and indicators at full size.
      congested = mean > 0.078 ? Math.min(3, congested + 1) : mean < 0.035 ? 0 : congested
      const light = congested === 3
      const floor = light
        ? Math.min(0.72, Math.max(0.48, Math.sqrt(175000 / (w * h))))
        : Math.min(0.82, Math.max(0.56, Math.sqrt(270000 / (w * h))))
      const shift = mean > 0.065 ? -0.32 : mean > 0.035 ? -0.18 : mean < 0.018 ? 0.1 : 0
      const next = mean > 0.145 ? floor : clamp(auto + shift, floor, 1.9)
      if (auto !== next) {
        auto = next
        resize()
      }
      frames = total = 0
    }
  }
  const preview = { part: 0, angle: 0, elevation: 0, lift: 0, tilt: 0, rect: null }
  function select(index, rice = 0, plate = 0) {
    if (hero) hero.root.visible = false
    if (!heroes[index]) {
      const model = createDish(index)
      model.root.traverse((mesh) => {
        if (!mesh.isMesh) return
        mesh.receiveShadow = true
        mesh.castShadow = !mesh.isInstancedMesh
      })
      model.base = model.sushi.position.clone()
      model.yaw = model.root.rotation.y
      model.size = model.sushi.scale.clone()
      heroes[index] = model
      scene.add(model.root)
    }
    hero = heroes[index]
    hero.customize(rice, plate)
    hero.root.visible = true
  }
  function otherPlates(run, title, selection) {
    for (const pool of obstacles) if (pool) for (const model of pool) model.root.visible = false
    const list = title
      ? [
          { plate: true, d: 0.36, x: -0.116, fish: 4 },
          { plate: true, d: 0.71, x: 0.094, fish: 2 },
          { plate: true, d: 1.1, x: -0.09, fish: 1 },
          { plate: true, d: 1.52, x: 0.103, fish: 3 },
        ]
      : run.events
    for (const e of list) {
      if (!e.plate) continue
      const dz = e.d - run.distance
      if (dz < -0.4 || dz > 4.4) continue
      const pool = (obstacles[e.fish + (e.big ? 6 : 0)] ??= [])
      let item = pool.find((a) => !a.root.visible)
      if (!item) {
        item = createDish(e.fish, true)
        if (e.big) {
          for (const i of [-1, 0, 1]) {
            const piece = i === 0 ? item.sushi : createDish(i < 0 ? 0 : 3, true).sushi
            piece.scale.setScalar(0.69)
            piece.position.x = i * 0.039
            piece.rotation.y = i * 0.13
            if (i) item.root.add(piece)
          }
        }
        const shade = shadow(0.245, 0.245)
        shade.position.y = 0.0006
        item.root.add(shade)
        scene.add(item.root)
        pool.push(item)
      }
      item.root.visible = true
      const r = e.r || R
      item.root.scale.setScalar(r / R)
      const shove = e.hit ? smooth((run.distance - e.hitAt) / 0.15) : 0
      const drift = title || e.stalled ? 0 : clamp(dz, -0.5, 3) * 0.09
      const ox = e.x + Math.sign(e.x) * shove * Math.min(0.019, 0.236 - r - Math.abs(e.x))
      let od = e.d - drift + shove * 0.095 + (selection ? 0.29 : 0)
      if (e.hit) {
        // Deflect the lighter serving away from the player's plate as it
        // passes. Resolve the edge contact in the plane of the conveyor.
        const t = smooth((((run.ticks - e.hitTick) * STEP) / 0.34 - 0.31) / 0.38)
        const dx = ox - run.x
        const gap = Math.sqrt(Math.max(0, (r + R + 0.003) ** 2 - dx * dx))
        od = lerp(Math.max(od, run.distance + gap), Math.min(od, run.distance - gap), t)
      }
      place(item.root, od, ox)
      item.root.rotation.y += e.d * 0.94 + shove * 0.8
      item.root.rotation.z = shove * 0.04
    }
  }
  function economical() {
    return settings.quality === 'low' || (settings.quality === 'auto' && auto < 1.1)
  }
  function telegraph(run, time, title, priming) {
    const { current, next, red, glint, closing } = signals(run)
    const beat = quiet.matches ? 0 : Math.sin(14 * time)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const from = i ? '右' : '左'
      const wave = waves[i]
      wave.visible = !title && (red === from || red === '両側')
      if (wave.visible) {
        const ahead = clamp((current.d - run.distance) * 0.55, 0.046, 0.17)
        place(wave, run.distance + ahead, run.x, 0.037 + plateHeight(run))
        wave.rotation.x = 0.41 - Math.PI / 2
        wave.scale.set(side * ((closing ? 1 : 1.09) + 0.025 * beat), closing ? 1.12 : 0.95, 1)
        wave.material.uniforms.pulse.value = 0.95 + 0.05 * beat
        wave.material.uniforms.closing.value = closing ? 1 : 0
      }
      const spark = sparks[i]
      const incoming = !title && (glint === from || glint === '両側')
      spark.visible = incoming || priming
      if (spark.visible) {
        const d = next?.d ?? run.distance + 1
        const p = track(d, side * 0.241)
        spark.position.set(p.x, 0.158, p.z)
        // Compile on the first draw without placing any false signals
        // on captures or the cover renderer's first frame.
        const size = incoming ? 0.133 * (1 + 0.055 * beat) : 0
        spark.scale.set(side * size, size, 1)
      }
    }
  }
  function guests(run, time, title, carry, eat, end, priming) {
    for (const p of cast) p.root.visible = false
    for (const pet of kennels.cat) pet.root.visible = false
    for (const pet of kennels.dog) pet.root.visible = false
    let eater = null
    const dist = run.distance
    telegraph(run, time, title, priming)
    const heat = title || run.caught ? 0 : Math.min(1, 0.16 * run.laps + 0.03 * Math.min(4, run.laps))
    const since = (run.ticks - run.lapStart) * STEP
    const gasp = (run.ticks - run.perfectAt) * STEP
    for (const seat of seats) {
      const ahead = mod(seat.d - dist + 1, LENGTH) - 1
      if (ahead < -0.85 || ahead > 5.5) continue
      const e = run.events.find((a) => a.seat === seat && Math.abs(a.d - dist - ahead) < 0.01)
      if (!title && run.round?.boss && !run.classic && seat.index % 30 >= 16 && seat.index % 30 <= 21)
        continue
      const family =
        !e && run.events.find((a) => a.signal === seat && Math.abs(a.d - LENGTH / 30 - dist - ahead) < 0.01)
      if (!e && !family && run.laps < 4 && (seat.index * 7 + (seat.side > 0 ? 2 : 0)) % 11 >= 5 + run.laps)
        continue
      if (!title && !e && !family && room.spectate(seat, run, ahead)) continue
      const side = seat.side
      const caught = e && run.caught === e
      const sec = e ? run.eta(e) : 0
      if (!title && isPet(e)) {
        const pet = nextPet(e.move)
        pet.root.visible = true
        place(pet.root, seat.d, 0)
        pet.root.scale.x = side
        const paw = pet.paw.position
        pet.pose(run, e, time, carry, end, hero.root.position.y, ahead > 2.65)
        const onTable = paw.x > 0.275
        pet.dark.position.set(paw.x + 0.016, onTable ? -0.029 : 0.0006, paw.z)
        pet.dark.material.opacity = 0.55 * (1 - smooth((paw.y + (onTable ? 0.03 : 0)) / 0.19))
        pet.brace.position.set(pet.other.position.x + 0.016, -0.029, pet.other.position.z)
        pet.base.position.set(pet.body.position.x, -0.0285, pet.body.position.z)
        if (caught) eater = pet
        continue
      }
      const p = cast[((seat.index % 30) % 10) + (side > 0 ? 10 : 0)]
      const person = family ? 2 : (e?.person ?? (seat.index % 9 === 7 ? 2 : seat.index % 7 === 2 ? 3 : 0))
      p.root.visible = true
      place(p.root, seat.d, 0)
      p.root.scale.x = side
      // A reaching arm always gets detailed geometry in pose(). Spend
      // fewer triangles on people watching from adjacent seats on low.
      // At the initial wide shot the nearest faces can be outside the
      // frustum. Include the next row so their morph shader is ready.
      const detail = economical() ? (e?.warned || family ? 1.42 : 0.91) : 2.4
      const far = ahead > (priming ? 3.3 : detail)
      p.base.visible = ahead < 2.3
      // Freeze remote poses between sparse spectator updates, but never
      // skip a gesture that warns the player, even on the lowest quality.
      const beat = Math.floor(time * 5 + seat.index * 0.43)
      if (
        far &&
        p.last === seat &&
        p.far &&
        p.kind === person &&
        !e?.warned &&
        !family &&
        (!heat || ahead > 3.8 || p.beat === beat)
      )
        continue
      p.beat = beat
      p.kind = person
      p.last = seat
      p.far = far
      let reach = 0,
        grip = 0,
        look = 0,
        second = null
      if (p.extra) p.extra.visible = false
      target.set(0.19, 0.017, 0)
      if (e && !title) {
        const windup = approach(run, e, sec, target)
        look = windup.look
        reach = windup.reach
        grip = windup.grip
        if (person === 4 && !e.pair) {
          if (!p.extra) {
            p.extra = createDish(1, true).root
            p.root.add(p.extra)
          }
          second = secondServing(sec)
          p.extra.visible = true
          p.extra.position.set(second.x, second.y, second.z)
          p.extra.rotation.y = -0.53
        }
        if (caught) {
          eater = p
          rimInSeat(
            target,
            e,
            lerp(dist, e.d, carry),
            lerp(run.x * side, 0.4, carry) + R,
            hero.root.position.y + 0.017,
          )
          grip = 1 - smooth((end - 1.23) / 0.22)
          reach = 1 - smooth((end - 1.34) / 0.43)
          look = 1
        } else if (sec < 0 || run.caught) {
          reach *= 1 - smooth((Math.max(-sec, 0) + end) / 0.42)
          grip *= reach
        }
      }
      const signal = family && !title && !run.caught ? run.eta(family) : 0
      const pointing = smooth((2.24 - signal) / 0.35) * smooth((signal - 0.57) / 0.45)
      const spectator = title || run.caught ? 0 : 1 - Math.max(look, reach, pointing, second?.reach || 0)
      const wave = since - 0.095 * (seat.index % 7)
      const hooray = smooth(wave / 0.36) * smooth((2.17 - wave) / 0.86)
      const excited = run.laps >= 9 ? 0.52 + 0.48 * Math.sin(time * 5.5 + seat.index) : 0
      const rally =
        run.laps >= 2 && seat.index % 3 !== 0 && person !== 6
          ? spectator * heat * Math.max(hooray, excited)
          : 0
      const surprise = run.caught
        ? 0
        : Math.max(
            smooth(gasp / 0.095) * smooth((0.72 - gasp) / 0.45),
            e?.done ? smooth((run.ticks - e.cleared) / 10) * smooth(1 - (run.ticks - e.cleared) / 53) : 0,
          )
      const watch = Math.max(pointing, spectator * Math.max(heat, surprise))
      const bearing = Math.atan2(clamp(ahead, -0.84, 1.32), 0.72 - run.x * side)
      p.pose({
        target,
        reach,
        look,
        grip,
        time,
        eat: caught ? eat : 0,
        kind: person === 9 ? '宇宙人' : types[person],
        second,
        far,
        economical: economical() && !exportMode && !end,
        pointing,
        rally,
        surprise,
        watch,
        bearing,
      })
      p.dark.visible = reach > 0.22
      p.dark.position.set((target.x + 0.056) * reach + 0.4 * (1 - reach), 0.0004, target.z)
      p.dark.material.opacity = reach * 0.49 * (1 - smooth(target.y / 0.18))
    }
    return eater
  }
  function draw(run, time, dt, title = false, end = 0, selection = false) {
    if (!title) time = run.clock + end
    if (!exportMode && (w !== canvas.clientWidth || h !== canvas.clientHeight)) resize()
    const priming = previousRun === null
    if (previousRun !== run) {
      camX = camY = 0
      previousRun = run
    }
    const dist = run.distance
    const side = run.caught?.side || 1
    const petCatch = isPet(run.caught)
    const carry = smooth((end - 0.28) / 0.94),
      eat = petCatch ? 0 : smooth((end - 1.7) / 1.91)
    const prize = run.caught?.boss ? delivery(run, carry) : null
    const y = prize ? prize.y : carriedHeight(plateHeight(run), carry, petCatch)
    const x = prize ? prize.x : lerp(run.x, 0.4 * side, carry)
    const plateD = prize ? prize.d : dist + ((run.caught?.d ?? dist) - dist) * carry
    place(hero.root, plateD, x, y, prize?.forward)
    lighting(hero.root.position, settings.quality === 'high')
    hero.root.rotation.y += hero.yaw
    hero.root.rotation.z = run.caught ? 0 : -run.vx * 0.092
    hero.root.rotation.x = run.caught ? 0 : run.vy * 0.065 + Math.sin(run.bounce * 39) * run.bounce * 0.38
    if (selection) {
      const amount = quiet.matches ? 1 : 1 - Math.exp(-dt * 16)
      preview.lift = lerp(preview.lift, preview.part === 1 ? 0.039 : 0, amount)
      if (preview.lift < 0.00005) preview.lift = 0
      preview.tilt = lerp(preview.tilt, preview.part === 2 ? 1.04 : preview.part === 1 ? 0.31 : 0.48, amount)
      hero.root.rotation.y += preview.angle + (quiet.matches ? 0 : Math.sin(time * 0.6) * 0.28)
    } else if (title && !quiet.matches) hero.root.rotation.y += Math.sin(time * 0.53) * 0.14
    hero.compactRice(!exportMode && !title && economical())
    hero.separate(selection ? preview.lift : 0)
    hero.sushi.position.copy(hero.base)
    hero.sushi.position.x -= run.vx * 0.003 * (1 - carry)
    hero.sushi.scale.copy(hero.size)
    hero.sushi.visible = eat < 0.84
    place(contact, plateD, x, carry > 0.67 ? (prize ? 0.1255 : -0.029) : 0.0005, prize?.forward)
    contact.rotation.x = -Math.PI / 2
    contact.material.opacity = 0.93 - 0.52 * clamp(y / 0.15)
    speedLines(run, hero.root, !title && !run.caught && !quiet.matches)
    belt(dist)
    otherPlates(run, title, selection)
    const boss = bosses.draw(run, time, title, end, carry, eat, quiet.matches)
    const diner = guests(run, time, title, carry, eat, end, priming)
    const eater = prize ? bosses.rider : diner
    if (eater && eat > 0.2) {
      eater.tips.getWorldPosition(bite)
      hero.root.worldToLocal(bite)
      hero.sushi.position.lerp(bite, smooth((eat - 0.2) / 0.075))
      hero.sushi.position.y -= 0.015 * smooth((eat - 0.2) / 0.075)
      hero.sushi.scale.multiplyScalar(1 - smooth((eat - 0.66) / 0.18))
    }
    const follow = 1 - Math.exp(-dt * 13)
    camX = title || !run.ticks ? 0 : lerp(camX, x, follow)
    camY = title || !run.ticks ? 0 : lerp(camY, y, follow)
    const wide = clamp((camera.aspect - 0.6) / 0.8)
    const fov = Math.max(48, (2 * Math.atan(0.313 / camera.aspect) * 180) / Math.PI)
    // Frame the raised paw and keep the safe rail in view. Ease over
    // both taps in belt space, independent of the changing retry ETA.
    // Frame the visitor's eyes and antennae, even if the player is
    // escaping on the opposite rail. Blend both reveals on crowded laps.
    let pet = 0,
      pawSide = 0,
      visitor = 0,
      visitorSide = 0
    if (!title)
      for (const e of run.events) {
        if (!e.warned || e.boss || e.d < dist - 1.2 || (!isPet(e) && e.person !== 9)) continue
        if (isPet(e)) {
          const tap = (e.d + e.offset - dist) / run.v
          const amount = smooth((1.34 - tap) / 0.78) * smooth((tap + 0.67) / 0.54) * (1 - wide)
          if (amount) {
            pawSide = (pawSide * pet + e.side * amount) / (pet + amount)
            pet = Math.max(pet, amount)
          }
        } else {
          const until = run.eta(e)
          const amount = smooth((e.warning - until) / 0.75) * smooth((until + 0.52) / 0.64)
          if (amount) {
            visitorSide = (visitorSide * visitor + (e.pair ? 0 : e.side * amount)) / (visitor + amount)
            visitor = Math.max(visitor, amount)
          }
        }
      }
    const reveal = visitor * (1 - wide)
    const push = title ? 0.317 : 0.526 - 0.128 * wide + 0.318 * pet + 0.45 * reveal + 0.18 * wide * visitor
    const rise = title ? 0.185 : 0.253 - 0.052 * wide + 0.052 * pet + (0.12 - 0.05 * wide) * visitor
    const tilt = title ? 0.448 : 0.185 + 0.057 * wide - 0.048 * pet - (0.102 - 0.04 * wide) * visitor
    const orbit = title && !quiet.matches ? 0.025 * Math.sin(time * 0.33) : 0
    place(rig, dist, 0)
    const focus = !title && !quiet.matches && !end ? Math.sin((Math.PI * run.focus) / 0.26) : 0
    camera.fov = fov + (title ? 0 : Math.max(0, run.v - 0.85) * 5 - 2.8 * focus)
    camera.position.set(
      lerp(camX * 0.78, camX * 0.28 + pawSide * 0.027, pet) - visitorSide * 0.054 * reveal + orbit,
      rise + camY * 0.34,
      push,
    )
    const bend = Math.sin(track(dist + 0.68).yaw - track(dist).yaw)
    camera.rotation.set(
      -tilt,
      orbit / push + bend * 0.092 - visitorSide * (0.19 * reveal - 0.071 * wide * visitor),
      0,
      'YXZ',
    )
    // A continuous view of the passenger, the full warning and the plate.
    // Back up on landscape so the high reaches stay below the score strip.
    if (boss) {
      target.copy(procession)
      target.x = camX * 0.31
      target.y += camY * 0.24
      camera.position.lerp(target, boss)
      camera.rotation.x = lerp(camera.rotation.x, -processionTilt, boss)
      camera.rotation.y *= 1 - boss
    }
    if (eater) {
      const pan = smooth((end - 0.11) / 1.38)
      eater.mouth.getWorldPosition(gaze)
      rig.worldToLocal(gaze)
      const focus = new T.Vector3(x, y + 0.03, 0).lerp(gaze, 0.77 * smooth((end - 0.68) / 1.1))
      if (prize) {
        const zoom = smooth((end - 0.14) / 0.91)
        const photo = exportMode === 'poster'
        // The 4:5 result crop reserves the top for the logo and the
        // bottom third for the score. Leave room for the crown and bun.
        const frame = target.set(-0.089 * side, 0.42, photo ? 1.17 : 0.416 + 0.35 * wide - 0.235 * eat)
        focus.copy(rig.worldToLocal(hero.root.getWorldPosition(bite)))
        const portrait = run.caught.boss === 'sumo' ? 0.86 : 0.8
        focus.lerp(gaze, (photo ? portrait : 0.64 + 0.28 * eat) * zoom)
        camera.position.lerp(frame, pan)
      } else if (petCatch) {
        // An offset strike can land either side of a seat. Frame the two
        // subjects relative to the seat, even on a curve.
        const angle = smooth((end - 0.29) / 0.91)
        const point = (a, b, c) => rig.worldToLocal(eater.root.localToWorld(new T.Vector3(a, b, c)))
        focus
          .copy(rig.worldToLocal(hero.root.getWorldPosition(bite)))
          .lerp(point(0.435, 0.101, -0.025), angle)
        // Leave headroom for both ears and the logotype on a 4:5 card.
        camera.position.lerp(
          exportMode === 'poster' ? point(-0.248, 0.303, 0.779) : point(-0.028, 0.238, 0.52),
          pan,
        )
      } else {
        const wideShot = run.caught.person === 9 && exportMode === 'poster'
        if (wideShot) {
          focus.copy(gaze)
          focus.y += 0.017
          camera.position.lerp(new T.Vector3(-0.3 * side, 0.42, 0.64), pan)
        } else {
          focus.y += 0.04 * wide * pan
          camera.position.lerp(new T.Vector3(-(0.075 + 0.08 * wide) * side, 0.295, 0.47), pan)
        }
      }
      const desired = new T.Matrix4().lookAt(camera.position, focus, camera.up)
      camera.quaternion.slerp(new T.Quaternion().setFromRotationMatrix(desired), pan)
    }
    // Centre the dish in the actual free area between the controls.
    // A lens shift keeps the plate round in the side-by-side layout.
    if (selection && preview.rect) {
      const box = preview.rect
      const tilt = clamp(preview.tilt + preview.elevation, 0.16, 1.38)
      const targetY = 0.027 + 0.36 * preview.lift - 0.012 * smooth((tilt - 0.6) / 0.42)
      const radius = Math.min(
        Math.max(1, box.width) * 0.42,
        Math.max(1, box.height) / (1.23 + 1.05 * Math.sin(tilt) + 13 * preview.lift),
      )
      const distance = 0.345
      camera.fov = (2 * Math.atan((h * 0.085) / (2 * distance * radius)) * 180) / Math.PI
      camera.position.set(0, targetY + Math.sin(tilt) * distance, Math.cos(tilt) * distance)
      camera.rotation.set(-tilt, 0, 0)
      camera.setViewOffset(w, h, w / 2 - box.x - box.width / 2, h / 2 - box.y - box.height / 2, w, h)
    } else if (camera.view?.enabled) camera.clearViewOffset()
    camera.updateProjectionMatrix()
    const frustum = room.update(
      dist,
      time,
      camera,
      title ? null : run,
      economical(),
      quiet.matches,
      boss,
      priming,
    )
    // On high, an off-screen arm can still cast into the shadow pass.
    const clip = !priming && settings.quality !== 'high' && frustum
    for (const p of cast) if (p.root.visible) p.cull(clip)
    chef.root.visible = rig.position.z < -1
    renderer.info.reset()
    // Keep the same scene programs during adaptive scaling. Switching
    // between direct and linear HDR rendering triggers shader compilation.
    render(
      scene,
      camera,
      settings.quality === 'high' || (settings.quality === 'auto' && !economical()),
      end > 0 ? 0.22 : 1.15 * Math.max(visitor, boss),
      settings.quality === 'high',
    )
  }
  function exportFrame(mode = null) {
    exportMode = mode
    resize()
  }
  return {
    resize,
    economical,
    adapt,
    preview,
    select,
    draw,
    exportFrame,
    stats: () => ({ ...renderer.info.memory, ...renderer.info.render }),
  }
}
