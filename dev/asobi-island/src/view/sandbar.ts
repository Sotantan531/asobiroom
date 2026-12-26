import * as T from 'three';
import type { Host } from './host';
import type { Board } from './board';
const vertexShader = `
varying vec2 uv0;
void main(){
 uv0=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `
varying vec2 uv0;
uniform float clock, tide;
float h(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1631,.1069,.1173));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float ripple(vec2 p) {
 vec2 i=floor(p),d=fract(p);
 d=d*d*(3.-2.*d);
 return mix(mix(h(i),h(i+vec2(1,0)),d.x),mix(h(i+vec2(0,1)),h(i+1.),d.x),d.y);
}
void main(){
 vec2 p=uv0;
 float n=ripple(p*vec2(.63,.33)+clock*.06);
 float s=ripple(p*vec2(3.,1.6)-clock*.04);
 float grain=h(floor(p*vec2(54.,31.)));
 float detail=ripple(p*vec2(8.,5.5));
 float shore=sin(p.x*1.23+.15*clock)*.178+.29*sin(p.x*.46-.1*clock)+.46*n+.07*s;
 float edge=tide+shore+.52*sin(1.92*clock+.26*p.x+.29*n);
 float d=p.y-edge;
 if(d>6.3)discard;
 vec3 sand=vec3(1.,.847,.634)+vec3(.004,.052,.074)*s;
 sand+=vec3(n*.036+.034*detail+.038*grain-.048);
 sand-=vec3(.13,.104,.05)*step(.948,grain)*step(.49,n);
 float wet=smoothstep(-2.5,-.18,d+.32*grain)*.152;
 sand-=wet*vec3(.51,.76,.78);
 float water=smoothstep(-.13,.23,d);
 vec3 blue=mix(vec3(.37,.94,.91),vec3(.031,.64,.86),smoothstep(0.,6.,d));
 blue+=vec3(.18)*(detail-.5)+.13*(grain-.5);
 float foam=smoothstep(-.16,.02,d)*(1.-smoothstep(.05,.53+n,d));
 foam+=smoothstep(.42,.7,s*.71+detail*.31)*exp(-abs(d-1.25)*1.4);
 foam+=.68*step(.85,detail)*step(.63,grain);
 foam+=.69*smoothstep(.44,.56,s)*(1.-smoothstep(.015,.43,abs(d-2.2)));
 vec3 result=mix(mix(sand,blue,water),vec3(1.,1.,.99),clamp(foam,0.,1.));
 float alpha=1.-smoothstep(.94,4.16,d+.35*n);
 gl_FragColor=vec4(pow(result,vec3(2.2)),alpha);
 #include <colorspace_fragment>
}`;

// The photo call uses the same island, sun and waves from a low viewpoint.
// Focus and render resolution are independent of the foreground characters.
export class Sandbar {
  private mat = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { clock: { value: 0 }, tide: { value: 4.5 } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  private shore = new T.Mesh(new T.PlaneGeometry(48, 44), this.mat);
  private backdrop?: T.WebGLRenderTarget;
  private last = -1;
  private screen = new T.Scene();
  private sand = new T.Scene();
  private plane = new T.PlaneGeometry(2, 2);
  private lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2);
  private blur = new T.ShaderMaterial({
    uniforms: { source: { value: null }, d: { value: new T.Vector2() } },
    toneMapped: false,
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
   varying vec2 tex;
   uniform sampler2D source;
   uniform vec2 d;
   void main(){
     vec3 t=texture2D(source,tex).rgb*4.;
     vec2 o=d*vec2(1.,-1.);
     t+=texture2D(source,tex+d).rgb+texture2D(source,tex-d).rgb;
     t+=texture2D(source,tex+o).rgb+texture2D(source,tex-o).rgb;
     t+=texture2D(source,tex+2.25*d).rgb+texture2D(source,tex-2.25*d).rgb;
     t+=texture2D(source,tex+2.25*o).rgb+texture2D(source,tex-2.25*o).rgb;
     t/=12.;
     t=mix(t,vec3(.89,.95,1.),.124);
     gl_FragColor=vec4(t,1.);
     #include <colorspace_fragment>
   }`,
  });
  constructor(private host: Host) {
    this.lens.position.z = 1;
    this.screen.add(new T.Mesh(this.plane, this.blur));
    this.shore.name = 'Bamboo Cove · shorebreak';
    this.shore.rotation.x = -Math.PI / 2 + 0.219;
    // Keep the photographic foreground behind every boot, including the
    // two depth rows on tall screens.
    this.shore.renderOrder = -16;
    this.sand.add(this.shore);
  }
  set(time: number, kind: string, portrait: boolean) {
    this.shore.visible =
      kind === 'crew' || (kind === 'title' && portrait) || kind === 'podium' || kind === 'results';
    const ground =
      kind === 'crew'
        ? portrait
          ? -0.86
          : -1.86
        : kind === 'title'
          ? -2.45
          : kind === 'results'
            ? portrait
              ? 0.89
              : -3.07
            : portrait
              ? -0.61
              : -2.32;
    this.shore.position.y = ground;
    this.mat.uniforms.clock.value = time;
    this.mat.uniforms.tide.value = kind === 'crew' && portrait ? 6.96 : kind === 'title' ? 2.85 : 3.74;
    return ground;
  }
  paint(camera: T.Camera) {
    if (this.shore.visible) this.host.paint(this.sand, camera);
  }
  photo(board: Board, time: number, dt: number) {
    const { host } = this,
      { renderer } = host;
    const w = Math.min(520, Math.max(172, Math.round(288 * host.camera.aspect))),
      h = Math.max(120, Math.round(w / host.camera.aspect));
    const change = this.backdrop?.width !== w || this.backdrop?.height !== h;
    if (!this.backdrop)
      this.backdrop = new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, depthBuffer: true });
    if (change) {
      this.backdrop.setSize(w, h);
      this.blur.uniforms.d.value.set(0.95 / w, 0.95 / h);
      this.blur.uniforms.source.value = this.backdrop.texture;
    }
    if (change || time - this.last > 0.099 || !dt || time < this.last) {
      this.last = time;
      board.backdrop('photo', time, dt);
      renderer.setRenderTarget(this.backdrop);
      renderer.clear();
      board.paint();
      renderer.setRenderTarget(null);
    }
    host.paint(this.screen, this.lens);
  }
  dispose() {
    this.plane.dispose();
    this.blur.dispose();
    this.backdrop?.dispose();
    this.shore.geometry.dispose();
    this.mat.dispose();
  }
}
