import * as T from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { smooth, tuning } from './ride.mjs'

const { cos, sin, PI } = Math

// The smaller fragments lead the camera by a few metres. Both the
// fragments and the rider are in free fall after leaving the rim.
export function flights(pit, rand) {
  const chips = [],
    droplets = []
  // Start with the speed at the lip, after any braking. Using cruise
  // speed sends all the fragments far ahead of the airborne camera.
  const speed = pit.speed
  for (let i = 0; i < 48; i++) {
    const side = i % 2 ? -1 : 1
    const large = i % 7 === 0
    chips.push({
      delay: pit.launch - 0.205 + rand() * 0.16,
      x: side * (0.88 + 1.24 * rand()),
      y: -0.29 - 0.6 * rand(),
      z: pit.lip + rand() * 0.61,
      vx: side * (rand() * 1.6 - 0.24),
      vy: -1.55 + rand() * 2.35,
      vz: speed - 1.62 + rand() * 4.2,
      r: large ? 0.13 + rand() * 0.088 : 0.023 + rand() ** 2 * 0.095,
      twist: rand() * 12 - 6,
      phase: rand() * PI * 2,
    })
  }
  for (let i = 0; i < (pit.ice ? 68 : 215); i++) {
    // The first wave launches from the front of the impact. Jets thrown
    // out to the sides are taller. Small beads fall back before the title.
    const a = (rand() - 0.5) * PI * 0.91
    const k = rand(),
      side = Math.abs(sin(a))
    const speed = 3.3 + rand() * 4
    const delay = rand() * 0.125
    droplets.push({
      delay: pit.contact + delay,
      x: sin(a) * (0.59 + rand() * 0.64),
      y: pit.floor - 0.04,
      z: pit.landing + 0.83 + cos(a) * 0.76 + delay * 11,
      vx: sin(a) * speed,
      vy: 1.02 + rand() * (2.7 + side * 2.74),
      vz: 2.64 + cos(a) * speed,
      r: (0.012 + k ** 3 * 0.079) * (pit.ice ? 0.44 : 1),
      twist: 1.07 + rand() * 2.1,
      phase: rand(),
    })
  }
  return { chips, droplets }
}

// Reuse one instanced mesh through the whole fall. During the impact the
// cooled rock faces give way to glowing beads stretched along their paths.
export function spray(pit, rand) {
  const { chips, droplets } = flights(pit, rand)
  const mat = new T.ShaderMaterial({
    uniforms: { heat: { value: 0 }, age: { value: 0 }, bank: { value: pit.ice ? 2 : pit.river ? 1 : 0 } },
    vertexShader: `
      varying vec3 N;
      varying float spec;
      uniform float heat;
      void main(){
        mat3 m=mat3(instanceMatrix);
        vec3 p=position;
        if(heat>0.) {
          p.xz*=1.+.43*p.y;
          p.x+=.18*p.y*p.y;
        }else{
          p*=.91+.134*cos(p.y*11.+p.z*7.)-.12*sin(p.x*12.+p.y*9.);
        }
        N=normalize(m*normal);
        spec=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 N;
      varying float spec;
      uniform float age,heat,bank;
      void main(){
        vec3 n=normalize(N);
        if(heat==0.)n=normalize(n+.22*sin(14.*n+spec*3.));
        float glow=clamp(.45-.58*n.y+.35*n.z,0.,1.);
        vec3 c=vec3(.115,.081,.094)+glow*glow*vec3(.61,.154,.012)+.038*spec;
        if(bank>0.){
           float sun=.45+.45*dot(n,normalize(vec3(.42,.71,.54)));
           c=mix(vec3(.061,.084,.051),vec3(.45,.48,.31),sun*sun);
           if(bank==2.)c=mix(vec3(.065,.39,.72),vec3(.95,1.,1.),sun+.17*spec);
           if(heat>0.)c=mix(vec3(.30,.70,.94),vec3(1.),sun+.22);
        }else if(heat>0.){
           float hot=clamp(.51+glow*.56+.22*spec-.49*age,0.,1.);
           c=mix(vec3(.45,.025,.003),vec3(1.58,.38,.013),smoothstep(.08,.55,hot));
           c=mix(c,vec3(1.81,1.32,.68),smoothstep(.48,1.,hot));
        }
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mat, droplets.length)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name = 'basalt-and-spatter'
  mesh.frustumCulled = false
  const temp = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    velocity = new T.Vector3()
  mesh.update = (age) => {
    const hot = age >= pit.contact
    mat.uniforms.heat.value = hot ? 1 : 0
    mat.uniforms.age.value = age - pit.contact
    let j = 0
    for (const p of hot ? droplets : chips) {
      const t = age - p.delay
      if (t < 0) continue
      const gravity = !hot && pit.river ? pit.gravity : tuning.gravity
      const y = p.y + t * (p.vy - 0.5 * gravity * t)
      if (y < pit.floor - p.r) continue
      temp.position.set(p.x + p.vx * t, y, -p.z - p.vz * t)
      if (hot) {
        velocity.set(p.vx, p.vy - t * tuning.gravity, -p.vz)
        temp.quaternion.setFromUnitVectors(up, velocity.normalize())
        temp.scale.set(p.r, p.r * (p.twist + 0.26 * sin(p.phase + 7 * t)), p.r)
      } else {
        temp.rotation.set(p.twist * t, p.phase + t * 3.6, t * (p.twist + 4))
        temp.scale.set(p.r, p.r * 0.69, p.r * 1.31)
      }
      temp.updateMatrix()
      mesh.setMatrixAt(j++, temp.matrix)
    }
    mesh.visible = j > 0
    mesh.count = j
    mesh.instanceMatrix.needsUpdate = true
  }
  return mesh
}

// The forward semicircle is carried downstream by the initial impact.
// Its torn, uneven crest folds back into the same animated pool surface.
function splash(pit, material, rand) {
  const strips = 216
  const b = new Batch(),
    jets = []
  const bands = [
    [-0.55, -0.21],
    [-0.25, 0.26],
    [0, 1],
    [0.09, 0.91],
    [0.23, 0.27],
    [0.49, -0.19],
  ]
  for (let i = 0; i <= strips; i++) {
    const a = PI * (i / strips - 0.5) * 1.24,
      x = sin(a),
      z = cos(a)
    const lobe =
      0.52 +
      0.22 * sin(12 * a + 0.54) +
      0.17 * cos(23 * a) +
      0.41 * cos(18 * a + 0.5) ** 6 +
      0.15 * sin(44 * a)
    jets.push({ x, z, height: (0.43 + Math.abs(x) * 0.87) * lobe, drift: rand() * 0.04 + 0.09 * cos(12 * a) })
    for (let j = 0; j < bands.length; j++) {
      const k = b.vertex(new T.Vector3(x, j * 0.1, -z), 0, 0, 15, 1 + Math.max(0, bands[j][1]))
      if (j && i) b.quad(k - bands.length - 1, k - bands.length, k, k - 1)
    }
  }
  const mesh = b.build(material)
  mesh.name = 'magma-crown'
  mesh.frustumCulled = false
  const { position, uv } = mesh.geometry.attributes
  position.setUsage(T.DynamicDrawUsage)
  uv.setUsage(T.DynamicDrawUsage)
  mesh.update = (t) => {
    mesh.visible = t > 0 && t < 0.83
    if (!mesh.visible) return
    const span = smooth(t / 0.18) * (1 - smooth((t - 0.22) / 0.59))
    const surge = 1.59 * smooth(t / 0.254)
    let j = 0
    for (const { x, z, height, drift } of jets) {
      for (const [offset, v] of bands) {
        const r = 0.85 + t * 5.02 + offset + drift + Math.max(0, v) * t * 0.87
        const h = v > 0 ? v * height * span - 0.15 * (1 - span) : v
        const u = x * r,
          w = z * r + surge
        position.setXYZ(j, u, pit.floor + h, -pit.landing - w)
        uv.setXY(j++, u, w + h * 0.37)
      }
    }
    position.needsUpdate = uv.needsUpdate = true
  }
  return mesh
}

export function eruption(pit, material, stage) {
  const rand = seed(2107 + stage * 705)
  const group = new T.Group(),
    debris = spray(pit, rand),
    crown = splash(pit, material, rand)
  group.name = 'eruption'
  group.add(debris, crown)
  group.update = ({ phase, age, reduced, comfort }) => {
    group.visible = phase === 'WRONG' && !reduced && !comfort && age >= 0 && age < pit.contact + 1.5
    if (!group.visible) return
    debris.update(age)
    crown.update(age - pit.contact)
  }
  return group
}
