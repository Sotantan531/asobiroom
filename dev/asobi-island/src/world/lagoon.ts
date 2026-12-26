import * as T from 'three';
import { v, smooth } from './mesh';
import type { Workshop } from './workshop';

// Colors are linearised by THREE.Color when the daily light changes.
const hours = [
  // zenith, horizon, cloud highlight, fog, sky fill, bounce, sunlight, ocean tint, solar energy, sky energy, darkness
  [0x008cef, 0xabe9ff, 0xfffdf4, 0xb9edff, 0xfffbf0, 0xffdfc5, 0xfff0c8, 0xffffff, 2.45, 1.69, 0],
  [0x0074e1, 0x93e5ff, 0xffffff, 0xaedfff, 0xf0faff, 0xffe8cf, 0xfff7e5, 0xeaffff, 2.61, 1.68, 0],
  [0x6150bc, 0xffbd7f, 0xffc8a3, 0xffc49b, 0xffe9fa, 0xffbba2, 0xffcf85, 0xffbfd5, 2.6, 1.72, 0.15],
  [0x113990, 0x9587ce, 0xa29bcc, 0x665194, 0xd0deff, 0xffb5be, 0xbfd7ff, 0x7394ce, 1.42, 1.49, 0.8],
  [0x020e47, 0x584699, 0x655ea0, 0x352b64, 0xb8ceff, 0xc89bbe, 0xecedff, 0x536fc3, 1.13, 1.36, 1],
  [0xa081ef, 0xffdbb3, 0xffebce, 0xf3c7d0, 0xf7e4ff, 0xffd6c0, 0xffe6b8, 0xffddee, 2.39, 1.67, 0.25],
] as const;
export const hour = (round: number) => Math.min(5, Math.max(0, Math.floor((round - 1) / 3)));

const skyVertex = `
varying vec3 vCelestial;
void main(){
  vCelestial=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const skyFragment = `
uniform sampler2D tex;
uniform vec3 blue,fogColor,haze;
uniform float waveTime, night, depression, summit;
varying vec3 vCelestial;
void main(){
  vec3 d=normalize(vCelestial);
  float altitude=d.y+depression;
  float height=max(0.,altitude);
  vec3 sky=mix(fogColor,blue,smoothstep(-.013,.314,height));
  vec2 cloud=d.xz/(.073+height)*.117+vec2(waveTime*.0008,0.);
  vec4 c=texture2D(tex,cloud);
  vec4 c1=texture2D(tex,cloud*1.45+.07);
  float density=c.a*.56+c.b*.25+c1.a*.2+.082*c1.g;
  float cover=smoothstep(.575,.691,density)*smoothstep(.004,.064,altitude)*(1.-smoothstep(.25,.75,height));
  float light=smoothstep(.543,.781,density+.19*height);
  vec3 clouds=mix(haze*vec3(.498,.616,.803),haze*1.159,light);
  sky=mix(sky,clouds,cover*(1.-.6*night));
  float halo=max(0.,dot(d,normalize(vec3(-.42,.33,-1.))));
  sky+=vec3(1.,.67,.26)*(pow(halo,14.)*.23+pow(halo,109.)*.45+2.*smoothstep(.9989,.999,halo))*(1.-night);
  vec2 stars=d.xz/(.7+height)*180.;
  float seed=texture2D(tex,(floor(stars)+.5)/256.).r;
  float flash=.7+.3*sin(waveTime*2.+seed*553.);
  float mask=1.-smoothstep(.006,.261,length(fract(stars)-.5));
  float star=smoothstep(.936,1.,seed)*mask*flash*night*smoothstep(.005,.078,height);
  sky+=vec3(star);
  if(summit>.002){
    // The temple catches the last light, high above an apricot cloud bank.
    float bank=smoothstep(.485,.737,.637*c.a+.363*c1.b+.23*c.g);
    float afterglow=(1.-smoothstep(.004,.223,height))*summit;
    float shaft=.5+.5*cos(19.*atan(d.x,max(.001,height))+.173*waveTime);
    float beam=exp(-4.241*length(vec2(d.x,height)));
    sky=mix(sky,vec3(1.,.393,.132)+vec3(.92,.596,.437)*bank,afterglow*.641);
    sky+=vec3(1.,.423,.216)*(.638+.116*shaft)*beam*summit;
  }
  gl_FragColor=vec4(sky,1.);
  #include <colorspace_fragment>
}`;
const seaVertex = `
uniform float waveTime;
varying vec3 seaPoint;
void main(){
  vec3 p=position;
  p.y=.074*sin(.67*p.x+.37*p.z+waveTime*1.78)+.058*sin(.28*p.x-.51*p.z-waveTime*1.44);
  seaPoint=p;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const seaFragment = `
uniform vec3 tint,blue,haze,fogColor;
uniform sampler2D tex,ground;
uniform vec4 rect;
uniform float waveTime,night,summit;
varying vec3 seaPoint;
void main(){
  vec2 q=seaPoint.xz;
  float t=waveTime;
  vec2 uv=q*.043;
  vec4 n=texture2D(tex,uv+vec2(.021*t,.013*t));
  vec4 m=texture2D(tex,uv*vec2(.93,1.67)+vec2(.006*t,-.018*t));
  vec4 tiny=texture2D(tex,uv*2.35+vec2(-.011*t,.023*t));
  vec3 ripple=n.gba+m.bga+tiny.bgb*.35-1.175;
  vec3 ray=normalize(cameraPosition-seaPoint);
  float dist=length(cameraPosition-seaPoint);
  float swell=.07*sin(q.x*1.9+q.y*.41+t*1.86)+.03*sin(q.y*3.86+t*2.11);
  vec3 N=normalize(vec3(ripple.x*.59+swell,1.,ripple.y*.7+ripple.z*.3));
  float fresnel=pow(clamp(1.-dot(N,ray),0.,1.),2.55);
  vec2 px=(q-rect.xy)*rect.zw;
  float extent=max(abs(px.x-.5),abs(px.y-.5));
  float bottom=mix((texture2D(ground,px+.0031*N.xz).r-.5)*7.,-3.5,smoothstep(.467,.507,extent));
  float depth=clamp((-bottom+swell+.116*ripple.y)*.46,0.,1.);
  float reef=1.-smoothstep(0.,1.,depth);
  float nearShore=1.-smoothstep(23.,58.,length(q*vec2(.8,1.)));
  float bay=1.-smoothstep(44.,71.,length(q*vec2(.81,1.)));
  vec3 shallow=mix(vec3(.001,.68,.62),vec3(.002,.22,.33),depth);
  vec3 ocean=mix(vec3(.001,.11,.27),shallow,max(bay,reef));
  float caustic=1.-smoothstep(.0,.172,abs(ripple.x+ripple.y*.24));
  float banded=1.-smoothstep(.04,.65,abs(ripple.y+ripple.z));
  ocean+=vec3(.008,.16,.14)*(ripple.z+.32*caustic+.17*banded);
  ocean+=vec3(.0,.045,.032)*nearShore;
  ocean*=tint;
  vec3 R=reflect(-ray,N);
  vec3 sky=mix(fogColor,blue,smoothstep(-.06,.59,R.y));
  float sheen=clamp(dot(N,normalize(ray+normalize(vec3(-.47,.72,-.6)))),0.,1.);
  float glint=smoothstep(.95,1.,sheen);
  float sparkle=smoothstep(.5,.7,ripple.y-.67*ripple.x);
  vec3 colour=mix(ocean,sky,.014+.31*fresnel);
  colour+=haze*(.25*glint*glint+1.5*pow(sheen,445.)+.57*sparkle);
  colour+=vec3(.616,.271,.078)*summit*(.71*pow(abs(R.z),12.)+glint)*(.319+sparkle);
  float crest=.84+.16*sin(q.x*.59+q.y*.6+n.g*4.+t*1.7);
  float runup=depth-.135*crest+.095*ripple.y;
  float foam=1.-smoothstep(.005,.055,abs(runup)) + .65*(1.-smoothstep(-.04,.155,runup))*smoothstep(-.23,.26,ripple.x);
  foam=max(foam,(1.-smoothstep(.0,.41,depth))*smoothstep(.31,.41,ripple.y-.1*ripple.x));
  colour=mix(colour,haze*1.5,clamp(foam,0.,1.));
  colour=mix(colour,fogColor,.913*smoothstep(217.,303.,dist));
  float a=.313+.412*depth+.279*(1.-bay);
  float alpha=clamp(a+fresnel+glint+foam+sparkle,0.,1.);
  gl_FragColor=vec4(colour,alpha*(1.-smoothstep(258.,303.,dist)));
  #include <colorspace_fragment>
}`;

export function lagoon(ws: Workshop) {
  const scene = ws.scene;
  const fill = new T.HemisphereLight(0xffffed, 0xffe1c5, 1.65);
  const sun = new T.DirectionalLight(0xfff2ce, 2.35);
  const rim = new T.DirectionalLight(0xe9faff, 0.59);
  rim.position.set(3, 5, -4);
  ws.root.add(fill, sun, sun.target, rim);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.017;
  sun.shadow.bias = -0.00042;
  sun.shadow.radius = 1.45;
  const sc = sun.shadow.camera;
  sc.near = 6;
  sc.far = 224;
  const toSun = v(-0.54, 0.92, 0.48).normalize();
  const fog = new T.Fog(0xb9eeff, 31, 165);
  scene.fog = fog;
  const uniforms = {
    tex: { value: ws.noise },
    blue: { value: new T.Color() },
    haze: { value: new T.Color() },
    fogColor: { value: new T.Color() },
    waveTime: ws.clock,
    night: ws.night,
    depression: { value: 0 },
    summit: { value: 0 },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(345, 38, 18),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      depthWrite: false,
      side: T.BackSide,
      toneMapped: false,
    }),
  );
  dome.name = 'Trade winds';
  dome.frustumCulled = false;
  dome.renderOrder = -9;
  ws.root.add(dome);
  const waterMat = new T.ShaderMaterial({
    uniforms: {
      ...uniforms,
      tint: ws.light,
      ground: { value: ws.terrain.depthMap() },
      rect: { value: ws.terrain.rect },
    },
    vertexShader: seaVertex,
    fragmentShader: seaFragment,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(535, 535, 91, 91).rotateX(-Math.PI / 2), waterMat);
  sea.name = 'Caustics, wave reflection, shallow reef and surf';
  sea.renderOrder = -4;
  ws.root.add(sea);
  const center = v(),
    forward = v();
  let previous = -1,
    scale = -1;
  const dusk = new T.Color(0xff9b67),
    orchid = new T.Color(0x9f6fce),
    ember = new T.Color(0xffb891);
  ws.ticks.push(({ camera, round, overview, quality, active, victoryTime }) => {
    const h = hour(round);
    if (h !== previous) {
      previous = h;
      const [blue, horizon, haze, mist, sky, ground, key, tint, solar, ambient, dark] = hours[h];
      uniforms.blue.value.setHex(blue);
      uniforms.haze.value.setHex(haze);
      uniforms.fogColor.value.setHex(horizon);
      fog.color.setHex(mist);
      ws.light.value.setHex(tint);
      ws.night.value = dark;
      fill.color.setHex(sky);
      fill.groundColor.setHex(ground);
      fill.intensity = ambient * 0.86;
      sun.color.setHex(key);
      sun.intensity = solar;
      rim.color.setHex(haze);
      rim.intensity = 0.59 + dark * 1.23;
    }
    const summit = overview ? 0 : smooth(74, 80, active);
    uniforms.summit.value = summit * (0.761 + 0.239 * smooth(0.3, 2.9, victoryTime ?? 0));
    const heat = overview ? 0 : smooth(55, 61, active);
    const phase = hours[h];
    uniforms.fogColor.value.setHex(phase[1]).lerp(dusk, heat * (0.77 - 0.48 * ws.night.value));
    uniforms.blue.value.setHex(phase[0]).lerp(orchid, heat * (0.57 - 0.422 * ws.night.value));
    uniforms.haze.value.setHex(phase[2]).lerp(ember, 0.57 * heat);
    fill.groundColor.setHex(phase[5]).lerp(ember, 0.52 * heat);
    fog.color.setHex(phase[3]).lerp(dusk, 0.44 * heat);
    dome.position.copy(camera.position);
    uniforms.depression.value = camera.position.y / 291;
    fog.near = overview ? 135 : 41;
    fog.far = overview ? 470 : active < 4 ? 223 : 156;
    sun.castShadow = quality > 0;
    const radius = overview ? 76 : quality > 1 ? 21 : 16;
    if (radius !== scale) {
      sc.left = sc.bottom = -radius;
      sc.right = sc.top = radius;
      sc.updateProjectionMatrix();
      scale = radius;
    }
    if (overview) center.set(0, 12, -4);
    else if (active >= 0) center.copy(ws.spots[active]);
    else center.copy(camera.position).addScaledVector(camera.getWorldDirection(forward), 18);
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(toSun, 111);
  });
}
