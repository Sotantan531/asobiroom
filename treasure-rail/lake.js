import * as T from '../billiards/vendor/three.module.min.js'
import { lakeShader, seed } from './surface.js'
import { station, riverStation } from './course.js'
import { lakeCenter, riverRail, tuning } from './ride.mjs'

// The load travels outward along a handful of fast radial cracks. Slower
// branches connect neighbouring cracks, forming long, tapered, hinged slabs.
// Paired edges follow the same rough path in opposite directions.
function icePieces() {
  const rand = seed(88457)
  const positions = [],
    velocity = [],
    pivots = [],
    edges = [],
    indices = []
  const { sin, cos, PI, hypot, abs, min, max } = Math
  const tau = 2 * PI
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  const rough = ([x, y]) => {
    const d = min(0.025, 0.031 * hypot(x, y))
    return [
      x + d * (0.69 * cos(18 * y + 13 * x) + 0.37 * sin(67 * y - 15 * x)),
      y + d * (0.81 * sin(22 * x - 12 * y) + 0.29 * sin(41 * x + 54 * y)),
    ]
  }
  function piece(rim, thickness = 0) {
    const x = rim.reduce((s, p) => s + p[0], 0) / rim.length
    const y = rim.reduce((s, p) => s + p[1], 0) / rim.length
    const r = hypot(x, y)
    const chip = thickness > 0
    const depth = chip ? -thickness : -0.255 - 0.038 * sin(12 * x + 6 * y) - 0.031 * cos(8 * y)
    const loose = chip || r < 0.57
    const speed = chip ? 2 + rand() * 7 : loose ? 4.3 + rand() * 4.9 : 1.42 + rand() * 2.63
    const plunge = chip ? 13 + rand() * 11 : loose ? 12 + rand() * 6 : 2 + rand() * 6
    const motion = [(x * speed) / r, (y * speed) / r, -plunge, (loose ? 15 : 4) * (rand() * 2 - 1)]
    // The hard centre gives way 70 ms before the eye follows it. Only the
    // inner ends of the larger floes move at first, like a hinged trapdoor.
    const anchor = loose ? 1 : 1.42
    if (!loose) motion[3] = -3.5 - rand() * 4.9
    const pivot = [
      x * anchor,
      y * anchor,
      depth * 0.44,
      chip ? rand() * 0.124 - 0.037 : min(0.155, 0.078 * r) - 0.079 + rand() * 0.019,
    ]
    const point = (p, z, edge, type = 0) => {
      const i = positions.length / 3
      positions.push(p[0], p[1], z)
      velocity.push(...motion)
      pivots.push(...pivot)
      edges.push(edge, chip ? 2 : type)
      return i
    }
    const mid = [x, y]
    const back = point(mid, depth, -1)
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length]
      const length = hypot(b[0] - a[0], b[1] - a[1])
      const main = abs(hypot(...a) - hypot(...b)) > 0.66 * length
      const width = abs((a[0] - x) * (b[1] - y) - (a[1] - y) * (b[0] - x)) / length
      const peak = point(mid, thickness * 0.6, width, main ? 1 : 0)
      const count = chip ? 1 : min(70, Math.ceil(length * 19))
      let previous = chip ? a : rough(a)
      for (let j = 1; j <= count; j++) {
        const next = chip ? b : rough(mix(a, b, j / count))
        const top = main ? 1 : 0
        indices.push(
          peak,
          point(previous, 0, 0, top),
          point(next, 0, 0, top),
          back,
          point(next, depth, -1),
          point(previous, depth, -1),
        )
        const q = point(previous, 0, -0.01)
        point(previous, depth, -0.99)
        point(next, depth, -0.99)
        point(next, 0, -0.01)
        indices.push(q, q + 1, q + 2, q, q + 2, q + 3)
        previous = next
      }
      // Fine white hackle marks fork off the main fault, and move with
      // their own plate once the crack separates.
      if (!chip && width > 0.052) {
        for (let k = 0; k < min(9, length * 7); k++) {
          const u = rand() * 0.79 + 0.06
          const dir = rand() < 0.5 ? -1 : 1
          const v = min(0.52, (rand() * 0.09) / width + 0.058)
          const reach = dir * min(0.22, 0.21 / length) * rand()
          const tip = rough(mix(a, b, u))
          let origin = tip
          for (let m = 1; m <= 5; m++) {
            const t = m / 5
            const end = mix(rough(mix(a, b, max(0.003, min(0.997, u + t * reach)))), mid, t * v)
            const w = 0.0015 + (0.0017 + 0.003 * rand()) * (1 - t)
            const start = point([origin[0] - w, origin[1] + dir * w], 0.003, 0, 3)
            point([origin[0] + w, origin[1] - dir * w], 0.003, 0, 3)
            point([end[0] + w, end[1] - dir * w], 0.003, 0, 3)
            point([end[0] - w, end[1] + dir * w], 0.003, 0, 3)
            indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
            origin = end
          }
        }
      }
    }
  }
  const count = 15
  const rays = Array.from({ length: count }, (_, i) => {
    const angle = (tau * (i + 0.61 * rand())) / count
    return [0.19 + rand() * 0.41, 0.71 + rand() * 0.77, 1.75 + rand() * 1.48, 8].map((r, j) => {
      const a = angle + (0.082 * rand() - 0.041) + 0.074 * sin(angle * 3 + j * 1.3)
      return [r * sin(a), r * cos(a)]
    })
  })
  for (let i = 0; i < count; i++) {
    const a = rays[i],
      b = rays[(i + 1) % count]
    piece([[0, 0], a[0], b[0]])
    for (let j = 1; j < a.length; j++) {
      const [u, v, w, k] = [a[j - 1], a[j], b[j], b[j - 1]]
      if (j < 3 && rand() < 0.51) {
        piece([u, v, k])
        piece([k, v, w])
      } else piece([u, v, w, k])
    }
  }
  for (let i = 0; i < 236; i++) {
    const a = tau * rand(),
      r = 0.12 + rand() * 0.95
    const x = r * sin(a),
      y = r * cos(a)
    // Conchoidal chips have a thin, irregular cross section. Sample an
    // ellipse in angular order so that even the slivers are convex.
    const h = 0.008 + rand() ** 3 * 0.081
    const w = h * (0.21 + rand() * 0.65)
    const twist = tau * rand()
    const facets = 3 + Math.floor(rand() * 4)
    const rim = Array.from({ length: facets }, (_, j) => {
      const angle = (tau * (j + 0.67 * rand())) / facets
      const u = w * sin(angle)
      const v = h * cos(angle)
      return [x + u * cos(twist) - v * sin(twist), y + u * sin(twist) + v * cos(twist)]
    })
    piece(rim, w * (0.25 + 0.62 * rand()))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('impulse', new T.Float32BufferAttribute(velocity, 4))
  g.setAttribute('pivot', new T.Float32BufferAttribute(pivots, 4))
  g.setAttribute('finish', new T.Float32BufferAttribute(edges, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function lakeBreak(scene, { rock, flow }) {
  const time = { value: 0 },
    calm = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { rock, flow, time, calm, center: { value: lakeCenter } },
    side: T.DoubleSide,
    vertexShader: `
    uniform float time,calm,center;
    attribute vec4 impulse,pivot;
    attribute vec2 finish;
    varying vec2 coord,rim;
    varying vec3 N,eye;
    vec3 spin(vec3 v,vec3 axis,float a){
      return v*cos(a)+cross(axis,v)*sin(a)+axis*dot(v,axis)*(1.-cos(a));
    }
    void main(){
      float dt=max(0.,time-pivot.w);
      vec3 axis=normalize(vec3(impulse.y,-impulse.x,.81));
      float a=impulse.w*dt*mix(1.,.14,calm);
      vec3 p=spin(position-pivot.xyz,axis,a)+pivot.xyz+impulse.xyz*dt;
      p.z-=4.905*dt*dt;
      N=mat3(modelMatrix)*spin(normal,axis,a);
      rim=finish;
      coord=position.xy+vec2(0.,center);
      vec4 world=modelMatrix*vec4(p,1.);
      eye=cameraPosition-world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
      if(finish.y>1.5&&finish.y<2.5&&(time<pivot.w||calm>.5))gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader: `
    uniform float time,calm,center;
    uniform sampler2D rock,flow;
    varying vec2 coord,rim;
    varying vec3 N,eye;
    ${lakeShader}
    void main(){
      float r=length(coord-vec2(0.,center));
      float t=time+${(tuning.plunge - tuning.riverContact).toFixed(3)};
      vec3 view=normalize(eye);
      vec3 n=normalize(N);
      vec3 color=frozenSheet(coord,abs(dot(n,view)));
      vec2 uv=coord-vec2(0.,center);
      vec3 grain=texture2D(flow,uv*1.7).rgb;
      float delta=t-.062*r-.019-.107*(1.-min(rim.y,1.))-.034*grain.b;
      float open=smoothstep(-.016,.013,delta);
      if(rim.y>2.5){
        if(delta<.017)discard;
        color=mix(color,vec3(.88,.997,1.),.3+.69*grain.g);
      }else if(rim.y>1.5){
        // A free chip catches the cold skylight on just one facet at a
        // time. Don't project the surface crack pattern onto its faces.
        vec3 face=faceforward(n,-view,n);
        float light=.5+.5*dot(face,vec3(.36,.89,.26));
        float edge=1.-clamp(dot(view,face),0.,1.);
        vec3 through=mix(vec3(.051,.29,.44),color,.15+.41*grain.b);
        color=mix(through,vec3(.81,.979,1.),.12+.52*light+.28*edge*edge);
        float glint=max(0.,dot(reflect(-view,face),vec3(-.32,.82,.47)));
        color+=vec3(.91,1.,1.)*pow(glint,15.);
      }else if(rim.x<0.){
        float depth=abs(rim.x);
        float fresnel=pow(1.-abs(dot(view,n)),2.);
        vec3 chip=texture2D(flow,vec2(uv.x+uv.y,depth*.18)*2.3+grain.rg*.14).rgb;
        vec3 deep=mix(vec3(.022,.2,.45),vec3(.067,.65,.88),.07+.34*chip.g+.34*grain.g);
        color=mix(deep,vec3(.82,.97,1.),min(1.,.19+.51*fresnel+.51*exp(-depth*7.)+.24*grain.r));
      }else{
        float w=clamp(fwidth(rim.x),.002,.009);
        float size=(.003+.004*grain.r+.005*rim.y)*open;
        float dark=1.-smoothstep(size,size+w*1.4,rim.x);
        float white=1.-smoothstep(.0007,.0017+w*.84,abs(rim.x-size*.89+.001));
        float pressure=exp(-35.*rim.x)*(.27+.6*grain.b);
        color=mix(color,vec3(.87,.995,1.),pressure*open);
        color=mix(color,vec3(.019,.138,.28),dark*open*.91);
        color+=open*vec3(.56,.87,.98)*white;
      }
      float flash=pow(max(0.,dot(n,normalize(vec3(.36,.89,.26)))),18.);
      color+=vec3(.52,.83,1.)*(.52*flash+.27*float(rim.y>2.5));
      color+=vec3(.09,.14,.17)*exp(-22.*abs(time))*(1.-calm);
      gl_FragColor=vec4(color,1.);
    }`,
  })
  const shell = new T.Mesh(icePieces(), material)
  shell.name = '湖面の薄氷'
  shell.visible = false
  shell.frustumCulled = false
  scene.add(shell)
  return (frame) => {
    const diving = frame.phase === 'RESCUE'
    shell.visible = !!(frame.ice && (frame.breakIce || (diving && frame.age < 0.44)))
    if (!shell.visible) return
    time.value = frame.fractureTime ?? (diving ? frame.age : frame.age - tuning.plunge)
    calm.value = frame.reduced || frame.comfort ? 1 : 0
    if (diving) {
      const vertical = riverStation(riverRail.start)
      shell.position.copy(vertical.at(0, tuning.eye, 1.64))
      shell.quaternion.copy(vertical.q)
    } else {
      const impact = station(lakeCenter)
      shell.position.copy(impact.at(0, tuning.floors[3] + 0.009))
      shell.quaternion.copy(impact.q)
      shell.rotateX(-Math.PI / 2)
    }
  }
}
