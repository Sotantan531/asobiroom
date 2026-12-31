import * as T from '../billiards/vendor/three.module.min.js'
import { startCue, mouth, smooth } from './ride.mjs'
import { station } from './course.js'
import { seed } from './surface.js'

const { sin, cos, PI } = Math
// A link is round stock bent around two pins with straight sides in between.
const count = 10,
  radius = 0.021,
  pitch = 0.195
function link() {
  const path = []
  for (const sign of [1, -1]) {
    for (let j = 0; j <= 10; j++) {
      const a = PI * (j / 10 - 0.5)
      path.push(new T.Vector3(sign * (pitch / 2 + radius - 0.056 + 0.056 * cos(a)), sign * 0.056 * sin(a), 0))
    }
  }
  return new T.TubeGeometry(new T.CatmullRomCurve3(path, true), 40, radius, 9, true)
}

function steel() {
  return new T.ShaderMaterial({
    vertexShader: `
    varying vec3 normalEye,eye;
    void main(){
      vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.);
      normalEye = normalMatrix * mat3(instanceMatrix) * normal;
      eye = -p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
    fragmentShader: `
    varying vec3 normalEye,eye;
    void main(){
      vec3 n=normalize(normalEye), v=normalize(eye), r=reflect(-v,n);
      float band=pow(max(0.,1.-abs(r.y-.51)),8.);
      float rim=pow(1.-max(0.,dot(n,v)),3.);
      float gleam=pow(max(0.,abs(r.x)-.36*abs(r.y-.09)),8.);
      vec3 c=vec3(.084,.066,.051)+vec3(.17,.15,.135)*max(0.,n.y)
         +vec3(.78,.8,.82)*(band+.32*rim)+vec3(1.,.56,.18)*gleam*.97;
      gl_FragColor=vec4(c,1.);
    }`,
  })
}

// Work down each chain from the fixed eye plate, keeping the pin-to-pin
// spacing constant. The pulse travels from the lock back to the post.
// Angle and position are sampled directly so a paused frame cannot drift.
export function linksAt(time, emit) {
  const t = Math.max(0, time)
  for (const side of [-1, 1]) {
    let x = side * 1.94,
      y = 1.41
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count
      const k = Math.max(0, t - (1 - u) * 0.088)
      const loose =
        1.58 - 1.16 * Math.exp(-1.62 * k) * cos(4.55 * k) + 0.14 * sin(10 * k - u * 3) * Math.exp(-2 * k)
      const sag = 0.52 * (1 - u)
      const slope = sag + (loose - sag) * smooth(k / 0.34)
      const dx = -side * pitch * cos(slope),
        dy = -pitch * sin(slope)
      emit(
        x + 0.5 * dx,
        y + 0.5 * dy,
        side * slope,
        (i % 2 ? -0.77 : 0.8) + side * 0.54 * sin(12 * k) * Math.exp(-3 * k),
      )
      x += dx
      y += dy
    }
  }
  if (time < 0) emit(0, 0.914, 0, 0.8)
}

// Hot filings and chips from the sheared centre lock, thrown from the
// actual join. They pass behind the remaining links and fall onto the ties.
function filings(group) {
  const geom = new T.BufferGeometry(),
    rand = seed(194)
  const velocity = []
  for (let i = 0; i < 59; i++) {
    const a = rand() * PI * 2,
      speed = 1.3 + rand() * 4.9
    velocity.push(cos(a) * speed, sin(a) * speed * 0.78 + 0.84, rand() * 2 - 1)
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(velocity, 3))
  const uniforms = { t: { value: 0 }, px: { value: 1 } }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float t,px;
    varying float alpha;
    void main(){
      vec3 p=position*t;
      p.y-=4.9*t*t;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      alpha=1.-smoothstep(.05,.24+.047*abs(position.x),t);
      gl_PointSize=clamp(px*(.029*alpha+.16*exp(-54.*t))/max(1.,-eye.z),1.3,84.);
    }`,
    fragmentShader: `varying float alpha;
    void main(){
      float core=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(1.,.31+.56*core,.06+.41*core,alpha*core);
    }`,
  })
  const sparks = new T.Points(geom, material)
  sparks.position.y = 0.914
  sparks.frustumCulled = false
  group.add(sparks)
  return (t, h, steady) => {
    sparks.visible = !steady && t >= 0 && t < 0.56
    uniforms.t.value = t
    uniforms.px.value = h
  }
}

export function barrier(scene) {
  const gate = new T.Group(),
    base = station(mouth)
  gate.position.copy(base.at(0, 0, -1.17))
  gate.name = 'start-barrier'
  const chain = new T.InstancedMesh(link(), steel(), count * 2 + 1)
  chain.frustumCulled = false
  chain.instanceMatrix.setUsage(T.DynamicDrawUsage)
  gate.add(chain)
  scene.add(gate)
  const pose = new T.Object3D(),
    burst = filings(gate)
  let last
  const update = (f, height) => {
    gate.visible = f.phase === 'HOME' || (f.phase === 'INTRO' && f.d < mouth - 0.77)
    if (!gate.visible) return
    const t = f.phase === 'INTRO' ? f.age - startCue.snap : -1
    burst(t, height, f.reduced || f.comfort)
    if (t < 0 && last < 0) return
    last = t
    let n = 0
    linksAt(t, (x, y, yaw, roll) => {
      pose.position.set(x, y, 0)
      pose.rotation.set(roll, 0, yaw, 'ZXY')
      pose.updateMatrix()
      chain.setMatrixAt(n++, pose.matrix)
    })
    chain.count = n
    chain.instanceMatrix.needsUpdate = true
  }
  return {
    update,
    dispose() {
      chain.dispose()
    },
  }
}
