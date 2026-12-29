import {burial,crossing,reading,setbacks} from '../world/moon.js';

// Signed distance to the projected edge at gallery height. Positive in
// the nave and in the four openings. The projecting cantor's landing cuts
// back into that light. The same function clips PBR, reflections and shafts.
const nearest=setbacks.starts.map(k=>'abs(p.y-('+ (k+setbacks.length/2).toFixed(2)+'))')
  .reduce((a,b)=>'min('+a+','+b+')');
export const westGallery=`
float westClearance(vec2 p) {
  float gap=${setbacks.length*.5-setbacks.end}-${nearest};
  float lip=max(p.x+6.9,min(p.x-(${setbacks.lip}),gap));
  return min(lip,max(p.x+5.21,abs(p.y-9.)-2.48));
}
`;

// Surface and volume programs trace to the exact same physical aperture.
const panes=reading.panes.map(p=>`vec3(${p.z},${p.w},${p.h+p.rise})`);
export const transmittance=`
uniform highp sampler2DArray apertures;
vec3 leaded(int i,vec2 uv,float dist){
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return vec3(0.);
  float defocus=clamp(.39+dist*.147,.29,2.85);
  return textureLod(apertures,vec3(uv,float(i)),defocus).rgb*3.49;
}
const vec2 readingSlope=vec2(${reading.drift},-${reading.fall});
vec3 libraryLight(vec3 p){
  float t=p.x-${reading.wall};
  if(t<=0.||t>${reading.run}.)return vec3(0.);
  vec2 origin=p.zy-t*readingSlope;
  int k=origin.x> -5.1?0:origin.x> -9.79?1:2;
  vec3 pane=k==0?${panes[0]}:k==1?${panes[1]}:${panes[2]};
  vec2 uv=(origin-vec2(pane.x,${reading.sill}))/pane.yz+vec2(.5,0.);
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return vec3(0.);
  // Solid deck at 5.76..6.0, from the glazing to the inside parapet.
  float lip=origin.y+min(t,2.82)*readingSlope.y;
  float upper=smoothstep(5.947,6.112,lip);
  float lower=1.-smoothstep(5.678,5.823,origin.y);
  float access=max(upper,lower);
  // The tall freestanding bookcases leave a small gap under the deck.
  if(t>1.4){
    vec2 q=origin+readingSlope*min(t,2.3);
    float sides=min(abs(q.x+11.91),abs(q.x+6.28));
    float occluded=(1.-smoothstep(1.71,1.861,sides))*(1.-smoothstep(4.68,4.82,q.y));
    float catalogue=(1.-smoothstep(1.71,1.861,abs(q.x+.38)))*(1.-smoothstep(1.14,1.29,q.y));
    access*=1.-max(catalogue,occluded);
  }
  if(access<.001)return vec3(0.);
  return leaded(k+6,uv,t)*access*(1.-smoothstep(2.88,13.,t));
}

vec3 shaftCenter(bool fork){
  return fork?vec3(${crossing.x},-1.063,${crossing.z}):vec3(${burial.x}.,-1.063,${burial.z});
}
vec3 shaftRay(bool fork){
  return fork?vec3(-.658,1.,-.283):vec3(.247,1.,.453);
}
vec2 shaftSlope(bool fork){
  return fork?vec2(-.313742,0.):vec2(0.,.313742);
}
// Coordinate on a grille tilted .304 rad. Local pitch .225 by .215 m.
vec3 shaftImpact(bool fork,vec3 well){
  vec3 L=shaftRay(fork);
  vec2 slope=shaftSlope(fork);
  float t=(well.y-dot(well.xz,slope))/(1.-dot(L.xz,slope));
  vec2 q=t*L.xz-well.xz;
  if(fork)q=q.yx;
  return vec3(q*vec2(1.,1.04806),t);
}
`;
