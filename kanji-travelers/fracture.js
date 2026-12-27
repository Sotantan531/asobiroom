// Clip the actual triangulated face of each glyph into oblique cells. Each
// cell gets one rigid transform on the GPU. All faces share one draw call.
import * as T from '../billiards/vendor/three.module.min.js'

const fractureVertex = `
attribute vec3 pivot;
attribute vec3 launch;
uniform float age;
varying vec3 vNormal;
varying float light;
vec3 turn(vec3 v,vec3 axis,float s,float c) {
 return v*c+cross(axis,v)*s+axis*dot(v,axis)*(1.-c);
}
void main(){
 float t = max(0.,age);
 vec3 axis = normalize(vec3(launch.y,launch.z,-launch.x));
 float angle = t*(7.+launch.z*2.);
 float c = cos(angle),s = sin(angle);
 vec3 p = turn(position-pivot,axis,s,c)+pivot;
 p+=t*launch; p.y-=2.95*t*t;
 vNormal=normalMatrix*turn(normal,axis,s,c);
 light = 1.-smoothstep(.05,.32,t);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fractureFragment = `
varying vec3 vNormal;
varying float light;
void main(){
 vec3 n=normalize(vNormal);
 vec3 l=normalize(vec3(-.6,.8,.68));
 float d=.5+.5*dot(n,l);
 vec3 c=mix(vec3(.08,.015,.002),vec3(1.,.54,.055),d*d);
 c+=vec3(1.,.93,.7)*pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),26.);
 gl_FragColor=vec4(c+vec3(1.,.68,.24)*light,1.);
 #include <colorspace_fragment>
}`

function cut(poly, axis, at, side) {
  const result = []
  let a = poly.at(-1)
  for (const b of poly) {
    const d = (a[axis] - at) * side,
      e = (b[axis] - at) * side
    if (d < 0 !== e < 0) {
      const t = d / (d - e)
      result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
    if (e >= 0) result.push(b)
    a = b
  }
  return result
}
const grid = 6
const cells = (x, y) => [grid * (x + 0.34 * y), grid * (y - 0.22 * x)]
const point = ([u, v], offset) => [
  (u - 0.34 * v) / (grid * 1.0748) + offset,
  (v + 0.22 * u) / (grid * 1.0748),
]
export function fracture(group) {
  const positions = [],
    pivots = [],
    velocities = [],
    indices = []
  const pieces = new Map()
  for (const mesh of group.children) {
    const pos = mesh.geometry.attributes.position
    const offset = mesh.position.x
    for (const caps of mesh.geometry.groups) {
      if (caps.materialIndex !== 0) continue
      for (let i = caps.start; i < caps.start + caps.count; i += 3) {
        if (pos.getZ(i) < 0) continue
        const poly = [0, 1, 2].map((j) => cells(pos.getX(i + j) * 0.001, pos.getY(i + j) * 0.001))
        const xs = poly.map((p) => p[0]),
          ys = poly.map((p) => p[1])
        for (let u = Math.floor(Math.min(...xs)); u <= Math.max(...xs); u++) {
          const strip = cut(cut(poly, 0, u, 1), 0, u + 1, -1)
          if (strip.length < 3) continue
          for (let v = Math.floor(Math.min(...ys)); v <= Math.max(...ys); v++) {
            const cutout = cut(cut(strip, 1, v, 1), 1, v + 1, -1)
            if (cutout.length < 3) continue
            const key = offset * 1000 + u * 16 + v
            if (!pieces.has(key)) {
              const [px, py] = point([u + 0.5, v + 0.5], offset)
              const angle = Math.atan2(py, px) + Math.random() - 0.5
              const speed = 1.1 + Math.random() * 2.2
              pieces.set(key, {
                pivot: [px, py, 0.015],
                launch: [Math.cos(angle) * speed, Math.sin(angle) * speed + 0.85, 1.5 + Math.random() * 5],
              })
            }
            const { pivot, launch } = pieces.get(key)
            const base = positions.length / 3,
              n = cutout.length
            for (const p of cutout) {
              const [x, y] = point(p, offset)
              positions.push(x, y, 0.089, x, y, -0.059)
              pivots.push(...pivot, ...pivot)
              velocities.push(...launch, ...launch)
            }
            for (let j = 0; j < n; j++) {
              const a = base + 2 * j,
                b = base + 2 * ((j + 1) % n)
              if (j > 0 && j < n - 1) indices.push(base, a, b, base + 1, b + 1, a + 1)
              indices.push(a, a + 1, b, b, a + 1, b + 1)
            }
          }
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  for (const [key, values] of Object.entries({ position: positions, pivot: pivots, launch: velocities }))
    geo.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { age: { value: 0 } },
      vertexShader: fractureVertex,
      fragmentShader: fractureFragment,
    }),
  )
  mesh.frustumCulled = false
  mesh.visible = false
  return mesh
}

// The local lattice is shared by the molten fissures and the separated cells.
export function bullion() {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, damage: { value: 0 }, urgency: { value: 0 } },
    vertexShader: `
 varying vec3 p;
 varying vec3 n;
 void main(){
  p=position*.001; n=normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 varying vec3 p;
 varying vec3 n;
 uniform float time;
 uniform float damage;
 uniform float urgency;
 void main(){
   float y=p.y-.32*p.x;
   float streak=y-.71*sin(.98*time);
   vec3 face=mix(vec3(1.,.364,.015),vec3(1.,.89,.48),smoothstep(-.53,.4,y));
   face+=vec3(.26,.21,.21)*exp(-105.*streak*streak);
   float grain=fract(sin(dot(floor(p.xy*640.),vec2(12.9898,78.233)))*43758.54);
   face*=.925+.15*grain;
   vec3 edge=mix(vec3(.42,.105,.003),vec3(1.,.96,.66),smoothstep(-.65,.6,n.y-.32*n.x));
   vec3 side=mix(vec3(.012,.006,.026),vec3(.39,.094,.015),smoothstep(-.074,.076,p.z));
   vec3 color=n.z>.996?face:(n.z>.16?edge:side);
   color.g*=1.-.16*urgency;
   if(damage>0.){
    vec2 uv=vec2(p.x+.34*p.y,p.y-.22*p.x)*6.;
    vec2 grid=abs(fract(uv+.5)-.5);
    float line=min(grid.x,grid.y);
    float spread=smoothstep(length(p.xy)-.24,length(p.xy),damage*.94);
    color+=spread*(.24+3.*exp(-25.*line))*vec3(1.,1.,.78);
   }
   gl_FragColor=vec4(color,1.);
   #include <colorspace_fragment>
 }`,
  })
}

// A single, fixed pool of tapered streaks around the casting plane. Each
// particle travels in depth behind the extruded word. It grows through
// perspective as it catches the leading edge and fades past the silhouette.
export function wake() {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1))
  const seeds = []
  for (let i = 0; i < 54; i++) seeds.push(i * 2.399963, (i * 0.361) % 1, (i * 0.783) % 1)
  geometry.instanceCount = seeds.length / 3
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seeds), 3))
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { clock: { value: 0 }, count: { value: 1 }, heat: { value: 0 } },
      vertexShader: `
      attribute vec3 seed;
      uniform float clock, count, heat;
      varying vec2 v;
      varying float intensity;
      void main() {
        v=uv;
        float f=fract(clock*(.66+.4*seed.z)+seed.y);
        float a=seed.x+.16*seed.y;
        vec2 axis=vec2(cos(a),sin(a));
        float size=(.6+seed.z)*(.8+.4*heat);
        float head=.48+.30*f*f+.1*seed.y;
        float tail=(1.-uv.y)*(.08+seed.z*.17+.12*heat);
        vec2 rim=axis/max(.76,max(abs(axis.x),abs(axis.y)))*vec2(count,1.);
        vec2 p=rim*head-axis*tail+vec2(-axis.y,axis.x)*position.x*.046*size;
        float z=-.105-1.42*(1.-f)-tail*2.6;
        intensity=sin(f*3.14159)*(.5+.55*seed.z+.4*heat);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,z,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      varying float intensity;
      void main() {
        vec2 d=vec2(v.x-.5,v.y-.86);
        float flame=exp(-18.*d.x*d.x-40.*d.y*d.y);
        float line=exp(-115.*d.x*d.x)*v.y*v.y;
        float alpha=clamp((flame*.8+line)*intensity,0.,1.);
        gl_FragColor=vec4(mix(vec3(1.,.34,.015), vec3(1.,.94,.47),v.y), alpha);
        #include <colorspace_fragment>
      }`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}
