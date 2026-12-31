import * as T from '../billiards/vendor/three.module.min.js'
import { tuning } from './ride.mjs'
// One shader for the static strata, structural items and animated surfaces.
// Packed channels are linear data, never treated as sRGB color maps.
const vertexShader = `
attribute vec3 finish;
varying vec3 pos,N,f;
varying vec2 tex;
uniform float clock;
uniform vec2 impact;
void main(){
 tex=uv; f=finish;
 vec3 p=position;
 if(f.x==4.) p.x+=.046*tex.y*sin(clock*2.1+p.z*3.+p.x*.6);
 if(f.x==5.||f.x==6.||f.x==12.)p.y+=.064*sin(p.z*2.7+clock*3.+p.x)*cos(p.x*3.-clock);
 if(f.x==15.){
   float r=length(uv);
   float wave=r-impact.x*5.82;
   float rim=exp(-2.3*wave*wave)*min(1.,r*.73)*max(0.,1.-impact.x*.72);
   p.y+=.057*sin(2.61*uv.x+.96*clock)*cos(2.25*uv.y-.86*clock)
        +.035*cos(3.71*uv.y+clock)+impact.y*rim*.46;
 }
 pos=p;
 N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`
// Distance to the rider, in world metres. The floor, the walls and the
// rail share one falloff. Skylight still reaches the upper canopy, and a
// steep downward view keeps the river visible below the ledge.
export const passageLight = `
 uniform float woodland;
 vec3 shadeColour(){
   return mix(vec3(.015,.018,.028),vec3(.027,.088,.076),woodland);
 }
 vec3 inPassage(vec3 colour, vec3 toEye, float reflected) {
   float path=length(toEye.xz);
   // Beyond the reach of the light, use the ray where it leaves the lit
   // corridor. A distant cliff or the sky behind the ties then sees the
   // same shadow, even where there is no floor under a bridge.
   vec3 point=toEye*min(1.,${(tuning.sight - 1).toFixed(1)}/max(.01,path));
   vec2 right=normalize(vec2(viewMatrix[2].z,-viewMatrix[0].z));
   float side=smoothstep(1.9,9.,abs(dot(point.xz,right)));
   float up=smoothstep(-.55,5.9-2.3*woodland,-point.y);
   float down=smoothstep(2.7,7.,point.y);
   float cover=(1.-.82*side)*(1.-.91*up)*(1.-.88*down);
   float shade=smoothstep(4.7,${tuning.sight - 1.2},path)*cover;
   // Reflected light from wet rock and foliage survives at the edges.
   return mix(colour,shadeColour(),shade*(1.-reflected*(1.-cover*cover)));
 }
`
export const jungleLight = `
 ${passageLight}
 uniform sampler2D flow;
 // The same sight line must converge to the same colour through a gap in
 // the canopy, along a branch and on the far bank. Apply this *after*
 // specular light and leaf rims so neither can outline the track ahead.
 vec3 underCanopy(vec3 colour, vec3 eyeDir, float dist, float clearing){
   if(woodland==0.||clearing==1.)return colour;
   float overhead=smoothstep(.03,.4,-eyeDir.y);
   float depth=woodland*(1.-clearing)*smoothstep(7.4+2.6*overhead,${tuning.jungleShade.toFixed(1)},dist);
   // Broken light in the treetops, anchored to the world. Use only the
   // viewing ray here, never the position of a wall, tree or rail.
   vec2 uv=eyeDir.xz/(1.35-eyeDir.y)+cameraPosition.xz*.0009;
   vec3 crown=texture2D(flow,uv*.91).rgb;
   float gap=dot(crown,vec3(.54,.32,.14))-.5;
   float light=smoothstep(-.015,.49,-eyeDir.y+gap*.24);
   vec3 distant=vec3(.024,.080,.055)*(1.+.8*gap)+vec3(.075,.19,.075)*light;
   distant=mix(distant,vec3(.72,.94,.87),light*light);
   return mix(colour,distant,depth);
 }
`
const fragmentShader = `
uniform sampler2D rock,wood;
uniform mat4 modelMatrix;
uniform float clock,air,range,sight,immersion,bridge,pool,ripple,gorge;
uniform vec2 slope,impact;
uniform vec3 haze;
${jungleLight}
varying vec3 pos,N,f;
varying vec2 tex;
void main(){
 float materialId=floor(f.x+.5);
 vec3 D=cameraPosition-(modelMatrix*vec4(pos,1.)).xyz;
 bool rail=materialId>=16.;
 if(rail)materialId-=16.;
 float dist=length(D);
 vec3 V=D/max(.001,dist),n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 vec3 L=normalize(vec3(.36,.84,-.55));
 float key=max(dot(n,L),0.);
 float t=clock;
 float lit=sin(pos.x*1.6+pos.z*.54)*sin(pos.y*.42+pos.z*.71);
 float fleck=texture2D(flow,pos.xz*.053+pos.y*.034).g;
 float sun=(.47+1.14*smoothstep(.3,.72,fleck))*air;
 vec3 col=vec3(.0);
 if(materialId<.5||materialId==7.||materialId==8.||materialId==13.){
  vec3 a=texture2D(rock,tex).rgb;
  vec3 b=texture2D(rock,tex*3.7).rgb;
  vec3 X=normalize(cross(n,abs(n.z)>.89?vec3(0.,1.,0.):vec3(0.,0.,1.)));
  vec3 B=cross(n,X);
  vec2 normal=(a.rg-.5)*1.63+(b.rg-.5)*.52;
  n=normalize(n+X*normal.x+B*normal.y);
  float rough=clamp(.98-a.b*.6,.27,.95);
  float base=pow(.09+.82*a.b+.26*b.b,1.6)*f.y;
  float down=clamp(-n.y*.86+.4,.0,1.);
  float spec=pow(max(dot(n,normalize(V+normalize(vec3(0.,-1.,.4)))),0.),mix(44.,4.,rough));
  float wave=(.79+.23*lit+.06*sin(6.*t+pos.z*3.))*f.z;
  col=(vec3(.16,.158,.19)*(.46+key)+
    vec3(1.46,.36,.079)*(down*down+.44*spec+.12)*wave+
    vec3(1.35,.25,.025)*pow(down,5.)*wave)*base;
  if(materialId==7.)col=mix(col,base*mix(vec3(.30,.33,.24),vec3(.45,.64,.08),smoothstep(.1,.7,n.y+.45*lit))*(.6+sun*max(0.,dot(n,L))*1.6)+vec3(.018,.08,.05),air);
  if(materialId==8.)col=base*vec3(1.,.8,.55)*(.48+.94*key*sun);
  if(materialId==13.){
    // Cool fracture planes over the warm reflected light of the pool.
    float cracks=smoothstep(.18,.42,b.b+.17*a.b);
    float rim=pow(1.-clamp(dot(n,V),0.,1.),3.);
    float glow=(.44+.35*fleck+.11*lit)*f.z;
    col=vec3(.255,.206,.25)*base*(.26+.76*key)
         +vec3(1.14,.289,.061)*glow*(.074+base*(.2+down*down*1.36+.5*spec)+.18*rim)*cracks;
  }
 }else if(materialId<3.5){
  float g=texture2D(wood,tex).r;
  float scratch=texture2D(rock,tex*.67).b;
  float fresnel=pow(1.-abs(dot(n,V)),3.);
  vec3 R=reflect(-V,n);
  float sheen=pow(max(0.,1.-abs(R.x+.19*sin(pos.z*.62))),4.)+.43*fresnel;
  float intensity=.43+.56*max(0.,n.y)+.15*lit;
  vec3 orange=vec3(1.,.24,.06)*f.z;
  if(materialId==1.){
    float c=(g*1.45+scratch*.36)*f.y;
    col=c*vec3(.54,.345,.21)*intensity*(.88+.55*sun)+orange*(.088+max(0.,-n.y)*.54)*c;
    col+=.115*sheen*scratch;
  }else{
    vec3 steel=materialId==2.?vec3(.59,.56,.55):vec3(.26,.188,.149);
    float glossy=materialId==2.?.248:.08;
    col=steel*(.56+.66*intensity)*f.y*(.47+.44*scratch)+vec3(.9,.98,1.)*(glossy*sheen+.16*fresnel)*f.y;
    col+=orange*max(0.,1.-n.y)*(.105+.15*scratch);
  }
 }else if(materialId<4.5){
  float r=abs(tex.x-.5)*2.;
  float v=tex.y-.19*pow(r,1.35);
  float vein=.1*cos(v*178.)+.045*cos(v*397.)+.46*exp(-r*47.);
  vec3 hue=mix(vec3(.065,.25,.081),vec3(.55,.73,.085),f.z);
  if(f.z<0.){
    hue=mix(vec3(.028,.35,.19),vec3(.41,.86,.095),-f.z);
    vein=.47*exp(-r*27.)+.22*pow(max(0.,cos(34.*v)),9.)*(1.-r);
  }
  col=hue*(.70+vein+.31*key)*(.54+.74*sun)*f.y+vec3(.044,.093,.047);
  col+=pow(max(0.,dot(n,normalize(L+V))),12.)*.38*sun;
  if(f.z>1.5)col=vec3(1.,.125,.026)*(.64+key);
 }else if(materialId==14.){
   // Striations in a curtain of descending melt. Cooler edges turn red.
   vec2 uv=vec2(tex.x*1.45,tex.y+t*.97);
   vec3 a=texture2D(flow,uv+vec2(f.z,0.)).rgb;
   vec3 b=texture2D(flow,uv*vec2(3.6,1.46)+.12*a.rg+vec2(0.,t*.28)).rgb;
   float edge=smoothstep(.26,.52,abs(tex.x-.5));
   float h=.31*a.r+.35*b.g+.12*b.r+.27-.29*edge+.054*sin(tex.x*49.+f.z+a.g*5.);
   col=mix(vec3(.31,.018,.008),vec3(1.44,.16,.004),smoothstep(.17,.53,h));
   col=mix(col,vec3(1.68,.81,.073),smoothstep(.52,.78,h));
   col=mix(col,vec3(1.54,1.32,.71),smoothstep(.72,.94,h));
 }else if(materialId==15.){
   // Slowly drifting rafts of cooled crust separate over the hot mantle.
   vec2 q=tex*.18;
   vec3 drift=texture2D(flow,q*.39+vec2(.016,-.027)*t).rgb;
   vec2 uv=q+.28*drift.gb+vec2(-.004,.031)*t;
   vec3 a=texture2D(flow,uv).rgb;
   vec3 b=texture2D(flow,uv*2.58+.19*a.rg-.028*t).rgb;
   vec3 c=texture2D(rock,uv*3.3+.3*b.gb).rgb;
   float ring=length(tex)-impact.x*5.82;
   float crest=impact.y*exp(-1.55*ring*ring)*max(0.,1.-impact.x*.81);
   float molten=.52*a.r+.33*b.g+.15*drift.r+.19*(.5-b.b)+.13*(c.b-.5)+.28*crest+.14*(f.y-1.);
   float crust=1.-smoothstep(.30,.431,molten);
   vec3 basalt=mix(vec3(.027,.012,.023),vec3(.38,.047,.004),c.b*c.b);
   float crack=pow(max(0.,1.-abs(molten-.40)*13.),2.);
   col=mix(vec3(.86,.049,.001),vec3(1.46,.395,.013),smoothstep(.36,.56,molten));
   col=mix(col,vec3(1.53,.86,.12),smoothstep(.55,.71,molten));
   col=mix(col,vec3(1.48,1.15,.63),smoothstep(.66,.86,molten));
   col=mix(col,basalt,crust)+vec3(.44,.07,.004)*crack;
 }else if(materialId==12.){
   vec2 wave=texture2D(flow,pos.xz*.087+vec2(.04,-.027)*t).rg;
   float glint=texture2D(flow,pos.xz*.25+.36*wave+.041*t).g;
   col=mix(vec3(.06,.35,.52),vec3(.78,1.,1.),smoothstep(.28,.72,.47*glint+.53*wave.x));
 }else if(materialId==11.){
  col=vec3(1.56, .94, .59)*(.9+.12*sin(clock*11.+pos.z));
 }else{
  bool fall=materialId>8.5;
  vec2 uv=tex;
  uv.y+=t*(fall?.83:.10);
  vec3 a=texture2D(flow,uv*.68).rgb;
  vec3 b=texture2D(flow,uv*1.37+a.rg*.19-vec2(.076*t,.056*t)).rgb;
  vec3 c=texture2D(flow,uv*3.12+b.gr*.123).rgb;
  float field=a.r*.44+b.g*.35+c.r*.21;
  if(materialId==5.||materialId==9.){
    float lava=clamp(field+.27*(.5-b.b)+.12*(.5-c.b)+.042*sin(t*3.+a.r*14.),0.,1.);
    col=mix(vec3(.065,.019,.024),vec3(.43,.044,.008),smoothstep(.17,.37,lava));
    col=mix(col,vec3(1.23,.205,.009),smoothstep(.34,.47,lava));
    col=mix(col,vec3(1.55,.78,.035),smoothstep(.45,.67,lava));
    col=mix(col,vec3(1.5,1.39,.75),smoothstep(.65,.86,lava));
    if(fall)col*=.83+.25*sin(46.*tex.x+field*5.);
  }else{
    float foam=smoothstep(.56,.71,field+.145*(1.-b.b)+.16*pow(abs(lit),5.));
    float reflection=pow(clamp(1.-abs(V.y)+.35*(b.g-.5),0.,1.),4.);
    col=mix(vec3(.006,.19,.23),vec3(.024,.66,.61),field)+vec3(.32,.43,.36)*reflection;
    col=mix(col,vec3(.91,1.,1.),foam);
    if(fall)col=mix(vec3(.29,.57,.6),vec3(1.1),clamp(field+.19+.13*sin(tex.x*130.+b.r*6.),0.,1.));
  }
 }
 // Atmospheric scatter is dim near the valley floor. The tops of the
 // cliffs and the canopy are in daylight even when the track is shaded.
 float farBank=range+gorge*38.;
 float fog=smoothstep(farBank*.18,farBank,dist);
 vec3 horizon=haze*mix(.14+.22*gorge,1.,smoothstep(-.14,.28,-V.y));
 col=mix(col,horizon,fog);
 float bounce=(.08+.23*fleck)*smoothstep(8.,19.,dist);
 if(materialId==11.)bounce+=.21;
 // Shift the light cone with the first descent, without tilting
 // the horizon on either of the free falls.
 vec3 local=vec3(D.x,D.y*slope.x-D.z*slope.y,D.z*slope.x+D.y*slope.y);
 vec3 exposed=inPassage(col,local,rail?0.:bounce);
 // Backlit fronds and moss break up the shadow, even where a bend
 // silhouettes them against the sky. The rail bed stays in deep shade.
 if(materialId==4.||materialId==7.){
   float rimLight=smoothstep(-.9,2.4,-D.y);
   exposed=mix(exposed,col,woodland*rimLight*(.09+.28*fleck));
 }
 // Once the tunnel opens, reflected light reveals the walls beyond
 // the rail. Keep the shadow on the last sleepers.
 if(gorge>0.&&!rail)exposed=mix(exposed,col,gorge);
 if(materialId>=13.){
    // The lake and cascades are light sources. Keep the far rail and the
    // upper tunnel dark even when the camera peers down over the rim.
    float hot=materialId>13.5?1.:.43;
    float veil=1.-smoothstep(18.,49.,dist);
    exposed=mix(exposed,col,hot*veil);
    exposed+=vec3(.15,.031,.008)*smoothstep(3.,16.,dist)*veil;
    // The radiant layer above the lake catches drifting ash below eye level.
    exposed+=vec3(.265,.045,.008)*smoothstep(3.,18.,D.y)*
            smoothstep(8.,22.,dist)*(1.-smoothstep(28.,47.,dist));
 }
 // Both arms of a switch can leave the headlamp beam sideways.
 // Darken the metal and timber without punching holes in either.
 if(rail)exposed=mix(exposed,shadeColour(),smoothstep(sight-6.,sight-1.,mix(length(local.xz),dist,immersion)));
 if(bridge>0.&&rail){
   vec3 torch=vec3(1.16,.85,.57)*(.94+.19*cos(pos.z*1.62)+.12*sin(t*4.+pos.x));
   vec3 iron=col*torch+vec3(.072,.038,.016);
   exposed=mix(exposed,iron,bridge*(1.-smoothstep(8.,38.,dist)));
 }
 // At the foot of the river drop, daylight reaches across
 // the pool. Keep the opaque track falloff unchanged up in the passage.
 if(pool>0.&&!rail){
    vec3 basin=col;
    if(materialId==6.){
       vec2 st=tex*vec2(.87,2.06);
       float wave=texture2D(flow,st+vec2(.042*t,-.19*t)).g;
       vec3 detail=texture2D(flow,st*3.49+.21*wave+vec2(-.16*t,.31*t)).rgb;
       float radius=length(D.xz);
       float ring=radius-ripple*3.3+.18*(wave-.5);
       float crest=exp(-1.3*abs(ring))*max(0.,cos(14.*ring))*(1.-smoothstep(.68,2.,ripple));
       vec3 current=mix(vec3(.006,.13,.27),vec3(.035,.69,.77),wave);
       float sky=pow(1.-abs(V.y),3.);
       vec3 reflection=mix(vec3(.04,.28,.22),vec3(.72,.95,1.),smoothstep(.34,.67,detail.r));
       basin=mix(current,reflection,sky*.72);
       float foam=smoothstep(.63,.8,wave*.53+detail.g*.47+.24*crest);
       basin=mix(basin,vec3(.91,1.,1.),foam+.13*crest);
       basin+=vec3(.62,.88,1.)*smoothstep(.72,.86,detail.b+.18*wave)*sky;
    }
    exposed=mix(exposed,basin,pool*(1.-smoothstep(8.,17.,dist)));
 }
 if(immersion>0.){
   // Intersecting ripples refract the daylight onto the submerged walls.
   vec2 xy=pos.xz+vec2(.32,.18)*pos.y;
   float a=texture2D(flow,xy*.117+vec2(.065,-.033)*t).r;
   float b=texture2D(flow,xy*.184+vec2(-.057,.013)*t+a*.07).g;
   float caustic=pow(max(0.,1.-abs(a+b-1.)*2.7),4.);
   vec3 seaLight=vec3(.30,1.06,1.37)*(.99+caustic*.89);
   vec3 litBed=mix(exposed,col,.81);
   float luma=dot(litBed,vec3(.3,.56,.14));
   vec3 tint=mix(vec3(.012,.083,.14),vec3(.027,.39,.46),smoothstep(-.74,.75,-V.y));
   float depth=smoothstep(1.,rail?22.:25.,dist);
   vec3 blue=mix(mix(litBed,vec3(luma),.76)*seaLight,tint,.11+.89*depth);
   if(rail&&materialId==2.)blue+=vec3(.43,.76,.88)*(.54+.42*caustic)*f.y*(1.-smoothstep(10.,22.,dist));
   if(materialId==12.)blue=mix(blue,col,.56*(1.-smoothstep(10.,22.,dist)));
   exposed=mix(exposed,blue,immersion);
 }
 gl_FragColor=vec4(underCanopy(exposed,V,dist,gorge),1.);
}`
export async function surfaces() {
  const textures = await Promise.all(
    ['basalt', 'current', 'timber'].map(async (n) => {
      const tx = await new T.TextureLoader().loadAsync(new URL('./' + n + '.webp', import.meta.url).href)
      tx.wrapS = tx.wrapT = T.RepeatWrapping
      tx.anisotropy = 2
      return tx
    }),
  )
  const [rock, flow, wood] = textures
  const uniforms = Object.fromEntries(
    Object.entries({
      rock,
      flow,
      wood,
      clock: 0,
      air: 0,
      woodland: 0,
      slope: new T.Vector2(1, 0),
      immersion: 0,
      bridge: 0,
      pool: 0,
      gorge: 0,
      ripple: 0,
      impact: new T.Vector2(-1, 0),
      range: 54,
      sight: tuning.sight,
      haze: new T.Vector3(),
    }).map(([k, value]) => [k, { value }]),
  )
  const material = new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: T.DoubleSide })
  return {
    material,
    uniforms,
    dispose() {
      material.dispose()
      textures.forEach((x) => x.dispose())
    },
  }
}
export function seed(n) {
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
export class Batch {
  positions = []
  uvs = []
  finishes = []
  index = []
  vertex(p, u, v, m, light = 1, warm = 1) {
    this.positions.push(p.x, p.y, p.z)
    this.uvs.push(u, v)
    this.finishes.push(m, light, warm)
    return this.positions.length / 3 - 1
  }
  quad(a, b, c, d) {
    this.index.push(a, b, c, c, d, a)
  }
  face(a, b, c, d, m, light = 1, warm = 1, w = 1, h = 1) {
    const i = this.vertex(a, 0, 0, m, light, warm)
    this.vertex(b, w, 0, m, light, warm)
    this.vertex(c, w, h, m, light, warm)
    this.vertex(d, 0, h, m, light, warm)
    this.quad(i, i + 1, i + 2, i + 3)
  }
  // Profile swept along an arbitrary axis. Vertices are split at hard edges.
  beam(a, b, w, h, m, light = 1, warm = 1, right = new T.Vector3(0, 1, 0)) {
    const f = b.clone().sub(a).normalize()
    const u = f.clone().cross(right)
    if (u.lengthSq() < 0.001) u.crossVectors(f, new T.Vector3(0, 0, 1))
    u.normalize()
    const r = u.clone().cross(f).normalize()
    const corners = (at) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) =>
        at
          .clone()
          .addScaledVector(u, 0.5 * w * x)
          .addScaledVector(r, 0.5 * h * y),
      )
    const p = corners(a),
      q = corners(b)
    this.face(...p, m, light * 0.76, warm)
    this.face(...q, m, light * 0.76, warm)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face(
        p[i],
        q[i],
        q[j],
        p[j],
        m,
        light,
        warm,
        Math.max(1, a.distanceTo(b) * 0.22),
        Math.min(1, h * 2.3),
      )
    }
  }
  build(mat) {
    const g = new T.BufferGeometry()
    for (const [k, arr, n] of [
      ['position', this.positions, 3],
      ['uv', this.uvs, 2],
      ['finish', this.finishes, 3],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(arr, n))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return new T.Mesh(g, mat)
  }
}
