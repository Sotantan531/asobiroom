import * as T from '../billiards/vendor/three.module.min.js'
import { Carving } from './temple-geometry.js'
import { cues, finalCue, smooth, clamp, mix } from './ride.mjs'
import { seed } from './surface.js'

const { sin, cos, PI } = Math
const wood = 0,
  brass = 1,
  bevel = 2,
  iron = 3,
  velvet = 4,
  gem = 5
const both = [-1, 1]
function head(g, x, y, z, r, metal = brass, n = 10) {
  const ring = (d, depth) =>
    Array.from({ length: n }, (_, i) => {
      const a = (2 * PI * i) / n
      return [x + cos(a) * d * r, y + sin(a) * d * r, z + r * depth]
    })
  g.strip(ring(1, 0), ring(0.78, 0.33), metal)
  g.strip(ring(0.78, 0.33), ring(0.42, 0.53), metal === gem ? gem : bevel)
  g.face(ring(0.42, 0.53), metal)
}

// All dimensions are in chest widths. The barrel lid is built in the local
// frame of the rear hinge, with a velvet liner and a separate brass lip.
function chest() {
  const g = new Carving()
  const lid = new Carving()
  for (let i = 0; i < 4; i++) {
    const y = -0.376 + i * 0.095
    for (const s of both) {
      g.block(0, y, s * 0.286, 0.96, 0.093, 0.038, wood, 0.006, 0.81 + i * 0.055)
      g.block(s * 0.455, y, 0, 0.054, 0.093, 0.565, wood, 0.005)
    }
  }
  g.block(0, -0.395, 0, 0.962, 0.065, 0.59, iron)
  g.block(0, -0.237, 0, 0.875, 0.08, 0.541, velvet, 0.006)
  for (const y of [-0.409, -0.062]) {
    for (const s of both) {
      g.block(0, y, s * 0.29, 0.98, 0.064, 0.066, brass, 0.011)
      g.block(s * 0.456, y, 0, 0.066, 0.064, 0.56, brass, 0.011)
    }
  }
  // Pillowed oak slats and the underside of the arch.
  function span(x, w, r, low, high, m) {
    const arc = (a, u) => {
      const v = 0.302 + r * cos(a)
      return [
        [x - w, u * sin(a) - 0.028, v],
        [x + w, u * sin(a) - 0.028, v],
      ]
    }
    const a = arc(low, r),
      b = arc(high, r)
    lid.face([a[0], a[1], b[1], b[0]], m)
  }
  for (let j = 0; j < 13; j++) {
    const a = (j * PI) / 13,
      b = ((j + 1) * PI) / 13
    span(0, 0.474, 0.291, a, b, iron)
    span(0, 0.475, 0.304, a + 0.007, b - 0.007, wood)
    span(0, 0.448, 0.269, a, b, velvet)
    for (const side of both) {
      for (const [x, w] of [
        [0.438, 0.044],
        [0.255, 0.029],
      ]) {
        span(x * side, w, 0.319, a, b, brass)
        for (const d of both) span(x * side + w * d, 0.006, 0.322, a, b, bevel)
      }
      const at = (u, r) => [0.474 * side, r * sin(u) - 0.028, 0.302 + r * cos(u)]
      lid.face([at(a, 0.3), at(b, 0.3), [0.474 * side, -0.028, 0.302]], wood)
      lid.face([at(a, 0.305), at(b, 0.305), at(b, 0.247), at(a, 0.247)], brass)
    }
  }
  for (const s of both) {
    lid.block(0, -0.032, 0.302 + 0.29 * s, 0.985, 0.046, 0.067, brass, 0.005)
    lid.block(0.451 * s, -0.032, 0.302, 0.078, 0.046, 0.561, brass, 0.005)
    for (const x of [0.435, 0.255]) {
      const w = x > 0.4 ? 0.092 : 0.064
      g.block(x * s, -0.237, 0.309, w, 0.406, 0.043, brass, 0.01)
      for (const y of [-0.36, -0.24, -0.12]) head(g, x * s, y, 0.332, 0.017)
      for (const a of [0.21, 0.62, 1.03])
        head(lid, x * s, 0.323 * sin(a) - 0.028, 0.302 + 0.324 * cos(a), 0.016)
    }
    g.block(s * 0.465, -0.223, 0, 0.066, 0.391, 0.103, brass, 0.009)
    g.block(0.37 * s, -0.44, 0, 0.159, 0.064, 0.62, iron, 0.014)
    g.block(0.37 * s, -0.447, 0.273, 0.138, 0.062, 0.089, brass, 0.013)
  }
  for (const side of both)
    for (let i = 0; i < 5; i++) head(g, side * (0.07 + i * 0.066), -0.408, 0.325, 0.012)
  g.block(0, -0.158, 0.322, 0.216, 0.228, 0.048, iron, 0.009)
  g.block(0, -0.166, 0.351, 0.18, 0.17, 0.029, brass, 0.008)
  head(g, 0, -0.149, 0.371, 0.045, iron)
  g.block(0, -0.186, 0.384, 0.037, 0.066, 0.012, iron, 0.004)
  lid.block(0, 0.011, 0.633, 0.146, 0.139, 0.035, brass, 0.009)
  head(lid, 0, 0.017, 0.663, 0.074, gem, 8)
  return [g.geometry(), lid.geometry()]
}

function metalwork(uniforms) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    uniforms,
    vertexShader: `
      attribute vec2 finish;
      varying vec3 p,N;
      varying vec2 surface;
      void main(){
        p=position;
        N=normalMatrix*normal;
        surface=finish;
        vec4 eye=modelViewMatrix*vec4(position,1.);

        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform sampler2D wood;
      uniform float opacity,lift,age;
      varying vec3 p,N;
      varying vec2 surface;
      void main(){
        vec3 n=normalize(N);if(n.z<0.)n=-n;
        float m=surface.x;
        vec3 light=normalize(vec3(-.48,.8,.68));
        vec3 direction=vec3(0.,0.,1.);
        float diffuse=max(0.,dot(light,n));
        vec3 r=reflect(-direction,n);
        float line=pow(max(0.,dot(r,normalize(vec3(.25,.6,.54)))),13.);
        float stripe=1.-smoothstep(.05,.15,abs(r.y-.19+.21*r.x));
        float flash=exp(-51.*pow(abs(p.x-.52*sin(age*2.1)+.16*p.y),2.));
        vec3 grain=texture2D(wood,vec2(p.x*.84+.27*p.z,(p.y-.42*p.z)*1.44)).rgb;
        vec3 oak=mix(vec3(.194,.028,.011),vec3(.94,.267,.038),smoothstep(.12,.83,grain.r));
        vec3 color=oak*(.46+.89*diffuse)*surface.y+.12*stripe;
        if(m>.5){
          vec3 gold=mix(vec3(.49,.175,.021),vec3(1.,.758,.185),.2+.58*diffuse+.2*grain.r);
          gold+=vec3(1.,.86,.41)*(.45*stripe+.58*line+.4*flash);
          color=gold;
          if(m>1.5)color+=vec3(.28,.27,.19);
          if(m>2.5)color=vec3(.043,.028,.046)+.078*diffuse;
          if(m>3.5)color=vec3(.2,.018,.009)+vec3(1.,.69,.25)*lift;
          if(m>4.5)color=vec3(.02,.73,.59)*(.51+.88*diffuse)+.7*line;
        }
        gl_FragColor=vec4(color,opacity);
      }`,
  })
}

// A packed sphere splits into tapered volumes. Shared exterior vertices
// keep the silhouette continuous until the instant of the powder burst.
function snowShell() {
  const seedMesh = new T.IcosahedronGeometry(0.43, 2)
  const attr = seedMesh.getAttribute('position')
  const vertices = [],
    axis = [],
    uv = []
  const rand = seed(1483)
  for (let i = 0; i < attr.count; i += 3) {
    const points = Array.from({ length: 3 }, (_, k) => {
      const p = new T.Vector3().fromBufferAttribute(attr, i + k)
      return p.multiplyScalar(
        1 +
          0.037 * sin(16 * p.x + 5 * p.z) * cos(21 * p.y - 8 * p.x) +
          0.018 * sin(51 * p.x - 4 * p.y + 19 * p.z),
      )
    })
    const normal = points.reduce((v, p) => v.add(p), new T.Vector3()).normalize()
    const core = normal.clone().multiplyScalar(0.23)
    const t = rand()
    function add(p, surface) {
      vertices.push(...p.toArray())
      axis.push(...normal.toArray(), t)
      uv.push(surface)
    }
    for (const p of points) add(p, 1)
    for (let k = 0; k < 3; k++) {
      add(points[k], 0)
      add(points[(k + 1) % 3], 0)
      add(core, 0)
    }
  }
  seedMesh.dispose()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(axis, 4))
  g.setAttribute('shell', new T.Float32BufferAttribute(uv, 1))
  g.computeVertexNormals()
  return g
}

function powdered(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    side: T.DoubleSide,
    vertexShader: `
      uniform float split,calm;
      attribute vec4 seed;
      attribute float shell;
      varying vec3 N,bump;
      varying float crust,fade;
      void main(){
        float t=max(0.,split-.084*seed.w);
        vec3 centre=seed.xyz*.33;
        vec3 v=position-centre;
        vec3 axis=normalize(vec3(seed.z,seed.w+.1,-seed.x));
        float a=12.*t*(seed.w-.51);
        float spin=mix(a,0.,calm);
        vec3 p=centre+(v*cos(spin)+cross(axis,v)*sin(spin)+axis*dot(v,axis)*(1.-cos(spin)))*(1.-smoothstep(.01,.37,t));
        p+=(1.-calm)*vec3(seed.x*(.92+1.21*seed.w),seed.y*1.7+.18-2.2*t,seed.z*.7)*t;
        N=normalMatrix*mix(normal,normalize(position),shell*.91);
        crust=shell;
        bump=position;
        fade=1.-smoothstep(.14,.47,t);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float opacity;
      // Snow is packed throughout the ball. Sample the three-dimensional
      // surface so the texture cannot stretch around a projected pole.
      float hashSnow(vec3 p){
        p=fract(p*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yxz+19.19);
        return fract((p.x+p.y)*p.z);
      }
      float snow(vec3 p){
        vec3 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        const vec3 s=vec3(0.,1.,0.);
        return mix(
          mix(mix(hashSnow(a),hashSnow(a+s.yxx),f.x),mix(hashSnow(a+s.xyx),hashSnow(a+s.yyx),f.x),f.y),
          mix(mix(hashSnow(a+s.xxy),hashSnow(a+s.yxy),f.x),mix(hashSnow(a+s.xyy),hashSnow(a+s.yyy),f.x),f.y),f.z);
      }
      varying vec3 N,bump;
      varying float crust,fade;
      void main(){
        float coarse=snow(bump*14.);
        float grain=snow(bump*44.);
        float dust=hashSnow(floor(bump*177.));
        vec3 n=normalize(N+.19*(vec3(coarse,grain,dust)-.5));
        float d=dot(n,normalize(vec3(-.45,.83,.55)));
        float edge=pow(1.-abs(n.z),2.);
        float light=.39+.48*d+.12*(coarse-.5)+.21*(grain-.5);
        vec3 powder=mix(vec3(.19,.39,.68),vec3(.74,.886,1.),smoothstep(-.24,.47,light));
        powder=mix(powder,vec3(1.,.995,.965),smoothstep(.35,.89,light));
        powder+=.211*edge+.088*(dust-.5)+.144*smoothstep(.88,.97,dust);
        gl_FragColor=vec4(powder*mix(.82,1.,crust),opacity*fade);
      }`,
  })
}

function flare(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float age,split,white,calm;
      varying vec2 v;
      void main(){
        float radius=length(v);
        float a=atan(v.y,v.x);
        float l=age*(1.-calm);
        float rays=pow(.5+.5*cos(12.*a+2.3*l+sin(5.*a-l)),5.)
          +pow(.5+.5*sin(27.*a-3.*l),9.)*.51;
        float burst=smoothstep(0.,.21,split)*(1.-smoothstep(.29,.92,split));
        float haze=exp(-14.*radius*radius)*(.64+.86*rays);
        vec3 tint=mix(vec3(1.,.61,.097),vec3(.56,.92,1.),white);
        gl_FragColor=vec4(tint,burst*haze*(1.-.64*calm)*(1.-smoothstep(.36,.5,radius)));
      }`,
  })
}

export function parcels(surface) {
  const scene = new T.Scene()
  // Each panel has its own vanishing point. A common centre camera would
  // expose the other side of each box. Offset the frustum, not the model.
  const camera = new T.PerspectiveCamera(42, 1, 0.04, 160)
  const [base, cover] = chest()
  const snow = snowShell()
  const halo = new T.PlaneGeometry(2.1, 2.1)
  const uniforms = { wood: surface.wood, rock: surface.rock }
  for (const key of ['opacity', 'lift', 'age', 'split', 'calm', 'white']) uniforms[key] = { value: 0 }
  const metal = metalwork(uniforms),
    powder = powdered(uniforms),
    light = flare(uniforms)
  const pieces = [-1, 0, 1].map((sign) => {
    const root = new T.Group(),
      box = new T.Group()
    scene.add(root)
    const hull = new T.Mesh(base, metal),
      lid = new T.Mesh(cover, metal)
    const ball = new T.Mesh(snow, powder),
      rays = new T.Mesh(halo, light)
    ball.frustumCulled = false
    lid.position.z = -0.302
    box.add(hull, lid)
    hull.renderOrder = 1
    lid.renderOrder = 2
    rays.position.z = -0.6
    root.add(box, ball, rays)
    return { sign, root, box, ball, lid }
  })
  let bounds, triple
  function resize() {
    bounds = null
  }
  function draw(renderer, f) {
    if (f.phase !== 'QUESTION_INTRO' || f.stage !== 4 || f.age < cues.choices) return
    const { ice, age } = f
    const calm = f.reduced || f.comfort
    const { land, open } = finalCue
    const drop = age - land
    const t = age - open
    const flight = clamp((age - cues.choices) / (land - cues.choices))
    const scale = calm ? 1 : 0.073 + 0.927 * smooth(flight) * (0.58 + 0.42 * flight)
    const bounce = calm ? 0 : drop < 0 ? 0 : Math.sin(drop * 31) * Math.exp(-drop * 12)
    const hinge = smooth(t / 0.34)
    const depart = calm ? 0 : smooth((t - 0.29) / 0.48)
    uniforms.age.value = age
    uniforms.split.value = t
    uniforms.white.value = ice ? 1 : 0
    uniforms.calm.value = calm ? 1 : 0
    uniforms.lift.value = hinge
    uniforms.opacity.value =
      smooth(flight * 5) * (1 - smooth((t - (ice ? 0.21 : 0.39)) / (ice ? 0.38 : 0.45)))
    if (!bounds || f.triple !== triple) {
      triple = f.triple
      bounds = document.getElementById('parcels').getBoundingClientRect()
    }
    const { left, top, width, height } = bounds
    const { clientWidth: w, clientHeight: h } = renderer.domElement
    const cx = left + 0.5 * width,
      cy = top + 0.5 * height
    const focus = h / (2 * Math.tan((camera.fov * PI) / 360))
    const clear = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    for (const p of pieces) p.root.visible = false
    for (const { root, box, lid, ball, sign } of pieces) {
      if (sign === 0 && !triple) continue
      root.visible = true
      box.visible = !ice
      ball.visible = ice
      const dive = calm ? 0 : (1 - scale) * (0.035 + 0.13 * flight)
      const rest = ice ? 0.014 : -0.028
      const x = cx + sign * 0.5 * width * scale
      const y = cy - height * (dive - rest - 0.044 * bounce - (ice ? 0 : 0.33 * depart))
      camera.setViewOffset(w, h, w * 0.5 - x, h * 0.5 - y, w, h)
      const span = height * scale * (ice ? 0.987 : 0.765) * (1 - 0.022 * bounce)
      root.position.set(0, 0, -focus / span)
      box.rotation.set(0.152 + 0.016 * bounce, 0, 0)
      lid.rotation.x =
        -1.94 * hinge +
        (calm ? 0 : 0.074 * sin(Math.max(0, t - 0.34) * 24) * Math.exp(-12 * Math.max(0, t - 0.34)))
      ball.rotation.set(calm ? 0 : 0.72 * (1 - scale), 0, 0)
      renderer.render(scene, camera)
      root.visible = false
    }
    renderer.autoClear = clear
  }
  function dispose() {
    scene.clear()
    for (const asset of [base, cover, snow, halo, metal, powder, light]) asset.dispose()
  }
  return { draw, resize, dispose }
}
