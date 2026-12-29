import {beam,crossing,vent,reading,cloisterMoon} from '../world/moon.js';
import * as T from './three.js';
import {optics} from './optics.js';
import {skyLight} from './skyLight.js';
import {encode} from './reflect.js';
import {raster} from './raster.js';

const vertexShader=raster+`
attribute vec4 finish;
uniform float uTime,uSwell;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vGrain;
varying vec3 vPigment;
flat varying int vLayer;
void main(){
  mat4 world=modelMatrix;
  #ifdef USE_INSTANCING
    world*=instanceMatrix;
  #endif
  vec4 p=world*vec4(position,1.);
  if(int(finish.a*255.+.5)==31){
    float run=smoothstep(.463,1.38,p.y)*(1.-smoothstep(1.39,1.58,p.y));
    float scatter=1.-smoothstep(.431,.517,p.y);
    float phase=78.51*p.x+39.17*p.z;
    float t=fract(uTime*3.1+phase);
    p.x+=.0043*run*sin(uTime*9.2+p.y*19.5+phase);
    p.z+=.0032*run*cos(uTime*7.3+p.y*14.2+phase);
    p.y+=scatter*max(.0,p.y-.41)*(4.*t*(1.-t)-.57);
  }
  if(int(finish.a*255.+.5)==29){
    float loose=(1.-uv.y)*(1.-uv.y);
    float air=(.016+.184*uSwell)*loose;
    p.z+=air*(sin(uTime*2.74+p.x*4.+p.y*1.56)+.37*cos(p.y*8.+uTime*3.12));
    p.x+=air*.47*sin(uTime*1.76+p.z*5.);
  }
  vPoint=p.xyz;
  vNormal=normalize(mat3(world)*normal);
  vPigment=finish.rgb;
  vLayer=int(finish.a*255.+.5);
  // Object-space grain stays on the statue as it turns. Reuse the
  // texture coordinate attribute's interpolator for the other materials.
  vGrain=vLayer==23?position:vec3(uv,0.);
  gl_Position=projectSurface(p,vLayer);
}
`;
const fragmentShader=`
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vGrain;
varying vec3 vPigment;
flat varying int vLayer;
`+optics+skyLight+encode+`
int textureIndex(int i){
  if(i<8)return i;
  if(i==13||i==19)return 0;
  if(i==18)return 4;
  if(i==21||i==28)return 5;
  if(i==32||i==29||i==27||i==11||i==12||i==24||i==25)return 6;
  return 2;
}
void main(){
  vec3 P=vPoint;
  vec3 n0=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  vec3 V=cameraPosition-P;
  float dist=length(V);
  V=normalize(V);
  bool coping=vLayer==33;
  int id=coping?2:vLayer;
  // Sector 01 retains its exact index stream. Two steep creases at the
  // temples have smoothed vertex normals that can cross the facet plane.
  // Keep the normal in the illuminated hemisphere even there.
  if(id==23){
    vec3 face=normalize(cross(dFdx(P),dFdy(P)));
    float tangent=dot(face,n0);
    if(tangent<.092)n0=normalize(n0+face*(.092-tangent));
  }
  vec2 vUV=id==23?(vGrain.xy+vGrain.z*vec2(.417,.327))*.968:vGrain.xy;
  vec2 tiled=vUV;
  if(id==29)tiled*=vec2(2.,4.);
  if(id==28)tiled*=vec2(4.,5.);
  if(id==32)tiled*=vec2(11.7,8.43);
  int k=textureIndex(id);
  vec3 base=texture(uLayer,vec3(tiled,float(k))).rgb;
  vec3 nr=texture(uLayer,vec3(tiled,float(k+8))).rgb;
  vec3 albedo=base*base*vPigment;
  float rough=clamp(nr.b,.107,.94);
  float metal=id==5||id==21?.83:0.;
  float relief=1.52;
  float mirror=0.,puddle=0.;
  float transparency=1.;
  float slow=weather(P.xz*.316+vec2(P.y*.391,P.y*.152));
  vec3 volume=texture(uVolume,((P+n0*.157).xzy+vec3(40.,37.,8.))/vec3(80.,74.,32.)).rgb;
  float ao=clamp(volume.x,.24,1.);
  float warm=volume.y*volume.y*4.6;
  float sky=volume.z*volume.z*3.52;
  float skyLevel=clamp(.122+sky*.73,.081,1.03);
  float above=smoothstep(-1.47,.17,P.y);
  float cloud=1.+uThunder;
  float moon=cloud*uMoon;
  bool floorStone=id==0||id==3||id==13;
  bool underWell=id==13&&P.y< -3.818&&P.x>5.21&&P.x<8.84&&P.z>9.3&&P.z<11.73;
  bool forkPool=id==13&&P.y< -3.818&&abs(P.x-${crossing.x})<1.28&&abs(P.z-(${crossing.z}))<1.38;
  bool paper=id==11||id==25;
  if(floorStone){
    vec2 water=texture(uPools,P.xz/80.+.5).rg;
    float basin=(abs(P.y+4.)<.06?water.r:abs(P.y)<.064?water.g:0.);
    float noise=weather(P.xz*1.973)*.68+weather(P.zx*6.73)*.32;
    float wet=smoothstep(.27,.77,slow*.72+.28*noise);
    if(id==13)wet=.56+.44*wet;
    if(id==3)wet=.37+.63*wet;
    puddle=smoothstep(.32,.432,basin+noise*.41-.153+(base.r-.61)*.27)*sat(n0.y);
    if(underWell||forkPool){
      vec2 drift=forkPool?P.zx-vec2(${crossing.z},${crossing.x}):P.xz-vec2(7.,10.57);
      vec2 drop=vec2(abs(drift.x),abs(abs(drift.y)-.66));
      float stain=smoothstep(.34,.73,1.-drop.y*1.46+.259*(noise-.5))*sat(n0.y);
      puddle=max(puddle,stain*(1.-smoothstep(.912,1.278,drop.x)));
    }
    wet=max(wet,puddle);
    relief=mix(1.03+.34*(1.-wet),.146,puddle);
    albedo*=mix(1.06,.583,wet);
    rough=mix(rough,max(.127,rough*.495),wet);
    rough=mix(rough,.091+.044*noise,puddle);
    mirror=mix(.45+.55*wet,1.56,puddle);
    if(id==3||id==13){
      // Pale limestone darkens irregularly as it takes up water. The
      // surrounding lamplight still reflects at grazing angles.
      vec3 etch=texture(uLayer,vec3(tiled*3.1+.166,2.)).rgb;
      float deposit=smoothstep(.428,.774,slow*.392+noise*.421+.186*etch.r);
      albedo*=mix(vec3(.878,.906,.951),vec3(.412,.439,.402),deposit);
      albedo*=mix(vec3(.58),vec3(1.16),etch);
      rough=mix(rough,max(.082,rough*.546),deposit);
      relief=mix(relief*1.57,.433+.48*noise,puddle);
      mirror*=1.39;
    }
  }
  if(id==4){
    rough*=.84;
    relief=.68;
    mirror=.128;
  }
  bool cloisterStone=id==14&&P.x< -11.&&P.x> -17.&&P.z<19.&&P.z> -17.;
  if(id==1||id==2||id==14){
    float runoff=weather(P.xz*2.92+vec2(P.y*.27));
    float streak=weather(vec2((P.x+P.z)*9.36+slow*.33,P.y*.591));
    float aging=slow*.421+runoff*.32+streak*.259;
    float grime=smoothstep(.498,.82,aging)*(1.-sat(n0.y));
    if(id<3){
      float moss=smoothstep(.564,.779,aging+.114*(.573-base.r));
      float f=abs(P.y+4.)<.87||abs(P.y)<.67||abs(P.y-6.)<.67?.826:.367;
      albedo*=mix(vec3(1.),vec3(.365,.392,.264),moss*f);
      albedo*=mix(1.058,.739,smoothstep(.22,.72,streak));
      relief=id==1?1.97:1.53;
      // Iron streaks, calcite and moss follow gravity and accumulate at
      // the feet. These fields are continuous over masonry UV seams.
      vec3 mineral=texture(uLayer,vec3(P.xz*1.12+vec2(P.y*.412,P.y*.257),2.)).rgb;
      float drip=weather(vec2((P.x+P.z)*23.7+runoff*1.4,P.y*.961));
      float stain=.41*aging+.219*drip+.241*streak+.129*(1.-mineral.r);
      float foot=1.-smoothstep(.086,.791,min(abs(P.y+4.),min(abs(P.y-6.),abs(P.y))));
      float court=(P.x< -11.&&P.x> -36.&&P.z<19.&&P.z> -17.)?1.:0.;
      float humid=max(1.-above,court);
      float algae=smoothstep(.497,.67,stain+.06*humid+.119*foot);
      float soaked=smoothstep(.337,.583,stain+.026*humid);
      float living=algae*(.18+.66*humid+.146*foot);
      albedo*=mix(vec3(1.),vec3(.267,.327,.176),living);
      albedo*=mix(vec3(1.),vec3(.675,.747,.853),humid*(.334+.633*soaked));
      rough=mix(rough,max(.131,rough*.307),humid*soaked);
      relief*=1.+.31*humid;
      if(coping){
        // Old rain and wax have darkened the pores. The crown picked
        // clean by hands is smoother than the green undercut.
        float pits=weather(P.xz*5.1+P.y*.63);
        float faded=smoothstep(.377,.686,.415*streak+.267*pits+.171*mineral.r+.147*drip);
        float patina=smoothstep(.452,.75,.32*aging+.42*pits+.26*(1.-mineral.g));
        float rubbed=smoothstep(.28,.91,n0.y);
        albedo*=mix(vec3(1.119,1.168,1.231),vec3(.477,.551,.344),patina);
        albedo*=.56+.422*faded+.089*rubbed;
        rough=mix(rough,.14+.197*patina+.183*(1.-faded),.69+.31*rubbed);
        relief=2.15+.62*patina-.617*rubbed;
      }
    }
    albedo*=mix(vec3(1.),vec3(.379,.373,.261),grime);
    rough*=mix(1.,.481,grime);
    if(id==14){
      relief=.944;rough=max(.297,.84*rough);
      if(cloisterStone){
        // Water from the open bays darkens the plinth, the shallow
        // grooves in the robes and the underside of the cornice.
        float mottles=weather(P.xz*16.71+P.y*vec2(4.46,8.78));
        float run=weather(vec2(P.x*24.27+P.z*20.62+runoff*1.44,P.y*2.81));
        float rain=1.-smoothstep(-16.1,-12.4,P.x);
        float damp=1.-smoothstep(.684,1.18,P.y);
        float patina=smoothstep(.51,.75,aging*.47+mottles*.26+run*.27+.156*damp+.037*rain);
        float polish=smoothstep(.19,.75,n0.y+.13*rain);
        albedo*=mix(vec3(1.024,1.147,1.296),vec3(.34,.399,.236),patina);
        albedo*=.931+.22*run;
        rough=mix(rough,.203+.139*patina+.127*(1.-polish),.4+.25*rain+.32*polish);
        relief=1.263+patina*.77;
      }
    }
  }
  vec2 fracture=vec2(0.),groove=vec2(0.);
  if(id==23){
    // Two oblique projections as in 01. Quartz, fine cracks and mineral
    // stains follow the stone, not the lighting volume in the room.
    vec3 q=vGrain;
    vec2 fault=vec2(q.z-.642*q.x,q.y+.17*q.x);
    fracture=fault*2.563+vec2(.371,.842);
    vec3 seams=texture(uLayer,vec3(fracture,2.)).rgb;
    groove=texture(uLayer,vec3(fracture,10.)).rg*2.-1.;
    vec3 salt=texture(uLayer,vec3((vUV+.009*base.gr)*11.43,2.)).rgb;
    float reliefScale=1.-smoothstep(5.6,15.4,dist);
    float vein=1.-smoothstep(.319,.629,min(base.r,seams.r*1.18));
    float crystalline=clamp(.515+3.23*(seams.r-.725),.0,1.);
    float neck=1.-smoothstep(.028,.124,abs(q.y-1.557));
    float hem=1.-smoothstep(.037,.423,q.y+.19*(salt.g-.697));
    float flank=weather(fault*9.66+base.r*.47);
    float runoff=weather(vec2(28.7*(q.x+q.z*.53)+.57*flank,q.y*3.72));
    float patina=smoothstep(.543,.804,.413*runoff+.291*flank+.296*(1.-crystalline)+hem*.29);
    float cavities=1.-smoothstep(.261,.794,vPigment.r);
    float blotch=patina*(.71+.261*hem);
    albedo*=mix(vec3(1.089,1.057,1.026),vec3(.423,.455,.29),blotch);
    albedo*=(1.-.36*neck*(1.-smoothstep(.075,.142,length(q.xz))))*(1.-.19*cavities);
    albedo*=mix(.856,1.134,crystalline)*(1.-.437*vein);
    albedo*=clamp(1.+(salt.g-.701)*1.71*reliefScale,.527,1.211);
    rough=clamp(.546+.126*flank+.21*(rough-.484)+.091*vein-.157*blotch,.417,.839);
    relief=1.287+.635*vein+.39*cavities;
  }
  if(id==16||paper||id==17||id==15){relief=.37;rough=.49;}
  if(id==12){relief=.3;rough=.397;}
  if(id==32){
    float engraving=smoothstep(.032,.523,texture(uType,vUV).r);
    albedo*=mix(vec3(1.23,1.19,1.16),vec3(.063,.041,.032),engraving);
    rough=.83;
    relief=.17;
  }
  if(id==28){
    float leaf=texture(uType,vUV).r;
    albedo=base*base*mix(vec3(.077,.038,.022),vec3(.953,.737,.42),leaf);
    metal=.414*leaf;
    relief=.41;
    rough=.52-.172*leaf;
  }
  if(id==29){
    float trim=max(1.-smoothstep(.002,.006,abs(abs(vUV.x-.5)-.447)),1.-smoothstep(.003,.008,abs(vUV.y-.058)));
    float embroidery=1.-smoothstep(.004,.01,abs(abs(vUV.x-.5)+abs(vUV.y-.442)*1.4-.251));
    float stitch=max(trim,.79*embroidery);
    albedo=mix(albedo,vec3(.358,.212,.062),stitch);
    rough=.6;relief=.61;
  }
  if(id==27){
    float volume=floor((vUV.x+.002)*.5);
    float s=fract(volume*.4019);
    vec2 f=vec2(vUV.x-volume*2.,vUV.y);
    vec2 w=max(fwidth(vUV)*.61,vec2(.007,.0017));
    float x=abs(f.x-.5),y=f.y;
    float dy=abs(y-.5);
    float band=min(min(abs(dy-.448),abs(dy-.394)),abs(dy-(.217+s*.088)));
    float margin=1.-smoothstep(.019,.035+w.x,abs(x-.394));
    float gold=1.-smoothstep(.004,.007+w.y,band);
    float line=abs(fract((y+.037*s)*47.)-.5);
    float letters=(1.-smoothstep(.11,.24,line))*step(.53,y)*step(y,.714)*step(x,.311);
    float emblem=abs(x+abs(y-.321)*4.21-.308);
    float gilding=max(gold,max(margin*.47,max(.71*letters,1.-smoothstep(.033,.049+w.x,emblem))));
    float age=weather(vUV*vec2(12.,39.));
    albedo=mix(albedo*mix(.994,1.951,age),vec3(.741,.469,.194),gilding*(.53+.47*age));
    albedo*=.52+.53*exp(-x*x*4.);
    rough=.502-.231*gilding;
    metal=.27*gilding;
    relief=.42;
  }
  if(id==7){
    // Raised metallic yarn catches raking light, the rubbed path in the
    // centre is paler. Keep the pile matte under the western lancets.
    float wear=weather(P.xz*vec2(3.32,1.78))*.49+.51*slow;
    float lint=smoothstep(.533,.767,wear)*(.39+.61*sat(1.-abs(vUV.x-.5)*2.));
    albedo=mix(albedo*1.19,albedo*vec3(1.246,1.463,1.57)+vec3(.033,.023,.016),lint);
    rough=max(.74,rough);
    relief=.69;
  }
  float turbulence=0.;
  if(id==19){
    // Intersecting rings around the nearest drip and soft waves from wind.
    // Use the fountain's world-space axes so ripples cross triangle seams.
    vec2 d=P.xz-vec2(-24.,.34);
    float r=length(d);
    float phase=atan(d.x,d.y);
    bool lower=P.y<1.;
    float unit=lower?.39269908:.78539816;
    float i=round(phase/unit);
    float angle=i*unit;
    float radial=lower?1.233+.087*sin(angle*5.):.706;
    vec2 spread=d-radial*vec2(sin(angle),cos(angle));
    float radius=length(spread);
    float micro=weather(43.*P.xz+vec2(uTime*2.83,uTime*3.4));
    turbulence=exp(-13.1*radius)*(.36+.87*micro);
    vec2 waves=spread/max(radius,.015)*.12*sin(103.*radius-11.3*uTime+micro)*exp(-5.7*radius);
    waves+=.022*vec2(cos(dot(P.xz,vec2(3.,19.))+uTime*2.71),
                     sin(dot(P.xz,vec2(22.,-11.))+uTime*3.79))+.026*(micro-.5);
    n0=normalize(vec3(waves.x,1.,waves.y));
    rough=.084;mirror=1.52;relief=0.;
    albedo=vec3(.031,.071,.079);
  }
  vec3 n=normalFromMap(n0,P,vUV,(nr.xy*2.-1.)*relief);
  if(id==23)n=normalFromMap(n,P,fracture,groove*.791);
  if(puddle>.025&&dist<14.){
    vec2 ripple=underWell||forkPool?wetTread(P,forkPool):rings(P);
    n=normalize(n+vec3(ripple,0.).xzy*puddle);
  }
  vec3 F=mix(vec3(.039),albedo,metal);
  vec3 lambert=albedo*(1.-metal);
  float film=sat(1.-dot(n,V));
  float distanceFade=1.-smoothstep(13.,44.,dist);
  float contact=footprint(P,n0);
  // Hemispheres represent the unlit stone and the diffuse cool skylight.
  // Their contribution is modulated by the baked volume, never the viewer.
  float cut=sat(.46+.52*n.y-.21*n.x+.074*n.z);
  vec3 night=mix(vec3(.019,.021,.026),vec3(.026,.033,.048),above);
  vec3 skyTint=vec3(.131,.222,.417)*(.26+.74*cut);
  vec3 ambient=night+skyTint*skyLevel*moon*mix(.18,1.,above);
  ambient+=vec3(.014,.014,.015)*(1.-above);
  float flicker;
  vec3 illumination=lightCluster(P,n,V,lambert,F,rough,ao,warm,mirror,flicker);
  vec3 bounce=vec3(.161,.076,.032)*sqrt(warm)*mix(.699,1.,flicker);
  if(P.x< -11.&&P.z<19.&&P.z> -17.)bounce*=.674;
  bounce*=mix(.684,1.,above);
  vec3 color=illumination+lambert*(ambient+bounce)*ao;
  if(id==1||id==2||id==5||id==4||floorStone||id==14||id==23){
    vec2 fuv=vec2(tiled.x+tiled.y*.302,tiled.y-.188*tiled.x)*4.54;
    vec3 worn=texture(uLayer,vec3(fuv,2.)).rgb;
    float scratch=weather(fuv*17.);
    vec3 grit=clamp(.974+1.74*(worn-.711)+(scratch-.49)*.34,.416,1.63);
    color*=mix(vec3(.941),grit,smoothstep(.04,.68,distanceFade));
  }
  color*=mix(1.,.49,smoothstep(8.,19.2,P.y));
  vec3 R=reflect(-V,n);
  float tilt=pow5(.5+.5*R.y);
  vec3 environment=(ambient+2.18*bounce)*(.33+1.21*tilt);
  color+=environment*fSchlick(F,sat(dot(n,V)))*(1.-rough*.82)*ao;
  if(abs(P.x)<10.74&&P.z> -21.3&&P.z<21.4&&P.y>-.13&&P.y<8.51&&
    (coping||id==0||id==4||id==5)&&rough<.693){
    float clear=1.-smoothstep(.21,.693,rough);
    vec3 tint=glassReturn(P,R,rough);
    vec3 sheen=fSchlick(F,sat(dot(n,V)));
    color+=tint*moon*mix(.45,1.,ao)*sheen*clear*(coping?1.35:id==0?.426:.623);
  }
  if(floorStone)color+=puddle*(ambient*.31+bounce*.38)*(.24+film*film);
  if(P.y>-.12){
    vec3 L=normalize(vec3(-1.,${beam.fall},${-beam.drift}));
    vec3 sunlight=vec3(0.);
    vec3 lifted=P+n0*.024;
    float shadow=1.;
    if(P.x>-10.66&&P.x<10.9&&P.z>-23.74&&P.z<19.){
      shadow=occlusion(lifted);
      sunlight=lancet(P)*vec3(1.52,2.43,4.398)*(id==7?.521:1.);
      sunlight+=vec3(.071,.128,.259)*(.18+min(sky,1.3));
      if(id==23){
        float milky=dot(sunlight,vec3(.231,.673,.096));
        sunlight=mix(sunlight,vec3(1.,1.07,1.17)*milky,.41)*.724;
      }
    }else if(P.x>19.21&&P.x<34.&&P.z>-14.95&&P.z<3.){
      L=normalize(vec3(-1.,${reading.fall},-${reading.drift}));
      shadow=wingLight(lifted,false,false);
      sunlight=libraryLight(P)*vec3(.241,.424,.815);
    }else if(P.x<-11.&&P.x>-36.&&P.z>-17.&&P.z<19.){
      vec3 d=vec3(-1.,${cloisterMoon.fall},-${cloisterMoon.drift});
      float t=P.x-(${cloisterMoon.wall});
      if(P.x> -31.)shadow=wingLight(lifted,true,false);
      L=normalize(d);
      float bead=mod(P.z-t*${cloisterMoon.drift}+17.,4.)-2.;
      float window=1.-smoothstep(1.39,1.84,abs(bead));
      float range=1.-smoothstep(4.21,5.64,P.y+t*${cloisterMoon.fall});
      float light=t<0.?.8:window*range;
      if(P.x<-31.)light=.164;
      sunlight=vec3(.293,.48,.935)*light;
    }
    color+=shading(lambert,F,rough,L,V,n,25.,.079)*moon*sunlight*shadow*2.58;
    // Local caustic at the consecrated mensa, brightening with the last stone.
    vec3 delta=(P-vec3(0.,1.,-16.1))*vec3(.253,.31,.37);
    color+=uSeal*exp(-dot(delta,delta))*vec3(.165,.215,.398)*albedo;
    vec3 screen=(P-vec3(0.,4.68,-17.81))*vec3(.233,.38,.932);
    float wax=exp(-dot(screen,screen))*clamp(.46+n.z*.72,.226,1.);
    color+=wax*albedo*vec3(.721,.438,.216);
  }else {
    // A narrow pool of cool light behind the stone pier. Edge reflections
    // on the damp treads and jamb come from the same sloping iron grate.
    bool fork=P.z< -8.89&&P.x>12.77;
    vec3 well=shaftCenter(fork)-P;
    float focus=exp(-dot(well.xz,well.xz)*.079);
    vec3 rays=normalize(shaftRay(fork));
    vec3 target=shaftImpact(fork,well);
    vec2 landed=target.xy;
    float shape=windowShadow(landed.x,landed.y,2.1,1.44);
    vec2 bars=abs(fract(landed/vec2(.225,.215)+.5)-.5);
    float spread=.053+well.y*.021;
    float gap=smoothstep(.11-spread,.136+spread,min(bars.x,bars.y));
    float ray=shape*gap*(target.z>0.?1.:0.);
    vec3 lunar=vec3(.512,1.079,2.243)*moon;
    if(fork)lunar*=1.5;
    color+=shading(lambert,F,rough,normalize(well),V,n,length(well),.218)*lunar*focus*1.35;
    color+=shading(lambert,F,rough,rays,V,n,17.,.096)*lunar*ray*1.831;
    if(id==13&&puddle>.015){
      // Reflect only directions which see the actual aperture. The slope
      // changes which iron ribs can be seen from a wet patch. A constant
      // blue term here would turn the whole puddle into a luminous disc.
      vec2 slope=shaftSlope(fork);
      float rt=(well.y-dot(well.xz,slope))/max(.03,R.y-dot(R.xz,slope));
      vec2 image=R.xz*rt-well.xz;
      if(fork)image=image.yx;
      float pane=windowShadow(image.x,image.y,2.03,1.45);
      vec2 reflectedBars=abs(fract(image/vec2(.225,.215)+.5)-.5);
      float clear=smoothstep(.025,.294,min(reflectedBars.x,reflectedBars.y));
      color+=lunar*(.003+pane*(.031+.145*clear))*(.131+film*film)*puddle*focus;
    }
    if(P.x>20.65&&P.x<27.35&&P.z> -9.28&&P.z< -2.18){
      // The sloping drain is open to the same shaft as the library.
      // Cast individual iron shadows on the wet run towards the final door.
      vec3 toLight=vec3(21.,-1.536,${vent.z})-P;
      vec3 L=normalize(vec3(-1.,.456,-.169));
      vec2 uv=(toLight.x*L.zy/L.x)-toLight.zy;
      float a=windowShadow(uv.x,uv.y,${vent.w},1.18);
      float z=abs(fract(uv.x/.165333)-.5);
      float opening=smoothstep(.067,.297,z)*a;
      float nearDrain=exp(-dot(toLight,toLight)*.063);
      vec3 blue=vec3(.381,.877,2.251)*moon;
      color+=shading(lambert,F,rough,L,V,n,14.,.138)*blue*opening*2.42;
      color+=shading(lambert,F,rough,normalize(toLight),V,n,length(toLight),.31)*blue*nearDrain*2.28;
      if(id==13&&puddle>.015){
        float t=abs(toLight.x)/max(.03,-R.x);
        vec2 image=R.zy*t-toLight.zy;
        float pane=windowShadow(image.x,image.y,${vent.w},1.23);
        float rib=smoothstep(.018,.252,abs(fract(image.x/.165333)-.5));
        color+=blue*(.005+pane*(.045+.194*rib))*(.12+film*film)*nearDrain*puddle;
      }
    }
  }
  if(cloisterStone){
    // Broad sky reflection from the nine open bays. The viewer sees
    // the cool stone edges against the pools of warm candlelight.
    float arch=smoothstep(-.26,.96,-n.x+.26*n.y);
    float wetRim=pow5(1.-sat(dot(n,V)))*(.8+.24*n.y);
    color+=moon*skyLevel*ao*(.38+1.08*arch)*(.86*lambert+vec3(.41*wetRim))*vec3(.133,.224,.431);
  }
  if(id==23){
    // Pale stone receives slightly more diffuse interreflection. No emissive
    // component: under the archivolts the occlusion on the face is retained.
    color+=lambert*(ambient+bounce)*.62*ao;
  }
  if(id==20||id==21||paper||id==5){
    float reach=1.-smoothstep(.17,.62,length(P-uRelic.xyz));
    float sheen=reach*uRelic.w*(.8+.2*sin(uTime*3.38));
    color+=albedo*vec3(.21,.14,.058)*sheen;
  }
  if(id==28)color+=albedo*.218;
  if(id==16)color+=albedo*min(.74,warm*.19)*vec3(.74,.42,.18);
  if(id==8||id==22||id==10){
    vec3 g=texture(uGlass,vUV).rgb;
    vec3 lit=g*g*vec3(1.08,1.474,2.19);
    if(id==8)lit*=vPigment;
    if(id==22){
      vec3 k=textureLod(uLancet,clerestory(vUV),clamp(windowLOD(vUV)-.36,0.,4.51)).rgb;
      float aperture=smoothstep(.029,.187,abs(fract(vUV.x)-.5));
      vec2 ray=vec2((P.z+3.82)*.129,(P.y-10.68)*.133);
      float western=P.x<0.?.838+.598*exp(-dot(ray,ray)):.652;
      float silver=western*(.954+.238*weather(P.zy*.389)-.331*aperture);
      lit=transmit(k)*silver*vec3(1.17,1.481,2.07);
    }
    float fogged=.71+.33*slow;
    if(id==10){
      // Hand-blown diamond quarries set in a diagonal lead came.
      // Most of the centre is clear, the cloudy perimeter catches sky.
      vec2 pane=vUV*vec2(2.96,2.54);
      vec2 skew=vec2(pane.x+pane.y,pane.x-pane.y);
      vec2 lozenge=abs(fract(skew)-.5);
      vec2 seams=smoothstep(vec2(.466)-fwidth(skew)*.39,vec2(.488)+fwidth(skew)*.39,lozenge);
      float leadLine=max(seams.x,seams.y);
      float thickness=.53+.62*hash12(floor(skew));
      float clear=smoothstep(.068,.177,abs(fract(vUV.x)-.5));
      float caustic=weather(vUV*7.);
      float haze=weather(vUV*vec2(33.,1.721)+vec2(caustic*.29,uTime*.076));
      float dirt=smoothstep(.396,.864,.24*slow+.37*haze+.31*caustic+max(lozenge.x,lozenge.y)*.214);
      vec3 grey=vec3(.048,.097,.215)*thickness*(.71+.56*dirt);
      lit=mix(lit*vec3(.296,.415,.638),grey,clear);
      lit=mix(lit,vec3(.0057,.009,.015),leadLine*.94);
      transparency=max(leadLine*.931,mix(.816,.269+dirt*.36,clear));
    }else transparency=id==22?.875:.975;
    color=lit*(.32+.68*moon)*fogged+.023*illumination;
  }
  if(id==9){
    // Hexagonal blown glass. UV lengths are inherited in metres from
    // the turned surface, one vertical came at each 138 mm section.
    vec2 q=vUV*vec2(.45/.138,.45/.248);
    vec2 aa=fwidth(q);
    float x=fract(q.x)-.5;
    float pulse=6.31*uTime+P.x*1.83+P.z*6.9;
    float wick=x-.037*sin(pulse*2.1)*q.y;
    float core=exp(-50.*sq(wick)-14.*sq(q.y-.537));
    float edge=1.-smoothstep(.346,.49,abs(x));
    float fume=weather(q*vec2(9.56,7.3));
    float glass=.414+.57*edge+.271*fume;
    glass*=mix(1.,.229,smoothstep(.542,.985,q.y+.098*fume));
    glass*=smoothstep(-.03,.178,q.y);
    float bar=1.-smoothstep(.016,.032+.46*aa.y,min(abs(q.y-.148),abs(q.y-.839)));
    glass*=1.-bar*.762;
    color=vec3(1.,.375,.087)*(1.76+.171*sin(pulse))*glass;
    color+=vec3(3.34,1.92,.73)*core;
    color+=illumination*.031;
  }
  if(id==30)color=vec3(.47,.824,1.67)*(.217+.783*moon)*(.72+.26*slow);
  if(id==19){
    // The dark stone beneath the water shows through between grazing
    // reflections. Fine foam is restricted to the impact sites.
    float fresnel=.025+.941*pow5(1.-sat(dot(V,n)));
    vec3 skySpec=vec3(.121,.207,.316)*(.237+.84*sat(R.y+.17));
    float wall=1.-smoothstep(.163,.912,R.y);
    float caustic=weather(P.xz*7.+n.xz*3.);
    color=color*.52+vec3(.006,.014,.022)*(.492+.97*caustic);
    color+=skySpec*(1.-.79*wall)*fresnel*moon;
    color+=turbulence*vec3(.117,.15,.193);
  }
  if(id==31){
    float flow=weather(vec2(P.x*.32+P.z*36.,P.y*32.+uTime*13.2));
    float wave=sin(91.*P.y+uTime*23.21+4.*flow)*.5+.5;
    float fresnel=pow5(1.-abs(dot(n,V)));
    float glint=pow5(wave)*(.21+fresnel)*flow;
    color=vec3(.108,.176,.259)*(.219+.614*flow+fresnel)*moon;
    color+=vec3(.741,.867,.989)*(glint+.12*wave*flow+.067*moon);
    transparency=sat(.193+.41*flow+.328*fresnel+.297*glint);
  }
  if(id==26){color=ambient*1.54+illumination;transparency=.15+film*.49;}
  if(id==24)color=albedo*(ambient+.51*bounce);
  color*=mix(contact,1.,.22);
  float haze=1.-exp(-dist*mix(.019,.0102,above));
  vec3 mist=mix(vec3(.014,.015,.023),vec3(.017,.027,.049)*(.28+.72*moon),above);
  color=mix(color,mist,haze);
  #ifdef TRANSLUCENT
    gl_FragColor=vec4(color,transparency);
  #else
    gl_FragColor=vec4(color,reflectance(mirror*sat(n0.y)*(1.-rough),n));
  #endif
}
`;

export function materials(maps,shader=fragmentShader) {
  const obj={uRaster:new T.Vector2(),uLayer:maps.layers,uVolume:maps.bake,uGrid:maps.index,uLamps:maps.lights,
    uPools:maps.pools,uImpacts:Array.from({length:6},()=>new T.Vector4(0,0,0,100)),
    apertures:maps.apertures,uGlass:maps.glass,uLancet:maps.leadlight,uType:maps.type,uContact:maps.contact,uShadow:null,uMovingShadow:null,uSun:new T.Matrix4(),
    uCourtSun:new T.Matrix4(),uShelfSun:new T.Matrix4(),uFixedWing:null,uLiveWing:null,uWingOn:new T.Vector2(),uWingTexel:new T.Vector2(),
    uHalf:false,uTime:0,uThunder:0,uMoon:1,uSeal:0,uSwell:0,uShadowEnable:0,uShadowTexel:new T.Vector2(),
    uActors:[new T.Vector4(),new T.Vector4(),new T.Vector4()],uRelic:new T.Vector4()};
  const uniforms=Object.fromEntries(Object.entries(obj).map(([k,value])=>[k,{value}]));
  const props={vertexShader,fragmentShader:shader,uniforms,side:T.DoubleSide};
  const solid=new T.ShaderMaterial(props);
  const glazing=new T.ShaderMaterial({...props,defines:{TRANSLUCENT:1},transparent:true,depthWrite:false});
  glazing.forceSinglePass=true;
  glazing.blending=T.CustomBlending;
  glazing.blendSrcAlpha=T.ZeroFactor;
  glazing.blendDstAlpha=T.OneFactor;
  return {solid,glazing,uniforms};
}
