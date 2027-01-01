import * as T from '../billiards/vendor/three.module.min.js'
import { tuning } from './ride.mjs'
// One shader for the static strata, structural items and animated surfaces.
// Packed channels are linear data, never treated as sRGB color maps.
const vertexShader = `
attribute vec3 finish;
varying vec3 pos,N,f;
varying vec2 tex;
uniform float clock,ice,castle;
uniform vec2 impact;
void main(){
 tex=uv; f=finish;
 vec3 p=position;
 if(f.x==11.&&f.z<0.){
   float wind=sin(10.*clock+p.x*5.+p.z*2.);
   p.x+=tex.y*tex.y*(.084*wind+.046*cos(clock*23.+p.y*9.));
   p.y+=tex.y*(.057*wind+.031*sin(clock*21.+3.*p.x));
 }
 if(f.x==4.) p.x+=.046*tex.y*sin(clock*2.1+p.z*3.+p.x*.6);
 if(f.x==10.){
   float pulse=sin(clock*6.7+2.3*p.y+tex.x*8.7);
   p.x+=.026*pulse*f.y;
   p.z+=.062*pulse*(.34+f.z);
 }
 if(f.x==5.||(f.x==6.&&ice<=0.&&castle<=0.)||f.x==12.)p.y+=.064*sin(p.z*2.7+clock*3.+p.x)*cos(p.x*3.-clock);
 if(f.x==15.){
   float r=length(uv);
   float wave=r-impact.x*5.82;
   float rim=exp(-2.3*wave*wave)*min(1.,r*.73)*max(0.,1.-impact.x*.72);
   p.y+=.057*sin(2.61*uv.x+.96*clock)*cos(2.25*uv.y-.86*clock)
        +.035*cos(3.71*uv.y+clock)+impact.y*rim*.46;
 }
 pos=p;
 N=mat3(modelMatrix)*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`
// Distance to the rider, in world metres. The floor, the walls and the
// rail share one falloff. Skylight still reaches the upper canopy, and a
// steep downward view keeps the river visible below the ledge.
export const passageLight = `
 uniform float woodland;
 vec3 shadeColour(){
   return mix(vec3(.076,.071,.049),vec3(.028,.109,.086),woodland);
 }
 // The last bay, the sleepers and the wall beyond the switch must
 // converge on the same backlit ice crystals, even during a bank.
 // Use only the ray for the colour. The steel keeps its depth and alpha.
 vec3 inIceHall(vec3 colour, vec3 toEye) {
   float path=length(toEye.xz);
   float lift=clamp(-toEye.y/max(.01,path),-.7,.7);
   float lantern=smoothstep(-.30,.33,lift);
   vec3 vapour=mix(vec3(.013,.049,.124),vec3(.35,.63,.83),lantern);
   vapour+=vec3(.037,.041,.048)*exp(-66.*(lift-.109)*(lift-.109));
   float veil=smoothstep(4.9,${(tuning.sight - 1.2).toFixed(1)},path);
   return mix(colour,vapour,veil);
 }
 vec3 inPassage(vec3 colour, vec3 toEye, float reflected) {
   float path=length(toEye.xz);
   // Beyond the reach of the light, use the ray where it leaves the lit
   // corridor. A distant cliff or the sky behind the ties then sees the
   // same shadow, even where there is no floor under a bridge.
   vec3 point=toEye*min(1.,${(tuning.sight - 1).toFixed(1)}/max(.01,path));
   vec2 right=normalize(vec2(viewMatrix[2].z,-viewMatrix[0].z));
   float side=smoothstep(1.9,9.,abs(dot(point.xz,right)));
   float up=smoothstep(-.55,5.9-2.3*woodland,-point.y);
   float down=smoothstep(2.7,7.,point.y);
   float cover=(1.-.82*side)*(1.-.91*up)*(1.-.88*down);
   float shade=smoothstep(4.7+3.8*woodland,${tuning.sight - 1.2},path)*cover;
   // Reflected light from wet rock and foliage survives at the edges.
   return mix(colour,shadeColour(),shade*(1.-reflected*(1.-cover*cover)));
 }
`
export const jungleLight = `
 ${passageLight}
 uniform sampler2D flow;
 uniform float ice;
 // The same sight line must converge to the same colour through a gap in
 // the canopy, along a branch and on the far bank. Apply this *after*
 // specular light and leaf rims so neither can outline the track ahead.
 vec3 underCanopy(vec3 colour, vec3 eyeDir, float dist, float clearing){
   if(woodland==0.||clearing==1.)return colour;
   float overhead=smoothstep(.03,.4,-eyeDir.y);
   // Light the next sleepers but keep full cover at the original limit:
   // the first broken edge is only 44 cm beyond it on the third question.
   float depth=woodland*(1.-clearing)*smoothstep(10.8+1.4*overhead,${tuning.jungleShade.toFixed(1)},dist);
   // Broken light in the treetops, anchored to the world. Use only the
   // viewing ray here, never the position of a wall, tree or rail.
   vec2 uv=eyeDir.xz/(1.35-eyeDir.y)+cameraPosition.xz*.0009;
   vec3 crown=texture2D(flow,uv*.91).rgb;
   float gap=dot(crown,vec3(.54,.32,.14))-.5;
   float light=smoothstep(-.021,.45,-eyeDir.y+gap*.27);
   // The furthest shade is still a canopy, mottled with light. Bake its
   // shape from the ray alone so a rail end cannot stand out against it.
   vec3 bough=texture2D(flow,uv*2.8+.087*crown.gb).rgb;
   float tangle=smoothstep(.28,.71,.52*bough.r+.39*bough.g+.36*gap);
   vec3 distant=mix(vec3(.035,.105,.081),vec3(.086,.221,.124),tangle);
   distant+=vec3(.07,.196,.103)*light*(1.+gap);
   distant=mix(distant,vec3(.68,.953,.963),light*light);
   if(ice>0.){
     // White spindrift between the blue walls. Vary the near edge of
     // the mist, never its opaque limit: the far rail, gaps and sky must
     // coincide even when the rider looks into the other fork.
     vec2 drift=uv*vec2(1.32,1.58)+vec2(.016,-.008)*clock;
     float veil=texture2D(flow,drift+.083*crown.gb).g;
     float frost=smoothstep(.12,.76,veil+.67*gap);
     float edge=10.6+1.35*overhead-2.1*frost;
     float mist=smoothstep(edge,${tuning.jungleShade.toFixed(1)},dist);
     depth=mix(depth,(1.-clearing)*mist,ice);
     vec3 white=mix(vec3(.835,.909,.964),vec3(1.,1.,1.),frost);
     float sky=smoothstep(.1,.69,-eyeDir.y+gap*.087);
     distant=mix(distant,mix(white,vec3(.295,.65,.956),sky),ice);
   }
   return mix(colour,distant,depth);
 }
`
export const lakeShader = `
vec3 frozenSheet(vec2 x, float view) {
  // A stationary, wind-polished sheet. The long veins run through the
  // sheet below the powder. Only the specular reflection moves with the eye.

  vec3 a=texture2D(flow,x*.067).rgb;
  vec3 grain=texture2D(rock,x*.27+a.rb*.051).rgb;
  vec3 b=texture2D(flow,x*.232+a.gr*.048).rgb;
  vec3 scratch=texture2D(flow,x*vec2(1.8,.15)).rgb;
  float cloud=smoothstep(.18,.81,a.g*.7+b.g*.19+grain.b*.27);
  float vein=abs(.26*b.b+.72*a.r+.028*grain.b-.495);
  float w=max(.001,min(fwidth(vein),.029));
  float line=1.-smoothstep(.002,.003+w,vein);
  float fine=1.-smoothstep(.001,.006+w,abs(.27*a.b+.72*b.g+.019*grain.r-.443));
  float frost=smoothstep(.61,.82,.56*b.r+.32*grain.b+.18*scratch.g+.15*a.b);
  float edge=pow(1.-clamp(view,0.,1.),3.);
  vec3 sheen=mix(vec3(.16,.46,.75),vec3(.51,.81,.95),cloud);
  sheen=mix(sheen,vec3(.67,.92,.99),edge*(.72+.21*grain.b));
  sheen+=.17*exp(-31.*vein)+.067*scratch.g;
  return mix(sheen,vec3(.96,.995,1.),clamp(line+.21*fine+frost*.59,0.,1.));
}
`
const fragmentShader = `
uniform sampler2D rock,wood;
uniform mat4 modelMatrix;
uniform float clock,air,range,sight,immersion,bridge,pool,ripple,gorge,castle,shaft,mine;
uniform vec2 slope,impact;
uniform vec3 haze, platform;
${jungleLight}
${lakeShader}
varying vec3 pos,N,f;
varying vec2 tex;
void main(){
 float materialId=floor(f.x+.5);
 vec3 D=cameraPosition-(modelMatrix*vec4(pos,1.)).xyz;
 bool rail=materialId>=16.;
 if(rail)materialId-=16.;
 float dist=length(D);
 vec3 V=D/max(.001,dist),n=normalize(N);
 if(dot(n,V)<0.)n=-n;
 vec3 L=normalize(vec3(.36,.84,-.55));
 float key=max(dot(n,L),0.);
 float t=clock;
 float lit=sin(pos.x*1.6+pos.z*.54)*sin(pos.y*.42+pos.z*.71);
 float fleck=texture2D(flow,pos.xz*.053+pos.y*.034).g;
 float sun=(.47+1.14*smoothstep(.3,.72,fleck))*air;
 vec3 col=vec3(.0);
 if((ice>0.||castle>0.)&&materialId==6.){
  col=frozenSheet(tex/vec2(.14,.122),V.y);
 }else if((ice>0.||castle>0.)&&(materialId==7.||materialId==8.)){
  // Banded blue glacier ice. Use object position so cracks flow around
  // polygon edges and keep their scale on a 40 m wall or a small floe.
  vec2 q=vec2(pos.x*.83+pos.z*.65,pos.y*.91+pos.z*.11-pos.x*.15);
  vec3 a=texture2D(flow,q*.135).rgb;
  vec3 b=texture2D(rock,q*.49+a.rg*.09).rgb;
  vec3 grain=texture2D(flow,q*vec2(.74,.12)+a.gb*.082).rgb;
  float rise=pos.y*.64+pos.x*.11+pos.z*.08+.31*a.g+.086*b.g;
  float strata=pow(max(0.,sin(rise*5.2)),9.)*.061+.031*sin(42.*rise);
  float fissure=1.-smoothstep(.004,.031,abs(grain.r+.28*a.b+.036*b.g-.635));
  float depth=clamp((.26+.52*a.r+.18*grain.g+.24*n.y+.16*key+strata)*f.y,0.,1.);
  vec3 body=mix(vec3(.036,.163,.38),vec3(.168,.643,.846),smoothstep(.22,.75,depth));
  body=mix(body,vec3(.76,.955,1.),smoothstep(.58,1.,depth));
  // A rough crust reflects diffuse skylight. Clear ice catches an
  // independent glancing highlight along the fracture planes.
  vec3 H=normalize(V+L);
  vec3 nf=normalize(n+vec3(b.r-.5,grain.g-.5,b.g-.5)*.21);
  float rim=pow(1.-clamp(dot(nf,V),0.,1.),3.);
  float flash=pow(max(dot(H,nf),0.),39.);
  body+=vec3(.48,.84,1.)*(rim*.52+flash*.59+.24*fissure*(.38+a.b)+.073*grain.b);
  float ridge=pow(max(0.,sin(11.*q.x+1.9*grain.g+.8*q.y)),14.);
  body+=vec3(.53,.84,.98)*ridge*(.043+.23*rim+.071*grain.g);
  float frost=max(-f.z,smoothstep(.51,.97,n.y+.66*(b.b-.42)+.31*(a.g-.44)));
  vec3 snow=mix(vec3(.44,.711,.951),vec3(1.,1.,1.),clamp(.16+.42*b.b+.65*key+.21*n.y,0.,1.));
  snow+=vec3(.096,.085,.054)*smoothstep(.72,.84,b.g)*max(0.,n.y);
  col=mix(body,snow,frost);
 }else if(materialId<.5||materialId==7.||materialId==8.||materialId==13.){
  vec3 a=texture2D(rock,tex).rgb;
  vec3 b=texture2D(rock,tex*3.7).rgb;
  vec3 X=normalize(cross(n,abs(n.z)>.89?vec3(0.,1.,0.):vec3(0.,0.,1.)));
  vec3 B=cross(n,X);
  vec2 normal=((a.rg-.5)*1.26+(b.rg-.5)*.44)*(materialId==0.?.49:1.);
  n=normalize(n+X*normal.x+B*normal.y);
  float rough=clamp(.98-a.b*.6,.27,.95);
  float base=pow(.09+.82*a.b+.26*b.b,1.6)*f.y;
  float down=clamp(-n.y*.86+.4,.0,1.);
  float spec=pow(max(dot(n,normalize(V+normalize(vec3(0.,-1.,.4)))),0.),mix(44.,4.,rough));
  float wave=(.79+.23*lit+.06*sin(6.*t+pos.z*3.))*f.z;
  col=(vec3(.16,.158,.19)*(.46+key)+
    vec3(1.46,.36,.079)*(down*down+.44*spec+.12)*wave+
    vec3(1.35,.25,.025)*pow(down,5.)*wave)*base;
  // Warm, cut sandstone. Large bands travel through the walls in world
  // space, so the rough strata stay continuous across the fitted collars.
  if(materialId==0.){
    float strata=pos.y*.48+pos.z*.11+pos.x*.24+.47*fleck+.12*a.b;
    float seam=smoothstep(.35,.96,cos(strata*3.6))*(.18+.37*b.b);
    float cavity=smoothstep(.06,.53,a.b+.21*b.b);
    float grain=.283+.34*a.b+.139*b.b+.191*cavity+.096*seam;
    float facing=.61+.36*max(0.,dot(n,normalize(vec3(-.4,.8,.48))))+.16*key;
    float warm=smoothstep(.22,.72,.67*fleck+.3*a.b+.08*lit);
    vec3 earth=mix(vec3(.52,.377,.241),vec3(.814,.671,.431),warm);
    float torch=.087*lit+.05*sin(pos.y*2.1+pos.x*.57+pos.z*.761);
    vec3 rockFace=earth*grain*(facing+torch)*f.y;
    vec3 ember=vec3(.59,.162,.023)*(.08+down*down*.49)*wave*grain;
    float under=1.-smoothstep(-2.6,1.18,pos.y);
    vec3 dry=rockFace*(1.-.37*under)+ember+vec3(.046,.029,.018);
    dry*=mix(vec3(.98,1.01,.98),vec3(.91,.91,.93),mine);
    col=mix(dry,col,.81*gorge*under);
  }
  if(materialId==7.){
    float moss=smoothstep(-.32,.61,n.y+.77*lit+.43*fleck);
    vec3 ground=mix(vec3(.42,.31,.193),vec3(.218,.496,.108),moss);
    col=mix(col,(.108+.8*base)*ground*(.71+sun*(.19+key*1.09))+vec3(.018,.093,.064),air);
  }
  if(materialId==8.)col=base*vec3(1.,.8,.55)*(.48+.94*key*sun);
  if(materialId==13.){
    // Cool fracture planes over the warm reflected light of the pool.
    float cracks=smoothstep(.18,.42,b.b+.17*a.b);
    float rim=pow(1.-clamp(dot(n,V),0.,1.),3.);
    float glow=(.44+.35*fleck+.11*lit)*f.z;
    col=vec3(.255,.206,.25)*base*(.26+.76*key)
         +vec3(1.14,.289,.061)*glow*(.074+base*(.2+down*down*1.36+.5*spec)+.18*rim)*cracks;
  }
 }else if(materialId<3.5){
  float g=texture2D(wood,tex).r;
  float scratch=texture2D(rock,tex*.67).b;
  float fresnel=pow(1.-abs(dot(n,V)),3.);
  vec3 R=reflect(-V,n);
  float sheen=pow(max(0.,1.-abs(R.x+.19*sin(pos.z*.62))),4.)+.43*fresnel;
  float intensity=.43+.56*max(0.,n.y)+.15*lit;
  vec3 orange=vec3(1.,.24,.06)*f.z;
  if(materialId==1.){
    float c=(g*1.45+scratch*.36)*f.y;
    col=c*vec3(.54,.345,.21)*intensity*(.88+.55*sun)+orange*(.088+max(0.,-n.y)*.54)*c;
    col+=.115*sheen*scratch;
    if(rail){
      float patina=smoothstep(.27,.6,g+.09*scratch);
      col*=vec3(.78,.76,.79)*(.76+.32*patina);
      col+=vec3(.04,.031,.019)*max(0.,n.y);
    }else{
      float bark=.61+.52*g+.31*scratch;
      float green=smoothstep(.31,.87,.38*scratch+.37*fleck+.25*n.y);
      vec3 sapwood=mix(vec3(.57,.351,.164),vec3(.343,.398,.105),green);
      vec3 trunk=sapwood*bark*(.45+.56*key+.39*sun)*f.y;
      col=mix(col*vec3(.85,.82,.76),trunk,air);
    }
    if(ice>0.&&rail){
      float frost=smoothstep(.47,.71,.61*fleck+.21*g+.18*scratch);
      col=mix(col*vec3(.78,.93,1.22),vec3(.82,.94,.98),ice*smoothstep(.55,.92,n.y)*frost);
    }
  }else{
    vec3 steel=materialId==2.?vec3(.59,.56,.55):vec3(.26,.188,.149);
    float glossy=materialId==2.?.248:.08;
    col=steel*(.56+.66*intensity)*f.y*(.47+.44*scratch)+vec3(.9,.98,1.)*(glossy*sheen+.16*fresnel)*f.y;
    col+=orange*max(0.,1.-n.y)*(.105+.15*scratch);
    if(materialId==2.&&rail){
      float scuff=1.-smoothstep(.026,.088,abs(tex.y-.089+.004*lit));
      col=col*vec3(.84,.93,1.04)+vec3(.13,.14,.19)*scuff*max(0.,n.y)*(.43+.58*g);
      col+=vec3(.085,.068,.039)*f.z*max(0.,n.y);
    }
    if(ice>0.&&rail)col=col*vec3(.78,.97,1.17)+vec3(.02,.073,.112)*sheen;
  }
 }else if(materialId<4.5){
  float r=abs(tex.x-.5)*2.;
  float v=tex.y-.19*pow(r,1.35);
  float vein=.06*cos(v*139.)+.029*cos(v*263.)+.46*exp(-r*47.);
  vec3 hue=mix(vec3(.024,.26,.179),vec3(.169,.74,.274),smoothstep(.0,.71,f.z));
  hue=mix(hue,vec3(.598,.788,.117),smoothstep(.59,1.,f.z));
  if(f.z<0.){
    hue=mix(vec3(.016,.264,.188),vec3(.393,.792,.131),-f.z);
    vein=.61*exp(-r*31.)+.34*pow(max(0.,cos(37.*v)),9.)*(1.-r);
  }
  float thin=pow(1.-abs(dot(n,V)),3.);
  float veins=texture2D(flow,vec2(r*.31,tex.y*.6)+pos.xz*.12).r;
  float shafts=smoothstep(.36,.73,.43*veins+.81*fleck+.07*n.y);
  float sunlit=.595+.37*key+.49*shafts+.38*vein;
  col=hue*(.861+vein*.51+.13*veins)*sunlit*f.y+vec3(.012,.061,.032);
  col+=vec3(.497,.76,.37)*(.063*thin+.082*shafts);
  col+=pow(max(0.,dot(n,normalize(L+V))),22.)*.34*sun;
  if(f.z>1.5)col=vec3(1.,.125,.026)*(.64+key);
 }else if(materialId==14.){
   // Striations in a curtain of descending melt. Cooler edges turn red.
   vec2 uv=vec2(tex.x*1.45,tex.y+t*.97);
   vec3 a=texture2D(flow,uv+vec2(f.z,0.)).rgb;
   vec3 b=texture2D(flow,uv*vec2(3.6,1.46)+.12*a.rg+vec2(0.,t*.28)).rgb;
   float edge=smoothstep(.26,.52,abs(tex.x-.5));
   float h=.31*a.r+.35*b.g+.12*b.r+.27-.29*edge+.054*sin(tex.x*49.+f.z+a.g*5.);
   col=mix(vec3(.31,.018,.008),vec3(1.44,.16,.004),smoothstep(.17,.53,h));
   col=mix(col,vec3(1.68,.81,.073),smoothstep(.52,.78,h));
   col=mix(col,vec3(1.54,1.32,.71),smoothstep(.72,.94,h));
 }else if(materialId==15.){
   // Slowly drifting rafts of cooled crust separate over the hot mantle.
   vec2 q=tex*.18;
   vec3 drift=texture2D(flow,q*.39+vec2(.016,-.027)*t).rgb;
   vec2 uv=q+.28*drift.gb+vec2(-.004,.031)*t;
   vec3 a=texture2D(flow,uv).rgb;
   vec3 b=texture2D(flow,uv*2.58+.19*a.rg-.028*t).rgb;
   vec3 c=texture2D(rock,uv*3.3+.3*b.gb).rgb;
   float ring=length(tex)-impact.x*5.82;
   float crest=impact.y*exp(-1.55*ring*ring)*max(0.,1.-impact.x*.81);
   float molten=.52*a.r+.33*b.g+.15*drift.r+.19*(.5-b.b)+.13*(c.b-.5)+.28*crest+.14*(f.y-1.);
   float crust=1.-smoothstep(.30,.431,molten);
   vec3 basalt=mix(vec3(.027,.012,.023),vec3(.38,.047,.004),c.b*c.b);
   float crack=pow(max(0.,1.-abs(molten-.40)*13.),2.);
   col=mix(vec3(.86,.049,.001),vec3(1.46,.395,.013),smoothstep(.36,.56,molten));
   col=mix(col,vec3(1.53,.86,.12),smoothstep(.55,.71,molten));
   col=mix(col,vec3(1.48,1.15,.63),smoothstep(.66,.86,molten));
   col=mix(col,basalt,crust)+vec3(.44,.07,.004)*crack;
 }else if(materialId==12.){
   vec2 wave=texture2D(flow,pos.xz*.087+vec2(.04,-.027)*t).rg;
   float glint=texture2D(flow,pos.xz*.25+.36*wave+.041*t).g;
   col=mix(vec3(.06,.35,.52),vec3(.78,1.,1.),smoothstep(.28,.72,.47*glint+.53*wave.x));
 }else if(materialId==11.){
  if(f.z<0.){
    float heat=clamp(f.y*(1.14-tex.y+.09*sin(t*17.+pos.z*12.)),0.,1.);
    col=mix(vec3(.85,.044,.012),vec3(1.35,.54,.021),smoothstep(.03,.68,heat));
    col+=vec3(.48,.81,.55)*smoothstep(.47,.81,heat);
  }else col=vec3(1.56,.94,.59)*(.9+.12*sin(clock*11.+pos.z));
 }else{
  bool fall=materialId>8.5;
  vec2 uv=tex;
  uv.y+=t*(fall?.83:.10);
  vec3 a=texture2D(flow,uv*.68).rgb;
  vec3 b=texture2D(flow,uv*1.37+a.rg*.19-vec2(.076*t,.056*t)).rgb;
  vec3 c=texture2D(flow,uv*3.12+b.gr*.123).rgb;
  float field=a.r*.44+b.g*.35+c.r*.21;
  if(materialId==5.||materialId==9.){
    // A continuous yellow current with viscous red margins, rather than
    // equally bright patches right up to both walls of the shaft.
    float bank=abs(tex.x*7.14+.64*(a.r-.5)+.43*sin(2.1*tex.y+.73*t));
    float hot=fall?.49:1.-smoothstep(.34,3.81,bank);
    float lava=clamp(.53*field+.46*hot+.114*(.5-b.b)+.057*(.5-c.b)+.023*sin(t*3.+a.r*14.),0.,1.);
    col=mix(vec3(.169,.042,.016),vec3(.61,.072,.006),smoothstep(.14,.34,lava));
    col=mix(col,vec3(.99,.247,.012),smoothstep(.32,.54,lava));
    col=mix(col,vec3(1.16,.706,.036),smoothstep(.49,.73,lava));
    col=mix(col,vec3(1.34,.972,.27),smoothstep(.66,.92,lava));
    if(fall){
      float streak=.49+.29*sin(25.13*tex.x+field*4.)+.48*(c.g-.5);
      col*=.62+.48*streak;
      col+=vec3(.25,.17,.033)*smoothstep(.35,.91,streak);
    }
  }else{
    float foam=smoothstep(.56,.71,field+.145*(1.-b.b)+.16*pow(abs(lit),5.));
    float reflection=pow(clamp(1.-abs(V.y)+.35*(b.g-.5),0.,1.),4.);
    col=mix(vec3(.006,.19,.23),vec3(.024,.66,.61),field)+vec3(.32,.43,.36)*reflection;
    // Cool skylight reaches the river below the ledge. Smaller waves
    // between the broad white currents expand as the eye approaches.
    if(!fall&&gorge>0.&&pos.y< -16.){
      vec3 chop=texture2D(flow,uv*7.7+.34*c.rg-vec2(.13,.29)*t).rgb;
      float surge=field+.21*(chop.r-.5)+.096*(b.b-.5);
      vec3 depth=mix(vec3(.027,.145,.42),vec3(.085,.72,.98),smoothstep(.26,.78,surge));
      float spray=smoothstep(.79,.98,chop.b+.22*surge);
      col=mix(col,depth+vec3(.27,.48,.56)*(reflection+.76*spray),gorge);
      foam=mix(foam,smoothstep(.56,.716,surge+.16*(1.-b.b)),gorge);
    }
    if(!fall&&pos.y>-13.){
      float shallows=smoothstep(.06,.83,field+.11*lit);
      vec3 stream=mix(vec3(.024,.246,.208),vec3(.49,.744,.536),shallows);
      col=mix(col,stream+.32*reflection,.82);
      foam*=.66;
    }
    col=mix(col,vec3(.91,1.,1.),foam);
    if(fall){
      // Different speeds in the smooth core and the ragged, foaming lip.
      vec2 ribbon=vec2(tex.x*1.86+.074*(a.r-.5),tex.y*.32+.55*t);
      vec3 jets=texture2D(flow,ribbon+.054*b.rg).rgb;
      float edge=smoothstep(.58,1.,abs(f.y));
      float suds=.51*jets.g+.32*field+.17*c.r+.16*edge+.29*f.z;
      vec3 sheet=mix(vec3(.046,.22,.29),vec3(.29,.75,.84),smoothstep(.23,.56,suds));
      col=mix(sheet,vec3(.94,1.,1.),smoothstep(.5,.76,suds));
    }
  }
 }
 // The low ceiling and floor under the lamps receive warm, local bounce
 // light. The interior of the shaft beyond the last beams stays dark.
 if(cameraPosition.y>platform.y-3. && pos.y>platform.y-4.){
   vec3 local=pos-platform;
   vec3 lamp=vec3(abs(local.x)-1.57,local.y-1.82,local.z-1.08);
   float fire=(1.+.055*sin(t*7.+local.x)+.042*cos(t*11.))/(.61+dot(lamp,lamp)*.56);
   float light=1.-smoothstep(2.6,6.9,-local.z);
   float shade=dot(col,vec3(.38,.5,.12));
   vec3 amber=vec3(1.,.63,.28)*fire;
   if(materialId==0.)col=mix(col,(vec3(.72,.553,.42)+2.4*amber)*(.19+shade)*(.58+.94*key),light);
   else col+=light*(.11+shade)*amber;
   float relief=smoothstep(2.2,4.2,-local.z)*(1.-smoothstep(7.9,9.,-local.z));
   if(materialId==0.){
     float bounce=.69+.49*max(0.,dot(n,normalize(vec3(.53,.64,.56))));
     vec3 wear=texture2D(rock,pos.xy*.26+pos.z*vec2(.186,.092)).rgb;
     float cracks=smoothstep(.117,.31,wear.b+.06*fleck);
     float lichen=smoothstep(.36,.79,.51*wear.b+.61*fleck-.12*n.y);
     vec3 pale=mix(vec3(.941,.82,.566),vec3(.676,.684,.376),lichen);
     pale*=(.26+.17*fleck+.21*shade+.28*wear.b+.17*cracks)*f.y*bounce;
     col=mix(col,pale*mix(.28,1.14,smoothstep(.9,3.5,local.y)),relief);
   }
 }
 // Light the pit from the river below. The upper walls are lit by the
 // lamps until the rider has actually dropped into the orange glow.
 vec3 riverLight=vec3(0.);
 if(shaft>0.){
   float height=smoothstep(1.5,23.,pos.y);
   float shadow=shaft*height;
   if(materialId==5.){
     float edge=abs(pos.x+.56*sin(pos.z*.47)+.2*sin(pos.z*1.14))+.77*fleck;
     float shore=smoothstep(4.4,6.15,edge);
     vec3 basalt=vec3(.24,.078,.031)*(.16+fleck);
     col=mix(col,mix(col*vec3(1.,1.31,1.11)+vec3(.26,.06,0.),basalt,shore),shaft);
     riverLight=col;
   }else if(materialId==0.){
     float glint=(.44+.68*key)*(.42+.96*fleck);
     float rough=texture2D(rock,tex).b;
     vec3 stone=vec3(.77,.59,.393)*(.26+.68*glint)*(.42+rough*.58)*f.y;
     col=mix(col,stone+vec3(.14,.28,.48)*col,shadow);
   }else if(materialId<4.)col*=1.-.36*shadow;
 }
 // Atmospheric scatter is dim near the valley floor. The tops of the
 // cliffs and the canopy are in daylight even when the track is shaded.
 float farBank=range+gorge*38.;
 float fog=smoothstep(farBank*.18,farBank,dist);
 vec3 horizon=haze*mix(.14+.22*gorge,1.,smoothstep(-.14,.28,-V.y));
 if(ice>0.)horizon=mix(horizon,vec3(.879,.94,.992),ice);
 col=mix(col,horizon,fog);
 float bounce=(.08+.23*fleck)*smoothstep(8.,19.,dist);
 if(materialId==11.)bounce+=.21;
 // Shift the light cone with the first descent, without tilting
 // the horizon on either of the free falls.
 vec3 local=vec3(D.x,D.y*slope.x-D.z*slope.y,D.z*slope.x+D.y*slope.y);
 vec3 exposed=inPassage(col,local,rail?0.:bounce);
 // Backlit fronds and moss break up the shadow, even where a bend
 // silhouettes them against the sky. The rail bed stays in deep shade.
 if(materialId==4.||materialId==7.){
   float rimLight=smoothstep(-.9,2.4,-D.y);
   exposed=mix(exposed,col,woodland*rimLight*(.09+.28*fleck));
 }
 // Once the tunnel opens, reflected light reveals the walls beyond
 // the rail. Keep the shadow on the last sleepers.
 if(gorge>0.&&!rail)exposed=mix(exposed,col,gorge);
 // In the glacier the valley's whiteout replaces all tunnel shadow.
 // Keep the snow and opaque steel in the same daylight up to the mist.
 if(ice>0.)exposed=mix(exposed,col,ice);
 if(materialId>=13.){
    // The lake and cascades are light sources. Keep the far rail and the
    // upper tunnel dark even when the camera peers down over the rim.
    float hot=materialId>13.5?1.:.43;
    float veil=1.-smoothstep(18.,49.,dist);
    exposed=mix(exposed,col,hot*veil);
    exposed+=vec3(.15,.031,.008)*smoothstep(3.,16.,dist)*veil;
    // The radiant layer above the lake catches drifting ash below eye level.
    exposed+=vec3(.265,.045,.008)*smoothstep(3.,18.,D.y)*
            smoothstep(8.,22.,dist)*(1.-smoothstep(28.,47.,dist));
 }
 // Both arms of a switch can leave the headlamp beam sideways.
 // Darken the metal and timber without punching holes in either.
 if(rail)exposed=mix(exposed,shadeColour(),(1.-ice)*smoothstep(sight-6.,sight-1.,mix(length(local.xz),dist,immersion)));
 // Dust and the bounced light from the floor share one colour across
 // the rails, props, and walls. Let it dissipate over the open drop.
 float dust=(1.-air)*(1.-gorge)*smoothstep(1.9,10.,dist);
 exposed=mix(exposed,vec3(.416,.271,.155),dust*(.12+.09*shaft));
 if(shaft>0.){
   // A backlit silhouette still writes full depth. Scatter the same hot
   // air across the ties, the river and the rock, fading it in the tunnel.
   float reach=shaft*(1.-smoothstep(21.,49.,dist));
   float deep=smoothstep(2.,15.,D.y);
   if(materialId==5.)exposed=mix(exposed,riverLight,reach*deep);
   float fire=reach*deep*(1.-smoothstep(3.,15.,pos.y));
   float path=smoothstep(3.,22.,dist);
   float glow=fire*path*(1.-smoothstep(1.4,6.,abs(pos.x)));
   exposed=exposed*(1.-.53*glow)+glow*vec3(.96,.32,.042);
   // Low, diffuse illumination in the rock dust around the bend keeps
   // the steel edges readable when seen against the bright lava.
   exposed+=shaft*vec3(.23,.051,.008)*smoothstep(7.,19.,D.y)
     *(1.-smoothstep(18.,45.,dist))*(1.-smoothstep(4.,20.,pos.y));
   // Dust high in the shaft absorbs the yellow light. As the camera
   // enters the clear air just above the pool, the glow floods the bend.
   float dust=shaft*smoothstep(11.,25.,D.y)*(1.-smoothstep(4.,21.,pos.y));
   exposed*=mix(vec3(1.),vec3(.29,.084,.025),dust);
   float bank=shaft*(1.-smoothstep(9.,17.,cameraPosition.y))
     *(1.-smoothstep(1.,7.,pos.y))*smoothstep(1.,7.,dist)*(1.-smoothstep(10.,23.,dist));
   exposed+=vec3(.35,.086,.008)*bank*(.52+fleck);
 }
 if(bridge>0.&&rail){
   vec3 torch=mix(vec3(1.16,.85,.57),vec3(.61,1.11,1.45),castle)*(.94+.19*cos(pos.z*1.62)+.12*sin(t*4.+pos.x));
   vec3 iron=col*torch+vec3(.072,.038,.016);
   exposed=mix(exposed,iron,bridge*(1.-smoothstep(8.,38.,dist)));
 }
 // At the foot of the river drop, daylight reaches across
 // the pool. Keep the opaque track falloff unchanged up in the passage.
 if(pool>0.&&!rail){
    vec3 basin=col;
    if(materialId==6.){
       vec2 st=tex*vec2(.87,2.06);
       float wave=texture2D(flow,st+vec2(.042*t,-.19*t)).g;
       vec3 detail=texture2D(flow,st*3.49+.21*wave+vec2(-.16*t,.31*t)).rgb;
       float radius=length(D.xz);
       float ring=radius-ripple*3.3+.18*(wave-.5);
       float crest=exp(-1.3*abs(ring))*max(0.,cos(14.*ring))*(1.-smoothstep(.68,2.,ripple));
       vec3 current=mix(vec3(.011,.066,.32),vec3(.061,.63,.93),wave);
       float sky=pow(1.-abs(V.y),3.);
       vec3 reflection=mix(vec3(.03,.18,.31),vec3(.72,.95,1.),smoothstep(.34,.67,detail.r));
       basin=mix(current,reflection,sky*.72);
       float foam=smoothstep(.63,.8,wave*.53+detail.g*.47+.24*crest);
       basin=mix(basin,vec3(.91,1.,1.),foam+.13*crest);
       basin+=vec3(.62,.88,1.)*smoothstep(.72,.86,detail.b+.18*wave)*sky;
    }
    exposed=mix(exposed,basin,pool*(1.-smoothstep(8.,17.,dist)));
 }
 if(castle>0.){
   if(!rail&&materialId>=6.&&materialId<=8.&&immersion<=0.){
     float fog=smoothstep(6.,34.,dist);
     exposed=mix(col,vec3(.032,.18,.33),fog*.86);
   }
   if(rail){
     vec3 frost=col*vec3(.74,1.1,1.41)+vec3(.06,.12,.16)*(1.-smoothstep(5.,17.,dist));
     exposed=mix(inIceHall(frost,D),exposed*vec3(.74,1.1,1.41),bridge);
   }
   if(immersion>0.){
     vec3 glint=rail?col*vec3(.62,1.,1.33)+vec3(.03,.09,.13):col;
     vec3 mist=mix(vec3(.046,.21,.45),vec3(.61,.869,1.),smoothstep(-.94,.59,-V.y));
     exposed=mix(exposed,mix(glint,mist,smoothstep(6.,36.,dist)),immersion*smoothstep(.08,.88,V.y));
   }
 }else if(immersion>0.){
   // Intersecting ripples refract the daylight onto the submerged walls.
   vec2 xy=pos.xz+vec2(.32,.18)*pos.y;
   float a=texture2D(flow,xy*.117+vec2(.065,-.033)*t).r;
   float b=texture2D(flow,xy*.184+vec2(-.057,.013)*t+a*.07).g;
   float caustic=pow(max(0.,1.-abs(a+b-1.)*2.7),4.);
   vec3 seaLight=vec3(.30,1.06,1.37)*(.99+caustic*.89);
   vec3 litBed=mix(exposed,col,.81);
   float luma=dot(litBed,vec3(.3,.56,.14));
   vec3 tint=mix(vec3(.012,.083,.14),vec3(.027,.39,.46),smoothstep(-.74,.75,-V.y));
   float depth=smoothstep(1.,rail?22.:25.,dist);
   vec3 blue=mix(mix(litBed,vec3(luma),.76)*seaLight,tint,.11+.89*depth);
   if(rail&&materialId==2.)blue+=vec3(.43,.76,.88)*(.54+.42*caustic)*f.y*(1.-smoothstep(10.,22.,dist));
   if(materialId==12.)blue=mix(blue,col,.56*(1.-smoothstep(10.,22.,dist)));
   exposed=mix(exposed,blue,immersion);
 }
 gl_FragColor=vec4(underCanopy(exposed,V,dist,gorge),1.);
}`
export async function surfaces() {
  const textures = await Promise.all(
    ['basalt', 'current', 'timber'].map(async (n) => {
      const tx = await new T.TextureLoader().loadAsync(new URL('./' + n + '.webp', import.meta.url).href)
      tx.wrapS = tx.wrapT = T.RepeatWrapping
      tx.anisotropy = 2
      return tx
    }),
  )
  const [rock, flow, wood] = textures
  const uniforms = Object.fromEntries(
    Object.entries({
      rock,
      flow,
      wood,
      clock: 0,
      air: 0,
      woodland: 0,
      ice: 0,
      castle: 0,
      slope: new T.Vector2(1, 0),
      shaft: 0,
      mine: 0,
      immersion: 0,
      bridge: 0,
      pool: 0,
      gorge: 0,
      ripple: 0,
      impact: new T.Vector2(-1, 0),
      range: 54,
      sight: tuning.sight,
      haze: new T.Vector3(),
      platform: new T.Vector3(),
    }).map(([k, value]) => [k, { value }]),
  )
  const material = new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: T.DoubleSide })
  return {
    material,
    uniforms,
    dispose() {
      material.dispose()
      textures.forEach((x) => x.dispose())
    },
  }
}
export function seed(n) {
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
export class Batch {
  positions = []
  uvs = []
  finishes = []
  index = []
  vertex(p, u, v, m, light = 1, warm = 1) {
    this.positions.push(p.x, p.y, p.z)
    this.uvs.push(u, v)
    this.finishes.push(m, light, warm)
    return this.positions.length / 3 - 1
  }
  quad(a, b, c, d) {
    this.index.push(a, b, c, c, d, a)
  }
  face(a, b, c, d, m, light = 1, warm = 1, w = 1, h = 1) {
    const i = this.vertex(a, 0, 0, m, light, warm)
    this.vertex(b, w, 0, m, light, warm)
    this.vertex(c, w, h, m, light, warm)
    this.vertex(d, 0, h, m, light, warm)
    this.quad(i, i + 1, i + 2, i + 3)
  }
  // Profile swept along an arbitrary axis. Vertices are split at hard edges.
  beam(a, b, w, h, m, light = 1, warm = 1, right = new T.Vector3(0, 1, 0)) {
    const f = b.clone().sub(a).normalize()
    const u = f.clone().cross(right)
    if (u.lengthSq() < 0.001) u.crossVectors(f, new T.Vector3(0, 0, 1))
    u.normalize()
    const r = u.clone().cross(f).normalize()
    const corners = (at) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) =>
        at
          .clone()
          .addScaledVector(u, 0.5 * w * x)
          .addScaledVector(r, 0.5 * h * y),
      )
    const p = corners(a),
      q = corners(b)
    this.face(...p, m, light * 0.76, warm)
    this.face(...q, m, light * 0.76, warm)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      this.face(
        p[i],
        q[i],
        q[j],
        p[j],
        m,
        light,
        warm,
        Math.max(1, a.distanceTo(b) * 0.22),
        Math.min(1, h * 2.3),
      )
    }
  }
  build(mat) {
    const g = new T.BufferGeometry()
    for (const [k, arr, n] of [
      ['position', this.positions, 3],
      ['uv', this.uvs, 2],
      ['finish', this.finishes, 3],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(arr, n))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return new T.Mesh(g, mat)
  }
}
