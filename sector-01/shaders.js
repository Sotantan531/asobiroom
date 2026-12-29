// WebGL 1 / GLSL ES 1.00. Use the same perspective as the visibility test.
// Fragment distance is essential here — the floor spans the entire maze.
export const sceneVertex = `
attribute vec3 pos,norm;
attribute float material,exposure;
uniform vec3 cam,origin;
uniform vec2 dir,rot,lens,tilt,clip;
varying vec3 world,normal,local;
varying float m,tone;
void main(){
 tone=exposure;
 local=pos;
 world=vec3(pos.x*rot.y+pos.z*rot.x,pos.y,-pos.x*rot.x+pos.z*rot.y)+origin;
 normal=vec3(norm.x*rot.y+norm.z*rot.x,norm.y,-norm.x*rot.x+norm.z*rot.y);
 vec3 d=world-cam;
 float side=d.x*dir.y-d.z*dir.x;
 float front=dot(d.xz,dir);
 float up=d.y*tilt.y-front*tilt.x;
 float z=front*tilt.y+d.y*tilt.x;
 gl_Position=vec4(side*lens.x,up*lens.y,z*clip.x+clip.y,z);
 m=material;
}`;

const atmosphere = `
const vec3 MOON=vec3(-.38,.62,.79);
vec3 mistColor(vec3 ray) {
 float lit=max(0.,dot(ray,normalize(MOON)));
 lit*=lit;
 return vec3(.085,.121,.182)+vec3(.074,.129,.185)*(lit*lit);
}`;
export const skyVertex = `
attribute vec2 xy;
varying vec2 uv;
void main(){uv=xy;gl_Position=vec4(xy,1.,1.);}`;

export const skyFragment = `
precision highp float;
varying vec2 uv;
uniform vec2 dir,tilt,lens;
uniform float clock,studio,exitLight;
uniform sampler2D mineral;
${atmosphere}
void main(){
 if(studio>.5){
   vec2 q=uv*vec2(.94,1.);
   gl_FragColor=vec4(vec3(.032,.052,.061)+vec3(.052,.073,.076)*max(0.,1.-dot(q,q)*.7),1.);
   return;
 }
 vec2 s=uv/lens;
 float f=tilt.y-s.y*tilt.x;
 vec3 ray=normalize(vec3(dir.x*f+dir.y*s.x,s.y*tilt.y+tilt.x,dir.y*f-dir.x*s.x));
 float m=max(0.,dot(ray,normalize(MOON)));
 vec2 at=ray.xz/(.21+max(ray.y,0.));
 vec2 p=at*.24+clock*vec2(.002,.0007);
 vec4 detail=texture2D(mineral,p*2.9);
 float n=texture2D(mineral,p).r*.71+detail.r*.23+detail.g*.06;
 float vapor=smoothstep(.376,.675,n);
 vec3 sky=mix(mistColor(ray),vec3(.019,.036,.091),smoothstep(.0,.79,ray.y));
 float m2=m*m,m4=m2*m2,m8=m4*m4,halo=m8*m8*m4;
 sky+=vec3(.119,.196,.313)*halo*(1.-vapor*.64);
 float m40=halo*halo,m80=m40*m40;
 sky+=vec3(.405,.49,.63)*(m80*m80*m8*m2);
 sky+=vec3(.18,.221,.273)*(n-.42)*smoothstep(.0,.28,ray.y);
 float disk=smoothstep(.9990755,.999278,m);
 vec3 moon=vec3(1.,.982,.926)*(.825+.34*detail.g);
 sky=mix(sky,moon,disk*(1.-.36*vapor));
 vec2 star=at*71.;
 float spark=fract(sin(dot(floor(star),vec2(12.9898,78.233)))*41737.127);
 sky+=vec3(.58,.76,.85)*step(.982,spark)*(1.-smoothstep(.0,.092,length(fract(star)-.5)))
   *(1.-vapor)*smoothstep(.1,.3,ray.y);
 gl_FragColor=vec4(mix(sky,vec3(1.,.845,.648),exitLight),1.);
}`;

export const sceneFragment = `
precision highp float;
varying vec3 world,normal,local;
varying float m,tone;
uniform vec3 cam;
uniform vec2 extent,shadowActor0,shadowActor1,shadowActor2;
uniform float fogDistance,portrait,clock,warning,exitLight;
uniform sampler2D leaves,slate,mineral,shadow,radiance;
${atmosphere}

float capsule(vec2 p,vec2 a,vec2 b,float r,float blur){
 vec2 v=b-a;
 float t=clamp(dot(p-a,v)/max(dot(v,v),.0001),0.,1.);
 return 1.-smoothstep(r-blur,r+blur,length(p-a-v*t));
}
float actorShadow(vec2 p,vec2 a){
 // Mirror the two legs in the moon's vertical plane. Only the nearest
 // leg can contribute to max(), so a single capsule gives both feet.
 vec2 d=p-a,ray=vec2(.38,-.79)/.62;
 vec2 side=normalize(vec2(ray.y,-ray.x));
 float x=abs(dot(d,side)),y=dot(d,normalize(ray));
 if(x>.235||y<-.11||y>1.56)return 0.;
 vec2 q=vec2(x,y);
 float feet=capsule(q,vec2(.105,0.),vec2(.1,length(ray)*.44),.068,.035);
 float body=capsule(q,vec2(0.,length(ray)*.43),vec2(0.,length(ray)*.84),.185,.047);
 float head=1.-smoothstep(.095,.153,length(q-vec2(0.,length(ray)*.99)));
 return max(max(feet,body),head);
}
float moonLight(vec3 n){
 vec4 baked=texture2D(shadow,clamp((world.xz+n.xz*.085)/extent,0.,1.));
 float y=clamp(world.y,0.,2.3);
 float a=y<.58?mix(baked.r,baked.g,y/.58):y<1.16?mix(baked.g,baked.b,(y-.58)/.58):
   y<1.74?mix(baked.b,baked.a,(y-1.16)/.58):mix(baked.a,1.,smoothstep(1.74,2.20,y));
 return smoothstep(.10,.9,a);
}
float glint(vec3 n,vec3 a,vec3 b,float e){
 // A rational lobe keeps its width around the half vector without
 // the variable exponent used by the weathered stone and lamp glass.
 float q=1.+.534*e*(1.-clamp(dot(n,normalize(a+b)),0.,1.));
 return 1./(q*q);
}
void main(){
 vec3 rel=cam-world;
 float depth2=dot(rel,rel);
 vec3 view=rel*inversesqrt(max(depth2,.00000001));
 vec3 n=normalize(normal),sun=normalize(MOON),col=vec3(.25),em=vec3(0.);
#ifdef GARDEN_PAVING
 const bool stone=false, portraitStone=false, floorTile=true, wall=false;
 vec2 proj=world.xz;
#else
 bool stone=(m>6.5&&m<7.5)||(m>13.5&&m<16.5);
 bool portraitStone=stone&&portrait>.5;
 bool floorTile=m>1.5&&m<2.5;
 bool wall=m>.5&&m<1.5;
 vec2 proj=abs(n.y)>.72?world.xz:vec2(abs(n.x)>.62?world.z:world.x,world.y);
#endif
 float gloss=.1,smoothness=21.,ao=1.;
 vec4 field=texture2D(radiance,clamp(world.xz/extent,0.,1.));
 vec4 micro=stone ? vec4(0.) : texture2D(mineral,proj*(wall ? .284 : 1.11));
 if(stone){
    // The same veins stay attached to the marble in the garden and the
    // enlarged portrait. A second, skewed projection breaks up streaking.
    vec3 p=local*(portraitStone?1.:1.8181818);
    vec2 uv=vec2(p.x+.417*p.z,p.y+.327*p.z);
    vec4 rock=texture2D(mineral,uv*.968);
    vec4 grain=texture2D(mineral,vec2(p.z-.642*p.x,p.y+.17*p.x)*3.3);
    vec4 salt=texture2D(mineral,(uv+.0027*rock.gr)*13.52);
    float seam=max(rock.b*(1.-.48*smoothstep(1.58,1.73,p.y)),.41*grain.b);
    float porous=.96-.20*salt.a-.26*grain.a-.11*rock.a;
    float worn=(.782+.29*rock.r+.19*grain.g+.142*(salt.g-.5))*porous;
    float patina=1.-smoothstep(.08,.59,p.y+.41*(rock.r-.47)+.2*grain.g);
    float stain=smoothstep(.49,.8,grain.r*.52+.28*rock.g+.2*salt.g+.2*(1.-tone));
    vec3 mineralTint=mix(vec3(1.,.955,.84),vec3(.56,.625,.435),clamp(patina+.68*stain,0.,1.));
    col=mineralTint*worn*(1.-.68*seam);
    float neck=1.-smoothstep(.025,.122,abs(p.y-1.558));
    float root=smoothstep(.005,.137,p.y);
    ao=(.065+.935*tone)*(1.-.36*neck*(1.-smoothstep(.08,.145,length(p.xz))))*(.52+.48*root);
    n=normalize(n+vec3(grain.g-.5,rock.a-grain.a,salt.r-.5)*.109+
      vec3(.044,.084,-.041)*seam);
    gloss=.135;
    if(m>13.5){col*=vec3(.67,.656,.63);gloss=.145;}
    if(m>14.5){col=vec3(.068,.06,.051)*porous;gloss=.037;}
    if(m>15.5){col=vec3(.005,.006,.008);gloss=0.;}
 }else if(floorTile){
    // Use the stored slope and wear mask. The damp centres catch a
    // narrow lamp reflection and only the bevels glint on dry stone.
    vec4 t=texture2D(slate,world.xz*.283,-.52);
    float wet=smoothstep(.405,.649,micro.r*.42+t.g*.58);
    vec2 slope=(t.ba-.5)*(.98-.54*wet);
    n=normalize(vec3(slope.x,1.,slope.y));
    float fleck=.73+.48*micro.g-.28*micro.b-.25*micro.a;
    col=vec3(1.,.982,.922)*t.r*(fleck-wet*.32);
    col=mix(col,vec3(.185,.237,.14)*(.23+1.4*micro.g),field.g*smoothstep(.26,.61,micro.r));
    gloss=.183+wet*.526;
    smoothness=52.+wet*155.;
    ao=1.-field.g*.73;
 }else if(wall){
    // Dense boxwood. One packed tap carries the branch, veins and dew.
    vec4 leaf=texture2D(leaves,proj*.94+vec2(.048,-.036)*micro.r,-.38);
    col=leaf.rgb*(.53+.89*micro.r+.19*micro.g);
    gloss=.021+leaf.a*1.22;
    n=normalize(n+vec3(.29*(leaf.r-leaf.g),1.38*leaf.g-.16,.47*(micro.r-.5)));
    ao=.27+.73*smoothstep(.025,.9,world.y);
 }else if(m<.5||abs(m-18.)<.5){
    float tile=1.;
    if(m>17.5){
      vec2 uv=proj*vec2(2.38,4.94)+.018*(micro.gb-.5);
      uv.x+=.5*mod(floor(uv.y),2.);
      vec2 edge=abs(fract(uv)-.5);
      tile=(.59+.41*(1.-smoothstep(.44,.496,max(edge.x,edge.y))))*
           (.91+.20*texture2D(mineral,floor(uv)*.34).r);
    }
    col=vec3(.659,.638,.564)*(.65+.4*micro.r+.22*micro.g)*tile;
    col*=1.-micro.b*.42-micro.a*.15;
    gloss=.28;
 }else if(m<3.5){
    col=vec3(.36,.205,.112)*(.75+.45*micro.r+.17*sin(proj.y*187.+micro.r*4.));
    gloss=.22;
 }else if(m<4.5){
    col=vec3(.074,.138,.114)*(.71+.56*micro.g);
 }else if(m<5.5){
    col=vec3(.153,.181,.194)*(.6+.71*micro.g);
    gloss=.672;
 }else if(m<6.5){
    em=vec3(1.,.492,.146)*(.84+.136*sin(clock*4.+world.z*2.)+.16*micro.g);
    col=vec3(.31,.22,.124);
    em+=vec3(.27,.455,.219)*(.34+.66*micro.r);
 }else if(m<8.5){
    col=vec3(.039,.045,.052);
 }else if(m<9.5){
    em=vec3(.11,.899,1.)*(.83+.16*cos(clock*5.5));
    col=vec3(.08,.26,.34);
 }else if(m<11.5){
    col=vec3(.732,.422,.141)*(.61+.5*micro.r);
    gloss=.896;
    if(m>10.5&&warning>.5){em=vec3(1.,.083,.016)*(.886+.11*sin(clock*15.));col=vec3(.4,.068,.013);}
 }else if(m<12.5){
    col=vec3(.213,.419,.239)*(.728+.392*micro.g);
    n=dot(n,view)<0.?-n:n;
    gloss=.25;
    ao=.57+.43*smoothstep(.012,.24,world.y);
 }else if(m<13.5){
    em=vec3(1.,.064,.008);
 }else if(m<17.5){
    col=vec3(.81,.631,.154);
    em=vec3(1.,.66,.126)*(.89+.1*sin(4.5*clock+local.y*14.));
 }else if(m<19.5){
    col=vec3(.577,.419,.176)*(.64+.66*micro.r);
    em=vec3(.265,.184,.036);
    gloss=.31;
 }else if(m<20.5){
    vec4 wave=texture2D(mineral,world.xz*1.84+world.y*.71+clock*vec2(.117,-.126));
    n=normalize(n+vec3(wave.r-.5,0.,wave.g-.5)*.55);
    col=vec3(.157,.4,.495);
    gloss=1.;
    em=vec3(.084,.157,.211)*wave.g;
 }else if(m<21.5){
    col=vec3(.19,.472,.419)*(.77+.405*micro.g);
    gloss=.67;
 }else if(m<22.5){
    col=vec3(.674,.723,.752);
    gloss=1.;
 }else {
    col=vec3(.68,.392,.132)*(.812+.314*micro.g);
    n=dot(n,view)<0.?-n:n;
 }

 float ndl=max(0.,dot(n,sun));
 float edge=1.-max(0.,dot(n,view));
 float rim=edge*edge;
 vec3 light,shine;
 if(portraitStone){
    vec3 key=normalize(vec3(-.775,.691,-.561)),kick=normalize(vec3(.49,.41,.89));
    float bounce=max(0.,dot(n,vec3(.72,-.46,-.40)));
    light=vec3(.133,.179,.216)+vec3(.795,.899,.995)*max(0.,dot(n,key))+
          vec3(.51,.28,.124)*bounce+vec3(.229,.433,.543)*max(0.,dot(n,kick));
    shine=vec3(.39,.611,.75)*rim*smoothstep(-.21,.89,dot(n,kick))+vec3(.37,.471,.521)*glint(n,view,key,27.);
 }else{
    float vis=floorTile?smoothstep(.10,.90,texture2D(shadow,world.xz/extent).r):moonLight(n);
    if(floorTile){
      float silhouette=max(actorShadow(world.xz,shadowActor0),max(actorShadow(world.xz,shadowActor1),actorShadow(world.xz,shadowActor2)));
      vis*=1.-.93*silhouette;
      ao*=1.-.34*silhouette;
    }
    vec3 flame=normalize(vec3((field.b-.5)*7.,max(.22,1.91-world.y),(field.a-.5)*7.));
    float warmth=field.r*(.97+.055*sin(clock*4.1+(floorTile?0.:world.z)))*(.26+max(0.,dot(n,flame)));
    light=(vec3(.18,.258,.365)+vec3(.496,.697,1.056)*ndl*vis+
           vec3(1.28,.628,.226)*warmth)*ao;
    shine=vec3(.415,.633,.977)*glint(n,view,sun,smoothness)*vis+
          vec3(1.94,1.05,.426)*glint(n,view,flame,floorTile?smoothness:33.)*field.r+
          vec3(.167,.246,.367)*rim;
    if(stone){
      // Indirect moonlight on upward-facing planes. No light, outline or
      // colour responds to a sighting or to time since the actor stopped.
      float diffuse=.5+.5*dot(n,normalize(vec3(-.46,.8,-.26)));
      light+=vec3(.214,.219,.192)*diffuse*ao;
      shine*=.69;
    }
    if(floorTile)shine+=rim*vec3(.25,.382,.56)*(.48+vis*.42+field.r);
    if(wall)light*=1.+.12*micro.r;
    if(!floorTile&&abs(m-5.)<.5&&warning>.5){
      em+=vec3(.38,.015,.005)*(.77+.19*sin(15.*clock))*micro.r;
    }
 }
 if(portraitStone)light*=ao;
 if(stone)shine*=ao;
 vec3 lit=col*light+gloss*shine+em;
 if(!floorTile&&m>15.5&&m<16.5)lit=vec3(.005,.006,.009);
 float f2=depth2/(fogDistance*fogDistance*1.1236);
 float fog=exp(-f2*(floorTile?1.24:.66+.58*exp(-max(world.y,0.)*1.6)));
 vec3 color=portraitStone?lit:mix(mistColor(-view),lit,fog);
 if(exitLight>.0)color+=vec3(1.,.737,.416)*exitLight*max(.03,view.z*view.z*.43);
 gl_FragColor=vec4(color,1.);
}`;
