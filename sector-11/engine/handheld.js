import * as T from './three.js';
import {optics} from './optics.js';

// The phone renderer keeps the same frustum and real static light sources.
// Read the ambient occlusion and two irradiance channels from the workshop
// bake. Only the closest lamps need local specular response. Nothing here
// casts a light from the eye, looks at the game rules, or samples the screen.
export const handheldShader=`
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vGrain;
varying vec3 vPigment;
flat varying int vLayer;
`+optics+`
int material(int i){
  if(i<=7)return i;
  if(i==13||i==19)return 0;
  if(i==18)return 4;
  if(i==21||i==28)return 5;
  if(i==29||i==27||i==11||i==12||i==24||i==25||i==32)return 6;
  return 2;
}
void main(){
  vec3 p=vPoint;
  vec3 N=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  vec3 V=cameraPosition-p;
  float dist=length(V);
  V/=max(.001,dist);
  int id=vLayer;
  float day=uMoon*(1.+1.18*uThunder);
  float sky=smoothstep(-2.63,-.13,p.y);
  float alpha=1.;
  vec2 q=vGrain.xy;
  if(id==23)q=(q+vGrain.z*vec2(.417,.327))*.968;
  vec2 uv=q;
  if(id==28)uv*=vec2(4.,5.);
  if(id==32)uv*=vec2(11.7,8.43);
  if(id==29)uv*=vec2(2.,4.);
  vec3 tex=texture(uLayer,vec3(uv,float(material(id)))).rgb;
  vec3 base=tex*tex*vPigment;
  vec3 L=texture(uVolume,((p+.148*N).xzy+vec3(40.,37.,8.))/vec3(80.,74.,32.)).rgb;
  float ao=clamp(L.x,.25,1.);
  float warm=L.y*L.y*4.6;
  float noon=day*mix(.18,1.,sky)*min(1.03,.12+2.57*L.z*L.z);
  vec3 amb=mix(vec3(.035,.036,.042),vec3(.028,.038,.056),sky);
  float facing=sat(.48+.43*N.y-.31*N.x+.094*N.z);
  amb+=vec3(.131,.23,.436)*noon*(.25+.75*facing);
  amb+=vec3(.25,.113,.042)*L.y*(.82+.18*sky);
  bool floorStone=(id==0||id==3||id==13||id==19);
  bool metal=id==5||id==21;
  if(id==28)base=tex*tex*mix(vec3(.071,.035,.021),vec3(1.,.796,.522),texture(uType,q).r);
  if(id==32)base*=mix(vec3(1.32),vec3(.051,.033,.021),smoothstep(.032,.523,texture(uType,q).r));
  if(id==7)base*=1.27;
  if(id==4)base*=1.22;
  if(id==27){
    float band=abs(fract(q.y*4.+.47)-.5);
    base=mix(base,vec3(.36,.153,.034),1.-smoothstep(.02,.037+fwidth(q.y),band));
  }
  if(id==23){
    vec3 face=normalize(cross(dFdx(p),dFdy(p)));
    N=normalize(N+face*max(.0,.092-dot(face,N)));
    float seam=texture(uLayer,vec3((vGrain.zy+vGrain.xx*vec2(-.642,.17))*2.563+.371,2.)).r;
    base*=mix(.62,1.16,smoothstep(.31,.73,seam));
    // Preserve the 01 sculpt's deep eye sockets and the silhouette against
    // shadowed alcoves using the same bounce light as its surroundings.
    amb=1.97*amb+vec3(.077,.093,.118)*(.52+.66*facing);
  }
  float shine=metal?.66:floorStone?.54:id==4?.12:.037;
  if(floorStone){
    float grit=texture(uLayer,vec3(uv*3.38,2.)).r-.676;
    N=normalize(N+vec3(grit*.124,0.,(tex.r-tex.g)*.24));
    shine*=clamp(1.+grit*4.11,.17,1.);
    if(id==19)N=normalize(N+.12*vec3(sin(p.x*23.+uTime*2.5),0.,cos(p.z*27.+uTime*2.74)));
  }
  vec3 R=reflect(-V,N);
  vec3 col=base*amb*ao;
  float grazing=1.-sat(dot(N,V));
  float rim=grazing*grazing;
  vec3 reflected=vec3(.071,.131,.23)*noon*(.15+.85*rim)*shine;
  if(warm>.002){
    uvec2 ids=texture(uGrid,(p+vec3(40.,8.,37.))/vec3(80.,32.,74.)).xy;
    vec3 direct=vec3(0.);
    for(int i=0;i<2;i++){
      vec4 bulb=texelFetch(uLamps,ivec2(int(ids[i]),0),0);
      vec3 to=bulb.xyz-p;
      float d2=dot(to,to);
      vec3 wi=to*inversesqrt(max(.0004,d2));
      float flicker=1.+.057*sin(bulb.x*5.26+bulb.z*1.742+uTime*7.47);
      float power=flicker*bulb.w*sq(1.-sat(d2*.049))/(d2+.186);
      float lobe=sq(sq(sq(sq(sat(dot(R,wi))))));
      float spec=shine*sq(lobe)*(.088+1.61*rim+sq(lobe)*1.27);
      direct+=(base*(.052+.588*sat(dot(wi,N)))+vec3(spec))*power;
    }
    col+=direct*vec3(1.34,.568,.197)*ao*min(1.,warm*4.17);
  }
  col+=reflected;
  if(p.y>-.12&&p.x> -10.72&&p.x<10.85&&abs(p.z)<22.&&N.y>.11){
    col+=base*lancet(p)*day*vec3(1.18,2.09,4.12)*facing*ao*(id==23?.12:.72);
  }
  if(id==28)col+=base*.261;
  if(id==16)col+=base*min(.74,warm*.19)*vec3(.86,.44,.18);
  if(id==20||id==21||metal||id==11||id==25){
    float reach=(1.-smoothstep(.17,.62,length(p-uRelic.xyz)))*uRelic.w;
    col+=base*vec3(.28,.167,.076)*reach*(.85+.15*sin(3.38*uTime));
  }
  if(uSeal>.5){
    vec3 d=p-vec3(0.,1.8,-18.);
    col+=base*day*vec3(.114,.21,.40)/(1.+.19*dot(d,d));
  }
  if(id==8||id==10||id==22){
    vec3 k=texture(uGlass,q).rgb;
    if(id==8){col=k*k*vec3(1.22,1.62,2.28)*vPigment;alpha=.972;}
    if(id==22){
      vec3 glaze=textureLod(uLancet,clerestory(q),clamp(windowLOD(q)-.42,0.,4.6)).rgb;
      col=transmit(glaze)*vec3(1.,1.39,2.03)*(p.x<0.?.829:.64);
      alpha=.876;
    }
    if(id==10){
      vec2 a=q*vec2(2.96,2.54);
      vec2 b=abs(fract(vec2(a.x-a.y,a.x+a.y))-.5);
      float wire=smoothstep(.458,.487,max(b.x,b.y));
      col=mix(vec3(.081,.151,.296)+k*.163,vec3(.018,.021,.026),wire);
      alpha=.29+wire*.647;
    }
    col*=.32+.68*day;
  }
  if(id==9)col=vec3(1.,.371,.068)*(.55+.117*sin(7.*uTime+p.z))*(.72+.37*tex.r);
  if(id==30)col=vec3(.452,.726,1.)*(.26+.74*day);
  if(id==26){col=1.54*amb;alpha=.18+.43*rim;}
  if(id==31){col=amb*1.46;alpha=.44+.28*rim;}
  if(N.y>.04&&p.y<6.43)col*=mix(1.,footprint(p,N),.79);
  vec3 mist=mix(vec3(.013,.016,.023),vec3(.017,.029,.055)*(.28+.72*day),sky);
  col=mix(col,mist,1.-exp(-dist*mix(.021,.0107,sky)));
  gl_FragColor=vec4(sqrt(max(vec3(0.),col)),alpha);
}
`;

// Eight-bit sqrt scene colour keeps shadow detail. One full-screen resolve,
// one depth attachment, no full-resolution float targets or history buffers.
export class HandheldFilm {
  constructor(renderer){
    this.r=renderer;
    this.target=new T.WebGLRenderTarget(2,2);
    this.camera=new T.Camera();
    const tri=new T.BufferGeometry();
    tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.u={field:{value:this.target.texture},px:{value:new T.Vector2()},exposure:{value:1}};
    this.quad=new T.Mesh(tri,new T.ShaderMaterial({
      uniforms:this.u,depthTest:false,depthWrite:false,
      vertexShader:`varying vec2 tc;
        void main(){tc=position.xy*.5+.5;gl_Position=vec4(position,1.);}`,
      fragmentShader:`varying vec2 tc;
        uniform sampler2D field;
        uniform vec2 px;
        uniform float exposure;
        void main(){
          vec3 c=texture(field,tc).rgb;
          vec3 a=texture(field,tc-px*.51).rgb;
          vec3 b=texture(field,tc+px*.51).rgb;
          vec3 d=texture(field,tc-vec2(-px.x,px.y)*.51).rgb;
          vec3 e=texture(field,tc+vec2(-px.x,px.y)*.51).rgb;
          vec3 avg=(a+b+d+e)*.25;
          c=mix(c,avg,.42*smoothstep(.043,.24,abs(a.g-b.g)+abs(d.g-e.g)));
          c=c*c*exposure;
          c=(c*(1.91*c+.18))/(c*(1.83*c+.75)+.153);
          c=sqrt(clamp(c,0.,1.))*(.911+.167*smoothstep(.04,.43,c.g));
          gl_FragColor=vec4(c,1.);
        }`,
    }));
    this.quad.frustumCulled=false;
  }
  size(w,h){this.target.setSize(w,h);this.u.px.value.set(1/w,1/h);}
  draw(scene,camera,exposure){
    this.u.exposure.value=exposure;
    this.r.setRenderTarget(this.target);
    this.r.render(scene,camera);
    this.r.setRenderTarget(null);
    this.r.render(this.quad,this.camera);
  }
  dispose(){this.target.dispose();this.quad.geometry.dispose();this.quad.material.dispose();}
}
