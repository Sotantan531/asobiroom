// One renderer and one canvas for the adventure and museum. In the museum
// load only the selected model, stop the animation when the tab is hidden,
// and return the context to its stage before the next game can start.
import * as T from './vendor/three.module.min.js'
import { enemy } from './models.js'
import { whale } from './whale.js'
import { souvenir } from './souvenirs.js'

const tau = Math.PI * 2
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
function compass() {
  const group = new T.Group()
  const wash = new T.Mesh(
    new T.PlaneGeometry(12, 8),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec2 st; void main(){st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 st;void main(){float v=exp(-0.34*dot(st,st));gl_FragColor=vec4(mix(vec3(.017,.036,.128),vec3(.045,.245,.485),v),1.);}',
    }),
  )
  wash.position.z = -3
  group.add(wash)
  const lines = [],
    ink = [],
    light = new T.Color(0x57beec),
    dark = new T.Color(0x2377af)
  const stroke = (a, b, r, s, color) => {
    lines.push(Math.sin(a) * r, Math.cos(a) * r, -1.7, Math.sin(b) * s, Math.cos(b) * s, -1.7)
    ink.push(...color.toArray(), ...color.toArray())
  }
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144,
      b = ((i + 1) * tau) / 144
    stroke(a, b, 0.825, 0.825, dark)
    stroke(a, b, 0.904, 0.904, dark)
    const major = i % 12 === 0
    stroke(a, a, major ? 0.83 : 0.866, 0.904, major ? light : dark)
    if (major) stroke(a, a, 0.974, 1.084, light)
    if (i % 36 === 0) {
      stroke(a - 0.064, a, 0.972, 1.083, light)
      stroke(a + 0.064, a, 0.972, 1.083, light)
    }
  }
  const ring = new T.BufferGeometry()
  ring.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
  ring.setAttribute('color', new T.Float32BufferAttribute(ink, 3))
  group.add(new T.LineSegments(ring, new T.LineBasicMaterial({ vertexColors: true })))
  return group
}
export function turntable(host, controls, { canvas, renderer, resize, remove }, calm) {
  const original = canvas.parentElement,
    after = canvas.nextSibling
  const stage = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 20)
  const key = new T.DirectionalLight(0xffedcf, 2.4),
    rim = new T.DirectionalLight(0x76e9ff, 3)
  key.position.set(-4, 5, 4)
  rim.position.set(5, 2, -4)
  const base = compass(),
    pitch = new T.Group(),
    swivel = new T.Group(),
    mount = new T.Group()
  stage.add(base, key, rim, new T.HemisphereLight(0xfffcfc, 0xd2dafa, 2.12), pitch)
  pitch.add(swivel)
  swivel.add(mount)
  const gl = renderer.getContext()
  const events = new AbortController()
  const on = (node, type, action) => node.addEventListener(type, action, { signal: events.signal })
  let piece,
    artifact,
    play = !calm,
    face = 0,
    tilt = 0.034,
    yaw = 0,
    t = 0.48,
    drag = null
  let requested = 0,
    last = 0,
    fence,
    dirty = true,
    done = false
  const active = () => !done && !document.hidden
  function refresh() {
    dirty = true
    if (active() && !requested) requested = requestAnimationFrame(render)
  }
  function render(now) {
    requested = 0
    if (!active() || !piece) return
    if (fence) {
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        requested = requestAnimationFrame(render)
        return
      }
      gl.deleteSync(fence)
      fence = null
    }
    if (dirty || now - last >= 32) {
      const dt = last ? clamp((now - last) / 1000, 0, 0.12) : 0
      if (play && !drag) t += dt
      last = now
      dirty = false
      tilt = clamp(tilt, -1.18, 1.18)
      pitch.rotation.x = tilt
      swivel.rotation.y = yaw
      base.rotation.z = -0.081 * yaw
      if (artifact) piece.userData.update(t, calm)
      else piece.userData.update(t, 0, 'intro', face, calm)
      renderer.clear()
      renderer.render(stage, camera)
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    }
    if (play && !drag) requested = requestAnimationFrame(render)
  }
  function fit() {
    if (done) return
    resize()
    const aspect = Math.max(1, canvas.clientWidth) / Math.max(1, canvas.clientHeight)
    camera.aspect = aspect
    camera.position.z = 3.11 / Math.min(1, aspect)
    camera.updateProjectionMatrix()
    refresh()
  }
  function settings() {
    const b = controls.querySelector('[data-rotate="pose"]')
    b.hidden = artifact
    b.setAttribute('aria-pressed', String(!!face))
    const run = controls.querySelector('[data-rotate="animate"]')
    run.hidden = calm
    run.textContent = play ? '静止' : '動かす'
  }
  function reset() {
    yaw = -0.2
    tilt = 0.08
    face = 0
    t = 0.48
    settings()
    refresh()
  }
  function choose({ course, index, token, star }) {
    artifact = token != null
    const next = artifact ? souvenir(token) : star ? whale() : enemy(course, index)
    remove(piece)
    piece = next
    mount.add(piece)
    // Compute centre from the model in its own frame, before rotation.
    yaw = 0
    tilt = 0
    pitch.rotation.set(0, 0, 0)
    swivel.rotation.set(0, 0, 0)
    mount.position.set(0, 0, 0)
    mount.scale.setScalar(1)
    if (artifact) piece.userData.update(0.48, calm)
    else piece.userData.update(0.48, 0, 'intro', 0, calm)
    stage.updateMatrixWorld(true)
    const box = new T.Box3().setFromObject(piece, true)
    const size = box.getSize(new T.Vector3())
    const scale = 1.15 / Math.max(size.x, size.y, size.z * 0.98)
    mount.scale.setScalar(scale)
    mount.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
    reset()
  }
  on(host, 'pointerdown', (e) => {
    if (drag || e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    host.setPointerCapture(e.pointerId)
    host.focus({ preventScroll: true })
  })
  on(host, 'pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    yaw += (e.clientX - drag.x) * 0.015
    tilt += (e.clientY - drag.y) * 0.01
    drag.x = e.clientX
    drag.y = e.clientY
    refresh()
  })
  for (const type of ['pointerup', 'lostpointercapture', 'pointercancel'])
    on(host, type, (e) => {
      if (drag?.id === e.pointerId) {
        drag = null
        refresh()
      }
    })
  on(host, 'keydown', (e) => {
    if (e.key === 'ArrowRight') yaw += 0.22
    else if (e.key === 'ArrowLeft') yaw -= 0.22
    else if (e.key === 'ArrowUp') tilt -= 0.16
    else if (e.key === 'ArrowDown') tilt += 0.16
    else if (e.key === 'Home') reset()
    else return
    e.preventDefault()
    refresh()
  })
  on(controls, 'click', (e) => {
    switch (e.target.closest('button')?.dataset.rotate) {
      case 'left':
        yaw -= tau / 12
        break
      case 'right':
        yaw += tau / 12
        break
      case 'front':
        reset()
        yaw = 0
        tilt = 0
        break
      case 'animate':
        if (!calm) play = !play
        break
      case 'pose':
        face = 1 - face
        break
      default:
        return
    }
    settings()
    refresh()
  })
  on(document, 'visibilitychange', () => {
    drag = null
    last = 0
    cancelAnimationFrame(requested)
    requested = 0
    refresh()
  })
  host.append(canvas)
  const observe = new ResizeObserver(fit)
  observe.observe(host)
  fit()
  return {
    choose,
    dispose() {
      if (done) return
      done = true
      observe.disconnect()
      events.abort()
      cancelAnimationFrame(requested)
      if (fence) gl.deleteSync(fence)
      remove(stage)
      renderer.renderLists.dispose()
      renderer.clear()
      original.insertBefore(canvas, after)
      resize()
    },
  }
}
