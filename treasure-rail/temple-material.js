import * as T from '../billiards/vendor/three.module.min.js'

import { passageLight } from './surface.js'

const attributes = `
  uniform mat4 inverseTemple, templeWorld;
  uniform float clock, door, strike, drop;
  uniform float ride, hallEntrance;
  uniform vec3 sill;
  uniform float grilleLift;
  uniform sampler2D stone;
  varying vec2 surface, aisle;
  varying vec3 p, n, viewRay;
`

export function gilt(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader:
      attributes +
      `
      attribute vec2 finish;
      void main(){
        mat4 pose=inverseTemple*modelMatrix;
        p=(pose*vec4(position,1.)).xyz;
        n=mat3(pose)*normal;
        surface=finish;
        aisle=uv;
        viewRay=(inverseTemple*vec4(cameraPosition,1.)).xyz-p;
        gl_Position=projectionMatrix*viewMatrix*templeWorld*vec4(p,1.);
      }`,
    fragmentShader:
      attributes +
      `
      // The radial streak pass expects display colours even though the
      // intermediate target itself is linear. Preserve the same exposure
      // on both sides of the threshold to avoid a jump on entry.
      #ifndef TONE_MAPPING
      #include <tonemapping_pars_fragment>
      #endif
      ${passageLight}
      float sat(float x){return clamp(x,0.,1.);}
      float sq(float x){return x*x;}
      float repeatZ(float z){return mod(z+4.,8.)-4.;}

      // GGX distribution with Schlick visibility and Fresnel, shared by the
      // roof slots and the point light on the same side of the track.
      vec3 lightBRDF(vec3 N, vec3 V, vec3 L, float a, vec3 base, vec3 f0) {
        vec3 H=normalize(V+L);
        float nh=sat(dot(N,H)), nl=sat(dot(N,L)), nv=sat(dot(N,V));
        float d=a*a/max(.0001,sq(nh*nh*(a*a-1.)+1.));
        float k=.5*a;
        float visibility=.25/(mix(nl,1.,k)*mix(nv,1.,k)+.0001);
        vec3 fresnel=mix(f0,vec3(1.),pow(1.-sat(dot(H,V)),5.));
        return nl*(base+fresnel*d*visibility);
      }
      void displayColour(vec3 colour){
        #ifdef TONE_MAPPING
          gl_FragColor=vec4(colour,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        #else
          gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(colour),1.));
        #endif
      }
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing ? 1. : -1.);
        vec3 V=normalize(viewRay);
        float dist=length(viewRay), ax=abs(p.x);
        float m=surface.x;
        if(m>5.5 && m<6.5 && abs(N.y)<.6) m=0.;
        bool floorTile=m>5.5 && m<6.5;
        float outsideEye=-ride-hallEntrance;
        float porch=p.z-hallEntrance;
        bool cellar=p.y<-.9 && porch< -8.;
        bool gallery=aisle.y>.01;
        bool narrow=!gallery && p.z>40. && porch<0.;
        bool crossing=!gallery && p.z> -1.5 && p.z<=40.;
        // Local dominant-axis UVs at two scales, preserving the relief on bevels.
        vec3 axis=abs(N);
        bool vertical=axis.y>max(axis.z,axis.x);
        vec2 uv=vertical ? p.xz : axis.x>axis.z ? p.zy : p.xy;
        vec4 a=texture2D(stone,uv*.419);
        vec4 b=texture2D(stone,uv*.127);
        vec2 slope=(a.rg-.5)*.69+(b.rg-.5)*.49;
        float relief=max(.06,.34+a.b*.93+b.b*.67-.201);
        float ao=surface.y;
        if(m>7.5){
          // The dungeon is lit by two open fires and daylight coming
          // through a second grate at the end of the corridor.
          vec3 q=p-sill;
          vec3 bump=vertical ? vec3(slope.x,0.,slope.y)
                            : axis.x>axis.z ? vec3(0.,slope.y,slope.x) : vec3(slope,0.);
          N=normalize(N+bump*.73);
          bool steel=abs(m-9.)<.1, brass=abs(m-10.)<.1;
          bool paving=m>13.5;
          vec3 rock=vec3(.111,.123,.141);
          if (paving && vertical) {
            vec2 st=q.xz*vec2(1.2,1.45);
            st.x+=floor(st.y)*.5;
            vec2 off=fract(st)-.5;
            float edge=.5-max(abs(off.x),abs(off.y));
            N=normalize(N+vec3(sign(off.x),0.,sign(off.y))*.354*(1.-smoothstep(.02,.06,edge)));
            ao*=mix(.075,1.,smoothstep(.007,.037,edge));
            ao*=.77+.32*fract(dot(floor(st),vec2(2.74,.412)));
            ao*=mix(.18,1.,smoothstep(.0,.54,q.z-.37)+1.-smoothstep(1.21,1.75,ax));
          }
          vec3 albedo=steel?vec3(.082,.081,.093):brass?vec3(.71,.312,.09):rock;
          float met=(steel||brass)?.71:.0;
          float wet=paving?smoothstep(.26,.57,a.b):0.;
          vec3 paint=albedo*relief*(1.-met)*(.97-.39*wet);
          vec3 reflectivity=mix(vec3(.042+.075*wet),albedo*relief,met);
          float r=steel?.136:brass?.163:mix(.443,.119,wet);
          vec3 torch=vec3(sign(p.x)*2.02,1.842,.781)-q;
          vec3 blue=vec3(0.,2.1,-4.2)-q;
          vec3 ray=vec3(0.,3.6,2.81)-q;
          float heat=1.+.096*sin(clock*12.51+sign(p.x))+.057*cos(clock*17.36+2.*sign(p.x));
          vec3 flame=vec3(1.,.324,.057)*heat*3.82/(.21+dot(torch,torch));
          vec3 skylight=vec3(.29,.71,1.)*22./(1.+dot(blue,blue));
          if(paving && q.z>-.2){
            // Cast the bars onto the damp landing as the gate falls.
            float depth=4.01/(4.2+q.z);
            float hit=2.1*(1.-depth)-grilleLift;
            float line=q.x*depth/.302;
            float bars=smoothstep(.037,.16,abs(fract(line+.5)-.5));
            float shadow=(1.-bars)*smoothstep(.01,.18,hit);
            skylight*=(1.-.93*shadow)*(1.-smoothstep(1.45,2.,ax));
          }
          vec3 R=reflect(-V,N);
          vec3 colour=paint*vec3(.052,.087,.166);
          colour+=lightBRDF(N,V,normalize(torch),r,paint,reflectivity)*flame;
          colour+=lightBRDF(N,V,normalize(blue),r,paint,reflectivity)*skylight;
          colour+=lightBRDF(N,V,normalize(ray),r,paint,reflectivity)*vec3(.151,.309,.548);
          colour+=reflectivity*(.026+.21*max(R.y,0.))*vec3(.65,.83,1.);
          float wetWall=smoothstep(1.44,2.92,ax)*(1.-smoothstep(0.,1.11,q.y));
          colour*=ao*(1.-.63*wetWall);
          colour+=reflectivity*met*vec3(.615,.332,.103)*.22;
          if(m>10.5 && m<11.5) colour*=.024;
          if(m>11.5 && m<12.5) colour=vec3(2.51,.43,.045);
          if(m>12.5 && m<13.5) colour=vec3(.326,.92,1.49)*(1.7-.7*ax)*relief;
          float mist=smoothstep(.23,4.23,-q.z)*(1.-smoothstep(3.12,3.72,q.y));
          colour+=vec3(.049,.133,.336)*mist;
          colour=mix(colour,vec3(.003,.006,.014),smoothstep(6.,23.,dist)*(1.-.34*mist));
          float haze=(1.-exp(-dist*dist*.000186))*.57;
          displayColour(mix(colour,vec3(.014,.025,.053),haze));
          return;
        }
        float rough=.49+.32*b.a;
        vec3 tint=vec3(.474,.264,.127);
        float metal=.0, glow=.0;
        if(m>.5 && m<1.5) {
          tint=vec3(.229,.093,.031);
          metal=.67;
        } else if(m>1.5 && m<2.5) {
          tint=vec3(.981,.534,.124);
          metal=.81;
        } else if(m>2.5 && m<3.5){
          tint=vec3(.045,.019,.012);
          metal=.36;
        } else if(m>3.5 && m<4.5){
          tint=vec3(1.,.756,.378);
          metal=.66;
        } else if(m>4.5 && m<5.5){
          glow=3.6;
        } else if(floorTile){
          tint=cellar ? vec3(.21,.139,.126) : vec3(.465,.279,.164);
          vec2 coord=p.xz/vec2(1.209,1.33333);
          coord+=slope*.034;
          coord.x+=floor(coord.y)*.5;
          vec2 off=fract(coord)-.5;
          float variation=fract(2.413*floor(coord.x)+.713*floor(coord.y));
          float edge=.5-max(abs(off.x),abs(off.y));
          slope+=sign(off)*smoothstep(.458,.495,abs(off))*.258;
          ao*=mix(.096,1.,smoothstep(.001,.028,edge))*(.77+.31*variation);
          // Contact darkening under the sleepers, plinth and fire bowl.
          float lamp=length(vec2(ax-2.85,gallery ? 16. : repeatZ(p.z-6.32)));
          float plinth=narrow ? max(abs(ax-2.986)*1.45,abs(repeatZ(p.z-2.19))*1.16)
                              : max(abs(ax-5.06),abs(repeatZ(p.z-6.58)));
          float plinthAO=smoothstep(1.19,narrow?1.59:1.93,plinth);
          ao*=mix(.038,1.,smoothstep(.46,.91,lamp)*(gallery ? 1. : plinthAO));
          if(narrow) ao*=mix(.24,1.,smoothstep(.71,1.28,length(vec2(ax-3.19,mod(p.z+1.81,4.)-2.))));
          ao*=mix(.326,1.,smoothstep(.52,2.73,lamp));
          ao*=mix(.093,1.,smoothstep(0.,1.43,abs(p.z)));
          // Follow the fan of the turnout instead of projecting straight
          // shadows from an aisle that no longer exists here.
          float across=gallery ? abs(aisle.x) : ax;
          ao*=mix(.27,1.,smoothstep(.7,1.34,across));
          rough=.212+.233*a.a;
          if (abs(across-1.875)<.071){
            float trim=.29+.53*step(.071,abs(fract(p.z*3.)-.5));
            tint=mix(vec3(.06,.026,.01),vec3(.78,.456,.12),trim);
            metal=.719;
            rough=.604;
          }
        } else if(m>6.5){
          tint=vec3(.03,.71,.39);
          metal=.42;
          glow=.24;
        }
        if (p.z<0. && m<.5) {
          tint*=vec3(.397,.322,.421);
          metal=.129;
        }
        rough-=metal*.384;
        slope*=1.-.64*metal;
        vec3 bump=vertical ? vec3(slope.x,0.,slope.y) : axis.x>axis.z ? vec3(0.,slope.y,slope.x) : vec3(slope,0.);
        N=normalize(N+bump);
        vec3 base=tint*relief*(1.-metal);
        vec3 f0=mix(vec3(.042),tint*relief,metal);
        float shininess=max(.071,rough*rough);
        // Occlusion and direct sun pools repeat at each eight-metre bay.
        float slit=abs(repeatZ(gallery?aisle.y*1.272-p.y*.14:p.z-6.7-(10.-p.y)*.247));
        if(narrow) slit=abs(mod(p.z-.19-(4.76-p.y)*.22,4.)-2.)*1.96;
        float key=1.-smoothstep(.26,2.71,slit);
        key*=1.-smoothstep(3.,7.7,gallery ? abs(aisle.x) : ax);
        vec3 L=normalize(vec3(-sign(p.x)*.541,.824,-.201));
        float mask=(1.-smoothstep(6.,8.,gallery ? ax*.39 : ax))*.42;
        if (m<.5 && abs(p.y-.61)<.007 && ax>3.55 && p.z>0.) {
          vec2 local=vec2(ax-5.06,repeatZ(p.z-6.58));
          ao*=.031+.969*smoothstep(.591,1.412,length(local));
        }
        float z=gallery ? mod(aisle.y+3.28,6.56)-3.28 : repeatZ(6.32-p.z);
        vec3 local=gallery ? vec3(sign(p.x)*(sign(aisle.x)*2.106-aisle.x),1.77-p.y,z)
                           : vec3(sign(p.x)*2.85-p.x,1.15-p.y,z);
        if(crossing) {
          vec3 lamp=p.z<6. ? vec3(3.33,1.25,1.13)
                    : p.z>33. ? vec3(2.94,1.25,35.29)
                    : vec3(8.96,1.25,20.37+clamp(floor((p.z-20.37)/8.48+.5),-1.,1.)*8.48);
          local=vec3(lamp.x*sign(p.x),lamp.yz)-p;
          key=max(.21,1.-smoothstep(.18,5.7,abs(p.z-1.9)))*(.62+.23*N.y);
          L=normalize(vec3(-sign(p.x)*.63,.741,.48));
        }
        float flicker=.94+.052*sin(clock*20.+p.x*2.)+.063*sin(clock*13.4+p.x);
        vec3 fire=vec3(1.,.448,.113)*flicker*4.47/(.56+dot(local,local));
        float medal=1.-smoothstep(3.7,5.1,length(vec2(p.x,p.y-5.)));
        float gate=(1.-smoothstep(1.53,3.5,abs(p.z)))*medal;
        vec3 sun=vec3(1.,.723,.442)*(key*2.92+mask*.18+(gallery ? .344 : .061));
        float radiance=step(p.z,-1.)*.43;
        vec3 colour=base*vec3(.147,.08,.072);
        colour+=lightBRDF(N,V,L,shininess,base,f0)*sun;
        colour+=lightBRDF(N,V,normalize(local),shininess,base,f0)*fire;
        // Reflection of the high windows and warm inner colonnades.
        vec3 R=reflect(-V,N);
        float streak=sq(sat(.5+.5*cos(R.x*19.+R.z*22.)));
        vec3 reflectance=vec3(.111,.048,.024)+vec3(1.,.691,.331)*(.214+streak*2.18)*max(0.,R.y);
        colour+=f0*reflectance*(.314+metal+key);
        colour+=(base+.43*f0)*(.054+radiance+gate*.422)*vec3(1.,.641,.228);
        colour*=ao*(.397+.471*metal+.182*key);
        colour+=vec3(.043,.034,.016)*sat(metal-.2);
        colour+=tint*glow;
        // Gold reflects the beacons above the dark cleft, while a colder
        // skylight picks up the silhouette of each guardian and high pier.
        if(crossing && !cellar){
          float beacon=1.-smoothstep(1.,7.1,p.z);
          float rim=sat(dot(N,normalize(vec3(-sign(p.x)*.38,.42,-.82))));
          colour+=vec3(.25,.433,.68)*rim*(base+.07)*(.15+.31*beacon);
          colour+=beacon*(.18*base+.144*f0)*vec3(1.,.657,.275);
        }
        float vault=sat(1.-.12*length(p-vec3(0.,3.8,-18.)));
        colour+=vault*vault*vec3(1.,.48,.024)*(.149+.081*cos(clock*3.4));
        if(m>6.5) {
          colour*=vec3(.15,.77,.71);
          colour+=vec3(.0,.35,.24)*(.67+.27*sin(clock*3.));
        }
        float reliefRing=1.-smoothstep(.051,.132,abs(length(vec2(p.x,p.y-5.))-1.79));
        colour+=vec3(1.,.587,.084)*(strike*gate*(.143+1.47*reliefRing)+door*gate*1.092);
        if(cellar) {
          float depth=-p.y;
          float edge=1.-smoothstep(1.,14.,depth);
          vec3 under=normalize(vec3(-p.x,-8.,15.-p.z));
          vec3 sky=vec3(.18,.329,.54)*(.071+.168*sat(N.y+.19));
          vec3 rock=vec3(.22,.214,.231)*relief*ao;
          vec3 rim=vec3(1.,.47,.157)*sat(N.y+.31)*edge*1.11;
          vec3 ember=vec3(.411,.103,.022)*(.82+.12*sin(clock*3.3+p.z));
          float fissure=smoothstep(.56,.91,b.b)*smoothstep(15.,26.,depth);
          colour=rock*(sky+rim+ember*sat(dot(N,under))*.136)+colour*(.026+edge*.23);
          colour+=vec3(.081,.12,.163)*fissure*relief;
          colour=mix(colour,vec3(.003,.005,.013),smoothstep(20.,53.,depth));
        }
        float haze=(1.-exp(-dist*dist*.000186))*.57;
        colour=mix(colour,cellar ? vec3(.014,.025,.053) : vec3(.477,.195,.061),haze);
        // The cliff face catches raking daylight. Keep the underside of
        // the cornice in shade, with a warm reflected pool in the passage.
        if(outsideEye> -24.){
          float day=smoothstep(-.1,6.03,porch);
          vec3 dir=normalize(vec3(-.62,.68,.61));
          float shadow=1.-.83*smoothstep(5.52,5.96,p.y)*(1.-smoothstep(6.,6.29,p.y));
          float edge=smoothstep(1.1,3.,ax);
          if (floorTile){
            vec2 a=vec2(ax-3.32,porch-8.61), b=vec2(ax-4.89,porch-12.5);
            vec2 c=vec2(ax-9.19,porch-6.52);
            shadow*=mix(.12,1.,smoothstep(.65,1.664,min(length(a),length(b))));
            shadow*=mix(.11,1.,smoothstep(2.54,4.12,length(c)));
            shadow*=mix(.23,1.,smoothstep(.746,1.28,ax));
          }
          vec3 skyLight=vec3(.47,.46,.5)*(.72+.23*N.y);
          vec3 direct=vec3(1.,.786,.532)*(3.23*shadow);
          vec3 outside=base*(skyLight+.19)*shadow+lightBRDF(N,V,dir,shininess,base,f0)*direct;
          outside+=f0*(vec3(1.,.793,.528)*(.69+streak*(.66+1.136*max(0.,R.y)))+.64*max(R.y,.0));
          // Let the gilding catch the sun while the bedrock and deeply
          // recessed foundation keep their darker sandstone tones.
          outside*=vec3(1.,.792,.708)*(.332+.31*metal);
          outside*=.17+.83*smoothstep(-11.,.17,p.y);
          outside=(outside+tint*glow)*ao;
          float h=smoothstep(-6.,15.,outsideEye);
          colour*=1.-h*.742;
          colour=mix(colour,outside,day);
          colour+=vec3(.793,.46,.137)*.24*exp(-.097*sq(porch-5.51))*edge;
        }
        displayColour(colour);
        if(outsideEye>6.){
          float mist=smoothstep(34.,105.,dist);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.93,.775),mist*smoothstep(6.,54.,outsideEye));
        }
        float reflected= .055+.18*metal+.075*relief;
        float treasure=smoothstep(2.,16.,-p.z)*smoothstep(-3.,9.,ride);
        // Only the final hall has an illuminated far wall. Lift the cave
        // cut-off as the last pillars fall behind the camera.
        float crossingLight=crossing ? smoothstep(-52.,-33.,ride) : 0.;
        vec3 shaded=inPassage(gl_FragColor.rgb,mat3(templeWorld)*viewRay,reflected);
        gl_FragColor.rgb=mix(shaded,gl_FragColor.rgb,max(.85*treasure,crossingLight));
        // The portico extends into the submerged passage. The submerged
        // stone and the near arch share the same underwater vanishing point.
        if(outsideEye>4.){
          vec3 tint=mix(vec3(.012,.083,.14),vec3(.027,.39,.46),smoothstep(-.74,.75,-V.y));
          vec3 submerged=mix(gl_FragColor.rgb*vec3(.44,.87,1.03),tint,.13+.87*smoothstep(1.,16.,dist));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,submerged,smoothstep(4.,18.,outsideEye));
        }
      }`,
  })
}

export function lightSheets(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
    attribute float effect;
    varying float fx, seed;
    varying vec2 coord;
    varying float distanceToEye;
    void main(){
      coord=uv;
      fx=effect;
      seed=.127*modelMatrix[3].z+1.19*sign(position.x);
      vec4 v=modelViewMatrix*vec4(position,1.);
      distanceToEye=-v.z;
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader: `
    varying float fx, distanceToEye, seed;
    varying vec2 coord;
    uniform float clock, door, strike, ride, hallEntrance;
    uniform sampler2D stone;
    void main(){
      vec2 v=coord*2.-1.;
      bool bridge=fx>7.5;
      bool outer=fx>3.5;
      float kind=fx>11.5?fx-12.:bridge?fx-8.:outer?fx-4.:fx;
      float f=clock+seed;
      float weight=1.;
      vec3 c=vec3(1.,.248,.041);
      if(kind<.5){
        // Continuously advected noise breaks the flame into hot torn tongues.
        float h=coord.y;
        vec2 q=vec2(coord.x*.287,h*.349-f*.27);
        float noise=(texture2D(stone,q).b-.52)+(texture2D(stone,q*.607-vec2(.11,f*.114)).b-.52)*1.46;
        float core=.577-.63*pow(h,.94)-abs(v.x+.109*sin(h*8.-f*5.)*h)+noise*.861;
        weight=smoothstep(-.082,.052,core)*(1.-smoothstep(.635,1.,h))*smoothstep(.0,.095,h);
        c=mix(vec3(1.,.154,.006),vec3(1.,.827,.351),smoothstep(.0,.293,core));
      }else if(kind<1.5){
        weight=exp(-5.7*dot(v,v))*(.241+.032*cos(12.*f));
      }else if(kind<2.5){
        float r=abs(v.x);
        float shaft=smoothstep(0.,.96,coord.y)*(1.-smoothstep(.326,.996,r));
        float stripes=texture2D(stone,vec2(v.x*.44,.721+f*.008)).b;
        weight=shaft*(.061+.627*stripes*stripes)*(1.-smoothstep(13.,37.,distanceToEye));
        c=vec3(1.,.751,.384);
      }else{
        weight=(strike*.118+door*.464)*exp(-3.4*dot(v,v));
        c=vec3(1.,.849,.385);
      }
      if(fx>=12.)weight*=1.-smoothstep(11.,23.,distanceToEye);
      if(outer) weight*=1.-smoothstep(38.,55.,distanceToEye);
      else {
        weight*=1.-.91*smoothstep(-13.,16.,-ride-hallEntrance);
        weight*=1.-smoothstep(24.,49.,distanceToEye);
      }
      float reach=bridge ? smoothstep(-52.,-33.,ride) : 0.;
      gl_FragColor=vec4(c,weight*smoothstep(.08,.99,distanceToEye)*(1.-(1.-reach)*smoothstep(6.,16.,distanceToEye)));
    }`,
  })
}

export function sheets(gate = false, outside = false, narrow = false, sconces = null) {
  const pts = [],
    uv = [],
    effects = [],
    index = []
  function patch(x, y, z, w, h, fx, offset = 0, slant = 0, taper = 1) {
    const i = pts.length / 3
    pts.push(
      x - w,
      y,
      z,
      x + w,
      y,
      z,
      x + w * taper + offset,
      y + h,
      z + slant,
      x - w * taper + offset,
      y + h,
      z + slant,
    )
    uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    effects.push(fx, fx, fx, fx)
    index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  if (sconces) {
    for (const { origin, right, toward } of sconces) {
      // Face each flame across its own track tangent, not the entrance.
      const first = pts.length
      patch(0, 0, 0, 0.392, 0.955, 0)
      patch(0, -0.721, 0.11, 1.152, 2.32, 1)
      for (let i = first; i < pts.length; i += 3) {
        const x = pts[i],
          z = pts[i + 2]
        pts[i] = origin[0] + right[0] * x + toward[0] * z
        pts[i + 1] += origin[1]
        pts[i + 2] = origin[2] + right[1] * x + toward[1] * z
      }
    }
  } else if (outside) {
    for (const s of [-1, 1])
      for (const [x, z] of [
        [3.32, 8.61],
        [4.89, 12.5],
      ]) {
        patch(s * x, 1.101, z, 0.937, 2.664, 4)
        patch(s * x, -0.668, z + 0.179, 2.69, 5.74, 5)
      }
  } else if (gate === 'cell') {
    for (const side of [-1, 1]) {
      patch(side * 2.02, 1.52, 0.781, 0.349, 0.89, 12)
      patch(side * 2.02, 0.963, 0.825, 0.989, 1.885, 13)
    }
  } else if (gate === 'bridge') {
    for (const side of [-1, 1]) {
      for (const [x, z] of [
        [3.33, 1.13],
        [2.94, 35.29],
        [8.96, 11.89],
        [8.96, 20.37],
        [8.96, 28.85],
      ]) {
        patch(side * x, 0.48, z, 0.93, 2.48, 8)
        patch(side * x, -1.55, z + 0.23, 2.84, 5.76, 9)
      }
      for (const z of [5.75, 14.23, 22.71, 31.19])
        patch(side * 3.32, -6.73, z + 2.16, 3.05, 22.09, 10, side * 3.59, -2.16, 0.463)
    }
  } else if (gate) patch(0, -4, 1.49, 8, 16, 3)
  else
    for (const s of [-1, 1]) {
      patch(2.85 * s, 0.48, 2.32, 0.846, 1.847, 0)
      patch(2.85 * s, -1.58, 2.53, 2.53, 5.16, 1)
      if (narrow) {
        for (const z of [-1.81, 2.19])
          patch(s * 0.34, -0.23, z + 1.11, 1.27, 4.98, 2, 1.55 * s, -1.11, 0.48)
      } else patch(s * 0.78, -0.23, 5.17, 2.14, 10.712, 2, 3.15 * s, -2.47, 0.513)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('effect', new T.Float32BufferAttribute(effects, 1))
  g.setIndex(index)
  return g
}

export function dust(uniforms) {
  const points = []
  for (let i = 1; i <= 650; ++i) {
    points.push(7.27 * Math.sin(i * 58.17), 5.1 + 4.98 * Math.cos(i * 4.78), 56 * ((i * 0.61803399) % 1))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const m = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
    varying float gain;
    uniform float clock, ride, drop;
    void main(){
      vec3 p=position;
      p.z=mod(position.z+ride,56.)-ride-56.;
      p.x+=.188*sin(.63*clock+position.y);
      p.y+=.272*cos(.72*clock+position.z);
      if(drop>0. && position.x>0.){
        p=vec3(position.x-3.5,-mod(position.z*.51-drop*.97,28.),position.y);
      }
      vec4 v=modelViewMatrix*vec4(p,1.);
      float d=-v.z;
      gain=smoothstep(.4,4.,d)*(1.-smoothstep(6.,16.,d))*(.69+.29*sin(clock*2.3+p.z));
      gl_PointSize=clamp(21./max(1.,d),1.16,6.);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader: `
    varying float gain;
    void main(){
      vec2 uv=2.*gl_PointCoord-1.;
      gl_FragColor=vec4(1.,.683,.296,gain*exp(-2.85*dot(uv,uv)));
    }`,
  })
  const mesh = new T.Points(g, m)
  mesh.frustumCulled = false
  return mesh
}
