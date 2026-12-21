import * as T from './vendor/three.module.min.js';
import { R, COLORS } from './physics.js?v=20261220';
import { Craft, map } from './craft.js?v=20261220';

// Single atlas, two opposing medallions per ball. Equirectangular UVs
// put the two numbers on the equator, clear of the texture seam.
function paintSet() {
  return map(2048, 1024, (a) => {
    const pi = Math.PI;
    for (let id = 0; id < 16; id++) {
      a.save();
      a.translate((id % 4) * 512, Math.floor(id / 4) * 256);
      a.fillStyle = id === 0 || id >= 9 ? '#fff9eb' : COLORS[id];
      a.fillRect(0, 0, 512, 256);
      if (id >= 9) {
        a.fillStyle = COLORS[id];
        a.fillRect(0, 65, 512, 126);
      }
      for (const x of [128, 384]) {
        if (!id) {
          a.fillStyle = '#9c241e';
          a.beginPath();
          a.arc(x, 128, 4.1, 0, pi * 2);
          a.fill();
          continue;
        }
        a.beginPath();
        a.ellipse(x, 128, 42, 40, 0, 0, pi * 2);
        a.fillStyle = '#fff9e8';
        a.fill();
        a.strokeStyle = '#3f311c24';
        a.lineWidth = 1.5;
        a.stroke();
        a.font = '900 ' + (id >= 10 ? 46 : 57) + 'px Arial,sans-serif';
        a.textBaseline = 'middle';
        a.textAlign = 'center';
        a.fillStyle = '#081413';
        a.fillText(id, x, 132);
        if (id === 6 || id === 9) a.fillRect(x - 10, 151, 20, 3);
      }
      a.restore();
    }
  });
}

const veneer = {
  vertexShader: `
    varying vec2 coord;
    varying vec3 world;
    varying vec3 n;
    attribute float number;
    void main(){
      vec4 p = modelMatrix * instanceMatrix * vec4(position,1.);
      world=p.xyz;
      n=normalize(mat3(modelMatrix * instanceMatrix)*normal);
      vec2 offset=vec2(mod(number,4.),3.-floor(number/4.));
      coord=(offset+clamp(uv,vec2(.004),vec2(.996)))*.25;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  // The broad softbox and three shades are evaluated over the true
  // spinning sphere, so the highlights do not rotate with the numbers.
  fragmentShader: `
    varying vec2 coord;
    varying vec3 world;
    varying vec3 n;
    uniform sampler2D sheet;
    void main(){
      vec3 N=normalize(n);
      vec3 V=normalize(cameraPosition-world);
      vec3 L=normalize(vec3(-.65,3.6,.7)-world);
      vec3 ray=reflect(-V,N);
      vec3 paint=texture2D(sheet,coord).rgb;
      float fres=pow(1.-max(0.,dot(N,V)),3.);
      float under=smoothstep(-.88,.21,N.y);
      vec3 diffuse=paint*(.084+.55*under+.46*max(0.,dot(L,N)));
      diffuse+=vec3(.005,.042,.033)*(1.-under);
      float light=0.;
      for(int i=0;i<3;i++){
        vec3 bulb=normalize(vec3(0.,2.75,(float(i)-1.)*1.26)-world);
        float alignment=max(0.,dot(bulb,ray));
        light+=.27*pow(alignment,46.)+.92*smoothstep(.990,.998,alignment);
      }
      float edge=pow(max(0.,dot(ray,normalize(vec3(-.98,.6,.25)))),28.);
      vec3 c=diffuse+vec3(1.,.90,.72)*light+vec3(.36,.49,.56)*edge;
      c+=fres*vec3(.19,.245,.215)*(.24+.76*under);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
};
export function makeSet(scene) {
  const g = new T.SphereGeometry(R, 36, 24);
  g.setAttribute(
    'number',
    new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: 16 }, (_, i) => i)), 1),
  );
  const sheet = paintSet();
  const balls = new T.InstancedMesh(
    g,
    new T.ShaderMaterial({ ...veneer, uniforms: { sheet: { value: sheet } } }),
    16,
  );
  const gradient = map(96, 96, (a) => {
    const ramp = a.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [at, v] of [
      [0, 1],
      [0.16, 0.92],
      [0.34, 0.61],
      [0.49, 0.31],
      [0.71, 0.065],
      [1, 0],
    ])
      ramp.addColorStop(at, 'rgba(0,17,18,' + v + ')');
    a.fillStyle = ramp;
    a.fillRect(0, 0, 96, 96);
  });
  const shadow = new T.InstancedMesh(
    new T.PlaneGeometry(R * 4.45, R * 4.45).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: gradient, transparent: true, depthWrite: false }),
    16,
  );
  for (const m of [balls, shadow]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
  }
  const model = new T.Matrix4(),
    off = new T.Matrix4().makeTranslation(0, -7, 0);
  function update(pose) {
    for (const b of pose) {
      if (!b.visible) {
        balls.setMatrixAt(b.id, off);
        shadow.setMatrixAt(b.id, off);
        continue;
      }
      model.makeRotationFromQuaternion(b.rotation).setPosition(b.x, b.y, b.z);
      balls.setMatrixAt(b.id, model);
      shadow.setMatrixAt(b.id, b.y < R * 0.85 ? off : model.makeTranslation(b.x + 0.001, 0.0008, b.z + 0.002));
    }
    balls.instanceMatrix.needsUpdate = true;
    shadow.instanceMatrix.needsUpdate = true;
  }
  return { update, sheet, shadow };
}

export function makeCue(scene) {
  // 1.47 m from the blue leather tip (local origin) to the rubber bumper.
  const parts = new Craft();
  parts.turned(
    0x42423c,
    0,
    0,
    0,
    [
      [0.001, 0],
      [0.008, 0.002],
      [0.012, 0.006],
      [0.0123, 0.009],
    ],
    20,
  );
  parts.turned(
    0x5087ab,
    0,
    0,
    0,
    [
      [0.01235, 0.009],
      [0.01255, 0.018],
    ],
    20,
  );
  parts.turned(
    0xffedd0,
    0,
    0,
    0,
    [
      [0.0125, 0.018],
      [0.013, 0.073],
    ],
    20,
  );
  parts.turned(
    0xdb9f5f,
    0,
    0,
    0,
    [
      [0.013, 0.073],
      [0.0139, 0.47],
      [0.017, 1.08],
      [0.0203, 1.41],
    ],
    20,
  );
  parts.turned(
    0x341e15,
    0,
    0,
    0,
    [
      [0.0203, 1.41],
      [0.022, 1.63],
      [0.026, 2.18],
    ],
    20,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const v = (s, r, h) => [r * Math.sin(a + s), h, r * Math.cos(a + s)];
    parts.quad(0xc69154, v(-0.198, 0.0265, 2.16), v(0, 0.022, 1.59), v(0.198, 0.0265, 2.16), v(0, 0.0267, 2.17));
  }
  parts.turned(
    0x1b2520,
    0,
    0,
    0,
    [
      [0.026, 2.18],
      [0.0285, 2.76],
      [0.031, 2.87],
    ],
    20,
  );
  for (const [y, r] of [
    [0.074, 0.0133],
    [1.41, 0.0208],
    [1.44, 0.021],
    [2.18, 0.0263],
    [2.78, 0.0296],
    [2.84, 0.031],
  ])
    parts.turned(
      0xf5c774,
      0,
      0,
      0,
      [
        [r, y],
        [r, y + 0.013],
      ],
      20,
    );
  parts.turned(
    0x14140e,
    0,
    0,
    0,
    [
      [0.031, 2.87],
      [0.031, 2.92],
      [0.025, 2.94],
      [0.001, 2.94],
    ],
    20,
  );
  return parts.finish(scene, new T.MeshStandardMaterial({ roughness: 0.38, side: T.DoubleSide }));
}
