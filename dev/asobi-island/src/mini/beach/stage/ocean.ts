import * as T from 'three';
import { noise } from '../../feature/stage/weather';
import type { Stage } from '../../feature/stage/common';

/** Moving water shared by beach, harbor and open sea. A lip can be placed at any
 * world Z for the waterfall. A second profile follows the simulated breaking crest. */
export class Lagoon {
  private readonly params = {
    t: { value: 0 },
    current: { value: 0 },
    chop: { value: 1 },
    shore: { value: -90 },
    cut: { value: 150 },
    lip: { value: 98 },
    breaks: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 1, 0)) },
    contacts: { value: Array.from({ length: 12 }, () => new T.Vector4(0, 0, 0, 0)) },
    swell: { value: new T.Vector2(-42, 0) },
    depth: { value: 0 },
  };
  constructor(stage: Stage, sand = false, level = 0) {
    const hi = stage.ctx.quality > 0;
    const n = hi ? 92 : 63;
    const geom = new T.PlaneGeometry(2, 2, n, n);
    const p = geom.attributes.position;
    const stretch = (v: number) => v * 10 + v ** 7 * 111;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, stretch(p.getX(i)), 0, -stretch(p.getY(i)));
    p.needsUpdate = true;
    geom.computeBoundingSphere();
    this.params.shore.value = sand ? 4.74 : -90;
    this.params.depth.value = level;
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: this.params,
      vertexShader: `
       uniform float t, chop, lip,depth,current;
       uniform vec2 swell; uniform vec4 breaks[4]; varying vec3 world; varying vec3 direction;
       varying float froth;
       void main(){
        vec3 p=position;
        float u=p.z-current;
        vec4 waves=vec4(.56*p.x+.41*u-1.76*t,.77*p.x-.53*u-2.7*t,1.38*u-.36*p.x-t*2.42,2.91*p.x+1.83*u+4.1*t);
        vec4 h=chop*vec4(.048,.027,.033,.015);
        p.y=dot(h,sin(waves))+depth;
        vec4 slope=h*cos(waves);
        float dx=dot(slope,vec4(.56,.77,-.36,2.91)),dz=dot(slope,vec4(.41,-.53,1.38,1.83));
        float edge=lip>90.?-99.:p.z-lip;
        float d=max(0.,edge);
        p.y-=1.64*d*d; dz-=3.28*d;
        float reach=p.z-swell.x;
        float breaker=swell.y*exp(-reach*reach*1.26);
        float foam=exp(-pow(abs(reach)*2.5,2.0));
        p.y+=breaker; dz-=reach*breaker*2.52;
        froth=min(1.,foam*swell.y+smoothstep(-.31,.57,edge)*.74);
        for(int i=0;i<4;i++){
          vec4 lip=breaks[i];
          if(lip.w>.001){
            vec2 delta=p.xz-lip.xy;
            float r=delta.x/lip.z;
            float wave=lip.w*exp(-pow(abs(r),4.)-2.67*delta.y*delta.y);
            p.y+=wave;
            dx-=4.*wave*r*r*r/lip.z;
            dz-=5.34*wave*delta.y;
            froth+=wave*.96*exp(-15.*delta.y*delta.y);
          }
        }
        direction=vec3(-dx,1.,-dz); world=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       }`,
      fragmentShader: `
       ${noise}
       varying vec3 world; varying vec3 direction; varying float froth;
       uniform float t,current,shore,lip,cut;
       uniform vec4 contacts[12];
       void main(){
        if(world.z>cut)discard;
        vec2 uv=vec2(world.x,world.z-current);
        vec2 a=uv*vec2(1.3,1.51)+vec2(-t*.58,-t*.51);
        float m=octave(a);
        float n=mist(a*2.13+vec2(t*.31,t));
        float q=mist(uv*vec2(9.,17.)-t*1.15);
        float f=mist(uv*vec2(18.,34.)+vec2(t,-2.12*t));
        vec3 N=normalize(direction+vec3(.42*m+.21*q-.315,0.,.37*n+.15*f-.26));
        vec3 V=normalize(cameraPosition-world);
        vec3 S=normalize(vec3(-.46,.97,-.68));
        float light=pow(max(0.,dot(N,normalize(S+V))),146.);
        float fresnel=pow(1.-clamp(dot(N,V),.0,1.),3.);
        float edge=world.z-shore;
        float shallow=clamp(1.-abs(edge)*.25+.21*n,0.,1.);
        float distanceToView=length(world.xz);
        vec3 deep=vec3(.001,.054,.26);
        vec3 clear=vec3(.002,.52,.754);
        vec3 water=mix(deep,clear,clamp(.038+.79*m+.76*N.z+.12*n,0.,1.));
        float vein=smoothstep(.92,.999,1.-abs(m-.49));
        water+=vec3(.008,.186,.195)*vein*(.36+.64*shallow);
        water=mix(water,vec3(.008,.74,.71),shallow*.88);
        water+=vec3(.064,.23,.278)*fresnel;
        float beach=1.-smoothstep(.04,.53,abs(edge-.57*m-.26*sin(1.6*world.x+t)));
        float frothEdge=lip>90.?0.:1.-smoothstep(.03,.43,abs(world.z-lip+1.21*m-.11));
        float foam=clamp(froth*(.36+.74*q)+beach+frothEdge+.89*smoothstep(.752,.912,m*.51+n*.42+.126*f),0.,1.);
        // Accelerating vertical streaks replace the flat foam sheet below the falls.
        if(lip<90.&&world.z>lip){
          float drop=max(.0,-world.y);
          vec2 fall=vec2(uv.x*4.57,world.y*.136+t*1.6);
          float jets=mist(fall)*.65+mist(fall*vec2(4.,1.4))*.35;
          float fade=smoothstep(.0,.46,drop);
          water=mix(water,vec3(.005,.206,.534)+jets*vec3(.043,.37,.42),fade);
          foam=mix(foam,.13+smoothstep(.27,.83,jets)*.62+.215*q,fade);
        }
        foam=max(foam,smoothstep(cut-.435,cut,world.z)*(.318+.617*q));
        float shade=0.;
        for(int i=0;i<12;i++){
          vec4 mark=contacts[i];
          if(mark.z>.01){
            vec2 delta=(world.xz-mark.xy)/vec2(mark.z,mark.w);
            float r=length(delta)+m*.12-.06;
            shade=max(shade,(1.-smoothstep(.36,1.34,r))*.81);
            float ring=(1.-smoothstep(.01,.25,abs(r-.79)))*smoothstep(.38,.66,n);
            foam=max(foam,ring);
          }
        }
        water*=1.-shade;
        water=mix(water,vec3(.87,1.18,1.31),foam);
        water+=vec3(1.,1.,1.03)*(2.07*light+.81*smoothstep(.72,.858,q*f)+.32*smoothstep(.87,.98,n));
        water=mix(water,vec3(.037,.312,.508),smoothstep(19.,109.,distanceToView));
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
       }`,
    });
    const mesh = new T.Mesh(geom, material);
    mesh.frustumCulled = false;
    stage.root.add(mesh);
  }
  clear() {
    for (const c of this.params.contacts.value) c.z = 0;
    for (const wave of this.params.breaks.value) wave.w = 0;
  }
  lane(i: number, x: number, z: number, width: number, height: number) {
    this.params.breaks.value[i].set(x, z, width, height);
  }
  contact(i: number, x: number, z: number, rx = 0.77, rz = rx) {
    this.params.contacts.value[i].set(x, z, rx, rz);
  }
  flow(t: number, current = 0, chop = 1) {
    this.params.t.value = t;
    this.params.current.value = current;
    this.params.chop.value = chop;
  }
  /** A front cutaway leaves resurfacing divers and the waterline visible simultaneously. */
  crossSection(z: number) {
    this.params.cut.value = z;
  }
  edge(z: number) {
    this.params.lip.value = z;
  }
  wave(z: number, h: number) {
    this.params.swell.value.set(z, h);
  }
}
