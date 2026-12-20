export const vertex = `
attribute vec3 position,normal;
attribute vec4 dye;
attribute vec2 coords;
uniform vec3 eye,basisX,basisY,basisZ;
uniform vec2 focus,offset,clip;
uniform mat3 model;
uniform vec3 origin;
varying vec3 point,n;
varying vec4 pigment;
varying vec2 uv;
void main(){
  point=origin+model*position;
  n=model*normal;
  pigment=dye;
  uv=coords;
  vec3 v=point-eye;
  float z=dot(v,basisZ);
  gl_Position=vec4(vec2(dot(v,basisX),dot(v,basisY))*focus+offset*z,z*clip.x+clip.y,z);
}`;

export const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 eye,basisZ;
uniform sampler2D materialMap;
uniform vec4 footprints;
uniform vec2 raised;
uniform float flash,portrait,attack,actor,night,skylight;
varying vec3 point,n;
varying vec4 pigment;
varying vec2 uv;
const vec3 amber=vec3(1.,.50,.20);
const vec3 violet=vec3(.52,.48,.91);
const vec3 lunar=vec3(.40,.69,1.);
float sq(float x){return x*x;}
float shadow(vec2 offset,vec2 halfSize,float soft){
 vec2 d=max(vec2(0.),abs(offset)-halfSize);
 return 1.-smoothstep(0.,soft,dot(d,d));
}
float contacts(vec2 p) {
 float x=abs(p.x);
 float stain=.72*shadow(vec2(x-5.,p.y-3.145),vec2(.18,.13),.107);
 stain+=.88*shadow(vec2(x-10.,p.y-1.72),vec2(.58,.19),.12);
 stain+=.84*shadow(vec2(x-16.,p.y-3.16),vec2(.637,.192),.09);
 stain+=.74*shadow(vec2(x-1.7,p.y-3.275),vec2(.11),.104);
 stain+=.78*shadow(vec2(x,p.y+1.56),vec2(1.21,.022),.105);
 return 1.-min(.93,stain);
}
float lambert(vec3 norm,vec3 l){return max(.0,dot(norm,l));}
float gloss(vec3 norm,vec3 h,float k){return pow(max(0.,dot(norm,normalize(h))),k);}
void main(){
 vec4 tex=texture2D(materialMap,uv);
 vec3 normal=normalize(n),base=pigment.rgb;
 float kind=floor(pigment.w+.5),dirt=tex.r-.5,vein=tex.g-.5;
 float shine=.005,hard=24.,ao=1.;
 base*=1.+dirt*.21;
 if(kind==0.)base*=1.+dirt*.63;
 if(kind==1.||kind==13.){
   base*=1.+.32*vein+.38*dirt;
   shine=(kind==13.?.063:.039)*(.92+vein);
   hard=38.;
 }else if(kind==2.||kind==8.){
   base*=1.+dirt*.5-.19*tex.b;
   hard=75.+dirt*60.;
   shine=(kind==2.?.62:.23)*(.9+vein*.36+dirt*.4);
 }else if(kind==3.){
   base*=.77+tex.a*.89+.56*dirt;
   shine=.016*tex.a;
 }else if(kind==4.||kind==14.||kind==12.){
   base*=1.+dirt*.38+.05*vein;
   shine=kind==12.?.054:.016;
 }else if(kind==5.||kind==6.){
   base*=1.+dirt*.29-.64*tex.b;
   shine=kind==5.?.037:.07;
   hard=34.;
 }else if(kind==7.){
   base*=1.+.61*vein;
   shine=.027*(.9+vein);
 }else if(kind==9.){
   shine=.19;
   hard=114.;
 }else if(kind==15.)shine=.001;
 else if(kind==11.)base*=1.+dirt*.81;
 if(kind==16.){
   float wisps=texture2D(materialMap,uv*vec2(1.53,2.74)+.74).x-.5;
   float clouds=smoothstep(.46,.72,tex.r+wisps*.62);
   gl_FragColor=vec4(mix(pigment.rgb,vec3(.64,.63,.82),clouds*.48),1.);
   return;
 }else if(kind==17.){
   gl_FragColor=vec4(pigment.rgb*(1.02+dirt*.39),1.);
   return;
 }else if(kind==18.){
   shine=.225;
   hard=85.;
   base*=.86+.47*dirt-.16*tex.b;
 }
 vec3 v=eye-point;
 float dist=max(.001,length(v));
 v/=dist;
 float facing=max(0.,dot(v,normal));
 float beam=flash*pow(max(0.,dot(basisZ,-v)),6.)/(1.+.006*dist*dist);
 vec3 key=normalize(vec3(-.65,.63,.44)),edge=normalize(vec3(.60,.36,-.67));
 vec3 light=vec3(.11,.115,.185),spec=vec3(0.);
 vec3 haze=vec3(.0013,.001,.006);
 if(actor>.5){
   // Cold key and a narrow, copper-coloured edge from the nearest sconce.
   float rim=pow(1.-facing,3.);
   float k=lambert(normal,key);
   float fill=.14+.86*k;
   light=vec3(.62,.81,1.)*fill*(.63+.6*portrait)+vec3(.12,.073,.16);
   light+=vec3(1.,.53,.37)*lambert(normal,edge)*1.5;
   light+=lunar*rim*.39;
   light+=vec3(.9,.8,.73)*attack*(.25+max(0.,-normal.y)*.71);
   spec=vec3(.80,.84,1.)*gloss(normal,key+v,hard)*shine;
   spec+=amber*gloss(normal,v+edge,hard)*shine;
   if(kind==7.)spec+=vec3(.021,.026,.041)*rim*(1.+vein*2.);
   if(kind==9.)spec+=lunar*gloss(normal,normalize(vec3(-.43,.78,.43))+v,180.)*.39;
   if(kind==14.)spec+=vec3(.025,.016,.036)*rim;
 }else{
   // Nearest real lamp on each side of the T-junction. Timber trim
   // catches a warm reflection, opposite the blue light at the doorway.
   float x=abs(point.x),z=point.z;
   float corridor=smoothstep(1.08,2.7,x);
   float location=clamp(4.+5.*floor((x-1.5)/5.),4.,19.);
   vec3 lamp=mix(vec3(point.x>0.?1.014:-1.014,1.875,-.948),
      vec3(point.x<0.?-location:location,2.145,z<2.5?1.84:3.16),corridor);
   vec3 delta=lamp-point;
   float power=.25*night/(.35+dot(delta,delta)*1.34);
   vec3 direction=normalize(delta);
   float diffuse=lambert(normal,direction);
   light=vec3(.043,.039,.084)+violet*(.023+.049*max(0.,normal.y));
   light+=amber*power*(.172+1.67*diffuse);
   spec=amber*power*shine*gloss(normal,direction+v,hard)*3.8;
   float hall=1./(1.+.076*x*x);
   light+=lunar*(.32+skylight*.917)*hall*(.11+lambert(normal,normalize(vec3(.26,.7,-.69))));
   float outside=1.-smoothstep(-2.35,-1.64,z);
   light+=lunar*outside*(.28+lambert(normal,key)*.8);
   spec+=lunar*shine*gloss(normal,key+v,hard)*(.17+outside);
   if(z< -1.79){
     vec3 lantern=vec3(point.x>0.?1.79:-1.79,2.68,-9.06)-point;
     float fire=outside/(.4+.6*dot(lantern,lantern));
     vec3 ray=normalize(lantern);
     light+=amber*fire*(.67+2.*lambert(normal,ray));
     spec+=amber*gloss(normal,ray+v,hard)*shine*fire*4.;
     if(kind==18.){
       float trace=point.x-(eye.z-z)*.115;
       float moonbeam=1./(1.+trace*trace*mix(16.,5.,tex.r));
       spec+=lunar*moonbeam*smoothstep(.41,.70,tex.r+vein*.28)*.46;
       float border=abs(point.x);
       ao*=.44+.56*smoothstep(0.,.32,1.31-border);
     }
   }
   if(z> -1.79&&z<3.56){
     // Floor contact, baseboards, and mouldings near the ceiling.
     float height=1.-smoothstep(.0,.34,point.y);
     float tops=smoothstep(2.23,2.57,point.y);
     float wall=abs(normal.y);
     ao=1.-(.63*height+.39*tops)*(1.-wall);
     float breadth=mix(1.26-abs(point.x),.96-abs(z-2.50),corridor);
     ao*=1.-.57*wall*(1.-smoothstep(-.06,.31,breadth));
     if(point.y<.046){
       ao*=contacts(point.xz);
       if(footprints.x!=0.){
        vec2 l=point.xz-footprints.xy,r=point.xz-footprints.zw;
        float mask=shadow(l,vec2(.081,.061),.015)*raised.x+shadow(r,vec2(.081,.061),.015)*raised.y;
        vec2 mid=(l+r)*.5;
        float penumbra=.53*shadow(mid,vec2(.03,.104),.196);
        mid.x-=sign(point.x)*.677;
        float floorShade=.54*beam*shadow(mid,vec2(.49,.012),.119);
        ao*=1.-min(.86,.68*mask+penumbra+floorShade);
       }
       if(kind==14.) {
         float stripe=abs(abs(point.z-2.5)-.347);
         base*=.63+.76*tex.a;
         if(stripe<.027)base+=vec3(.24,.196,.11)*tex.a;
       }
     }
     if(kind==3.){
       float y=point.y;
       ao*=.39+.61*smoothstep(.0,.55,min(abs(y-.92),abs(y-2.407)));
     }
   }
 }
 light+=beam*vec3(.85,1.07,1.32)*(.18+facing*2.3);
 spec+=beam*shine*vec3(.84,.92,1.)*pow(facing,hard)*2.;
 if(kind==9.&&actor>.5)spec*=.24;
 if(kind==5.)spec*=smoothstep(.21,.52,base.r);
 if(kind==7.)spec*=.47;
 if(kind==15.)spec*=.07;
 vec3 energy=(base*base*light+spec)*max(.035,ao);
 if(kind==10.)energy=base*base*(4.+2.*tex.r);
 vec3 col=energy/(vec3(.92)+energy);
 float density=mix(.118,.043,clamp(flash,0.,1.))*(actor>.5?.78:1.);
 float mist=1.-exp(-sq(dist*density));
 if(point.z<-2.){
   float level=smoothstep(.15,4.8,point.y);
   float far=smoothstep(14.,43.,dist);
   haze=mix(haze,mix(vec3(.095,.184,.31),vec3(.032,.063,.144),level)+far*.082,smoothstep(2.,3.28,-point.z));
   mist=1.-exp(-sq(dist*mix(.079,.052,smoothstep(.31,4.,point.y))));
 }
 if(kind==10.)mist*=.45;
 col=mix(col,haze,mist);
 // Muted, violet night stock. The windowless passage falls into
 // black between sconces. The short flash restores local contrast
 // on the intruder. Daylight comes back beyond the threshold.
 vec3 surface=sqrt(max(vec3(0.),col));
 float silver=dot(surface,vec3(.268,.613,.119));
 vec3 mono=vec3(.96,.908,1.105)*silver;
 float exposed=smoothstep(0.,.94,flash);
 float lift=actor>.5 ? mix(1.015,.87,portrait) : mix(.61,1.02,exposed);
 if(actor<.5&&kind==10.) lift=.57;
 vec3 printColor=mix(mono,surface,actor>.5?.22:.162)*lift;
 float threshold=actor>.5?.028:.022;
 printColor=max(printColor-threshold,vec3(0.))*1.055+vec3(.018,.016,.031);
 float outLight=max(smoothstep(1.73,3.2,-point.z),skylight*.61);
 gl_FragColor=vec4(mix(printColor,surface,outLight),1.);
}`;
