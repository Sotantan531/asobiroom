// Fixed lights in world space. All wood, glass and metal share one program.
// 'finish' contains sRGB albedo and gloss. Negative gloss marks a light.
export const vertexShader = `
attribute vec4 finish;
varying vec3 point, axis;
varying vec4 surface;
void main() {
  point = position;
  axis = normal;
  surface = finish;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
}`;

export const fragmentShader = `
varying vec3 point, axis;
varying vec4 surface;
uniform bool cabinet;
float grain(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*.1031);
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float spot(vec3 dir, vec3 n, vec3 eye, float gloss) {
  return pow(max(0.,dot(n,normalize(normalize(dir)+eye))),12.+88.*gloss);
}
void main() {
  float gloss=surface.a;
  vec3 p=point, n=normalize(axis), eye=normalize(cameraPosition-p);
  vec3 base=surface.rgb;
  vec3 cold=vec3(.15,.65,1.);
  vec3 warm=vec3(1.,.47,.14);
  vec3 color;
  if (gloss<0.) {
    color=base;
  } else if (cabinet) {
    float f=abs(p.z+80.);
    float light=exp(-.038*f)*.63;
    color=base*(.5+.5*n.y+.42*n.z)+cold*light;
    color+=gloss*vec3(.5,.61,.76)*(.07+.31*pow(abs(n.x),12.));
    color+=warm*gloss*.39*smoothstep(160.,340.,p.y);
  } else {
    float shelf=1.-smoothstep(-450.,-412.,p.x);
    float back=1.-smoothstep(-583.,-544.,p.z);
    float stripY=mod(p.y+63.,132.);
    float strip=smoothstep(0.,8.,stripY)*(.40+1.55*pow(stripY/132.,2.));
    float band=strip*back*shelf*step(-66.,p.y)*step(p.y,334.);
    vec3 lamp=p.x<0.?vec3(-443.,235.,-340.):vec3(465.,256.,-385.);
    lamp.x+=round((p.x-lamp.x)/380.)*380.;
    vec3 l=lamp-p;
    float pool=smoothstep(.27,1.,normalize(l).y)*min(1.2,100000./max(1.,dot(l,l)));
    float side=smoothstep(302.,406.,p.x);
    float alley=side*(1.-smoothstep(-546.,-396.,p.z));
    float lane=abs(mod(p.x-28.,376.)-188.);
    float edge=exp(-abs(lane-137.)*.045)*alley*(1.-smoothstep(138.,278.,abs(p.y)));
    float ledge=(1.-smoothstep(-110.,-60.,p.y))*exp(-.015*abs(p.y+102.))*shelf;
    vec3 fill=vec3(.29,.31,.45)+vec3(.24,.22,.18)*max(n.y,0.);
    vec3 direct=vec3(1.,.75,.43)*(.26+max(0.,dot(n,normalize(l))))*pool;
    vec3 lights=vec3(.89,.57,.34)*band+vec3(.38,.56,.74)*alley;
    color=base*(fill+direct+lights+warm*ledge*1.42);
    color+=band*warm*.27*(.2+.8*step(689.,-p.z));
    color+=edge*cold*.6+gloss*vec3(1.,.77,.51)*spot(l,n,eye,gloss);
    // Long vertical highlights along the shoulders of glass and spun brass.
    vec3 reflection=reflect(-eye,n);
    float streak=pow(max(0.,1.-abs(reflection.x+.64)),26.);
    float rim=pow(1.-max(0.,dot(n,eye)),3.);
    color+=gloss*gloss*(vec3(1.,.73,.36)*(.17+.87*streak)*(.32+band+pool)
       +vec3(.54,.73,.88)*rim*.58);
    if (gloss>.85) {
      color+=gloss*vec3(1.,.81,.62)*pow(max(0.,1.-abs(reflection.x-.50)),18.)*.68;
    }
    if (abs(gloss-.22)<.01 || abs(gloss-.45)<.01) {
      color*=.87+.14*grain(floor(vec2(p.x*.72,p.y*.042+p.z*.035)));
    }
    color=mix(color,vec3(.05,.045,.09),smoothstep(730.,2100.,length(p))*.87);
  }
  if (!cabinet) {
    // Keep the surrounding room one stop below the game. Reflections
    // on the floor fade with the distance from the neighbouring lanes.
    if (p.y < -479. && p.x>0.) {
      float line=abs(mod(p.x-28.,376.)-188.);
      color+=cold*.21*exp(-abs(line-137.)*.036)*exp(-abs(p.z+570.)*.002);
      color*=.86+.14*grain(floor(vec2(p.x*.2,p.z*.1)));
    }
    float accent=gloss<0. ? .94 : .68;
    color*=accent*(1.-smoothstep(920.,1900.,length(p))*.45);
    if (p.z < -510. && p.x>0.) color*=vec3(.58,.64,.75);
  }
  gl_FragColor=vec4(color,1.);
}`;
