// Direct lighting parts of the surface shader. Linear radiance throughout.
// Measured distances in metres and a normalized Trowbridge-Reitz lobe.
import {leaks,impact} from './drips.js';
import {beam} from '../world/moon.js';
export const optics = `
uniform highp sampler2DArray uLayer;
uniform highp sampler3D uVolume;
uniform highp usampler3D uGrid;
uniform sampler2D uLamps;
uniform sampler2D uGlass;
uniform sampler2D uLancet;
uniform sampler2D uType;
uniform sampler2D uContact;
uniform sampler2D uPools;
uniform vec4 uImpacts[6];
uniform sampler2D uShadow;
uniform sampler2D uMovingShadow;
uniform mat4 uSun;
uniform vec4 uActors[3];
uniform vec4 uRelic;
uniform float uTime, uMoon, uThunder, uSeal, uSwell, uShadowEnable;
uniform vec2 uShadowTexel;

float sat(float t){return clamp(t,0.,1.);}
float sq(float t){return t*t;}
float pow5(float t){return sq(sq(t))*t;}
float hash12(vec2 q){
  vec3 v=fract(q.xyx*vec3(.123,.151,.137));
  v+=dot(v,v.yzx+33.3);
  return fract((v.x+v.y)*v.z);
}
float weather(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),
             mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);
}
vec3 normalFromMap(vec3 n,vec3 pos,vec2 uv,vec2 relief){
  vec3 a=dFdx(pos),b=dFdy(pos);
  vec2 s=dFdx(uv),t=dFdy(uv);
  vec3 e=cross(b,n),f=cross(n,a);
  vec3 T=e*s.x+f*t.x,B=e*s.y+f*t.y;
  float k=inversesqrt(max(1.e-18,max(dot(T,T),dot(B,B))));
  return normalize(n+(T*relief.x+B*relief.y)*k);
}
// Radial wave trains have a finite front and a damped trailing packet.
vec2 ripple(vec2 delta,float age) {
  float d=length(delta);
  float phase=d-.754*age;
  float lobe=exp(-107.*phase*phase)*(1.-smoothstep(.13,1.05,age));
  return delta/max(d,.005)*(.033*sin(phase*128.)*lobe);
}
${leaks}
${impact}
vec2 rings(vec3 p){
  vec2 r=vec2(0.);
  for(int j=0;j<6;j++){
    vec4 strike=uImpacts[j];
    if(strike.w>1.07||abs(p.y-strike.z)>.21)continue;
    r+=ripple(p.xz-strike.xy,strike.w);
  }
  // Drips under the grating and the two exposed side walks.
  vec2 st=p.xz*vec2(1.043,.938);
  vec2 cell=floor(st);
  float k=hash12(cell-.4);
  float t=fract(uTime*(.41+.173*k)+k);
  if(t<.46){
    vec2 local=fract(st)-vec2(.29+.42*k,.71-.42*hash12(cell));
    r+=ripple(local,t*1.693)*.714;
  }
  return r;
}
float occlusion(vec3 p){
  if(uShadowEnable<.5) return 1.;
  vec3 q=(uSun*vec4(p,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.498||q.z>1.||q.z<0.)return 1.;
  float bias=.00039;
  float v=0.;
  for(int j=0;j<4;j++){
    vec2 delta=(vec2(float(j%2),float(j/2))-.5)*1.15;
    float wall=texture(uShadow,q.xy+delta*uShadowTexel.x).r;
    float actor=texture(uMovingShadow,q.xy+delta*uShadowTexel.y).r;
    float z=min(wall,actor);
    v+=smoothstep(q.z-bias-.00054,q.z-bias+.00012,z);
  }
  return v*.25;
}
vec3 fSchlick(vec3 f0,float vh){return mix(f0,vec3(1.),pow5(1.-vh));}
vec3 shading(vec3 albedo,vec3 f0,float roughness,vec3 L,vec3 V,vec3 N,float dist,float extent){
  vec3 H=normalize(L+V);
  float nv=max(.04,dot(N,V)),nl=max(0.,dot(N,L)),nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H));
  float a=clamp(roughness*roughness+extent/(dist+.58),.024,1.);
  float d=1.+nh*nh*(a*a-1.);
  float D=sq(a)/max(.0000005,3.141593*d*d);
  float visibility=.5/max(.012,nl*mix(nv,1.,a)+nv*mix(nl,1.,a));
  vec3 F=fSchlick(f0,vh);
  return nl*((1.-F)*albedo*.31831+F*D*visibility);
}
float windowShadow(float x,float y,float w,float h){
  vec2 q=vec2(abs(x)*2./w,abs(y)*2./h);
  vec2 f=vec2(1.)-smoothstep(vec2(.87),vec2(1.035),q);
  return f.x*f.y;
}
// Two full-height lights. Sample inside each 384 px strip even at a
// minified edge. q is expressed in the same local bay units as fan().
vec2 clerestory(vec2 q){
  float col=mod(floor(q.x),4.);
  float panel=step(1.,col)*(1.-step(3.,col));
  const float scale=1.28*${beam.span}/4./(${beam.height}+${beam.rise});
  return vec2((panel+.009+.982*fract(q.x))*.5,clamp(q.y*scale,.001,.999));
}
float windowLOD(vec2 q){
  return log2(max(.001,length(fwidth(q)*vec2(384.,338.))));
}
vec3 transmit(vec3 g){
  vec3 jewel=g*g*(.683+.462*g.b);
  return jewel*vec3(1.01,1.111,1.272);
}
// Analytic projection from the fixed west window wall. The glass pattern's
// phase, mullions and light direction are common to the floor and furniture.
vec3 lancet(vec3 P){
  const float wall=${beam.wall},span=${beam.span},sill=${beam.sill},height=${beam.height};
  float t=P.x-wall;
  float v=P.y+t*${beam.fall}-sill;
  float z=P.z-t*${beam.drift};
  float a=mod(z,6.)-3.;
  float arch=sqrt(max(.0,1.-pow(abs(a)*2./span,1.47)));
  float edge=(1.-smoothstep(span*.45,span*.506,abs(a)))*smoothstep(-.05,.214,v)
           *(1.-smoothstep(height-.29,height+.07,v-arch*${beam.rise}));
  float mask=smoothstep(0.,.53,t)*smoothstep(-.19,-.015,P.y);
  mask*=1.-smoothstep(17.69,18.05,abs(z));
  // Floor slabs do not cast into the shadow map. Test their upper lip here.
  if(P.x>-6.9)mask*=smoothstep(5.81,6.19,P.y+(P.x+6.9)*${beam.fall});
  float intercept=P.x-(P.y-6.)/-${beam.fall};
  float across=P.z-(6.-P.y)*(${beam.drift}/${beam.fall});
  if(P.y<6.)mask*=1.-windowShadow(intercept+6.055,across-9.,1.69,4.96);
  vec2 q=vec2(2.-a*(4./span),v/1.28*(4./span));
  float l=windowLOD(q);
  if(edge*mask<.001)return vec3(0.);
  // Defocus with distance from the pane. The projected roundels, tracery
  // and transverse saddle bars follow the same subdivisions as the bay.
  vec2 f=vec2(abs(fract(q.x+.5)-.5),abs(fract(v/((height-span*.1125)/8.)+.5)-.5));
  float blur=clamp(t*.0068,.003,.093);
  float lead=smoothstep(.034-blur,.065+blur,f.x)*smoothstep(.001,.037+blur,f.y);
  float center=smoothstep(.0,.056+blur,.5-f.x);
  float spoke=smoothstep(.008,.049+blur,abs(length(vec2(a,v-height-1.415))-.649));
  // The apparent width of the moon spreads each lead edge over the
  // receiving surface. The glazing itself keeps its full-resolution detail.
  float spread=clamp(log2(max(1.,t*1.67)),.52,4.98);
  vec3 k=textureLod(uLancet,clerestory(q),max(clamp(l,0.,5.1),spread)).rgb;
  return edge*mask*(.021+lead*spoke*mix(.289,1.,center)*1.87)*transmit(k);
}
vec3 libraryLight(vec3 P){
  float t=P.x-19.25;
  float z=P.z-t*.22;
  float h=P.y+.76*t;
  float m=windowShadow(z+2.91,h-2.61,3.85,3.43)+windowShadow(z+7.44,h-5.21,3.65,8.74)
    +windowShadow(z+12.14,h-5.21,3.65,8.74);
  float lead=smoothstep(.02,.09,abs(fract(z*.83)-.5));
  return m*(.26+.89*lead)*vec3(.46,.63,1.);
}
float footprint(vec3 p,vec3 n){
  vec3 masks=texture(uContact,p.xz/80.+.5).rgb;
  vec3 inPlane=1.-smoothstep(vec3(.012),vec3(.49),abs(p.y-vec3(-4.,0.,6.)));
  float fx=1.-dot(vec3(1.)-masks,inPlane)*max(n.y,.0);
  for(int j=0;j<3;j++){
    vec3 a=p-uActors[j].xyz;
    float xz=dot(a.xz,a.xz);
    float e=exp(-xz*6.8)*(1.-smoothstep(.02,.42,abs(a.y)));
    fx*=1.-(e*.87+.19*exp(-1.73*xz)*exp(-3.*abs(a.y)))*sat(n.y);
  }
  return clamp(fx,.09,1.);
}
vec3 lightCluster(vec3 p,vec3 n,vec3 V,vec3 color,vec3 f0,float rough,float ao,
    float radiant,float mirror,out float flicker){
  vec3 grid=(p+vec3(40.,8.,37.))/vec3(80.,32.,74.);
  uvec4 ids=texture(uGrid,grid);
  vec3 light=vec3(0.);
  float weight=.001, ripple=0.;
  for(int i=0;i<4;i++){
    if(ids[i]==0u)break;
    vec4 bulb=texelFetch(uLamps,ivec2(int(ids[i]),0),0);
    vec3 to=bulb.xyz-p;
    float d2=dot(to,to);
    float d=sqrt(max(.0001,d2));
    float phi=bulb.x*5.26+bulb.z*1.742;
    float f=1.+.059*sin(phi+uTime*7.47)+.036*sin(phi*1.32+uTime*16.183);
    float energy=bulb.w/(d2+.164)*sq(1.-sat(d2/64.));
    vec3 L=to/d;
    vec3 c=shading(color,f0,rough,L,V,n,d,.129);
    // A hot filament has finite area, especially in a wet grazing angle.
    // Use a separate narrow lobe for broken reflections in pavement.
    float rim=sat(dot(reflect(-V,n),L));
    float hit=pow(rim,mix(80.,740.,1.-rough));
    float ray=hit*mirror*min(4.,.194+sq(1.-dot(n,V))*3.);
    light+=f*energy*(c+vec3(ray));
    ripple+=energy*f;
    weight+=energy;
  }
  flicker=ripple/weight;
  float visible=clamp((radiant+.006)/weight,.066,1.);
  return light*vec3(4.54,1.967,.73)*visible*mix(ao,1.,.36);
}
`;
