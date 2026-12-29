import {scattering,shaftsSample} from './scattering.js';
import {Volumes} from './volumes.js';
import * as T from './three.js';
import {decode} from './reflect.js';

// All effects use the real depth buffer. Scene-colour alpha records the
// reflectivity of the wet paving. Post processing has no impact on line
// of sight or the clock used by the simulation.
const vertexShader=`
varying vec2 tc;
void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const common=`
varying vec2 tc;
uniform sampler2D field, zBuffer, glow, reflected;
uniform vec2 px;
uniform mat4 clip, invClip;
uniform mat3 attitude;
uniform vec3 eye;
uniform float exposure;
float zAt(vec2 p){return .035*120./(120.-texture(zBuffer,p).r*119.965);}
float sat(float x){return clamp(x,0.,1.);}
float pow5(float x){return x*x*x*x*x;}
float energy(vec3 col){return dot(col,vec3(.2126,.7152,.0722));}
float random(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005838))));}
vec3 positionAt(vec2 uv){
  vec4 p=invClip*vec4(2.*uv-1.,texture(zBuffer,uv).r*2.-1.,1.);
  return p.xyz/p.w;
}
`;
const bloom=common+`
void main(){
  vec3 c=vec3(0.);
  for(int j=0;j<4;j++){
    vec2 off=(vec2(float(j%2),float(j/2))-.5)*2.;
    vec3 q=texture(field,tc+off*px).rgb;
    c+=max(vec3(0.),min(q,vec3(12.))-.374);
  }
  gl_FragColor=vec4(c*.25,1.);
}
`;
const diffusion=common+`
uniform vec2 stridePx;
void main(){
  vec3 c=.227027*texture(field,tc).rgb;
  c+=.316216*(texture(field,tc+stridePx*1.38462).rgb+texture(field,tc-stridePx*1.38462).rgb);
  c+=.07027*(texture(field,tc+stridePx*3.23077).rgb+texture(field,tc-stridePx*3.23077).rgb);
  gl_FragColor=vec4(c,1.);
}
`;
const reflection=common+decode+`
void main(){
  vec3 facet=reflectedSurface(tc);
  if(facet.z<.072){gl_FragColor=vec4(0.);return;}
  vec3 p=positionAt(tc),up=vec3(attitude[0].y,attitude[1].y,attitude[2].y);
  if(dot(normalize(p),up)>-.012){gl_FragColor=vec4(0.);return;}
  float hash=random(gl_FragCoord.xy)-.5;
  vec3 local=transpose(attitude)*vec3(facet.x,.0,facet.y);
  vec3 normal=normalize(up+local*.682);
  vec3 dir=normalize(reflect(normalize(p),normal)+vec3(hash*.007,0.,.001));
  if(dot(dir,up)<=.003){gl_FragColor=vec4(0.);return;}
  vec3 q=p+up*.058;
  vec4 hit=vec4(0.);
  float ds=clamp(abs(p.z)*.007,.073,.345)*(1.+hash*.58);
  for(int j=0;j<27;j++){
    q+=dir*ds;
    ds*=1.165;
    vec4 projected=clip*vec4(q,1.);
    vec2 st=projected.xy/projected.w*.5+.5;
    float edge=max(abs(st.x-.5),abs(st.y-.5));
    if(edge>.5||q.z>-.034)break;
    float b=zAt(st);
    float dz=-q.z-b;
    if(dz>=-.017&&dz<ds*1.63+.14){
      vec3 R=texture(field,st).rgb;
      // Backtrack the last interval to avoid stair-step offsets along
      // vertical edges. Only a small neighbourhood contributes to wet stone.
      vec3 lo=q-dir*ds,hi=q;
      for(int k=0;k<4;k++){
        vec3 mid=.5*(lo+hi);
        projected=clip*vec4(mid,1.);
        st=projected.xy/projected.w*.5+.5;
        if(-mid.z>zAt(st))hi=mid;else lo=mid;
      }
      R=texture(field,st).rgb;
      hit=vec4(min(R,vec3(3.1)),1.-smoothstep(.398,.501,edge));
      break;
    }
    if(dz>3.)break;
  }
  gl_FragColor=vec4(hit.rgb*hit.a,hit.a);
}
`;
// Small-scale ambient obscurance supplements the measured ground contacts.
// Estimate normal from the nearest depth difference to avoid black halos.
const film=common+shaftsSample+decode+`
uniform int quality;
vec3 curve(vec3 c){
  c=max(vec3(0.),c*exposure);
  c=(c*(1.91*c+.18))/(c*(1.83*c+.75)+.153);
  c=pow(clamp(c,0.,1.),vec3(.477));
  float l=energy(c);
  // A gentle toe leaves the outlines of unlit passages visible.
  vec3 toned=mix(vec3(l),c,.957)*vec3(.982,.994,1.009);
  return toned*(.84+.215*smoothstep(.053,.52,l));
}
float obscurance(vec3 p){
  vec3 a=positionAt(tc+vec2(px.x,0.))-p;
  vec3 b=p-positionAt(tc-vec2(px.x,0.));
  vec3 c=positionAt(tc+vec2(0.,px.y))-p;
  vec3 d=p-positionAt(tc-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float ao=0.;
  float theta=6.283*random(gl_FragCoord.xy);
  vec2 radius=vec2(px.x/px.y,1.)*min(.132,.268/max(.34,-p.z));
  vec2 dir=vec2(cos(theta),sin(theta));
  for(int i=0;i<9;i++){
    dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    vec3 q=positionAt(tc+radius*dir*(float(i)+.67)/9.)-p;
    float s=dot(q,q);
    ao+=max(0.,dot(n,q)*inversesqrt(s+.00061)-.081)*max(0.,1.-s*2.82);
  }
  return 1.-min(.57,ao*.246);
}
vec3 antialias(vec3 rgb){
  vec3 a=texture(field,tc-px*.62).rgb;
  vec3 b=texture(field,tc+vec2(px.x,-px.y)*.62).rgb;
  vec3 c=texture(field,tc+vec2(-px.x,px.y)*.62).rgb;
  vec3 d=texture(field,tc+px*.62).rgb;
  vec4 l=sqrt(max(vec4(0.),vec4(energy(a),energy(b),energy(c),energy(d))));
  float low=min(min(l.x,l.y),min(l.z,l.w)), high=max(max(l.x,l.y),max(l.z,l.w));
  if(high-low<.081*high+.023)return rgb;
  vec2 dir=vec2(l.z+l.w-l.x-l.y,l.x+l.z-l.y-l.w);
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.019),vec2(-3.),vec2(3.))*px;
  vec3 sm=.5*(texture(field,tc+dir*.19).rgb+texture(field,tc-dir*.19).rgb);
  return mix(rgb,sm,.636);
}
void main(){
  vec4 raw=texture(field,tc);
  vec3 c=antialias(raw.rgb);
  if(quality>0){
    vec3 p=positionAt(tc);
    if(p.z>-36.)c*=obscurance(p);
    float weight=quality>=2?reflectedSurface(tc).z:0.;
    if(weight>.032){
      vec4 k=texture(reflected,tc);
      vec2 q=vec2(.83,2.03)*px;
      k=(k*2.+texture(reflected,tc-q)+texture(reflected,tc+q))*.25;
      float incidence=abs(dot(normalize(p),vec3(attitude[0].y,attitude[1].y,attitude[2].y)));
      float w=weight*(.139+.781*pow5(1.-incidence));
      c+=k.rgb*w;
    }
  }
  vec3 g=texture(glow,tc).rgb;
  c=curve(c+g*.262+lightVolume()*.836);
  c+=(random(gl_FragCoord.xy)-.5)*.0098;
  gl_FragColor=vec4(c,1.);
}
`;
export class Film{
  constructor(renderer,map){
    const hdr=this.hdr=renderer.extensions.has('EXT_color_buffer_float');
    const type=hdr?T.HalfFloatType:T.UnsignedByteType;
    this.sceneTarget=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
    const buffer=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.shafts=buffer();this.bloom=buffer();this.spread=buffer();this.reflection=buffer();
    this.pass=new T.Scene();
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const volumes=this.volumes=new Volumes(map);
    const parameters={uHalf:hdr,areas:0,boundsLo:volumes.low,boundsHi:volumes.high,
      apertures:null,clock:0,moon:1,shafts:this.shafts.texture,
      volumeA:map.shafts.map(v=>new T.Vector4(v.x,v.y,v.z,v.w)),
      volumeB:map.shafts.map(v=>new T.Vector4(v.h,v.depth,v.fall,v.drift)),field:null,glow:this.bloom.texture,reflected:this.reflection.texture,px:new T.Vector2(),
      exposure:1,zBuffer:this.sceneTarget.depthTexture,quality:2,clip:new T.Matrix4(),
      invClip:new T.Matrix4(),attitude:new T.Matrix3(),eye:new T.Vector3(),stridePx:new T.Vector2()};
    const uniforms=this.u=Object.fromEntries(Object.entries(parameters).map(([k,value])=>[k,{value}]));
    const make=fragmentShader=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false});
    this.shaders=[bloom,diffusion,reflection,film,common+"uniform int quality;\n"+scattering].map(make);
    const tri=new T.BufferGeometry();
    tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
    this.quad=new T.Mesh(tri,this.shaders[0]);
    this.quad.frustumCulled=false;this.pass.add(this.quad);
    this.r=renderer;
  }
  size(w,h,quality){
    this.sceneTarget.setSize(w,h);
    const bw=Math.ceil(w/4),bh=Math.ceil(h/4);
    this.bloom.setSize(bw,bh);this.spread.setSize(bw,bh);
    const divisor=quality>=3?2:3;
    this.shafts.setSize(Math.ceil(w/(quality<2?4:2)),Math.ceil(h/(quality<2?4:2)));
    this.reflection.setSize(quality>=2?Math.ceil(w/divisor):1,quality>=2?Math.ceil(h/divisor):1);
    this.u.px.value.set(1/w,1/h);
    this.u.quality.value=quality;
  }
  send(input,target,shader){
    this.u.field.value=input.texture;
    this.quad.material=this.shaders[shader];
    this.r.setRenderTarget(target);
    this.r.render(this.pass,this.camera);
  }
  draw(scene,camera,exposure,time,moon){
    const {sceneTarget:target,u}=this;
    u.exposure.value=exposure;
    u.moon.value=moon;u.clock.value=time;
    u.areas.value=this.volumes.select(camera);
    u.clip.value.copy(camera.projectionMatrix);
    u.invClip.value.copy(camera.projectionMatrixInverse);
    u.attitude.value.setFromMatrix4(camera.matrixWorld);
    u.eye.value.copy(camera.position);
    this.r.setRenderTarget(target);
    this.r.render(scene,camera);
    if(u.quality.value>=2)this.send(target,this.reflection,2);
    this.send(target,this.bloom,0);
    u.stridePx.value.set(1.65/this.bloom.width,0);
    this.send(this.bloom,this.spread,1);
    u.stridePx.value.set(0,1.65/this.bloom.height);
    this.send(this.spread,this.bloom,1);
    this.send(target,this.shafts,4);
    this.send(target,null,3);
  }
  dispose(){
    for(const t of [this.sceneTarget,this.reflection,this.shafts,this.spread,this.bloom])t.dispose();
    this.quad.geometry.dispose(); this.shaders.forEach(s=>s.dispose());
  }
}
