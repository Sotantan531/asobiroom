import { columns, rows } from './atlas.js';
import { radius, tilt, visible } from './transport.js';

// Three open cylinders around X. Attribute uv.y is the physical angle, not
// screen height, so the enamel foreshortens naturally at both ends.
function drums(T) {
  const positions = [],
    tex = [],
    columns = [],
    indices = [];
  const steps = 56;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j <= steps; j++) {
      const angle = ((2 * j) / steps - 1) * tilt;
      const k = columns.length;
      for (let side = 0; side <= 1; side++) {
        positions.push(-1 + ((i + side) * 2) / 3, -radius * Math.sin(angle), radius * (Math.cos(angle) - 1));
        tex.push(side, angle);
        columns.push(i);
      }
      if (j < steps) indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  geometry.setAttribute('channel', new T.Float32BufferAttribute(columns, 1));
  geometry.setIndex(indices);
  return geometry;
}
const vertexShader = `
attribute float channel;
varying vec3 reel;
void main() {
  reel=vec3(uv,channel);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const fragmentShader = `
varying vec3 reel;
uniform sampler2D foil,softFilm;
uniform float cells[${visible * 3}];
uniform vec3 shift,smear;
uniform float pitch;
const vec2 grid=vec2(${columns}.0,${rows}.0);
void main(){
  int i=int(reel.z+.5);
  float row=reel.y/pitch-shift[i];
  float whole=floor(row+.5);
  float id=cells[i*${visible}+int(whole)+2];
  vec2 at=vec2(mod(id,grid.x),floor(id/grid.x));
  vec2 local=vec2(reel.x,clamp(row-whole+.5,.012,.988));
  vec2 index=(at+local)/grid;
  // Derivatives of the unwrapped cylinder prevent false LOD spikes where
  // the moving window crosses the boundary between cells in the atlas.
  vec2 tape=vec2(reel.x,row)/grid;
  vec4 ink=textureGrad(foil,index,dFdx(tape),dFdy(tape));
  float exposure=smoothstep(.02,.96,smear[i]);
  ink=mix(ink,texture2D(softFilm,index),exposure);
  vec3 ivory=vec3(1.,.97255,.88627);
  gl_FragColor=vec4(ink.rgb+ivory*(1.-ink.a),1.);
}`;

// A small, fixed point buffer. All three stops can emit independently using
// the same draw, without creating/deleting particles as a reel changes.
function filings(T, source) {
  const points = new T.BufferGeometry();
  const attributes = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 16; j++) attributes.push(i, j / 16, ((j * 13) % 17) / 17);
  points.setAttribute('position', new T.Float32BufferAttribute(attributes, 3));
  const shader = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { impact: { value: source.impact }, height: { value: 1 } },
    vertexShader: `
      uniform vec3 impact;
      uniform float height;
      varying float glow;
      void main(){
        float age=impact[int(position.x+.5)];
        float a=position.y*6.2831853;
        vec2 side=vec2(cos(a),sin(a));
        float arc=(.6+age*(.3+.34*position.z));
        vec2 xy=vec2((position.x-1.)*2./3.,0.)+side*arc*vec2(.30,.48);
        gl_Position=vec4(xy,0.,1.);
        glow=1.-age;
        gl_PointSize=clamp(height*.05*glow*(.6+position.z),1.,22.);
      }`,
    fragmentShader: `
      varying float glow;
      void main(){
        vec2 d=abs(gl_PointCoord*2.-1.);
        float shine=max(0.,1.-min(d.x,d.y)*7.-max(d.x,d.y));
        gl_FragColor=vec4(1.,.85+shine*.15,.42+shine*.58,glow*max(shine*1.6,1.-length(d)*1.6));
      }`,
  });
  const stars = new T.Points(points, shader);
  stars.frustumCulled = false;
  return stars;
}

export function gpu(T, canvas, gl, atlas, soft, source) {
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: false, antialias: false });
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 8);
  camera.position.z = 3;
  const world = new T.Scene();
  const texture = new T.CanvasTexture(atlas);
  texture.flipY = false;
  texture.premultiplyAlpha = true;
  const softFilm = new T.CanvasTexture(soft);
  softFilm.flipY = false;
  softFilm.premultiplyAlpha = true;
  softFilm.generateMipmaps = false;
  softFilm.minFilter = T.LinearFilter;
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      foil: { value: texture },
      softFilm: { value: softFilm },
      pitch: { value: 1 },
      cells: { value: source.cells },
      shift: { value: source.shift },
      smear: { value: source.smear },
    },
  });
  const reels = new T.Mesh(drums(T), material);
  const sparks = filings(T, source);
  world.add(reels, sparks);
  function paint() {
    sparks.visible = source.impact.some((t) => t > 0 && t < 1);
    renderer.render(world, camera);
  }
  return {
    paint,
    size(w, h, pitch) {
      renderer.setSize(w, h, false);
      material.uniforms.pitch.value = pitch;
      sparks.material.uniforms.height.value = h;
    },
    destroy() {
      for (const object of [reels, sparks]) {
        object.geometry.dispose();
        object.material.dispose();
      }
      texture.dispose();
      softFilm.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
