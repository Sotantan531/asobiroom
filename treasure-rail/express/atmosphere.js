import * as T from '../../billiards/vendor/three.module.min.js'

// Sky, horizon and bounced-light colours, in sRGB.
const palettes = [
  ['075ede', '42ccff', 'ffedaf', '93eaff', '1c8ed3', '0e5483'],
  ['451685', 'eb7294', 'ffda62', 'ffc488', 'c54b28', '732156'],
  ['070d33', '184e99', '5efbfd', '2372af', '013184', '160e4f'],
  ['260e30', '912b3c', 'ffad34', 'd15028', 'ff580c', '721222'],
  ['1731c0', '31bcff', 'fff6bd', 'b4e6ff', 'c1f6ff', '5473db'],
]
function noiseMap(random) {
  const n = 128,
    bytes = new Uint8Array(n * n * 4)
  for (let i = 0; i < bytes.length; i++) bytes[i] = random() * 256
  const tex = new T.DataTexture(bytes, n, n)
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}
const common = `
uniform vec3 upper, lower, sun, haze, bounce, shade;
uniform sampler2D grains;
uniform float clock, density, night;
float noiseAt(vec2 p){return texture2D(grains,p/128.).x;}
float fbm(vec2 p){
  #ifdef SOFT
    return .67*noiseAt(p)+.33*noiseAt(p*2.32);
  #else
    return .5*noiseAt(p)+.26*noiseAt(p*2.11)+.15*noiseAt(p*4.25)+.09*noiseAt(p*8.57);
  #endif
}
float fogAt(float distanceFromCamera){
 float f=max(0.,distanceFromCamera-3.)*density;
 return 1.-exp(-f*f);
}
`
const skyVertex = `
varying vec3 dir;
void main(){
  dir=position;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position.z=gl_Position.w;
}`
const skyFragment =
  common +
  `
varying vec3 dir;
void main(){
 vec3 d=normalize(dir);
 float altitude=max(d.y,0.);
 vec3 c=mix(lower,upper,smoothstep(-.04,.46,altitude));
 vec2 uv=d.xz/max(.085,altitude+.07);
 float billow=fbm(uv*2.8+vec2(clock*.047,0.));
 vec3 solar=normalize(vec3(-.14,.155,-1.));
 float r=length(d-solar);
 #if ZONE==3
 c=mix(c,sun,.48*pow(max(0.,1.-altitude),5.));
 c*=.36+billow*1.3;
 c+=vec3(.65,.12,.021)*smoothstep(.48,.81,billow);
 #elif ZONE==2
 c*=.7+.6*billow;
 #else
 vec3 fluff=mix(haze,vec3(1.,.99,.91),smoothstep(.38,.69,billow+altitude*.33));
 c=mix(c,fluff,smoothstep(.53,.65,billow)*.92*smoothstep(.01,.116,d.y));
 float rays=.61+.2*sin(atan(d.y-solar.y,d.x-solar.x)*12.)+.19*sin(atan(d.y-solar.y,d.x-solar.x)*23.);
 c+=sun*(.022/(r+.018)+rays*.28*exp(-r*4.));
 c=mix(c,vec3(1.,1.,.93),1.-smoothstep(.032,.038,r));
 #endif
 if(night>.5){
   float halo=exp(-r*7.);
   float ring=1.-smoothstep(.029,.031,r);
   vec2 starCoord=uv*78.;
   float point=texture2D(grains,(floor(starCoord)+.5)/128.).r;
   float star=step(.946,point)*(1.-smoothstep(.016,.132,length(fract(starCoord)-.5)));
   vec3 aurora=vec3(.21,.85,.86)*exp(-abs(.24-d.y+.092*sin(4.*d.x+clock*.17))*21.)*.46*billow;
   vec3 galaxy=mix(vec3(.038,.173,.32),vec3(.011,.012,.108),smoothstep(.06,.56,d.y));
   c=galaxy+aurora+.15*c*billow+vec3(.61,.96,1.)*(halo*.57+ring*.74+star*(.69+.26*sin(clock*2.+point*92.)));
 }
 c=mix(haze,c,smoothstep(-.035,.094,d.y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`
const rockVertex =
  common +
  `
varying vec3 tint, p;
varying vec2 st;
void main(){
 vec3 v=position;
 #ifdef LEAVES
 v.x+=uv.x*.09*sin(clock*1.86+v.z*.93+v.x*.65);
 v.y+=uv.x*.061*cos(clock*2.7+v.z*1.1+v.x);
 #endif
 #ifdef FALL
 v.x+=.058*sin(clock*3.+v.z*3.+v.x)*uv.y;
 #endif
 tint=color; p=v; st=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
}`
const rockFragment =
  common +
  `
varying vec3 tint,p;
varying vec2 st;
void main(){
 vec3 c=tint;
 vec3 view=cameraPosition-p;
 float dst=length(view);
 view/=max(dst,.001);
 vec3 normalDir=normalize(cross(dFdx(p),dFdy(p)));
 vec3 light=normalize(vec3(-.55,.81,.36));
 float lambert=clamp(dot(normalDir,light)*.85+.17,0.,1.);
 float rim=pow(1.-abs(dot(normalDir,view)),3.);
 #ifdef FALL
 vec2 uv=vec2(st.x*24.,st.y*13.-clock*4.);
 float f=fbm(uv);
 float edge=smoothstep(.26,.92,st.y);
 float stream=noiseAt(vec2(uv.x*4.7,uv.y*.38));
 #if ZONE==3
 c=mix(vec3(.52,.016,.001),vec3(1.,.73,.078),smoothstep(.22,.72,f+.25*stream-.08));
 c+=vec3(1.,.19,.008)*(.66*smoothstep(.62,.73,f)+.32);
 #else
 c=mix(vec3(.025,.41,.87),vec3(.55,1.,1.),smoothstep(.17,.77,f));
 c=mix(c,vec3(1.),smoothstep(.48,.86,f+.22*stream+.17*edge));
 #endif
 #elif defined(GLOW)
 c*=1.25;
 #elif defined(CLOUD)
 c*=.65+.44*lambert+.18*rim;
 #elif defined(GEMS)
 float f=fbm(p.xy*1.3+p.zy*.6);
 float glint=sin(p.y*2.6+p.x*1.4+5.*normalDir.z+3.*normalDir.y+clock*2.);
 float sparkle=pow(abs(dot(view,reflect(light,normalDir))),18.);
 c*=.45+lambert*.53+.13*sin(p.y*1.4+clock*1.6)+f*.34;
 c+=vec3(.34,.91,1.)*(rim*.4+sparkle*.84+smoothstep(.983,1.,glint)*.12);
 #elif defined(LEAVES)
 float vein=1.-smoothstep(.018,.06,abs(st.y));
 c*=.68+lambert*.54+vein*.22;
 c+=rim*vec3(.095,.12,.018);
 #else
 vec2 uv=vec2((p.x+p.z)*.85,p.y*1.7);
 float f=fbm(uv*1.3);
 float grit=noiseAt(uv*23.);
 c*=.55+lambert*.75;
 c*=.62+f*.57+grit*.22;
 #if ZONE<=1
 float bands=fract(p.y*.68+f*.13+.19*sin(.47*p.z));
 c*=.88+smoothstep(.04,.095,bands)*.13+.072*smoothstep(.81,.90,bands);
 #elif ZONE==3
 vec2 v=vec2(p.x*.31+p.z*.27,p.y*.21+p.x*.13-p.z*.1);
 float crack=abs(.51-fbm(v+vec2(.15*noiseAt(v*4.),.12*noiseAt(v*3.6))));
 float split=(1.-smoothstep(.002,.018,crack))*(.78+.22*sin(p.z+clock*1.4));
 c+=vec3(1.,.18,.003)*split*1.06;
 c+=vec3(.49,.045,.001)*exp(-crack*21.);
 #endif
 c+=vec3(.13,.077,.012)*rim*lambert;
 #ifdef GOLD
 c+=vec3(1.,.84,.42)*pow(max(0.,dot(normalDir,normalize(view+light))),14.);
 c+=vec3(.14,.052,.01)*(.55+.44*sin(normalDir.y*28.));
 #endif
 #endif
 #if ZONE==0
 // Patches of sunlight projected through a swaying canopy.
 vec2 canopy=p.xz+vec2(.56,-.37)*p.y;
 float patchiness=noiseAt(canopy*.48+clock*.035)*.65+noiseAt(canopy*1.33)*.35;
 c*=mix(vec3(.72,.79,.86),vec3(1.15,1.09,1.),smoothstep(.33,.63,patchiness));
 c+=vec3(.08,.053,.002)*smoothstep(.76,.88,patchiness);
 #elif ZONE==3
 c+=bounce*max(0.,1.-(p.y+11.)*.067)*(.32+.052*sin(p.z+clock*3.));
 #elif ZONE==2
 c+=bounce*max(0.,1.-(p.y+11.)*.061)*.4;
 #endif
 if(night>.5) c=c*vec3(.56,.65,.83)+vec3(.036,.052,.097)*(rim+lambert*.19);
 gl_FragColor=vec4(mix(c,haze,fogAt(dst)),1.);
 #include <colorspace_fragment>
}`
const floorFragment =
  common +
  `
varying vec3 p;
void main(){
 vec3 d=cameraPosition-p;
 float dst=length(d);
 vec2 uv=vec2(p.x*1.25,p.z*4.3);
 float a=fbm(uv+vec2(clock*.57,clock*1.3));
 float b=fbm(uv*.43+vec2(-clock*.58,clock*.96));
 #if ZONE==3
 float hot=abs(a+b-.94);
 vec3 c=mix(vec3(1.,.22,.012),vec3(.088,.009,.009),smoothstep(.014,.31,hot));
 c+=vec3(1.,.62,.08)*(1.-smoothstep(.005,.051,hot));
 #elif ZONE==4
 vec3 c=mix(shade,vec3(.99,.95,1.),smoothstep(.2,.65,a*.42+b*.57));
 #else
 float shine=smoothstep(.60,.74,a*.56+b*.44)*(.8+.2*sin(p.x*3.+clock));
 vec3 c=mix(shade,bounce,smoothstep(.24,.75,a*.61+b*.39));
 c+=sun*shine*(.22+exp(-abs(p.x+dst*.17)*.4));
 #endif
 gl_FragColor=vec4(mix(c,haze,fogAt(dst)),1.);
 #include <colorspace_fragment>
}`

export function atmosphere(scene, root, zone, random, soft=false) {
  const tex = noiseMap(random)
  const colors = palettes[zone].map((hex) => new T.Color('#' + hex))
  const [upper, lower, sun, haze, bounce, shade] = colors
  const density = [0.012, 0.014, 0.021, 0.018, 0.011][zone]
  const clock = { value: 0 },
    night = {value:0},
    uniforms = { clock, night, grains: { value: tex } }
  const defines = soft ? {ZONE:zone,SOFT:1} : {ZONE:zone}
  for (const [name, value] of Object.entries({ upper, lower, sun, haze, bounce, shade, density }))
    uniforms[name] = { value }
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms,
      defines,
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 100
  root.add(sky)
  const floor = new T.Mesh(
    new T.PlaneGeometry(220, 240).rotateX(-Math.PI / 2).translate(0, -12, -85),
    new T.ShaderMaterial({
      uniforms,
      defines,
      vertexShader:
        'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: floorFragment,
    }),
  )
  root.add(floor)
  scene.background = haze
  scene.fog = new T.FogExp2(haze, density)
  const fog = scene.fog
  const sunlight=haze.clone(),moonlight=new T.Color(0x4d78b7)
  return {
    material(type) {
      return new T.ShaderMaterial({
        uniforms,
        defines: {...defines,[type]:1},
        vertexColors: true,
        vertexShader: rockVertex,
        fragmentShader: rockFragment,
        side: T.DoubleSide,
      })
    },
    update(t,afterDark=false) {
      if(Boolean(night.value)!==afterDark){
        night.value=Number(afterDark)
        haze.copy(afterDark?moonlight:sunlight)
        fog.color.copy(haze)
      }
      clock.value = t
    },
    dispose() {
      tex.dispose()
      if (scene.fog === fog) scene.fog = null
      if (scene.background === haze) scene.background = null
    },
  }
}
