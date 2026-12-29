import * as T from '../billiards/vendor/three.module.min.js'
import { seed } from './surface.js'
import { station, forest, shrine } from './course.js'
import { veil } from './world.js'
import { smooth, clamp, mix } from './ride.mjs'
export function particles(scene) {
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
  const crash = phase === 'WRONG' ? smooth((age - 1.21) / 0.31) : 0
  wind.style.opacity = f.comfort || reduced ? 0 : boost * 0.32
  wipe.style.background = crash
    ? ['#ff5307', '#442417', '#a1eef5', '#493c34', '#291606'][stage]
    : flare
      ? '#ffdb72'
      : '#eaffff'
  wipe.style.opacity = crash
    ? crash * (1 - 0.55 * smooth((age - 1.6) / 0.39))
    : (splash * 0.87 + day * 0.5 + flare * 0.42) * (reduced ? 0.36 : 1)
}
