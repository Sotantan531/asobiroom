// A solid rock fall blocks the drowned exit. Clip the front into adjoining
// cells so every face, fracture edge and back is part of a moving solid.
import {
  AdditiveBlending,
  BufferAttribute,
  DoubleSide,
  Group,
  ShaderMaterial,
  Vector3,
} from '../billiards/vendor/three.module.min.js'
import { Batch, seed } from './surface.js'
import { riverRail, tuning } from './ride.mjs'

const { sin, cos, hypot } = Math
const polar = (angle, r, z) => new Vector3(sin(angle) * r, cos(angle) * r, z)
const finish = (mesh, name, values) =>
  mesh.geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), 4))

function fractureCell(site, sites) {
  let ring = [
    [-5.6, -3.2],
    [5.6, -3.2],
    [5.6, 4.6],
    [-5.6, 4.6],
  ]
  for (const other of sites) {
    if (other === site) continue
    const axis = other.clone().sub(site)
    const plane = (other.lengthSq() - site.lengthSq()) / 2
    const side = ([x, y]) => x * axis.x + y * axis.y - plane
    const hull = []
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j],
        b = ring[(j + 1) % ring.length]
      const h = side(a),
        k = side(b)
      if (h <= 0) hull.push(a)
      if (h <= 0 !== k <= 0) {
        const u = h / (h - k)
        hull.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])])
      }
    }
    ring = hull
  }
  return ring
}

// Every neighbouring pair starts with an identical shared edge. The
// bevels recede into dark joints, with a rough, brighter core behind them.
function slab(b, site, sites, rand) {
  const height = (x, y) => 0.025 - 0.125 * hypot(x, y) + 0.142 * cos(2.3 * x - y) + 0.101 * sin(y * 3.54 + x)
  const front = site.clone()
  front.z = height(site.x, site.y) + 0.34 + rand() * 0.25
  const colour = 0.79 + rand() * 0.38
  const poly = fractureCell(site, sites)
  const loop = []
  for (let i = 0; i < poly.length; i++) {
    const [x, y] = poly[i]
    const [ex, ey] = poly[(i + 1) % poly.length]
    const ribs = Math.max(1, Math.round(hypot(ex - x, ey - y) * 3))
    for (let j = 0; j < ribs; j++) {
      const u0 = x + ((ex - x) * j) / ribs,
        v0 = y + ((ey - y) * j) / ribs
      // Both neighbours sample the same stratified split in reverse.
      const u = u0 + 0.09 * sin(v0 * 5.76) + 0.027 * cos(7.5 * u0 - v0)
      const v = v0 + 0.078 * sin(6.5 * u0 + v0 * 0.72) + 0.043 * sin(v0 * 4.7 - u0 * 4)
      const foot = new Vector3(u, v, height(u, v))
      const lip = foot.clone().lerp(front, 0.018 + rand() * 0.057)
      lip.z += 0.069 + rand() * 0.088
      const brow = lip.clone().lerp(front, 0.18 + rand() * 0.32)
      brow.z += 0.053 + rand() * 0.103
      loop.push([new Vector3(u, v, -1.56), foot, lip, brow])
    }
  }
  const rear = new Vector3(site.x, site.y, -1.56)
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i],
      c = loop[(i + 1) % loop.length]
    for (let k = 0; k < 3; k++) {
      const j = k + 1
      for (const corner of [a[k], c[k], c[j], a[k], c[j], a[j]]) {
        const depth = corner === a[k] || corner === c[k] ? k : j
        b.index.push(b.vertex(corner, 0, 0, k === 0 ? 1 : 0, colour, [0.18, 0.05, 0.71, 1][depth]))
      }
    }
    for (const corner of [a[3], c[3], front, rear, c[0], a[0]]) {
      b.index.push(b.vertex(corner, 0, 0, 0, colour, 1))
    }
  }
  return new Vector3(site.x, site.y, (front.z - 1.56) * 0.5)
}

const movement = `
  uniform float t,calm;
  attribute vec4 impulse;
  attribute vec4 pivot;
  vec3 rotatePiece(vec3 v,float dt){
    vec3 axis=normalize(vec3(.37,.82,impulse.x*.12));
    float a=impulse.w*dt*mix(1.,.14,calm);
    return v*cos(a)+cross(axis,v)*sin(a)+axis*dot(axis,v)*(1.-cos(a));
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
      varying float distanceEye;
      void main(){
        float dt=max(0.,t-pivot.w);
        float drift=(1.-exp(-dt*3.1))/3.1;
        N=rotatePiece(normal,dt);
        pos=position;
        data=finish;
        vec3 point=pivot.xyz+rotatePiece(position-pivot.xyz,dt)+impulse.xyz*drift;
        point.y-=4.905*dt*dt;
        vec4 eye=modelViewMatrix*vec4(point,1.);
        distanceEye=length(eye.xyz);
        gl_Position=projectionMatrix*eye;
        if(finish.x>1.5&&(t<pivot.w||calm>.5))gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D rock;
      uniform float t,calm;
      varying vec3 N,pos,data;
      varying float distanceEye;
      void main() {
        vec2 uv=pos.xy*vec2(.21,.32)+vec2(.13,.2)*pos.z;
        vec3 a=texture2D(rock,uv).rgb;
        vec3 grain=texture2D(rock,uv*4.71+.13*a.rg).rgb;
        vec3 n=normalize(N);
        if(n.z<0.)n=-n;
        vec3 normal=normalize(n+vec3((a.rg-.5)*1.21+(grain.rg-.5)*.63,0.));
        float light=.27+.76*max(0.,dot(normal,normalize(vec3(-.43,.8,.6))));
        float veins=.39*a.r+.36*a.b+.25*grain.b;
        float relief=.32+1.58*veins*veins;
        float sheen=pow(max(0.,dot(normal,normalize(vec3(.27,.45,.8)))),9.);
        float ao=smoothstep(.01,.79,data.z);
        float dry=smoothstep(.02,.21,t);
        float stone=relief*light*mix(.16,1.,ao)*data.y;
        vec3 c=mix(vec3(.33,.57,.68),vec3(.76,.42,.17),dry)*stone;
        c+=vec3(.26,.53,.58)*sheen*ao*relief;
        float mineral=smoothstep(.57,.74,a.g*.65+grain.r*.35-.17*n.y);
        c=mix(c,vec3(.14,.35,.24)*light,ao*mineral*.73);
        float pulse=t-.016*length(pos.xy);
        float burst=smoothstep(-.015,.011,pulse)*(1.-smoothstep(.088,.25,pulse))*mix(1.,.32,calm);
        float edge=1.-smoothstep(.05,.35,data.z);
        float seam=1.-smoothstep(.036,.097,pulse);
        if(data.x>.5){
          c=vec3(.21,.142,.082)*light*relief+vec3(.56,.26,.065)*veins*burst;
          edge*=seam;
        }
        c+=vec3(1.47,.81,.23)*edge*burst*(.62+veins);
        c+=vec3(1.,.66,.29)*burst*smoothstep(0.,.04,t)*(.052+max(0.,1.-n.z)*.23);
        if(data.x>1.5)c+=vec3(.45,.35,.14)*burst*grain.g;
        vec3 fog=vec3(.016,.163,.219);
        float far=smoothstep(3.,16.,distanceEye);
        gl_FragColor=vec4(mix(c,fog,far*(1.-dry)),1.);
      }`,
  })
}

// Compressed air escapes first from the cracks, then streams past
// the outer edges of the view. Billboards retain their size at any resolution.
function vents(uniforms, rand) {
  const b = new Batch(),
    motion = []
  for (let i = 0; i < 260; i++) {
    const a = (rand() - 0.5) * 6.283,
      r = 0.16 + rand() * 1.89
    const base = polar(a, r, 0.21 + rand() * 0.15)
    const size = 0.014 + 0.089 * rand() ** 3
    const delay = rand() * 0.112 - 0.046,
      speed = 1.1 + rand() * 3.7,
      drift = rand() * 15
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
        p.z-=jet*(14.+pocket.w);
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

export function seal(material) {
  const group = new Group(),
    rand = seed(7362)
  group.name = '水底の岩壁'
  const uniforms = {
    t: { value: 0 },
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
  // Smaller rocks at the point of impact. A seam crosses the centre so
  // the two leading halves peel away from the rider in opposite directions.
  const sites = [new Vector3(-0.39, 0.01, 0), new Vector3(0.4, 0.06, 0)]
  for (let i = 0; i < 145; i++) {
    const x = rand() * 10.9 - 5.45,
      y = rand() * 7.5 - 3.07
    const p = new Vector3(x, y, 0)
    if (sites.every((q) => q.distanceTo(p) > 0.81 + Math.min(0.75, 0.18 * p.length()))) sites.push(p)
  }
  for (const site of sites) {
    const p = slab(b, site, sites, rand)
    const r = site.length()
    const velocity = site
      .clone()
      .normalize()
      .multiplyScalar(19.5 + rand() * 8.5)
    velocity.z = -(12 + rand() * 7)
    launch(p, velocity, 10 * (rand() - 0.5), 0.038 + Math.max(0, r - 0.5) * 0.017)
  }
  for (let i = 0; i < 143; i++) {
    const a = rand() * Math.PI * 2
    const p = polar(a, 0.27 + rand() * 1.29, 0.28 + rand() * 0.16)
    const size = 0.021 + rand() ** 2 * 0.114
    const part = (x, y, z) => p.clone().addScaledVector(new Vector3(x, y, z), size)
    const chips = [part(-1, -0.74, 0), part(0.82, -0.98, 0.09), part(0.36, 1.12, 0), part(-0.15, 0.05, 1.22)]
    for (let k = 0; k < 4; k++) {
      const face = chips.filter((_, j) => k !== j)
      b.index.push(...face.map((q) => b.vertex(q, 0, 0, 2, 1, 1)))
    }
    launch(p, polar(a, 4 + rand() * 14, -6 - rand() * 22), 23 * (rand() - 0.5), rand() * 0.09)
  }
  const door = b.build(stone(uniforms))
  door.name = '衝突で砕ける岩'
  finish(door, 'impulse', impulse)
  finish(door, 'pivot', pivot)
  door.frustumCulled = false
  const air = vents(uniforms, rand)
  group.add(door, air)
  group.position.set(0, 1.38, riverRail.arcEnd - riverRail.wall)
  group.visible = false
  group.update = ({ d, comfort, reduced }) => {
    const t = (d - riverRail.hit) / tuning.rolling
    const calm = comfort || reduced
    group.visible = t > -1.2 && t < 0.55
    air.visible = !calm && t > -0.11
    uniforms.calm.value = calm ? 1 : 0
    uniforms.t.value = t
  }
  return group
}
