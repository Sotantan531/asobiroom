import * as T from '../billiards/vendor/three.module.min.js'
import { seed, jungleLight } from './surface.js'
import { station, riverStation, forest, shrine, riverContact } from './course.js'
import { smooth, clamp, tuning, crest, contactTime, riverRail, direction } from './ride.mjs'
import { landing } from './motion.js'

const plunge = (f) => f.phase === 'PLUNGE' || (f.phase === 'WRONG' && (f.stage === 2 || f.stage === 3))

// A travelling sheet of aerated water crosses the lens at impact. The
// crest is opaque before the camera would pass through the river surface.
// Independent scales of buoyant air pockets stay round in either orientation.
function spray(scene) {
  const uniforms = { elapsed: { value: 0 }, opacity: { value: 1 }, motion: { value: 1 } }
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
      uniform float elapsed,motion,opacity;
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
        gl_FragColor=vec4(c,alpha*opacity);
      }`,
  })
  const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  sheet.renderOrder = 1000
  sheet.frustumCulled = false
  scene.add(sheet)
  return (f) => {
    const rescue = f.phase === 'RESCUE'
    const wet = f.stage === 3 && (rescue || f.phase === 'WRONG')
    const elapsed = f.age - riverContact + (wet ? tuning.plunge : 0)
    uniforms.opacity.value = rescue
      ? 1 - smooth((elapsed - 0.26) / 0.29)
      : 1 - smooth((elapsed - 0.26) / 0.38)
    // Compile at takeoff. Until the spray reaches the lens the two
    // triangles are entirely clipped, with no full-screen shading cost.
    // Only the rim of the spray follows the rock shards. Keep the hole
    // and the first view of the torches readable throughout the break.
    const hit = f.age - tuning.rockHit
    const escape = rescue && hit > 0 && hit < 0.36
    if (escape) uniforms.opacity.value = 0.32 * smooth(hit / 0.08) * (1 - smooth((hit - 0.08) / 0.28))
    sheet.visible = !f.ice && (((plunge(f) || wet) && uniforms.opacity.value > 0) || escape)
    uniforms.elapsed.value = escape ? 0.13 + hit : elapsed
    uniforms.motion.value = f.reduced || f.comfort ? 0.35 : 1
  }
}

// A brief fan of incandescent filings where the leading wheel flange
// presses against the outside rail. One draw call, in track coordinates.
function wheelSparks(scene) {
  const rand = seed(725),
    seeds = Float32Array.from({ length: 48 * 4 }, rand)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('jitter', new T.InstancedBufferAttribute(seeds, 4))
  geo.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, 0, 0], 3))
  geo.instanceCount = seeds.length / 4
  const uniforms = { elapsed: { value: 0 }, outer: { value: 0 }, heat: { value: 0 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec4 jitter;
      uniform float elapsed,outer,heat;
      varying vec4 glow;
      void main(){
        float tick=elapsed*(4.1+2.7*jitter.z)+jitter.x;
        float life=fract(tick);
        float burst=.63+.37*sin(23.*elapsed+jitter.y*1.9);
        float t=max(0.,life-position.x*.139);
        vec3 p=vec3(outer*t*(.51+1.53*jitter.y),
                    .009+t*(1.18+1.34*jitter.z)-.81*t*t,
                    t*(.79+.61*jitter.w));
        p.y+=position.y*(.011+.014*jitter.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        vec3 c=mix(vec3(1.,.34,.04),vec3(1.,.94,.68),1.-smoothstep(.01,.6,life));
        glow=vec4(c*vec3(1.75,1.32,.75),heat*burst*(1.-life*life)*(1.-position.x));
      }`,
    fragmentShader: `varying vec4 glow; void main(){gl_FragColor=glow;}`,
  })
  const sparks = new T.Mesh(geo, mat)
  sparks.name = 'wheel-sparks'
  sparks.frustumCulled = false
  scene.add(sparks)
  return (frame) => {
    const { phase, side, age, d, reduced, comfort } = frame
    const t = age - tuning.rollIn
    sparks.visible =
      phase === 'SUSPENSE' && !!direction(side) && !reduced && !comfort && t > 0 && t < tuning.arcTime
    if (!sparks.visible) return
    const track = station(d + 3.06)
    sparks.position.copy(track.at((-side * tuning.gauge) / 2))
    sparks.quaternion.copy(track.q)
    uniforms.outer.value = -side
    uniforms.elapsed.value = t
    uniforms.heat.value = smooth(t / 0.5) * smooth((tuning.arcTime - t) / 0.47)
  }
}

export function particles(scene) {
  const impact = spray(scene)
  const friction = wheelSparks(scene)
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
    dive: { value: 0 },
    along: { value: 0 },
    depth: { value: 0 },
    snow: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
 uniform float clock,water,power,scale,dive,along,depth,snow;
 varying vec4 tint;
 void main(){
  float rise=6.+2.*position.x;
  float k=fract(position.z+clock*(.13+.37*position.x)+depth/rise);
  vec3 p=vec3((position.x-.5)*12.+.41*sin(k*6.),-2.1+k*rise,-position.y*33.+2.);
  if(dive>.0){
    p.x*=.51;
    p.z=1.-mod(position.y*17.-along,17.);
    p.y=5.6*k-1.2;
  }else if(snow>0.){
    k=fract(position.z-clock*(.13+.2*position.x)+depth/9.);
    p.x=(position.x-.5)*8.4+.51*sin(position.y*27.+clock*1.34);
    p.y=9.*k-2.;
    p.z=2.-mod(24.*position.y-along,24.);
  }else if(water>.5)p.y-=2.;
  else {
    // Recycle each ember behind the lens. No simultaneous jumps when
    // the streaming origin moves on, even as the rider leaves the track.
    p.z=2.-mod(33.*position.y-along,33.);
    p.x*=.72;
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  float puff=step(.9,position.z);
  float coal=(1.-water)*(1.-puff);
  gl_PointSize=clamp((.005+.03*position.y+.88*puff)*scale/max(.1,-eye.z),1.,136.);
  if(coal>.5)gl_PointSize=clamp((.018+.083*pow(position.z,3.))*scale/max(.7,-eye.z),1.6,24.);
  if(dive>0.)gl_PointSize=clamp((.012+.038*pow(position.z,5.))*scale/max(.2,-eye.z),1.,52.);
  else if(snow>0.)gl_PointSize=clamp((.019+.043*position.y)*scale/max(.75,-eye.z),1.4,14.);
  vec3 light=mix(vec3(1.,.29,.016)+coal*vec3(.44,.23,.065),vec3(.79,.94,1.),water);
  float sparkle=coal*(.45+.39*sin(position.y*163.+7.2*clock));
  tint=vec4(light, (.67-.55*puff+sparkle)*sin(k*3.14159)*power*(1.-smoothstep(6.,15.+coal*7.,-eye.z))*smoothstep(.23,1.,-eye.z));
 }`,
    fragmentShader: `
 varying vec4 tint;
 uniform float dive;
 void main(){
 vec2 uv=gl_PointCoord*2.-1.;
 float alpha=exp(-dot(uv,uv)*4.);
 if(dive>0.){
   float edge=1.-smoothstep(.03,.20,abs(length(uv)-.74));
   alpha=.09*alpha+.62*edge+exp(-23.*dot(uv+.32,uv+.32));
 }
 gl_FragColor=vec4(tint.rgb,tint.a*alpha);
 }`,
  })
  const pts = new T.Points(g, mat)
  pts.frustumCulled = false
  scene.add(pts)
  return (frame, h) => {
    impact(frame)
    friction(frame)
    const { d, time } = frame
    const snow = frame.ice && d >= forest
    const s =
      frame.phase === 'RESCUE' ? riverStation(d) : station(d < forest || snow ? d : Math.floor(d / 8) * 8)
    pts.position.copy(s.origin)
    uniforms.along.value = d - (frame.cut || 0)
    uniforms.snow.value = Number(snow)
    uniforms.depth.value = frame.cliff && (frame.stage < 2 || snow) ? landing(frame).drop : 0
    pts.position.y -= uniforms.depth.value
    pts.quaternion.copy(s.q)
    pts.visible = d > crest && (d < shrine || (snow && frame.phase !== 'FINISH'))
    uniforms.dive.value = snow ? 0 : frame.immersion
    uniforms.clock.value = time
    uniforms.power.value =
      d < forest
        ? smooth((d - crest) / 23) * (frame.reduced || frame.comfort ? 0.31 : 1)
        : frame.immersion && !snow
          ? 1.22 * frame.immersion
          : snow
            ? smooth((d - forest) / 6) * (frame.reduced || frame.comfort ? 0.23 : d >= shrine ? 0.48 : 1.17)
            : 0.53
    uniforms.water.value = Number(d > forest)
    uniforms.scale.value = h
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
    rush: { value: 0 },
    light: { value: 0 },
    water: { value: 0 },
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
 uniform float amount,lava,clock,light,water,rush;
 uniform vec2 texel;
 void main(){
  vec2 u=v-.5;
  float k=smoothstep(.15,.65,length(u));
  vec2 pixel=v;
  pixel.x+=.00041*lava*sin(clock*5.+155.*v.y+sin(v.x*51.+4.*clock))*(1.-smoothstep(.06,.37,v.y));
  if(water>0.)pixel+=water*k*.0025*vec2(sin(17.*v.y+clock*6.),sin(23.*v.x+clock*4.));
  vec2 trail=u*amount*k;
  vec3 c=texture2D(buffer,pixel).rgb;
  vec3 a=texture2D(buffer,pixel-texel).rgb;
  vec3 b=texture2D(buffer,pixel+texel).rgb;
  c=mix(c,(a+b)*.5,.23);
  for(int i=1;i<6;i++)c+=texture2D(buffer,pixel-trail*float(i)*.2).rgb;
  c/=6.;
  c+=light*smoothstep(.69,1.,c.r)*vec3(.095,.038,.006);
  if(water>0.){
    float x=v.x+.19*v.y+.01*sin(2.*clock+v.x*13.);
    float ray=.67*sin(52.*x+.87*clock)+.29*sin(161.*x-clock)+.17*cos(358.*x+clock);
    c+=vec3(.45,.93,1.)*(.04+.13*max(0.,ray))*water*v.y*v.y;
  }
  // Match #wind in effects.css (degrees clockwise from the top).
  // Blend the extra fall streaks here so the browser can reuse the
  // steady wheel-speed overlay instead of repainting a full-screen mask.
  if(rush>0. && dot(u,u)>.0529){
    vec2 p=u/texel;
    float phase=mod(mod(degrees(atan(p.x,p.y))-2.,360.),11.4);
    float strength=max(0.,min(20.*(phase-3.),(3.42-phase)/.37));
    float fine=max(0.,min((phase-7.)/.08,(7.15-phase)/.07));
    float fade=clamp((length(u)-.23)/.42,0.,1.)*rush;
    c=mix(c,vec3(1.,.973,.871),strength*fade*.14);
    c=mix(c,vec3(.992,.922,.792),fine*fade*.106);
  }
  gl_FragColor=vec4(c,1.);
 }`,
    }),
  )
  quad.frustumCulled = false
  return {
    draw(renderer, scene, cam, f, w, h) {
      uniforms.clock.value = f.time
      uniforms.water.value = f.ice ? 0 : f.immersion
      uniforms.lava.value = f.d > crest && f.d < forest && !f.comfort ? 1 : 0
      uniforms.light.value = f.d < forest ? 1 : 0
      uniforms.rush.value = f.plummet ?? 0
      uniforms.amount.value =
        f.blur || f.comfort
          ? 0
          : (clamp(f.speed / 10) * 0.021 +
              f.boost * 0.032 +
              clamp((f.speed - tuning.rolling) / 17) * 0.013 +
              0.047 * (f.plummet ?? 0)) *
            (1 - 0.62 * f.immersion)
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
export function effects(f, filtered = false) {
  const { phase, d, stage, age, reduced, boost } = f
  const wind = document.getElementById('wind'),
    wipe = document.getElementById('wipe')
  const flare = phase === 'CORRECT' ? 1 - smooth(age / 0.44) : 0
  const iceStrike =
    f.ice && (plunge(f) || phase === 'RESCUE')
      ? 1 -
        smooth(
          Math.abs(age + (stage === 3 && phase !== 'PLUNGE' ? tuning.plunge : 0) - tuning.riverContact) /
            0.21,
        )
      : 0
  const splash =
    !f.ice && phase === 'RESCUE' && d > riverRail.hit
      ? smooth((d - riverRail.hit) / 1.3) * (1 - smooth((d - riverRail.hit - 1.3) / 5))
      : 0
  const day = 1 - smooth(Math.abs(d - forest) / 9)
  const crash =
    phase === 'WRONG' && !plunge(f)
      ? 1 - smooth(Math.abs(age - contactTime(stage)) / (stage === 4 ? 0.14 : 0.16))
      : 0
  wind.style.opacity = f.comfort || reduced ? 0 : boost * 0.32 + (filtered ? 0 : (f.plummet ?? 0) * 0.35)
  wipe.style.background =
    f.ice && stage >= 2
      ? '#e9fcff'
      : crash
        ? stage === 4
          ? '#d7af86'
          : '#ff8c0c'
        : flare
          ? '#ffdb72'
          : '#eaffff'
  wipe.style.opacity =
    (reduced || f.comfort ? 0.28 : 1) *
    (iceStrike * 0.36 +
      (phase === 'WRONG' ? crash * (stage === 4 ? 0.33 : 0.28) : splash * 0.18 + day * 0.2 + flare * 0.42))
}

// The sky fills only the gaps in the geometry. It matches the distant
// cliffs at the horizon and preserves daylight directly above a tunnel.
export function skyDome(scene, { haze, immersion, gorge, woodland, flow, ice, castle, clock }) {
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { haze, immersion, gorge, woodland, flow, ice, castle, clock },
      depthWrite: false,
      vertexShader: `
      varying vec3 ray;
      void main(){
        vec2 scale = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        ray=vec3(position.xy/scale,-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      uniform vec3 haze;
      uniform float immersion,gorge,clock,castle;
      ${jungleLight}
      varying vec3 ray;
      void main(){
        float sky=mix(.14,1.,smoothstep(-.14,.28,normalize(ray).y));
        vec3 sea=mix(vec3(.012,.083,.14),vec3(.027,.39,.46),smoothstep(-.74,.75,normalize(ray).y));
        vec3 skyLight=haze*sky;
        vec3 openSky=mix(vec3(.75,.94,.99),vec3(.18,.72,.93),smoothstep(-.01,.51,normalize(ray).y));
        vec3 skyView=mix(inPassage(skyLight,-ray*120.,.45),openSky,gorge*woodland);
        skyView=mix(skyView,vec3(.416,.271,.155),.12*(1.-woodland)*(1.-gorge));
        skyView=underCanopy(skyView,-normalize(ray),120.,gorge);
        vec3 polar=mix(vec3(.952,.99,1.),vec3(.036,.226,.69),smoothstep(.0,.7,normalize(ray).y));
        gl_FragColor=vec4(mix(mix(skyView,sea,immersion),polar,castle),1.);
      }
    `,
    }),
  )
  sky.renderOrder = 1
  sky.frustumCulled = false
  scene.add(sky)
}
