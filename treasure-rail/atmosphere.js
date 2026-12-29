import * as T from '../billiards/vendor/three.module.min.js'
import { seed, eddies } from './surface.js'
import { station, forest, shrine, mine, ruins, riverContact } from './course.js'
import { veil } from './world.js'
import { smooth, clamp } from './ride.mjs'

const plunge = (f) => f.phase === 'WRONG' && (f.stage === 2 || f.stage === 3)

// A travelling sheet of aerated water crosses the lens at impact. The
// crest is opaque before the camera would pass through the river surface.
// Independent scales of buoyant air pockets stay round in either orientation.
function spray(scene) {
  const uniforms = { elapsed: { value: 0 }, motion: { value: 1 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      uniform float elapsed;
      varying vec2 v;
      varying float aspect;
      void main(){
        v=uv;
        aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        gl_Position=elapsed<-.086 ? vec4(2.,2.,2.,1.) : vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      uniform float elapsed,motion;
      varying vec2 v;
      varying float aspect;

      vec3 hash(vec2 p){
        vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
        n+=dot(n,n.yxz+33.33);
        return fract((n.xxy+n.yxx)*n.zyx);
      }
      float noise(vec2 p){
        vec2 a=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a).x,hash(a+vec2(1,0)).x,f.x),
          mix(hash(a+vec2(0,1)).x,hash(a+vec2(1,1)).x,f.x),f.y);
      }
      float bubbles(vec2 p,float t,float drift) {
        p.y-=t*drift;
        p.x+=.17*sin(p.y*1.76+drift+t*2.);
        vec3 seed=hash(floor(p));
        vec2 q=fract(p)-.5+(seed.xy-.5)*.36;
        q.y*=1.19+.17*sin(t*5.+seed.x*9.);
        vec2 uv=q/(.045+.235*seed.z*seed.z);
        float r=length(uv);
        float rim=1.-smoothstep(.017,.19,abs(r-.84));
        float gleam=exp(-13.*dot(uv-vec2(-.31,.39),uv-vec2(-.31,.39)));
        return (.52*rim+.99*gleam+.12*(1.-smoothstep(.6,.93,r)))*(.51+.49*seed.x);
      }
      void main(){
        float t=max(elapsed,0.)*motion;
        vec2 p=(v-.5)*vec2(aspect,1.);
        vec2 adv=p-vec2(0.,t*.91);
        float n=noise(adv*5.);
        float mist=n*.47+.27*noise(adv*13.+n*3.)+.17*noise(adv*35.-t*5.)+.09*noise(adv*97.+t*3.);
        float surge=1.-smoothstep(.093,.431,elapsed);
        float wake=elapsed*10.8-v.y+.34+pow(abs(v.x-.5)*2.,3.)*.36+.98*(mist-.5);
        float alpha=smoothstep(-.13,.06,wake);
        float froth=smoothstep(.29,.68,mist+.153*surge);
        float light=smoothstep(.04,1.,v.y)*(.55+.45*noise(vec2(p.x*9.+p.y*.7,t*.4)));
        vec3 deep=mix(vec3(.012,.118,.247),vec3(.036,.612,.769),light+.18*mist);
        float white=surge*(.36+.59*froth)+.24*(1.-surge)*froth;
        vec3 c=mix(deep,vec3(.91,.993,1.),white);
        float air=bubbles(p*9.,t,5.)+.89*bubbles(p*21.+.83,t,9.)+.72*bubbles(p*57.,t,18.);
        c+=vec3(.91,1.,1.)*(air*(.93-.33*surge)+.09*noise(adv*210.)*surge);
        c*=1.-.29*smoothstep(.26,.69,elapsed);
        gl_FragColor=vec4(c,alpha);
      }`,
  })
  const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  sheet.renderOrder = 1000
  sheet.frustumCulled = false
  scene.add(sheet)
  return (f) => {
    const elapsed = f.age - riverContact
    // Compile at takeoff. Until the spray reaches the lens the two
    // triangles are entirely clipped, with no full-screen shading cost.
    sheet.visible = plunge(f)
    uniforms.elapsed.value = elapsed
    uniforms.motion.value = f.reduced || f.comfort ? 0.35 : 1
  }
}

export function particles(scene) {
  const impact = spray(scene)
  const rand = seed(19),
    n = 660,
    attr = new Float32Array(n * 3)
  for (let i = 0; i < attr.length; i++) attr[i] = rand()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(attr, 3))
  const uniforms = {
    clock: { value: 0 },
    water: { value: 0 },
    power: { value: 0 },
    scale: { value: 1 },
    mist: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
 uniform float clock,water,power,scale,mist;
 varying vec4 tint;
 void main(){
  float k=fract(position.z+clock*(.13+.37*position.x));
  vec3 p=vec3((position.x-.5)*12.+.41*sin(k*6.),-2.1+k*(6.+2.*position.x),-position.y*33.+2.);
  if(water>.5)p.y-=2.;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  float puff=step(.9,position.z);
  gl_PointSize=clamp((.005+.03*position.y+.88*puff)*scale/max(.1,-eye.z),1.,136.);
  vec3 light=mix(vec3(1.,.29,.016),vec3(.79,.94,1.),water);
  tint=vec4(light, (.67-.55*puff)*sin(k*3.14159)*power*(1.+mist*2.));
 }`,
    fragmentShader: `
 varying vec4 tint;
 void main(){
 vec2 uv=gl_PointCoord*2.-1.;
 gl_FragColor=vec4(tint.rgb,tint.a*exp(-dot(uv,uv)*4.));
 }`,
  })
  const pts = new T.Points(g, mat)
  pts.frustumCulled = false
  scene.add(pts)
  return (frame, h) => {
    impact(frame)
    const { d, time } = frame,
      s = station(Math.floor(d / 8) * 8)
    pts.position.copy(s.origin)
    pts.quaternion.copy(s.q)
    pts.visible = d < shrine
    uniforms.clock.value = time
    uniforms.power.value = d < forest ? 1 : 0.53
    uniforms.water.value = Number(d > forest)
    uniforms.scale.value = h
    uniforms.mist.value = 1 - smooth(Math.abs(d - veil) / 10)
  }
}
// In the tunnels, refract the lower edge of the frame in the heat.
// The speed kernel samples along optical flow and leaves the vanishing point clear.
export function streaks() {
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: true })
  const uniforms = {
    buffer: { value: target.texture },
    clock: { value: 0 },
    lava: { value: 0 },
    amount: { value: 0 },
    light: { value: 0 },
    texel: { value: new T.Vector2() },
  }
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
 varying vec2 v;uniform sampler2D buffer;
 uniform float amount,lava,clock,light;
 uniform vec2 texel;
 void main(){
  vec2 u=v-.5;
  float k=smoothstep(.15,.65,length(u));
  vec2 pixel=v;
  pixel.x+=.00041*lava*sin(clock*5.+155.*v.y+sin(v.x*51.+4.*clock))*(1.-smoothstep(.06,.37,v.y));
  vec2 trail=u*amount*k;
  vec3 c=texture2D(buffer,pixel).rgb;
  vec3 a=texture2D(buffer,pixel-texel).rgb;
  vec3 b=texture2D(buffer,pixel+texel).rgb;
  c=mix(c,(a+b)*.5,.23);
  for(int i=1;i<6;i++)c+=texture2D(buffer,pixel-trail*float(i)*.2).rgb;
  c/=6.;
  c+=light*smoothstep(.69,1.,c.r)*vec3(.095,.038,.006);
  gl_FragColor=vec4(c,1.);
 }`,
    }),
  )
  quad.frustumCulled = false
  return {
    draw(renderer, scene, cam, f, w, h) {
      uniforms.clock.value = f.time
      uniforms.lava.value = f.d < forest && !f.comfort ? 1 : 0
      uniforms.light.value = f.d < forest ? 1 : 0
      uniforms.amount.value = f.blur || f.comfort ? 0 : clamp(f.speed / 10) * 0.027 + f.boost * 0.12
      uniforms.texel.value.set(0.72 / w, 0.72 / h)
      target.setSize(w, h)
      renderer.setRenderTarget(target)
      renderer.render(scene, cam)
      renderer.setRenderTarget(null)
      renderer.render(quad, cam)
    },
    dispose() {
      quad.geometry.dispose()
      quad.material.dispose()
      target.dispose()
    },
  }
}
export function effects(f) {
  const { phase, d, stage, age, reduced, boost } = f
  const wind = document.getElementById('wind'),
    wipe = document.getElementById('wipe')
  const flare = phase === 'CORRECT' ? 1 - smooth(age / 0.44) : 0
  const splash = 1 - smooth(Math.abs(d - veil) / 8)
  const day = 1 - smooth(Math.abs(d - forest) / 9)
  const crash = phase === 'WRONG' && !plunge(f) ? smooth((age - 1.21) / 0.31) : 0
  wind.style.opacity = f.comfort || reduced ? 0 : boost * 0.32
  wipe.style.background = crash
    ? ['#ff5307', '#442417', '#a1eef5', '#493c34', '#291606'][stage]
    : flare
      ? '#ffdb72'
      : '#eaffff'
  wipe.style.opacity = crash
    ? crash * (1 - 0.55 * smooth((age - 1.6) / 0.39))
    : (splash * 0.18 + day * 0.2 + flare * 0.42) * (reduced ? 0.36 : 1)
}

// Four depth-tested layers of eddies. Rocks, vines and sleepers break through
// the near layers independently. The far layer is dense at rail height, with
// a broken upper edge, so the limit on the track is never a visible cut.
export function groundMist(scene, uniforms) {
  const values = {
    flow: uniforms.flow,
    clock: uniforms.clock,
    sight: uniforms.sight,
    tint: uniforms.tint,
    strength: uniforms.strength,
  }
  const colors = [
    [0.38, 0.105, 0.049],
    [0.38, 0.244, 0.144],
    [0.21, 0.41, 0.285],
    [0.69, 0.765, 0.79],
    [0.53, 0.25, 0.06],
  ]
  const mat = new T.ShaderMaterial({
    uniforms: values,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    vertexShader: `
    uniform float sight;
    varying vec3 P;
    varying float layer;
    void main(){
      layer = float(gl_InstanceID)/3.;
      float depth = sight*(.984-.188*layer);
      vec3 eye = vec3(position.xy*depth/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-depth);
      P = cameraPosition + eye*mat3(viewMatrix);
      gl_Position = projectionMatrix*vec4(eye,1.);
    }`,
    fragmentShader: `
    uniform sampler2D flow;
    uniform float strength,clock;
    uniform vec3 tint;
    varying vec3 P;
    varying float layer;
    ${eddies}
    void main(){
      float h=P.y-cameraPosition.y;
      if (h>2.6) discard;
      gl_FragColor=vapor(P,layer);
    }`,
  })
  const cloud = new T.InstancedMesh(new T.PlaneGeometry(2, 2), mat, 4)
  cloud.frustumCulled = false
  cloud.renderOrder = -2
  scene.add(cloud)
  return (f) => {
    const depth = values.sight.value
    cloud.visible = depth < 38
    values.strength.value = 1 - smooth((depth - 16) / 22)
    const tint = values.tint.value.set(...colors[f.stage])
    if (f.stage < 4 && !f.cliff && f.phase !== 'WRONG') {
      const edge = [mine, forest, ruins, shrine][f.stage]
      tint.lerp(new T.Vector3(...colors[f.stage + 1]), smooth((f.d - edge + 24) / 24))
    }
  }
}
