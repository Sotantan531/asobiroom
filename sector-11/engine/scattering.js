import {transmittance} from './transfer.js';
import {wingShadows} from './wingShadows.js';
import {beam,vent,reading,cloisterMoon} from '../world/moon.js';
import {REACH} from './volumes.js';
// Integrate only the portion of each beam between the eye and the nearest
// fragment. West windows share the projection used by the PBR material.
// Every sample lives in the 3-D nave, never in a billboard or sky image.
export const scattering=`
uniform sampler2D shafts;
uniform float clock,moon;
uniform vec4 volumeA[9];
uniform vec4 volumeB[9];
uniform int areas;
uniform vec4 boundsLo[5];
uniform vec3 boundsHi[5];

float slit(float d,float scale){
  float a=abs(fract(d/scale)-.5);
  return (.17+.83*smoothstep(.039,.17,a))*(1.28-.53*smoothstep(.29,.42,a));
}
float opening(vec2 q){
  return (1.-smoothstep(.361,.505,abs(q.x)))*(1.-smoothstep(.27,.517,abs(q.y)));
}
${transmittance}
${wingShadows}
uniform sampler2D uShadow,uMovingShadow;
uniform mat4 uSun;
uniform float uShadowEnable;
float visibility(vec3 p){
  if(uShadowEnable<.5)return 1.;
  vec3 q=(uSun*vec4(p,1.)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.498||q.z>1.||q.z<0.)return 1.;
  float z=min(textureLod(uShadow,q.xy,0.).r,textureLod(uMovingShadow,q.xy,0.).r);
  return .132+.868*smoothstep(q.z-.00199,q.z+.00042,z);
}
vec3 scatter(vec3 p,int site){
  float res=0.;
  if(site==1){
    float dx=p.x-(${beam.wall});
    if(dx<0.||dx>14.||abs(p.z)>23.74||p.y<.032)return vec3(0.);
    float z=p.z-dx*${beam.drift};
    int i=int(clamp(floor((z+18.)/6.),0.,5.));
    vec4 a=volumeA[i],b=volumeB[i];
    if(p.x> -6.9&&p.y+(p.x+6.9)*b.z<6.02)return vec3(0.);
    if(p.y<6.){
      float delta=(6.-p.y)/b.z;
      if(abs(p.x-delta+6.055)<.845&&abs(p.z-delta*b.w-9.)<2.48)return vec3(0.);
    }
    vec2 uv=vec2(.5+(z-a.z)/a.w,(p.y+dx*b.z-a.y+b.x*.5)/(b.x+${beam.rise}));
    float fade=(1.-smoothstep(4.98,13.74,dx))*(.234+.766*smoothstep(1.1,4.3,p.y));
    if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return vec3(0.);
    return leaded(i,uv,dx)*fade*visibility(p);
  }else if(site==2){
    return libraryLight(p)*wingLight(p,false,true)*(.67+.189*smoothstep(.9,3.2,p.y));
  }else if(site==3||site==5){
    if(site==3||p.z< -9.18){
      bool fork=site==5;
      vec3 q=shaftImpact(fork,shaftCenter(fork)-p);
      if(q.z<=0.)return vec3(0.);
      float streak=slit(q.x-.1125,.225)*slit(q.y-.1075,.215);
      float glow=opening(q.xy/vec2(2.01,1.42));
      res=glow*(.425+2.35*streak)*(.34+.66*(1.-smoothstep(0.,fork?3.12:4.56,q.z)));
    }else if(p.x>21.){
      vec3 d=p-vec3(21.,-1.536,${vent.z});
      vec2 q=d.zy-d.x*vec2(.169,-.456);
      res=1.33*opening(q/vec2(${vent.w},1.23))*slit(q.x,.165333)*slit(q.y,.43);
    }
  }else if(site==4){
    float t=p.x-(${cloisterMoon.wall});
    if(t<0.||t>6.||p.z< -17.||p.z>19.||p.y<.08)return vec3(0.);
    float v=p.y+${cloisterMoon.fall}*t;
    float h=mod(p.z-${cloisterMoon.drift}*t+17.,4.)-2.;
    res=.135*opening(vec2(h/3.51,(v-3.16)/4.53))*smoothstep(.12,1.5,v);
    res*=.63+.29*cos(v*3.+h*3.53)+.17*cos(h*12.56);
    res*=wingLight(p,true,true);
  }
  return vec3(res);
}
void main(){
  vec3 d=attitude*positionAt(tc);
  float farPlane=min(${REACH}.,length(d));
  if(areas==0||farPlane<.035){gl_FragColor=vec4(0.);return;}
  vec3 dir=normalize(d);
  // The finite inverse also covers a ray parallel to a face. Intersect
  // each shaft with both the frustum ray and the nearest opaque fragment.
  vec3 inv=(step(vec3(0.),dir)*2.-1.)/max(abs(dir),vec3(.0000001));
  float jitter=random(gl_FragCoord.xy);
  vec3 fog=vec3(0.);
  float minStep=quality==0?.535:(quality==1?.337:.205);
  float samples=quality==0?18.:(quality==1?29.:49.);
  for(int i=0;i<5;i++){
    if(i>=areas)break;
    vec4 lower=boundsLo[i];
    vec3 a=(lower.xyz-eye)*inv,b=(boundsHi[i]-eye)*inv;
    vec3 nearHit=min(a,b),farHit=max(a,b);
    float first=max(0.,max(max(nearHit.x,nearHit.y),nearHit.z));
    float last=min(farPlane,min(min(farHit.x,farHit.y),farHit.z));
    if(first>=last)continue;
    int site=int(lower.w);
    float ds=max(minStep,(last-first)/samples);
    // Integrate the partial final cell at its actual length. Small changes
    // in a doorway's apparent width do not re-distribute earlier samples.
    float t=first;
    vec3 integral=vec3(0.);
    for(int k=0;k<49;k++){
      float stride=min(ds,last-t);
      if(stride<=.00001)break;
      integral+=stride*scatter(eye+dir*(t+jitter*stride),site);
      t+=ds;
    }
    vec3 toward=site==3?shaftRay(false):site==4?vec3(-1.,${cloisterMoon.fall},-${cloisterMoon.drift}):
      site==5?shaftRay(true):site==2?vec3(-1.,${reading.fall},-${reading.drift}):vec3(-1.,${beam.fall},${-beam.drift});
    float phase=1.+.63*pow5(max(0.,dot(dir,normalize(toward))));
    fog+=integral*phase;
  }
  vec3 c=fog*vec3(.0173,.035,.075)*moon;
  gl_FragColor=vec4(c,1.);
}
`;

export const shaftsSample=`
uniform sampler2D shafts;
vec3 lightVolume(){
  vec2 s=px*vec2(1.99);
  return texture(shafts,tc).rgb*.3+.175*(
     texture(shafts,tc+vec2(s.x,s.y)).rgb+texture(shafts,tc-vec2(s.x,s.y)).rgb+
     texture(shafts,tc+vec2(-s.x,s.y)).rgb+texture(shafts,tc+vec2(s.x,-s.y)).rgb);
}
`;
