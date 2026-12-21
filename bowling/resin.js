import { T } from './three.js?v=20261220';
import { BALL_R, BALLS, PIN_PROFILE, PIN_COM } from './physics.js?v=20261220';

// Subdivide five cube faces onto the ball. The face nearest the player's
// palm splits into three patches, each swept from the bottom of a drilled
// bore, around its rounded rim, and out to a matching patch boundary.
export function ballGeometry() {
  const verts = [],
    normals = [],
    coat = [],
    indices = [];
  const count = 16,
    step = 2 / count;
  const vertex = (p, n, polish = 1) => {
    const i = coat.length;
    verts.push(p.x * BALL_R, p.y * BALL_R, p.z * BALL_R);
    normals.push(n.x, n.y, n.z);
    coat.push(polish);
    return i;
  };
  const quad = (a, b, c, d) => indices.push(a, b, c, a, c, d);
  for (const face of [
    (u, v) => [-u, v, -1],
    (u, v) => [1, v, -u],
    (u, v) => [-1, v, u],
    (u, v) => [u, 1, -v],
    (u, v) => [u, -1, v],
  ]) {
    for (let j = 0; j <= count; j++)
      for (let i = 0; i <= count; i++) {
        const p = new T.Vector3(...face(i * step - 1, j * step - 1)).normalize();
        const k = vertex(p, p);
        if (i && j) quad(k - count - 2, k - count - 1, k, k - 1);
      }
  }
  function bore(x, y, r, left, right, lo, hi) {
    const axis = new T.Vector3(x, y, 1).normalize();
    const boundary = [];
    for (let i = left; i < right; i += step) boundary.push([i, lo]);
    for (let i = lo; i < hi; i += step) boundary.push([right, i]);
    for (let i = right; i > left; i -= step) boundary.push([i, hi]);
    for (let i = hi; i > lo; i -= step) boundary.push([left, i]);
    const inner = vertex(axis.clone().multiplyScalar(0.54), axis, 0.005);
    const columns = boundary.map(([a, b]) => {
      const rim = new T.Vector3(a, b, 1).normalize();
      const outward = rim.clone().addScaledVector(axis, -rim.dot(axis)).normalize();
      const borePoint = (radius, height) => axis.clone().multiplyScalar(height).addScaledVector(outward, radius);
      const mouth = Math.sqrt(1 - (r + 0.013) ** 2);
      const points = [
        vertex(borePoint(r * 0.93, 0.54), axis, 0.005),
        vertex(borePoint(r, 0.675), outward.clone().negate(), 0.017),
        vertex(borePoint(r, mouth - 0.014), outward.clone().negate(), 0.096),
        vertex(borePoint(r + 0.004, mouth - 0.003), borePoint(-0.68, 0.75).normalize(), 0.65),
      ];
      const angle = Math.asin(r + 0.013);
      const edge = Math.acos(Math.min(1, rim.dot(axis)));
      for (let j = 0; j <= 8; j++) {
        const theta = angle + ((edge - angle) * j) / 8;
        const p = j === 8 ? rim : borePoint(Math.sin(theta), Math.cos(theta));
        points.push(vertex(p, p));
      }
      return points;
    });
    columns.forEach((current, k) => {
      const next = columns[(k + 1) % columns.length];
      indices.push(inner, current[0], next[0]);
      for (let i = 1; i < current.length; i++) quad(current[i - 1], current[i], next[i], next[i - 1]);
    });
  }
  bore(-0.168, 0.34, 0.094, -1, 0, 0, 1);
  bore(0.168, 0.34, 0.094, 0, 1, 0, 1);
  bore(0, -0.5, 0.124, -1, 1, -1, 0);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setAttribute('coat', new T.Float32BufferAttribute(coat, 1));
  g.setIndex(indices);
  return g;
}

const lights = `
  // Long rectangular lane lights, a warm sign and two banked side strips.
  // These stay still in world space when the marble tumbles.
  vec3 reflections(vec3 N,vec3 V){
    vec3 ray=reflect(-V,N);
    vec2 uv=ray.xz/max(ray.y,.001);
    vec2 a=abs(fract((uv+vec2(.22,.16))*vec2(1.45,.84))-.5);
    float tube=(1.-smoothstep(.064,.095,a.x))*(1.-smoothstep(.22,.24,a.y));
    float top=max(0.,ray.y);
    float flood=pow(max(0.,dot(ray,normalize(vec3(-.74,.62,.28)))),21.);
    vec3 glow=vec3(1.34,1.43,1.53)*tube*top*top+vec3(.58,.77,.98)*flood;
    float line=1.-smoothstep(.012,.04,abs(ray.y-.23));
    glow+=mix(vec3(.05,.37,.53),vec3(.65,.23,.09),smoothstep(-.5,.5,ray.x))*line;
    return glow;
  }
`;

export function makeBall() {
  const material = new T.ShaderMaterial({
    uniforms: { pearl: { value: new T.Color() }, ink: { value: new T.Color() } },
    vertexShader: `
      attribute float coat;
      varying vec3 normalW;varying vec3 world;varying vec3 local;varying float polish;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        normalW=mat3(modelMatrix)*normal;
        world=p.xyz;local=position*9.174312;polish=coat;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform vec3 pearl;uniform vec3 ink;
      varying vec3 normalW;varying vec3 world;varying vec3 local;varying float polish;
      ${lights}
      void main(){
        vec3 V=normalize(cameraPosition-world);
        vec3 N=normalize(normalW);
        vec3 p=local;
        float curl=p.y*4.8+p.x*3.+1.8*sin(3.7*p.x+p.z*2.65)+.7*cos(5.5*p.y+2.7*p.z);
        float seam=sin(curl*2.+.35*sin(curl*4.+p.z*7.));
        float pearlMix=smoothstep(-.93,1.,seam);
        vec3 base=mix(ink,pearl,pearlMix*.84+.09);
        float veil=pow(.5+.5*cos(curl*3.5+sin(p.z*3.)),14.);
        base+=vec3(.19,.13,.19)*veil*(.78+.22*sin(curl*34.));
        float fres=pow(1.-clamp(dot(V,N),0.,1.),4.);
        float wrap=smoothstep(-.85,.3,N.y);
        vec3 col=base*(.14+.4*wrap+.48*max(0.,dot(N,normalize(vec3(.2,1.,.58)))));
        col+=reflections(N,V)*.76+vec3(.19,.40,.58)*fres;
        col+=vec3(.17,.072,.029)*(1.-wrap);
        col*=polish;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const ball = new T.Mesh(ballGeometry(), material);
  let last;
  function change(weight) {
    if (weight === last) return;
    const style = BALLS[weight] || BALLS[13];
    material.uniforms.pearl.value.set(style.color);
    material.uniforms.ink.value.set(style.dark).multiplyScalar(0.52);
    last = weight;
  }
  change(15);
  return { ball, change };
}

export function pinGeometry(sides = 22) {
  // Smooth the measured cross sections. The bottom is a flat annular
  // foot with a recessed centre. No detached rings at the neck.
  const path = PIN_PROFILE.map(([r, y]) => new T.Vector2(r, y - PIN_COM));
  path.unshift(
    new T.Vector2(0, 0.006 - PIN_COM),
    new T.Vector2(0.022, 0.006 - PIN_COM),
    new T.Vector2(0.024, -PIN_COM),
  );
  const g = new T.LatheGeometry(path, sides);
  const idx = g.index.array,
    valid = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] % path.length,
      b = idx[i + 1] % path.length,
      c = idx[i + 2] % path.length;
    if ([a, b, c].filter((j) => j === 0 || j === path.length - 1).length <= 1)
      valid.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(valid);
  return g;
}
export function pinMaterial() {
  return new T.ShaderMaterial({
    vertexShader: `
      varying vec3 normalW;varying vec3 world;varying float height;varying vec3 local;
      void main(){
        mat4 m=modelMatrix*instanceMatrix;
        vec4 p=m*vec4(position,1.);
        normalW=mat3(m)*normal;
        world=p.xyz;local=position;
        height=position.y+${PIN_COM.toFixed(7)};
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 normalW;varying vec3 world;varying float height;varying vec3 local;
      ${lights}
      void main(){
        vec3 V=normalize(cameraPosition-world);
        vec3 N=normalize(normalW);
        float aa=max(.00035,fwidth(height)*.5);
        float band=1.-smoothstep(.0066-aa,.0066+aa,min(abs(height-.277),abs(height-.303)));
        vec3 base=mix(vec3(.99,.97,.907),vec3(.9,.017,.03),band);
        vec2 badge=vec2(local.x,height-.161);
        float crest=abs(abs(badge.x)+abs(badge.y)-.018);
        if(local.z>.033&&crest<.0016&&aa<.0026)base=vec3(.16,.194,.32);
        float wrap=clamp(.56+.42*dot(N,normalize(vec3(-.58,.8,.47))),.16,.97);
        vec3 col=base*(wrap+.085)+reflections(N,V)*.46;
        float fres=pow(1.-max(0.,dot(V,N)),3.);
        col+=vec3(.12,.33,.62)*fres;
        col*=.44+.56*smoothstep(.005,.085,world.y);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}
