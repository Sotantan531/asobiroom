import * as T from 'three';
import { v, type V } from './mesh';
import type { Raft } from '../sim/raft';
import type { Stage } from './common';

export const noise = /* glsl */ `
  float hash21(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1027,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float mist(vec2 p){
    vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash21(k),hash21(k+vec2(1.,0.)),f.x),
               mix(hash21(k+vec2(0.,1.)),hash21(k+vec2(1.,1.)),f.x),f.y);
  }
  float octave(vec2 p){
    return mist(p)*.52+mist(p*2.2+4.23)*.28+mist(p*4.82-17.4)*.13+mist(p*9.68)*.07;
  }
`;

export class Horizon {
  private readonly clock = { value: 0 };
  private readonly sky: T.Mesh;
  constructor(
    private stage: Stage,
    dusk = false,
  ) {
    this.sky = new T.Mesh(
      new T.SphereGeometry(181, 32, 16),
      new T.ShaderMaterial({
        uniforms: { t: this.clock, dusk: { value: +dusk } },
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 ray;
        void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `
        uniform float t,dusk;varying vec3 ray;
        ${noise}
        void main(){
          vec3 d=normalize(ray);
          float h=clamp(d.y*1.13,0.,1.);
          vec3 low=mix(vec3(.32,.76,1.12),vec3(2.2,.52,.13),dusk);
          vec3 high=mix(vec3(.004,.27,.96),vec3(.117,.09,.446),dusk);
          vec3 color=mix(low,high,smoothstep(-.05,.37,h));
          vec2 pos=vec2(atan(d.x,-d.z)*7.76+t*.029,h*12.2);
          float swell=octave(vec2(pos.x*.39-2.,.42+t*.004));
          float flow=octave(pos*vec2(1.4,1.)+vec2(3.2,-5.41));
          float tuft=octave((pos+vec2(swell,flow)*.45)*4.48);
          float body=flow*.35+swell*.57+tuft*.20;
          float threshold=.48+.145*abs(pos.y-.19)+.55*smoothstep(.27,.52,h);
          float cloud=smoothstep(threshold-.05,threshold+.065,body);
          float lit=smoothstep(.07,.41,pos.y*.32+flow*.46+tuft*.16-.22);
          vec3 shade=mix(vec3(.54,.78,1.01),vec3(.68,.24,.52),dusk);
          vec3 light=mix(vec3(1.62,1.54,1.49),vec3(1.79,.67,.42),dusk);
          color=mix(color,mix(shade,light,lit),cloud);
          // High streaked clouds stay visible with a portrait field of view.
          float veil=octave(vec2(pos.x*.35+7.-t*.009,pos.y*.59+flow*.26));
          float bank=smoothstep(.526,.772,.49*veil+.34*flow+.17*tuft)*smoothstep(.18,.54,h);
          color=mix(color,mix(vec3(.92,1.1,1.29),light,dusk),bank*.65);
          float streak=octave(vec2(pos.x*.17+5.,pos.y*1.33));
          color=mix(color,vec3(1.67,.34,.37),dusk*.66*smoothstep(.51,.742,streak));
          color+=vec3(.09,.09,.12)*smoothstep(.04,.08,h)*(1.-smoothstep(.08,.31,h));
          float a=clamp(dot(d,normalize(vec3(-.51,.18,-1.))),0.,1.);
          color+=vec3(1.,.78,.47)*(.42*pow(a,12.)+1.4*pow(a,208.)+3.0*pow(a,800.));
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -20;
    stage.root.add(this.sky);
  }
  update(t: number) {
    this.sky.position.copy(this.stage.camera.position);
    this.clock.value = t;
  }
}

export class Surf {
  private readonly uniforms = {
    t: { value: 0 },
    axis: { value: new T.Vector2() },
    amp: { value: 0.7 },
    deck: { value: v() },
    foam: { value: 1 },
  };
  constructor(stage: Stage) {
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      side: T.DoubleSide,
      vertexShader: `
        uniform float t,amp;
        uniform vec2 axis;
        varying vec3 wp;
        varying vec2 slope;
        void main(){
          vec3 p=position;
          vec2 ortho=vec2(-axis.y,axis.x);
          float d=dot(axis,p.xz),lateral=dot(ortho,p.xz);
          float k=.48*d-2.4*t;
          vec4 phases=vec4(k,k*2.-.58,lateral*.72+2.85*t,d*.85-.29*lateral-3.45*t);
          vec4 heights=amp*vec4(.32,.11,.19,.09);
          p.y=dot(heights,sin(phases));
          vec4 diff=heights*cos(phases);
          slope=axis*dot(diff,vec4(.48,.96,0.,.85))+ortho*dot(diff,vec4(0.,0.,.72,-.29));
          wp=p;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform float t,amp;
        uniform vec3 deck;
        varying vec3 wp;
        varying vec2 slope;
        ${noise}
        void main(){
          vec3 eye=normalize(cameraPosition-wp);
          vec2 uv=wp.xz;
          vec2 p=uv*vec2(1.01,1.83);
          float r=length(uv);
          float n=octave(p*2.0+vec2(t*.48,-t*.92));
          float q=mist(p*9.+vec2(-t,t*.5));
          float f=mist(p*18.+vec2(t*1.12,-t*.93));
          vec3 normal=normalize(vec3(-slope.x+n*.42-.21+f*.12-.06,1.,-slope.y+q*.21-.105));
          float fres=pow(1.-max(.0,dot(normal,eye)),3.);
          float shoal=wp.z+11.90-wp.x*.112+.59*cos(wp.x*.641)+.47*sin(wp.x*.37)+wp.y*1.8;
          float shore=(1.-smoothstep(.0,5.,abs(shoal)))*(1.-smoothstep(-4.,1.,wp.x));
          vec3 deep=vec3(.002,.058,.21);
          vec3 clear=vec3(.003,.37,.58);
          vec3 result=mix(deep,clear,clamp(.41+.22*normal.z+.31*n+.27*wp.y,.0,1.));
          result=mix(result,vec3(.013,.77,.73),shore);
          float veins=1.-smoothstep(.015,.064,abs(n-.54));
          result+=vec3(.011,.14,.16)*veins*(.43+.64*shore);
          result=mix(result,vec3(.04,.39,.76),fres*.34);
          float sun=pow(max(.0,dot(normal,normalize(eye+normalize(vec3(-.46,1.,-.46))))),198.);
          float glitter=smoothstep(.52,.78,q*n);
          float edge=1.-smoothstep(.08,1.01,abs(r-4.93-.26*n-.075*sin(t*.61+r*5.)));
          float deckHeight=deck.x+dot(wp.xz,deck.yz);
          float rinse=smoothstep(-.53,-.08,wp.y-deckHeight);
          float breaker=smoothstep(.25,.56,wp.y/max(.80,amp));
          float foam=smoothstep(.63,.82, n+.12*q+.07*f+.24*edge+.12*breaker+.16*shore);
          float breakLine=(1.-smoothstep(.0,.103,abs(r-5.12-.62*n+.03*f)))*edge;
          float coast=(1.-smoothstep(.0,.67,abs(shoal-.42*n)))*shore;
          foam=max(foam,clamp(breakLine+coast,0.,1.));
          result*=mix(.57,1.,smoothstep(4.8,6.2,r));
          result+=vec3(.91,1.,1.)*(2.2*sun+2.*glitter+.89*smoothstep(.77,.90,q*f));
          result=mix(result,vec3(.87,1.17,1.23),clamp(foam*(.09+.71*breaker+edge+shore+rinse*.24),0.,1.));
          result=mix(result,vec3(.025,.29,.49),smoothstep(22.,120.,r));
          gl_FragColor=vec4(result,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const hi = stage.ctx.quality > 0;
    const seg = hi ? 118 : 84;
    const plane = new T.PlaneGeometry(2, 2, seg, seg);
    const pos = plane.attributes.position;
    // Finer grid at the deck and the breaking waves, coarser at the horizon.
    const spread = (a: number) => a * 12 + Math.pow(a, 5) * 163;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, spread(pos.getX(i)), 0, -spread(pos.getY(i)));
    pos.needsUpdate = true;
    plane.computeBoundingSphere();
    const mesh = new T.Mesh(plane, material);
    stage.root.add(mesh);
  }
  update(sim: Raft) {
    this.uniforms.t.value = sim.time;
    this.uniforms.amp.value = sim.intensity;
    this.uniforms.axis.value.set(sim.axisX, sim.axisZ);
    this.uniforms.deck.value.set(sim.h, sim.sx, sim.sz);
  }
}

export function waterfall(parent: T.Object3D, base: V, height: number, width: number, angle = 0) {
  const u = { value: 0 };
  const geometry = new T.PlaneGeometry(width, height, 24, 18);
  const p = geometry.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k),
      y = p.getY(k),
      h = y / height + 0.5;
    p.setXYZ(
      k,
      x * (1 + 0.18 * (1 - h) ** 2),
      y,
      0.4 * Math.sin(x * 3.1) + 1.5 * Math.sqrt(Math.max(0, 1 - h)),
    );
  }
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { time: u },
      vertexShader: `
      varying vec2 loc;
      void main(){
        loc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float time;varying vec2 loc;
      ${noise}
      void main(){
        float f=octave(vec2(loc.x*28.,sqrt(max(0.,1.-loc.y))*2.-time*1.8));
        float a=mist(vec2(loc.x*65.,loc.y*4.+time*3.));
        float w=f*.84+a*.31+pow(1.-loc.y,4.)*.24;
        vec3 col=mix(vec3(.025,.34,.65),vec3(1.28,1.54,1.76),smoothstep(.27,.76,w));
        gl_FragColor=vec4(col,smoothstep(.05,.34,w)*smoothstep(.41,.49,.96-abs(loc.x-.5)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.position.copy(base);
  mesh.position.y += height / 2;
  mesh.rotation.y = angle;
  parent.add(mesh);
  return u;
}
