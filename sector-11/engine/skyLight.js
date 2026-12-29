import {beam} from '../world/moon.js';

// Split sum approximation to the broad reflections beneath the clerestory.
// Intersect the reflected direction with the plane of the actual glazing,
// including the missing east opening and the silhouetted triforium.
// This low-frequency contribution also survives a window leaving the screen.
export const skyLight=`
vec3 glassReturn(vec3 p,vec3 r,float rough){
  if(abs(r.x)<.126||r.y<.021)return vec3(0.);
  float side=sign(r.x);
  float t=(abs(${beam.wall})-side*p.x)/abs(r.x);
  if(t<0.||t>45.)return vec3(0.);
  vec2 window=p.zy+t*r.zy;
  window.y-=${beam.sill};
  float spread=.035+min(t*.68,2.12)*rough*1.62;
  float z=window.x;
  if(abs(z)>18.+spread||window.y< -spread||window.y>${beam.height}+${beam.rise}+spread)return vec3(0.);
  float a=mod(z,6.)-3.;
  float arch=cos(1.203)+abs(a)*(2./${beam.span})*(1.-cos(1.203));
  float h=${beam.height}+${beam.rise}*sqrt(max(0.,1.-arch*arch))/sin(1.203);
  vec2 edge=vec2(min(${beam.span}*.5-abs(a),18.-abs(z)),min(window.y,h-window.y));
  float mask=smoothstep(-spread,spread,min(edge.x,edge.y));
  if(side>0.)mask*=smoothstep(-spread,spread,abs(z+3.)-3.);
  if(side*p.x<6.9){
    // Outside the aisle, the reflected ray passes a beam, rail or pier.
    vec2 gate=p.yz+(6.9-side*p.x)*r.yz/abs(r.x);
    mask*=smoothstep(5.96-.46*spread,6.28+.72*spread,gate.x);
    mask*=.525+.475*smoothstep(6.81,7.12,gate.x);
    float shaft=abs(mod(gate.y+3.,6.)-3.);
    mask*=smoothstep(.636-.54*spread,.729+.64*spread,shaft);
    if(side<0.&&abs(gate.y-9.)<2.7){
      vec2 outboard=p.yz+(5.21+p.x)*r.yz/abs(r.x);
      mask*=smoothstep(5.92-.41*spread,6.53+.54*spread,outboard.x);
    }
  }
  if(mask<.001)return vec3(0.);
  vec2 q=vec2(2.+a*4./${beam.span},window.y*4./(${beam.span}*1.28));
  float lod=clamp(log2(1.+t*rough*rough*435.),2.7,8.41);
  vec3 g=textureLod(uLancet,clerestory(q),lod).rgb;
  float bar=abs(fract(q.x+.5)-.5);
  mask*=mix(.79,1.,smoothstep(.051,.11+rough,bar));
  return transmit(g)*(side>0.?.68:1.)*vec3(1.174,1.663,2.476)*mask;
}
`;
