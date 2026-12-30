import * as T from '../billiards/vendor/three.module.min.js'
// One shader for the static strata, structural items and animated surfaces.
// Packed channels are linear data, never treated as sRGB color maps.
const vertexShader = `
attribute vec3 finish;
varying vec3 pos,N,f;
varying vec2 tex;
uniform float clock;
void main(){
 tex=uv; f=finish;
 vec3 p=position;
 if(f.x==4.) p.x+=.046*tex.y*sin(clock*2.1+p.z*3.+p.x*.6);
 if(f.x==5.||f.x==6.||f.x==12.)p.y+=.064*sin(p.z*2.7+clock*3.+p.x)*cos(p.x*3.-clock);
 pos=p;
 N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`
// Distance to the rider, in world metres. The floor, the walls and the
// rail share one falloff. Skylight still reaches the upper canopy, and a
// steep downward view keeps the river visible below the ledge.
export const passageLight = `
 const vec3 shadeColour = vec3(.015,.018,.028);
 vec3 inPassage(vec3 colour, vec3 toEye, float reflected) {
   float path=length(toEye.xz);
   // Beyond the reach of the light, use the ray where it leaves the lit
   // corridor. A distant cliff or the sky behind the ties then sees the
   // same shadow, even where there is no floor under a bridge.
   vec3 point=toEye*min(1.,15./max(.01,path));
   vec2 right=normalize(vec2(viewMatrix[2].z,-viewMatrix[0].z));
   float side=smoothstep(1.9,9.,abs(dot(point.xz,right)));
   float up=smoothstep(-.55,5.9,-point.y);
   float down=smoothstep(2.7,7.,point.y);
   float cover=(1.-.82*side)*(1.-.91*up)*(1.-.88*down);
   float shade=smoothstep(4.,14.8,path)*cover;
   // Reflected light from wet rock and foliage survives at the edges.
   return mix(colour,shadeColour,shade*(1.-reflected*(1.-cover*cover)));
 }
`
const fragmentShader = `
uniform sampler2D rock,flow,wood;
uniform mat4 modelMatrix;
uniform float clock,air,range,sight,immersion,bridge,pool,ripple;
uniform vec2 slope;
uniform vec3 haze;
${passageLight}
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
 if(materialId<.5||materialId==7.||materialId==8.){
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
 float fog=smoothstep(range*.18,range,dist);
 vec3 horizon=haze*mix(.14,1.,smoothstep(-.14,.28,-V.y));
 col=mix(col,horizon,fog);
 float bounce=(.08+.23*fleck)*smoothstep(8.,19.,dist);
 if(materialId==11.)bounce+=.21;
 // Shift the light cone with the first descent, without tilting
 // the horizon on either of the free falls.
 vec3 local=vec3(D.x,D.y*slope.x-D.z*slope.y,D.z*slope.x+D.y*slope.y);
 vec3 exposed=inPassage(col,local,rail?0.:bounce);
 // Both arms of a switch can leave the headlamp beam sideways.
 // Darken the metal and timber without punching holes in either.
 if(rail)exposed=mix(exposed,shadeColour,smoothstep(sight-6.,sight-1.,length(local.xz)));
 if(bridge>0.&&rail){
   vec3 torch=vec3(1.16,.85,.57)*(.94+.19*cos(pos.z*1.62)+.12*sin(t*4.+pos.x));
   vec3 iron=col*torch+vec3(.072,.038,.016);
   exposed=mix(exposed,iron,bridge*(1.-smoothstep(8.,38.,dist)));
 }
 // At the foot of the drop the daylight / molten light reaches across
 // the pool. Keep the opaque track falloff unchanged up in the passage.
 if(pool>0.&&!rail){
    vec3 basin=col;
    if(materialId==6.||materialId==5.){
       vec2 st=tex*vec2(.87,2.06);
       float wave=texture2D(flow,st+vec2(.042*t,-.19*t)).g;
       vec3 detail=texture2D(flow,st*3.49+.21*wave+vec2(-.16*t,.31*t)).rgb;
       float radius=length(D.xz);
       float ring=radius-ripple*3.3+.18*(wave-.5);
       float crest=exp(-1.3*abs(ring))*max(0.,cos(14.*ring))*(1.-smoothstep(.68,2.,ripple));
       if(materialId==6.){
          vec3 current=mix(vec3(.006,.13,.27),vec3(.035,.69,.77),wave);
          float sky=pow(1.-abs(V.y),3.);
          vec3 reflection=mix(vec3(.04,.28,.22),vec3(.72,.95,1.),smoothstep(.34,.67,detail.r));
          basin=mix(current,reflection,sky*.72);
          float foam=smoothstep(.63,.8,wave*.53+detail.g*.47+.24*crest);
          basin=mix(basin,vec3(.91,1.,1.),foam+.13*crest);
          basin+=vec3(.62,.88,1.)*smoothstep(.72,.86,detail.b+.18*wave)*sky;
       }else{
          // Dark islands of cooling basalt, incandescent fissures and ripples.
          float scab=smoothstep(.49,.6,.51*wave+.25*detail.b+.24*detail.g-.17*crest);
          basin=mix(col*vec3(1.28,.81,.49)+vec3(.28,.027,.0),
                   vec3(.12,.027,.032)*(.44+detail.g),scab);
          basin+=vec3(1.,.36,.038)*(.26*crest+.42*(1.-abs(scab*2.-1.)));
       }
    }
    exposed=mix(exposed,basin,pool*(1.-smoothstep(8.,17.,dist)));
 }
 if(immersion>0.){
   // Intersecting ripples refract the daylight onto the submerged walls.
   vec2 xy=pos.xz+vec2(.32,.18)*pos.y;
   float a=texture2D(flow,xy*.117+vec2(.065,-.033)*t).r;
   float b=texture2D(flow,xy*.184+vec2(-.057,.013)*t+a*.07).g;
   float caustic=pow(max(0.,1.-abs(a+b-1.)*2.7),4.);
   vec3 seaLight=vec3(.22,.94,1.21)*(.93+caustic*.84);
   float luma=dot(exposed,vec3(.3,.56,.14));
   vec3 tint=mix(vec3(.012,.083,.14),vec3(.027,.39,.46),smoothstep(-.74,.75,-V.y));
   vec3 blue=mix(mix(exposed,vec3(luma),.76)*seaLight,tint,.14+.86*smoothstep(1.,14.5,dist));
   if(materialId==12.)blue=mix(blue,col,.56*(1.-smoothstep(10.,22.,dist)));
   exposed=mix(exposed,blue,immersion);
 }
 gl_FragColor=vec4(exposed,1.);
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
      slope: new T.Vector2(1, 0),
      immersion: 0,
      bridge: 0,
      pool: 0,
      ripple: 0,
      range: 54,
      sight: 16,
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
