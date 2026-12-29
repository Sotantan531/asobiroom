import {crossing} from '../world/moon.js';
// Two rows of leaks on each iron grate, above the stairs and the exit fork.
// The luminous drops fall at 9.81 m/s². Vertex and fragment passes use
// the same origin, tread and impact time, including at a low frame rate.
export const leaks=`
vec4 leak(float col,float row,float time){
  float i=col+4.+9.*row;
  float seed=fract(.6017+i*(i*.00781+.5231));
  bool fork=row>=2.;
  float x=fork?${crossing.x}-.651+(row-2.)*1.318:7.+col*.225;
  float z=fork?${crossing.z}-col*.225:9.919+row*1.318;
  float lip=-1.09+(fork?${crossing.x}-x:z-10.57)*.31374;
  float floorY=fork?-3.999:-6.+ceil((z-4.)*1.75)*.14285714+.001;
  float duration=1.482+seed*1.571;
  float age=mod(time+3.2*fract(.17+i*.5793),duration)-sqrt((lip-floorY)/4.905);
  return vec4(x,floorY,z,age);
}`;
export const impact=`
vec2 wetTread(vec3 p,bool fork){
  float col=clamp(round((fork?${crossing.z}-p.z:p.x-7.)/.225),-4.,4.);
  vec4 drop=leak(col,fork?2.+step(${crossing.x},p.x):step(10.57,p.z),uTime);
  vec2 delta=p.xz-drop.xz;
  if(abs(p.y-drop.y)>.03||drop.w<0.||drop.w>.44)return vec2(0.);
  float strength=1.-smoothstep(.027,.108,abs(fork?delta.y:delta.x));
  return ripple(delta,drop.w)*strength*2.97;
}`;
export const streaks=leaks+`
  uniform float uTime;
  varying vec3 tint;
  void main(){
    float end=position.z;
    float row=position.y;
    vec4 drop=leak(position.x,row,uTime);
    float t=drop.w;
    float lip=-1.09+(row>=2.?${crossing.x}-drop.x:drop.z-10.57)*.31374;
    float duration=sqrt((lip-drop.y)/4.905);
    float age=clamp(t+duration-end*.0167,0.,duration);
    vec3 p=drop.xyz;
    p.y=lip-4.905*age*age+end*.022;
    float glint=.568+.434*sin(27.66*age+drop.x*41.);
    float a=(1.-.91*end)*(1.-smoothstep(.0,.05,t));
    tint=vec3(.258,.423,.774)*glint*a;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;
