import {beam,crossing,vent} from '../world/moon.js';
// Integrate only the portion of each beam between the eye and the nearest
// fragment. West windows share the projection used by the PBR material.
// Every sample lives in the 3-D nave, never in a billboard or sky image.
export const scattering=`
uniform sampler2D shafts;
uniform float clock,moon;
uniform vec4 volumeA[9];
uniform vec4 volumeB[9];
uniform int location;

float slit(float d,float scale){
  float a=abs(fract(d/scale)-.5);
  return (.17+.83*smoothstep(.039,.17,a))*(1.28-.53*smoothstep(.29,.42,a));
}
float opening(vec2 q){
  return (1.-smoothstep(.361,.505,abs(q.x)))*(1.-smoothstep(.27,.517,abs(q.y)));
}
float scatter(vec3 p,int site){
  float res=0.;
  if(site==1){
    float dx=p.x-(${beam.wall});
    if(dx<0.||dx>18.||abs(p.z)>19.7||p.y<.032)return 0.;
    float z=p.z-dx*${beam.drift};
    int i=int(clamp(floor((z+18.)/6.),0.,5.));
    vec4 a=volumeA[i],b=volumeB[i];
    float y=p.y+dx*b.z;
    vec2 off=vec2(z-a.z,y-a.y);
    float head=sqrt(max(.0,1.-pow(abs(off.x)*2./a.w,1.47)));
    float height=b.x+${beam.rise}*head;
    float bay=opening(vec2(off.x/a.w,(off.y-.5*(height-b.x))/height));
    if(bay<=0.)return 0.;
    if(p.x>-6.9&&p.y+(p.x+6.9)*b.z<6.02)return 0.;
    if(p.y<6.){
      float delta=(6.-p.y)/b.z;
      if(abs(p.x-delta+6.055)<.845&&abs(p.z-delta*b.w-9.)<2.48)return 0.;
    }
    float pendulum=sin(a.z*.29+clock*.091)*.04;
    // Saddle bars and the short, irregular clear seams in the leaded
    // glass divide the shaft. All variation is fixed in window space.
    float bars=slit(off.x,a.w*.25)*slit(off.y+pendulum,(b.x-a.w*.1125)/8.);
    float local=off.y+.103*off.x+.032*sin(z*2.93+pendulum);
    float frost=.76+.14*sin(z*12.8+local*3.4)+.112*cos(local*32.8);
    float thread=pow5(.5+.5*sin(local*7.45+.217*sin(local*3.41)+.364));
    float focus=.419+.621*max(0.,cos(z*.479+.83));
    float gap=.21+.89*smoothstep(.089,.718,.5+.5*sin(local*4.48-.182*z));
    res=bay*(.059+1.181*bars)*frost*gap*(.243+2.373*thread)*focus;
    res*=.712*(1.-smoothstep(4.98,13.74,dx))*(.234+.766*smoothstep(1.1,4.3,p.y));
  }else if(site==2){
    if(p.y<0.||p.z< -17.||p.z>8.)return 0.;
    for(int i=6;i<8;i++){
      vec4 a=volumeA[i],b=volumeB[i];
      float x=p.x-a.x;
      if(x>0.&&x<b.y){
        vec2 off=vec2(p.z-a.z-x*b.w,p.y-a.y+x*b.z);
        float streak=.392+1.451*pow5(.5+.5*cos(off.y*9.2+.093*off.x));
        res+=.35*streak*opening(off/vec2(a.w,b.x))*slit(off.y,1.74)*slit(off.x,.867)*(1.-smoothstep(.19,1.,x/b.y));
      }
    }
  }else if(site==3){
    vec4 a=volumeA[8],b=volumeB[8];
    float t=a.z-p.z;
    if(t<0.||t>b.y||p.y>-.36)return 0.;
    vec2 off=vec2(p.x-a.x-t*b.w,p.y-a.y+t*b.z);
    res=1.29*opening(off/vec2(a.w,b.x))*slit(off.x,.34)*slit(off.y,.48);
  }else if(site==5){
    if(p.y>-.7||p.y< -4.1||p.x<16.78||p.x>27.||p.z< -13.95||p.z> -2.14)return 0.;
    if(p.z< -9.18){
      vec3 d=p-vec3(${crossing.x},-1.063,${crossing.z});
      if(d.y>=0.)return 0.;
      vec2 q=d.zx+d.y*vec2(.283,.658);
      float streak=slit(q.x-.112,.225)*slit(q.y-.107,.215);
      float glow=opening(q/vec2(2.01,1.42));
      res=glow*(.425+2.35*streak)*(.34+.66*smoothstep(-3.12,.0,d.y));
    }else if(p.x>21.){
      vec3 d=p-vec3(21.,-1.536,${vent.z});
      vec2 q=d.zy-d.x*vec2(.169,-.456);
      res=1.33*opening(q/vec2(${vent.w},1.23))*slit(q.x,.165333)*slit(q.y,.43);
    }
  }else if(site==4){
    float t=p.x+16.87;
    if(t<0.||t>6.||p.z< -17.||p.z>19.||p.y<.08)return 0.;
    float v=p.y+.61*t;
    float h=mod(p.z-.75*t+17.,4.)-2.;
    res=.135*opening(vec2(h/3.51,(v-3.16)/4.53))*smoothstep(.12,1.5,v);
    res*=.63+.29*cos(v*3.+h*3.53)+.17*cos(h*12.56);
  }
  return res;
}
void main(){
  vec3 d=attitude*positionAt(tc);
  float farPlane=min(36.,length(d));
  if(location==0||farPlane<.16){gl_FragColor=vec4(0.);return;}
  vec3 dir=normalize(d);
  float jitter=random(gl_FragCoord.xy);
  float fog=0.;
  int count=quality==0?18:(quality==1?29:49);
  float stride=farPlane/float(count);
  vec3 delta=dir*stride;
  vec3 p=eye+jitter*delta;
  for(int k=0;k<49;k++){
    if(k>=count)break;
    fog+=scatter(p,location);
    p+=delta;
  }
  float phase=1.+.63*pow5(max(0.,dot(dir,normalize(vec3(-1.,${beam.fall},-${beam.drift})))));
  vec3 c=fog*stride*vec3(.0173,.035,.075)*moon*phase;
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
