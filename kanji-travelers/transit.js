// Inter-area flight. The current world is exchanged for the destination
// behind the opaque part of the tunnel. All motion follows the game clock.
import * as T from '../billiards/vendor/three.module.min.js'
import { travelCover } from './flight.mjs'

const tunnel = `
varying vec2 screen;
uniform float path, ratio, cover;
uniform int route;
float rand(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 a=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(rand(a),rand(a+vec2(1.,0.)),u.x),mix(rand(a+vec2(0.,1.)),rand(a+1.),u.x),u.y);
}
float clouds(vec2 p){
  float a=.52;
  float f=0.;
  for(int i=0;i<4;++i){
    f+=a*noise(p);
    p=mat2(1.69,1.21,-1.21,1.69)*p+9.41;
    a*=.51;
  }
  return f;
}
void main(){
  vec2 uv=screen*vec2(ratio,1.);
  float r=length(uv);
  vec2 dir=uv/max(.001,r);
  float z=1./(.18+r)+path*3.4;
  float a=atan(uv.y,uv.x);
  float shine=pow(max(0.,1.-r*.78),3.);
  float trace=pow(noise(80.*dir),8.);
  vec3 c;
  if(route==0){
    vec2 p=dir*2.45+vec2(z*.85,z);
    float n=clouds(p*1.85)+.17*sin(z*3.1+clouds(p)*4.);
    float light=.5+.5*dot(dir,vec2(-.54,.84));
    c=mix(vec3(.015,.21,.64),vec3(.51,.89,1.),.5*light+.53*shine);
    c=mix(c,mix(vec3(.29,.62,.94),vec3(1.,.99,.96),.55*light+.45*n),smoothstep(.12,.78,n));
    c+=vec3(1.,.7,.31)*(.3*pow(light,14.)+.22*trace);
    c+=.3*smoothstep(.53,.74,n)*light;
  } else if (route==1){
    float wave=sin(14.*a+z*5.)*.5+.5;
    float bands=pow(abs(sin(z*4.5+a*2.)),10.);
    c=mix(vec3(.035,.009,.16),vec3(.08,.3,.67),clouds(dir*8.+z)*wave);
    c+=vec3(.04,.72,.97)*(.29*bands+trace)+vec3(.24,.085,.38)*wave;
  } else if(route==2){
    vec2 v=mat2(.69,.72,-.72,.69)*dir;
    float f=clouds(v*3.2+vec2(z*.47,-z*.29));
    c=mix(vec3(.006,.025,.12),vec3(.44,.069,.85),f*f);
    c+=vec3(.06,.3,.94)*pow(.5+.5*sin(8.*a+f*7.+z*.8),4.)*f;
    c+=vec3(.5,.72,1.)*trace*(.87+.24*sin(11.*z));
  } else {
    float n=clouds(dir*5.+z*.6);
    float caustic=pow(1.-abs(n-.52)*1.8,7.);
    float v=.5+.5*sin(z*3.4+11.*n+4.*a);
    c=mix(vec3(.006,.023,.105),vec3(.016,.43,.61),.42*n+.36*v+.22*dir.y);
    c+=vec3(.05,.68,.88)*(.35*caustic+.32*trace+.16*sin(8.*z+4.*a)*v);
  }
  c+=shine*vec3(.81,.94,1.)*(.68+.8*path);
  c*=1.-.36*smoothstep(.36,1.65,r);
  gl_FragColor=vec4(c,cover);
}`

// Concentric gate meshes pass the camera at different depths, each with
// an independently rotating scale, luminous enamel and swept highlights.
const rings = `
uniform float cover;
uniform int route;
varying vec2 dial;
varying float idx;
const float PI=3.14159265;
float band(float x,float width){return 1.-smoothstep(width,width+.012,abs(x));}
void main(){
 float r=length(dial);
 float a=atan(dial.y,dial.x);
 float b=a/PI;
 float rim=band(r-.97,.008)+.52*band(r-.992,.003);
 float v=.5+.5*cos(a*3.+idx*4.);
 vec3 c;
 float f;
 if(route==1){
    float major=step(.83,cos(12.*a));
    float minor=step(.58,cos(60.*a));
    float mark=major*band(r-.881,.067)+minor*band(r-.931,.022);
    f=rim+mark+band(r-.785,.008)+.6*band(r-.811,.003);
    c=mix(vec3(.98,.37,.095),vec3(1.,1.,.84),.2+.79*v);
 }else{
    float sectors=route==3?5.:route==2?9.:4.;
    float arcs=pow(.5+.5*sin(a*sectors+idx),3.);
    f=rim*arcs+.56*band(r-.91,.004)*step(.15,sin(a*sectors*2.));
    c=route==2?vec3(.7,.58,1.):vec3(.45,1.,1.);
 }
 gl_FragColor=vec4(c,cover*clamp(f,0.,.93));
}`

function layer(geometry, uniforms, vertexShader, fragmentShader, count = 0) {
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    blending: count ? T.AdditiveBlending : T.NormalBlending,
    depthWrite: false,
    depthTest: false,
    transparent: true,
  })
  const mesh = count ? new T.InstancedMesh(geometry, material, count) : new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}
export function transit() {
  const portal = new T.Scene()
  const u = { cover: { value: 0 }, path: { value: 0 }, ratio: { value: 1 }, route: { value: 0 } }
  const glass = layer(
    new T.PlaneGeometry(2, 2),
    u,
    `
    varying vec2 screen;
    void main(){screen=position.xy;gl_Position=vec4(screen,0.,1.);}`,
    tunnel,
  )
  const gates = layer(
    new T.RingGeometry(0.76, 1, 144),
    u,
    `
    varying vec2 dial;varying float idx;
    void main(){dial=position.xy;idx=float(gl_InstanceID);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    rings,
    7,
  )
  const shower = layer(
    new T.PlaneGeometry(1, 1),
    u,
    `
    varying vec2 p;
    void main(){
      p=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    `
    varying vec2 p; uniform float cover;uniform int route;
    void main(){
      float f=1.-smoothstep(.1,1.,length(p));
      if(route==3) f=.13*f+exp(-130.*pow(abs(length(p)-.69),2.))*.51+exp(-16.*dot(p+.34,p+.34));
      gl_FragColor=vec4(route==1?vec3(1.,.84,.46):vec3(.66,.93,1.),cover*f*.85);
    }`,
    220,
  )
  gates.renderOrder = 1
  shower.renderOrder = 2
  portal.add(glass, gates, shower)
  const x = new T.Object3D()
  return {
    draw(renderer, cam, route, p, reduced) {
      const amount = travelCover(p)
      if (!amount) return
      const path = reduced ? 0.5 : p
      u.cover.value = amount
      u.route.value = route
      u.path.value = path
      u.ratio.value = cam.aspect
      gates.visible = shower.visible = !reduced
      const fit = Math.min(1, cam.aspect)
      for (let i = 0; i < gates.count; i++) {
        const z = 1 + ((i * 6 + 42 - path * 30) % 42)
        x.position.set(0.42 * Math.sin(i * 2.4), 0.21 * Math.cos(i), -z)
        x.scale.setScalar((route === 1 ? 4.65 : 6.6) * fit)
        x.rotation.z = i + (i % 2 ? 1 : -1) * path * 1.13
        x.updateMatrix()
        gates.setMatrixAt(i, x.matrix)
      }
      for (let i = 0; i < shower.count; i++) {
        const a = i * 2.39996 + (route === 3 ? -0.46 : 0.09) * p
        const k = ((i * 41) % 97) / 97
        const r = 2.15 + 5.9 * k
        const z = 1 + ((i * 3.423 + 80 - p * (26 + 13 * k)) % 40)
        const size = route === 3 ? 0.03 + 0.22 * k : 0.021 + 0.07 * k
        x.position.set(r * Math.cos(a), r * Math.sin(a), -z)
        x.rotation.z = a
        x.scale.set(route === 3 ? size : size * (route === 2 ? 49 : 16), size, 1)
        x.updateMatrix()
        shower.setMatrixAt(i, x.matrix)
      }
      gates.instanceMatrix.needsUpdate = shower.instanceMatrix.needsUpdate = true
      renderer.render(portal, cam)
    },
    dispose() {
      for (const m of [glass, gates, shower]) {
        m.geometry.dispose()
        m.material.dispose()
        m.dispose?.()
      }
    },
  }
}
