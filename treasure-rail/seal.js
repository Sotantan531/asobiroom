// The last submerged arch carries a fractured solar seal. Its opening is
// permanent; water pressure pushes the two banks of masonry away from the rails.
import {
  AdditiveBlending,
  BufferAttribute,
  DoubleSide,
  Group,
  ShaderMaterial,
  Vector3,
} from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { tuning } from './ride.mjs'

const { sin, cos } = Math
const polar = (angle, r, z) => new Vector3(sin(angle) * r, cos(angle) * r, z)
const finish = (mesh, name, values) =>
  mesh.geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), 4))

// The radial joints continue through the bronze rings. Each stone owns its
// inlays so the ring and the cut turquoise break with the underlying wedge.
function key(b, a0, a1, z, rock) {
  const profile = [
    [1.52, -0.45],
    [1.52, z - 0.104],
    [1.615, z],
    [1.685, z],
    [1.73, z - 0.055],
    [1.76, z - 0.064],
    [1.8, z],
    [2.36, z],
    [2.4, z - 0.07],
    [2.46, z - 0.07],
    [2.5, z],
    [2.629, z],
    [2.73, z - 0.128],
    [2.84, -0.45],
  ]
  const trim = [0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0]
  const p = (angle, i) => polar(angle, ...profile[i])
  for (let j = 0; j < 3; j++) {
    const l = a0 + ((a1 - a0) * j) / 3,
      r = a0 + ((a1 - a0) * (j + 1)) / 3
    for (let i = 0; i < profile.length; i++) {
      const next = (i + 1) % profile.length
      b.face(p(l, i), p(r, i), p(r, next), p(l, next), trim[i], rock, 0)
    }
  }
  // Flat side faces are slightly recessed and turn luminous at the break.
  for (const angle of [a0, a1]) {
    for (let i = 1; i < profile.length - 2; i++) {
      const v = p(angle, i),
        w = p(angle, i + 1)
      b.face(v, w, polar(angle, profile[i + 1][0], -0.45), polar(angle, profile[i][0], -0.45), 3, rock, 0)
    }
    const end = profile.length - 1
    const edge = [p(angle, end - 1), p(angle, end), polar(angle, profile[end - 1][0], -0.45)]
    b.index.push(...edge.map((q) => b.vertex(q, 0, 0, 3, rock, 0)))
  }
  const a = (a0 + a1) * 0.5
  function cut(scale, d) {
    return [
      polar(a, 2.08 + 0.257 * scale, d),
      polar(a + 0.091 * scale, 2.08, d),
      polar(a, 2.08 - 0.257 * scale, d),
      polar(a - 0.091 * scale, 2.08, d),
    ]
  }
  const rings = [cut(1, z + 0.01), cut(0.85, z + 0.067), cut(0.65, z + 0.073), cut(0.28, z + 0.155)]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    for (let k = 0; k < 3; k++) {
      const l = rings[k],
        r = rings[k + 1]
      b.face(l[i], l[j], r[j], r[i], k === 2 ? 2 : 1, 1, 0)
    }
  }
  b.face(...rings[3], 2, 1, 0)
}

const movement = `
  uniform float t,calm,range;
  attribute vec4 impulse;
  attribute vec4 pivot;
  float age(){return max(0.,t-pivot.w);}
  vec3 rotatePiece(vec3 p,float u){
    vec3 axis=normalize(vec3(.28,.65,impulse.x*.21));
    float a=impulse.w*u;
    return p*cos(a)+cross(axis,p)*sin(a)+axis*dot(axis,p)*(1.-cos(a));
  }
  vec3 displaced(vec3 p,float u){
    return pivot.xyz+rotatePiece(p-pivot.xyz,u)+impulse.xyz*u-vec3(0.,3.4*age()*age(),0.);
  }
`
function stone(uniforms) {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    vertexShader:
      movement +
      `
      attribute vec3 finish;
      varying vec3 N,pos,data;
      void main(){
        float u=(1.-exp(-age()*2.5))*.4*mix(1.,.36,calm);
        N=rotatePiece(normal,u);
        pos=position;
        data=finish;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(displaced(position,u),1.);
        if(finish.x>3.5&&(t<pivot.w||calm>.5))gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D rock;
      uniform float t,calm,range;
      varying vec3 N,pos,data;
      void main() {
        vec3 n=normalize(N);
        vec2 uv=pos.xy*.38+pos.z*vec2(.19,.37);
        vec3 grain=texture2D(rock,uv).rgb;
        vec3 face=normalize(n+vec3(grain.xy-.5,0.)*.68);
        float light=.42+.58*abs(dot(face,normalize(vec3(-.35,.73,.61))));
        float shine=pow(abs(dot(face,normalize(vec3(.37,.3,.88)))),18.);
        vec3 c=vec3(.112,.405,.457)*(.47+grain.b)*light*data.y;
        if(data.x>.5)c=vec3(.92,.57,.145)*(.64+.65*grain.b)*light+shine*vec3(1.,.93,.62);
        float pulse=smoothstep(-.31,-.025,t)*(1.-smoothstep(.075,.32,t));
        if(data.x>1.5&&data.x<3.5){
          bool gem=data.x<2.5;
          float hot=pulse*mix(1.,.27,calm);
          c=gem?vec3(.07,.78,.84)*(light+.3)+shine+vec3(.36,.95,1.)*hot:
                    c*.12+vec3(.78,.94,1.)*smoothstep(-.04,.033,t)*hot;
        }
        c+=vec3(.03,.29,.36)*exp(-abs(length(pos.xy)-2.08)*5.)*pulse*mix(1.,.2,calm);
        float lit=1.-smoothstep(5.,19.,range);
        if(data.x>1.5&&data.x<2.5) lit=1.-smoothstep(7.,22.,range);
        gl_FragColor=vec4(mix(vec3(.014,.206,.266),c,lit),1.);
      }`,
  })
}

// Compressed air escapes first from the radial joints, then streams past
// the outer edges of the view. Billboards retain their size at any resolution.
function vents(uniforms, rand) {
  const b = new Batch(),
    motion = []
  for (let i = 0; i < 260; i++) {
    const a = (rand() - 0.5) * 4.16,
      r = 1.51 + rand() * 0.62
    const base = polar(a, r, 0.21 + rand() * 0.15)
    const size = 0.014 + 0.089 * rand() ** 3
    const delay = rand() * 0.23 - 0.06,
      speed = 1.1 + rand() * 3.7,
      drift = rand() * 13
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, y]) => base.clone().add(new Vector3(x * size, y * size, 0)))
    b.face(...corners, 0)
    for (let j = 0; j < 4; j++) motion.push(size, delay, speed, drift)
  }
  const mesh = b.build(
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
      uniform float t;
      attribute vec4 pocket;
      varying vec2 disc;
      varying float alpha;
      void main(){
        float life=max(0.,t-pocket.y);
        float jet=(1.-exp(-life*4.))*.25;
        vec3 p=position-vec3((uv*2.-1.)*pocket.x,0.);
        p.y+=life*pocket.z;
        p.x+=sign(p.x)*jet*(.45+sin(pocket.w)*.77);
        p.z+=jet*pocket.w*.71;
        disc=uv*2.-1.;
        vec4 q=modelViewMatrix*vec4(p,1.);
        q.xy+=disc*pocket.x*(1.+life);
        alpha=smoothstep(0.,.045,life)*(1.-smoothstep(.21,.38,life))*smoothstep(.5,2.,-q.z);
        gl_Position=projectionMatrix*q;
      }`,
      fragmentShader: `
      varying vec2 disc;
      varying float alpha;
      void main(){
        float rim=.58*(1.-smoothstep(.02,.23,abs(length(disc)-.73)));
        vec2 glint=disc-vec2(-.29,.39);
        float air=rim+.93*exp(-21.*dot(glint,glint))+.13*(1.-smoothstep(.4,.8,length(disc)));
        gl_FragColor=vec4(.66,1.,1.,air*alpha);
      }`,
    }),
  )
  finish(mesh, 'pocket', motion)
  mesh.frustumCulled = false
  return mesh
}

export function seal(material, exit, length) {
  const group = new Group(),
    rand = seed(7362)
  const uniforms = {
    t: { value: 0 },
    range: { value: 0 },
    calm: { value: 0 },
    rock: material.uniforms.rock,
  }
  const b = new Batch(),
    impulse = [],
    pivot = []
  const launch = (p, v, spin, lag) => {
    while (impulse.length / 4 < b.positions.length / 3) {
      impulse.push(v.x, v.y, v.z, spin)
      pivot.push(p.x, p.y, p.z, lag)
    }
  }
  const step = 4.24 / 15
  for (let i = -7; i <= 7; i++) {
    const a = i * step,
      z = 0.13 + rand() * 0.088
    key(b, a - 0.49 * step, a + 0.49 * step, z, 0.75 + 0.52 * rand())
    launch(
      polar(a, 2.1, 0),
      polar(a, 4.4 + rand() * 3.8, 1 + rand() * 4),
      8 * (rand() - 0.5),
      Math.abs(i) * 0.004,
    )
  }
  // Small chips of hammered bronze separate from the trim with a delay.
  for (let i = 0; i < 36; i++) {
    const a = (rand() - 0.5) * 4
    const p = polar(a, 1.66 + rand() * 0.46, 0.16)
    const r = 0.035 + rand() * 0.062
    const part = (x, y, z) => p.clone().addScaledVector(new Vector3(x, y, z), r)
    const chips = [part(-0.8, -0.6, 0), part(0.7, -1, 0.15), part(0.4, 1.1, 0), part(-0.2, 0, 0.93)]
    for (let k = 0; k < 4; k++) {
      const triangle = chips.filter((_, j) => k !== j)
      b.index.push(...triangle.map((q) => b.vertex(q, 0, 0, 4)))
    }
    launch(p, polar(a, 1 + rand() * 2, 3 + rand() * 6), 25 * (rand() - 0.5), 0.02 + rand() * 0.045)
  }
  const door = b.build(stone(uniforms))
  finish(door, 'impulse', impulse)
  finish(door, 'pivot', pivot)
  const air = vents(uniforms, rand)
  group.add(door, air)
  // Set the seal just ahead of the final arch. Distance is the only clock,
  // so pausing or retrying the route cannot leave fragments in the next run.
  const offset = 2.75
  group.position.set(0, 1.22, -length + offset)
  group.visible = false
  group.update = ({ d, comfort, reduced }) => {
    const calm = comfort || reduced
    const t = (d - exit + 10) / tuning.rolling
    group.visible = t > -0.82 && t < 0.36
    air.visible = !calm
    uniforms.calm.value = calm ? 1 : 0
    uniforms.t.value = t
    uniforms.range.value = exit - d - offset
  }
  return group
}
