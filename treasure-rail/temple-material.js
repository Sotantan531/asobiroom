import * as T from '../billiards/vendor/three.module.min.js'

const attributes = `
  uniform mat4 inverseTemple, templeWorld;
  uniform float clock, door, strike, drop;
  uniform vec3 fork;
  uniform sampler2D stone;
  varying vec2 surface;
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
        if(finish.x>=8.){
          float k=finish.x-8.;
          vec3 centre=vec3((mod(k,4.)-1.5)*1.21,-.539,(floor(k*.25)-2.5)*1.333333)+pose[3].xyz;
          // The last intact row is the lip of the cliff. Slabs on the far
          // side of that edge rotate and clear the camera's free-fall path.
          float dt=step(centre.z,9.)*max(0.,drop-.042-.009*abs(centre.z-6.)-.033*sin(centre.x*31.));
          float angle=dt*sin(k*13.4+1.)*3.48;
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          p.xy=rot*(p.xy-centre.xy)+centre.xy;
          n.xy=rot*n.xy;
          p+=dt*vec3(sign(centre.x)*(1.64+sin(k*23.)*.87),-3.84-8.71*dt,cos(k*6.7));
          surface.x=6.;
        }
        viewRay=(inverseTemple*vec4(cameraPosition,1.)).xyz-p;
        gl_Position=projectionMatrix*viewMatrix*templeWorld*vec4(p,1.);
      }`,
    fragmentShader:
      attributes +
      `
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
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing ? 1. : -1.);
        vec3 V=normalize(viewRay);
        float dist=length(viewRay), ax=abs(p.x);
        float m=surface.x;
        bool floorTile=m>5.5 && m<6.5;
        bool cellar=p.y<-.9;
        bool gallery=p.z>=fork.y && p.z<72.;
        // Local dominant-axis UVs at two scales, preserving the relief on bevels.
        vec3 axis=abs(N);
        bool vertical=axis.y>max(axis.z,axis.x);
        vec2 uv=vertical ? p.xz : axis.x>axis.z ? p.zy : p.xy;
        vec4 a=texture2D(stone,uv*.419);
        vec4 b=texture2D(stone,uv*.127);
        vec2 slope=(a.rg-.5)*.69+(b.rg-.5)*.49;
        float relief=max(.06,.34+a.b*.93+b.b*.67-.201);
        float ao=surface.y;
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
          float lamp=length(vec2(ax-2.85,gallery ? p.z-fork.y-1.16 : repeatZ(p.z-6.32)));
          float plinth=max(abs(ax-5.06),abs(repeatZ(p.z-6.58)));
          ao*=mix(.038,1.,smoothstep(.46,.91,lamp)*(gallery ? 1. : smoothstep(1.19,1.93,plinth)));
          ao*=mix(.326,1.,smoothstep(.52,2.73,lamp));
          ao*=mix(.093,1.,smoothstep(0.,1.43,abs(p.z)));
          // Follow the fan of the turnout instead of projecting straight
          // shadows from an aisle that no longer exists here.
          float u=1.-smoothstep(fork.y+1.5,fork.z,p.z);
          float across=gallery ? abs(ax-fork.x*u*u*(3.-2.*u)) : ax;
          ao*=mix(.27,1.,smoothstep(.7,1.34,across));
          rough=.212+.233*a.a;
          if (abs(across-1.875)<.071){
            float trim=.29+.53*step(.071,abs(fract(p.z*3.)-.5));
            tint=mix(vec3(.06,.026,.01),vec3(.78,.456,.12),trim);
            metal=.719;
            rough=.604;
          }
          if(drop>0. && p.y>-.72 && p.z>0. && p.z<16. && ax<2.42){
            float r=length(vec2(p.x,p.z-9.));
            float fault=abs(sin(atan(p.x,p.z-9.)*5.+a.b*1.25+b.b*3.));
            ao*=mix(.016,1.,max(smoothstep(.042,.213,fault),step(drop*29.,r)));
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
        float slit=abs(repeatZ(p.z-6.7-(10.-p.y)*.247));
        float key=1.-smoothstep(.26,2.71,slit);
        key*=1.-smoothstep(3.,7.7,gallery ? abs(ax-8.55)*.58 : ax);
        vec3 L=normalize(vec3(-sign(p.x)*.541,.824,-.201));
        float mask=(1.-smoothstep(6.,8.,gallery ? ax*.39 : ax))*.42;
        if (m<.5 && abs(p.y-.61)<.007 && ax>3.55 && p.z>0.) {
          vec2 local=vec2(ax-5.06,repeatZ(p.z-6.58));
          ao*=.031+.969*smoothstep(.591,1.412,length(local));
        }
        float z=gallery ? fork.y+1.16-p.z : repeatZ(6.32-p.z);
        vec3 local=vec3(sign(p.x)*2.85-p.x,1.15-p.y,z);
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
        float vault=sat(1.-.14*length(p-vec3(0.,3.8,-110.)));
        colour+=vault*vault*vec3(1.,.48,.024)*(.37+.19*cos(clock*3.4));
        if(m>6.5) colour+=vec3(.0,.35,.21)*(.67+.27*sin(clock*3.));
        float reliefRing=1.-smoothstep(.051,.132,abs(length(vec2(p.x,p.y-5.))-1.79));
        colour+=vec3(1.,.587,.084)*(strike*gate*(.143+1.47*reliefRing)+door*gate*1.092);
        if(cellar) {
          float depth=-p.y;
          float edge=1.-smoothstep(1.,10.,depth);
          vec3 rock=vec3(.18,.131,.115)*relief*ao;
          vec3 under=normalize(vec3(.32-p.x*.3,-1.,.56-p.z*.17));
          vec3 ember=vec3(1.,.217,.037)*(.8+.08*sin(clock*7.+p.z));
          vec3 rim=vec3(1.,.49,.186)*sat(N.y+.17)*edge*1.71;
          vec3 bounced=vec3(.13,.19,.34)*sat(dot(N,vec3(.47,.81,-.33)));
          colour=rock*(.037+rim+bounced+ember*sat(dot(N,under))*.91)+colour*(.17+edge*.24);
          float mist=smoothstep(8.,42.,depth);
          colour=mix(colour,vec3(.022,.01,.014)+ember*.109,mist);
        }
        float haze=(1.-exp(-dist*dist*.000186))*.57;
        colour=mix(colour,cellar ? vec3(.041,.013,.011) : vec3(.477,.195,.061),haze);
        gl_FragColor=vec4(colour,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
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
    uniform float clock, door, strike;
    uniform sampler2D stone;
    void main(){
      vec2 v=coord*2.-1.;
      float f=clock+seed;
      float weight=1.;
      vec3 c=vec3(1.,.248,.041);
      if(fx<.5){
        // Continuously advected noise breaks the flame into hot torn tongues.
        float h=coord.y;
        vec2 q=vec2(coord.x*.287,h*.349-f*.27);
        float noise=(texture2D(stone,q).b-.52)+(texture2D(stone,q*.607-vec2(.11,f*.114)).b-.52)*1.46;
        float core=.577-.63*pow(h,.94)-abs(v.x+.109*sin(h*8.-f*5.)*h)+noise*.861;
        weight=smoothstep(-.082,.052,core)*(1.-smoothstep(.635,1.,h))*smoothstep(.0,.095,h);
        c=mix(vec3(1.,.154,.006),vec3(1.,.827,.351),smoothstep(.0,.293,core));
      }else if(fx<1.5){
        weight=exp(-5.7*dot(v,v))*(.241+.032*cos(12.*f));
      }else if(fx<2.5){
        float r=abs(v.x);
        float shaft=smoothstep(0.,.96,coord.y)*(1.-smoothstep(.326,.996,r));
        float stripes=texture2D(stone,vec2(v.x*.44,.721+f*.008)).b;
        weight=shaft*(.061+.627*stripes*stripes)*(1.-smoothstep(13.,37.,distanceToEye));
        c=vec3(1.,.751,.384);
      }else{
        weight=(strike*.118+door*.464)*exp(-3.4*dot(v,v));
        c=vec3(1.,.849,.385);
      }
      gl_FragColor=vec4(c,weight*smoothstep(.08,.99,distanceToEye)*(1.-smoothstep(24.,49.,distanceToEye)));
    }`,
  })
}

export function sheets(gate = false) {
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
  if (gate) patch(0, -4, 1.49, 8, 16, 3)
  else
    for (const s of [-1, 1]) {
      patch(2.85 * s, 0.48, 2.32, 0.846, 1.847, 0)
      patch(2.85 * s, -1.58, 2.53, 2.53, 5.16, 1)
      patch(s * 0.78, -0.23, 5.17, 2.14, 10.712, 2, 3.15 * s, -2.47, 0.513)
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
      gain=smoothstep(.4,4.,d)*(1.-smoothstep(31.,55.,d))*(.69+.29*sin(clock*2.3+p.z));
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
