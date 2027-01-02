import * as T from '../billiards/vendor/three.module.min.js'
import { Carving } from './temple-geometry.js'
import { seed } from './surface.js'
import { tuning } from './ride.mjs'

const gravity = 9.81
const { sin, cos, PI } = Math

// Rolled edge, raised outer bead and a recessed face on both sides.
function die() {
  const g = new Carving()
  const rim = [
    [0.066, 1],
    [0.107, 0.937],
    [0.107, 0.821],
    [0.071, 0.759],
  ]
  const profile = rim
    .map(([h, r]) => [-h, r])
    .reverse()
    .concat(rim)
  g.lathe(
    0,
    0,
    profile.map(([h, r]) => [h, r, 2]),
    16,
  )
  for (const side of [-1, 1])
    g.face(
      Array.from({ length: 16 }, (_, i) => {
        const a = (-side * i * PI) / 8
        return [cos(a) * 0.759, side * 0.071, sin(a) * 0.759]
      }),
      2,
    )
  return g.geometry()
}

// Rays cut into the coin faces echo the sun on the treasure doors.
// Warm pillar reflections sweep over the relief as the discs tumble.
function polish() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      attribute vec2 finish;
      varying vec3 N, V, local;
      varying float metal;
      void main(){
        mat4 m=modelViewMatrix;
        #ifdef USE_INSTANCING
        m=m*instanceMatrix;
        #endif
        vec4 eye=m*vec4(position,1.);
        N=mat3(m)*normal;
        V=-eye.xyz;
        local=position;
        metal=finish.x;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec3 N, V, local;
      varying float metal;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 r=reflect(-v,n);
        float windowLight=pow(max(0.,r.x*.54+r.y*.78+r.z*.31),8.);
        float band=.5+.5*cos(11.*r.x+5.*r.y+6.*r.z);
        float glint=smoothstep(.92,1.,band);
        vec3 light;
        if(metal>6.) {
          // Two refracted reflections on each cut flank of the emerald.
          vec3 ray=refract(-v,faceforward(n,-v,n),.63);
          float facet=.5+.5*sin(12.*ray.x+17.*ray.y+9.*ray.z);
          float edge=pow(1.-min(1.,abs(dot(n,v))),3.);
          light=mix(vec3(.002,.10,.056),vec3(.003,.78,.54),facet*facet);
          light+=vec3(.008,.17,.22)*band+vec3(.14,.8,.9)*edge;
          light+=vec3(.96,1.,.91)*(windowLight*.65+glint*.43);
        }else{
          float radius=length(local.xz);
          float sun=.48+.18*cos(8.*atan(local.z,local.x+.0001));
          float mark=1.-smoothstep(.0,.062,abs(radius-sun));
          float stamp=1.-.65*mark-.43*(1.-smoothstep(.01,.068,abs(radius-.728)));
          float edge=smoothstep(.72,.96,radius);
          float sheen=.25+.73*band+windowLight*2.+edge*.74;
          light=vec3(1.,.465,.031)*stamp*sheen;
          light+=vec3(1.,.93,.56)*(glint*1.32+edge*windowLight);
          light*=.68+.58*abs(dot(n,normalize(vec3(-.4,.88,.6))));
        }
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

function glimmer() {
  const star = new T.Mesh(
    new T.PlaneGeometry(3.7, 3.7),
    new T.ShaderMaterial({
      uniforms: { pulse: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 st;
      void main(){
        st=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      uniform float pulse;
      void main(){
        vec2 p=st-vec2(.083,.057);
        vec2 q=abs(mat2(.96,.28,-.28,.96)*p);
        float ray=pow(max(0.,1.-length(q)*3.7),3.)*exp(-120.*min(q.x,q.y));
        float halo=exp(-dot(st,st)*29.);
        float light=exp(-dot(q,q)*300.);
        gl_FragColor=vec4(vec3(.012,.32,.28)*halo*(.39+.45*pulse)+
          vec3(1.,1.,.78)*pulse*(2.47*ray+.45*light),1.);
      }`,
    }),
  )
  return star
}

// Approximate the stepped dais and the sloping piles at either side.
// Work in chest-local coordinates, with the front of the chest at z=.83.
function floor(x, z) {
  const step = Math.min(4, Math.floor((3 - z) / 0.3345))
  const h = step < 0 ? -0.08 : step * 0.145 - 0.074
  const pile = 1.93 - 0.46 * Math.hypot(Math.abs(x) - 4.47, z)
  return Math.max(h, pile)
}

function scatter(i, rand) {
  const side = i % 2 === 0 ? 1 : -1
  const bank = i % 3 === 0
  const radius = 0.115 + rand() * 0.065
  const x = side * (0.77 + rand() * 0.86),
    z = 0.11 - rand() * 0.55
  const y = 2.63 + rand() * 0.12
  const vy = 3.17 + rand() * 2.52
  const endX = side * (bank ? 3.35 + rand() * 1.45 : 0.17 + rand() * 2.84)
  const endZ = bank ? 0.38 + rand() * 2.3 : 1.7 + rand() * 1.75
  const ground = floor(endX, endZ)
  const impactSpeed = Math.sqrt(vy * vy + 2 * gravity * (y - ground - radius))
  const flight = (vy + impactSpeed) / gravity
  const bounce = (2 * impactSpeed * (0.2 + rand() * 0.18)) / gravity
  const launch = (i < 64 ? tuning.coins : tuning.lastRun) + rand() ** 1.7 * 0.59
  return {
    x,
    y,
    z,
    vy,
    radius,
    flight,
    launch,
    bounce,
    vx: (endX - x) / flight,
    vz: (endZ - z) / flight,
    spin: (rand() * 13 + 10) * side,
    axis: rand() * PI,
  }
}

export function windfall(vault, gem, depth) {
  const random = seed(3921)
  const flights = Array.from({ length: 112 }, (_, i) => scatter(i, random))
  const metal = polish()
  gem.material = metal
  const stars = glimmer()
  const coins = new T.InstancedMesh(die(), metal, flights.length)
  coins.instanceMatrix.setUsage(T.DynamicDrawUsage)
  coins.frustumCulled = false
  coins.position.z = -depth
  vault.add(coins, stars)
  const pose = new T.Object3D()
  function update(t, steady) {
    stars.visible = gem.visible
    coins.visible = false
    if (!gem.visible) return
    stars.position.copy(gem.position)
    stars.position.z += 0.679
    stars.scale.copy(gem.scale)
    const gleam = (t - 3.25) * 5
    const flash = (t - tuning.lastRun - 0.13) * 4
    stars.material.uniforms.pulse.value = steady
      ? 0.23
      : 0.11 + 0.75 * Math.exp(-gleam * gleam) + 0.83 * Math.exp(-flash * flash)
    if (steady) return
    let n = 0
    // Sample parabolas directly from the ride clock so a pause, a skipped
    // frame or a restart cannot accumulate impulses or leave coins behind.
    for (const c of flights) {
      const elapsed = t - c.launch
      if (elapsed < 0) continue
      const air = Math.min(c.flight, elapsed)
      const after = elapsed - air
      const skip = Math.min(after, c.bounce * 1.32)
      const travel = air + skip * 0.14
      const x = c.x + c.vx * travel,
        z = c.z + c.vz * travel
      const spin = c.spin * (air + 0.39 * skip)
      // Meet the floor rim-first, then lose angular velocity over two hops.
      const u = skip / (c.bounce * 1.32)
      const tilt =
        after === 0
          ? c.spin * (air - c.flight) + Math.sign(c.spin) * PI * 0.5
          : Math.sign(c.spin) * PI * (0.5 + 1.5 * u * (2 - u))
      const h =
        after <= c.bounce
          ? after * (c.bounce - after)
          : Math.max(0, (after - c.bounce) * (c.bounce * 1.32 - after))
      const y =
        after === 0
          ? c.y + c.vy * air - gravity * air * air * 0.5
          : floor(x, z) + gravity * h * 0.5 + c.radius * (0.1 + 0.9 * Math.abs(sin(tilt)))
      pose.position.set(x, y, z)
      pose.rotation.set(tilt, c.axis + spin * 0.21, 0, 'YXZ')
      pose.scale.setScalar(c.radius)
      pose.updateMatrix()
      coins.setMatrixAt(n++, pose.matrix)
    }
    coins.visible = n > 0
    coins.count = n
    coins.instanceMatrix.needsUpdate = true
  }
  return {
    update,
    dispose() {
      coins.dispose()
      coins.geometry.dispose()
      metal.dispose()
      stars.geometry.dispose()
      stars.material.dispose()
    },
  }
}
