import * as T from '../billiards/vendor/three.module.min.js'
import { polished, trimFleet } from './guardians.js'

const { sin } = Math
const colors = {
  hull: 0xeaf2ff,
  metal: 0x8696ac,
  shadow: 0x16223c,
  glass: 0x005494,
  red: 0xf41827,
  ember: 0xff6400,
  gold: 0xffb027,
  ice: 0x00ecff,
  white: 0xffffff,
  blue: 0x0048de,
  yellow: 0xffb700,
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

// Only for our Blender export: one identity mesh, packed float attributes, ushort indices.
async function fleet(index) {
  const response = await fetch(new URL('./ship' + index + '.glb', import.meta.url))
  if (!response.ok) throw Error('機体の読み込みに失敗しました')
  const data = await response.arrayBuffer(),
    length = new DataView(data).getUint32(12, true)
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, length)))
  function read(id, n) {
    const a = gltf.accessors[id],
      view = gltf.bufferViews[a.bufferView]
    const Type = n === 1 ? Uint16Array : Float32Array
    return new T.BufferAttribute(
      new Type(data, length + 28 + (view.byteOffset || 0) + (a.byteOffset || 0), a.count * n),
      n,
    )
  }
  const body = new T.Group()
  for (const p of gltf.meshes[0].primitives) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', read(p.attributes.POSITION, 3))
    g.setAttribute('normal', read(p.attributes.NORMAL, 3))
    g.setIndex(read(p.indices, 1))
    const name = gltf.materials[p.material].name,
      color = colors[name]
    const glow = name === 'ice' || name === 'white'
    mesh(
      body,
      g,
      polished(
        new T.MeshStandardMaterial({
          color,
          emissive: glow ? color : 0,
          side: T.DoubleSide,
          metalness: name === 'metal' ? 0.52 : 0.23,
          roughness: name === 'glass' ? 0.09 : 0.3,
        }),
        name === 'glass' ? 0.91 : name === 'shadow' ? 0.13 : 0.36,
      ),
    )
  }
  return body
}

function plume(parent, x, y, z, r, tint) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color(tint) }, clock: { value: 0 } },
    vertexShader:
      'varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v; uniform vec3 tint;uniform float clock;
    void main(){
      float d=abs(v.x-.5)*2., p=1.-v.y;
      d/= .66+.83*p;
      float ray=.9+.1*sin(d*72.+sin(p*13.-clock*.46));
      float a=exp(-3.3*d*d)*(1.-p)*ray;
      float plume=exp(-12.*d*d)*(.54-.54*p);
      float core=exp(-45.*d*d)*(1.-smoothstep(.1,.86,p));
      gl_FragColor=vec4(tint*a*(1.65+.25*sin(clock-p*23.))+vec3(core*.88+plume), smoothstep(.0,.06,p));
    }`,
  })
  const beam = mesh(parent, new T.PlaneGeometry(r * 4, r * 8).translate(0, -r * 4, 0), mat, x, y, z)
  beam.rotation.x = -0.5
  return beam
}

// Bubbles in the propeller wash. A single GPU pool is displaced along the
// two thrust axes, with radial diffusion increasing behind the impeller.
function wash(frame, origins) {
  const geometry = new T.BufferGeometry(),
    points = [],
    seeds = []
  for (const origin of origins)
    for (let i = 0; i < 135; i++) {
      points.push(...origin.toArray())
      seeds.push(i / 135, i * 2.39996, ((i * 57) % 97) / 97)
    }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seeds, 3))
  const mat = new T.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 seed;
    uniform float seconds; varying float opacity;
    void main(){
      float f=fract(seed.x+seconds*(1.4+seed.z*.57));
      float a=seed.y+f*3.;
      vec3 p=position+vec3(sign(position.x)*f*.42+sin(a)*(.035+f*.54)*seed.z,-f*(.91+seed.z*.21),.17+f*1.18+cos(a)*.35*f);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=(1.1+4.6*seed.z)*(1.+f)*3.25/gl_Position.w;
      opacity=smoothstep(0.,.1,f)*(1.-f);
    }`,
    fragmentShader: `varying float opacity;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=length(p);
      vec3 t=vec3(.51,.86,1.)*(.23+.7*exp(-95.*(r-.73)*(r-.73)))+vec3(exp(-10.*dot(p+.29,p+.29)));
      gl_FragColor=vec4(t,opacity*(1.-smoothstep(.72,1.,r)));
    }`,
  })
  const particles = new T.Points(geometry, mat)
  particles.frustumCulled = false
  frame.add(particles)
  return (t) => (mat.uniforms.seconds.value = t)
}

function headlights(frame, tilt) {
  const lamps = []
  for (const s of [-1, 1]) {
    const origin = new T.Vector3(s * 0.68, 0.38, 0.19).applyEuler(tilt)
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `varying vec2 v;void main(){
        v=uv;
        vec3 p=position;
        p.x*=.14+.86*v.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `varying vec2 v;
        void main(){
          float d=abs(v.x-.5)*2.;
          float f=exp(-3.8*d*d)*(1.-smoothstep(.0,1.,v.y));
          gl_FragColor=vec4(1.,.91,.59,f*(.77-.54*v.y));
        }`,
    })
    const cone = mesh(
      frame,
      new T.PlaneGeometry(1.54, 2.8).translate(0, 1.4, 0),
      material,
      ...origin.toArray(),
    )
    cone.rotation.order = 'ZXY'
    cone.rotation.x = -0.6
    lamps.push([s, cone])
  }
  return (t) => {
    for (const [s, lamp] of lamps) lamp.rotation.z = -s * (1.01 + 0.13 * sin(t * 1.64 + s))
  }
}

export async function vehicle(course) {
  const frame = new T.Group(),
    body = await fleet(course)
  frame.add(body)
  body.rotation.x = [0.42, 0.44, 0.69, 0.31][course]
  const jets = [
    [[0.49, -0.05, 1.24, 0.3]],
    [[0.64, -0.05, 1.24, 0.3]],
    [
      [0.57, 0, 1.88, 0.25],
      [0, 0, 2, 0.41],
    ],
    [[1.05, -0.13, 1.11, 0.43]],
  ][course]
  const rotate = trimFleet(body, course, jets)
  const flames = [],
    origins = []
  for (const [x, y, z, r] of jets) {
    for (const sign of x ? [-1, 1] : [1]) {
      const p = new T.Vector3(sign * x, y, z + 0.025).applyEuler(body.rotation)
      origins.push(p)
      const jet = plume(frame, p.x, p.y, p.z, r, course === 1 ? 0xff7400 : 0x00caff)
      jet.rotation.order = 'ZXY'
      jet.rotation.z = sign * (x ? (course === 3 ? 0.36 : course === 2 ? 0.14 : 0.25) : 0)
      if (course === 3) jet.scale.x = 0.72
      flames.push(jet)
    }
  }
  frame.scale.setScalar(1 / [4.54, 3.68, 1.64, 2.98][course])
  const spray = course === 3 ? wash(frame, origins) : null
  const lamps = course === 3 ? headlights(frame, body.rotation) : null
  const root = new T.Group()
  root.add(frame)
  root.userData.update = (t, u) => {
    rotate(t)
    spray?.(t)
    lamps?.(t)
    for (const flame of flames) {
      flame.material.uniforms.clock.value = t * 28
      flame.scale.y = 0.92 + 0.1 * sin(t * 51) + u * 0.17
    }
    frame.rotation.z = 0.043 * sin(t * 1.8)
    frame.rotation.y = 0.05 * sin(t * 1.53)
  }
  return root
}

export { enemy } from './encounters.js'
