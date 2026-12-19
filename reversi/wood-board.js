import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import { surface, makeShadow } from './surface.js?v=20261220';
import { spot, half, pose } from './motion.js?v=20261220';

// Sweep the moulding from the felt recess across the face and down to
// the foot. Quarter-rounds follow the corner of the same mitred rail.
function surround() {
  const rings = [
    [4, -0.075, 0.004, 0x512713],
    [4, 0.025, 0.004, 0x88451d],
    [4.017, 0.05, 0.012, 0xffffff],
    [4.041, 0.061, 0.017, 0xffffff],
    [4.39, 0.061, 0.084, 0xffffff],
    [4.425, 0.054, 0.1, 0xf7debb],
    [4.46, 0.028, 0.117, 0xffefdb],
    [4.484, -0.008, 0.12, 0xeec7a2],
    [4.49, -0.06, 0.125, 0xedbea1],
    [4.49, -0.165, 0.125, 0xc9a588],
    [4.475, -0.179, 0.123, 0x6a482f],
    [4.448, -0.189, 0.12, 0x5a382a],
    [4.448, -0.215, 0.12, 0x8d5527],
    [4.47, -0.222, 0.122, 0xe4ae6b],
    [4.47, -0.264, 0.122, 0xe5a26e],
    [4.441, -0.315, 0.115, 0xc49469],
    [4.38, -0.341, 0.102, 0x9f705c],
    [4.33, -0.35, 0.1, 0x3a1c12],
    [4.33, -0.41, 0.1, 0x301f1a],
    [4.3, -0.446, 0.09, 0x382823],
  ];
  const v = [],
    uv = [],
    tints = [],
    ix = [],
    segments = 7,
    stride = 4 * (segments + 1);
  for (const [r, y, curve, shade] of rings) {
    const color = new T.Color(shade);
    for (let k = 0; k < 4; k++) {
      const cx = (k === 0 || k === 3 ? -1 : 1) * (r - curve),
        cz = (k < 2 ? -1 : 1) * (r - curve);
      for (let n = 0; n <= segments; n++) {
        const theta = ((k + 2 + n / segments) * Math.PI) / 2;
        const x = cx + curve * Math.cos(theta),
          z = cz + curve * Math.sin(theta);
        const i = v.length / 3;
        v.push(x, y, z);
        uv.push(0.5 + x / 9, 0.5 - z / 9);
        tints.push(color.r, color.g, color.b);
        if (i >= stride) {
          const j = (i + 1) % stride ? i + 1 : i - stride + 1;
          ix.push(i - stride, j - stride, i, i, j - stride, j);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

// Two gently crowned faces, a hairline groove and a rolled seam. The
// polar fans use one centre each, so there are no degenerate triangles.
function discShape() {
  const profile = [
    [0, half],
    [0.19, 0.102],
    [0.32, 0.096],
    [0.343, 0.094],
    [0.347, 0.091],
    [0.353, 0.092],
    [0.372, 0.09],
    [0.388, 0.085],
    [0.4, 0.075],
    [0.408, 0.061],
    [0.41, 0.039],
    [0.41, 0.008],
    [0.407, 0.002],
  ];
  const rings = [...profile, ...profile.map(([r, y]) => [r, -y]).reverse()];
  const positions = [],
    normals = [],
    tones = [],
    ix = [],
    steps = 48;
  let prev = 0;
  for (let k = 0; k < rings.length; k++) {
    const [r, y] = rings[k],
      end = k === rings.length - 1,
      base = positions.length / 3;
    const [x1, y1] = rings[Math.max(0, k - 1)],
      [x2, y2] = rings[Math.min(k + 1, rings.length - 1)];
    const nx = y1 - y2,
      ny = x2 - x1,
      inv = 1 / Math.hypot(nx, ny);
    for (let j = 0; j < (r ? steps : 1); j++) {
      const a = (j / steps) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      positions.push(r * c, y, r * s);
      if (!r) normals.push(0, end ? -1 : 1, 0);
      else normals.push(nx * c * inv, ny * inv, nx * s * inv);
      tones.push(y > 0 ? 0 : 1);
    }
    if (k > 0)
      for (let j = 0; j < steps; j++) {
        const next = (j + 1) % steps;
        if (k === 1) ix.push(prev, base + next, base + j);
        else if (end) ix.push(prev + j, prev + next, base);
        else ix.push(prev + j, prev + next, base + j, base + j, prev + next, base + next);
      }
    prev = base;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('pearl', new T.Float32BufferAttribute(tones, 1));
  geo.setIndex(ix);
  return geo;
}

// Analytic softboxes, fixed to the room in world space. Their reflection
// crosses the glossy bevel as a stone turns, without a per-frame cube map.
function lacquer() {
  return new T.ShaderMaterial({
    vertexShader: `
      attribute float pearl;
      varying vec3 n; varying vec3 line; varying float side;
      void main(){
        mat4 world=modelMatrix*instanceMatrix;
        vec4 pos=world*vec4(position,1.);
        line=cameraPosition-pos.xyz;
        side=pearl; n=mat3(world)*normal;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader: `
      varying vec3 n; varying vec3 line; varying float side;
      void main(){
        vec3 N=normalize(n), V=normalize(line), R=reflect(-V,N);
        vec3 lamp=normalize(vec3(-.47,.88,-.19));
        float fill=clamp(.43+.33*N.y+.30*dot(lamp,N),.19,1.0);
        vec3 body=mix(vec3(.005,.011,.016),vec3(.975,.912,.746),side);
        float fresnel=pow(1.-max(dot(N,V),0.),4.);
        float edge=pow(max(dot(R,normalize(vec3(.7,.29,-.5))),0.),12.);
        float spot=pow(max(dot(R,lamp),0.),14.);
        float strip=1.-smoothstep(.11,.16,abs(R.x+.39));
        strip*=smoothstep(.22,.43,R.y)*(1.-smoothstep(.55,.77,abs(R.z+.32)));
        vec3 specular=(1.-side*.54)*(
          vec3(.66,.88,1.)*(.22*edge+.22*fresnel)+
          vec3(1.,.98,.9)*(.135*spot+.25*strip));
        gl_FragColor=vec4(body*fill+specular,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function createTable(canvas, art, failed) {
  const gl =
    canvas.getContext('webgl2', { antialias: true, alpha: true }) ||
    canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) throw Error('WebGL unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const camera = new T.PerspectiveCamera(23, 1, 0.1, 65),
    scene = new T.Scene(),
    table = new T.Group();
  scene.add(table);
  scene.add(new T.HemisphereLight(0xfffaed, 0x867260, 2.06));
  const lamp = new T.DirectionalLight(0xfff0d4, 1.6);
  lamp.position.set(-6, 11, -3);
  scene.add(lamp);
  function texture(c) {
    const t = new T.CanvasTexture(c);
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const wood = texture(art.wood),
    felt = texture(art.felt);
  const rim = new T.Mesh(
    surround(),
    new T.MeshStandardMaterial({ map: wood, vertexColors: true, roughness: 0.53, metalness: 0.04 }),
  );
  const bed = new T.Mesh(
    new T.PlaneGeometry(8.002, 8.002),
    new T.MeshStandardMaterial({ map: felt, roughness: 0.95 }),
  );
  bed.rotation.x = -Math.PI / 2;
  const discs = new T.InstancedMesh(discShape(), lacquer(), 64);
  const shades = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: texture(surface(96, makeShadow)),
      transparent: true,
      depthWrite: false,
    }),
    64,
  );
  discs.frustumCulled = shades.frustumCulled = false;
  discs.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shades.instanceMatrix.setUsage(T.DynamicDrawUsage);
  table.add(rim, bed, discs, shades);
  const obj = new T.Object3D(),
    axis = new T.Vector3();
  let width,
    height,
    disposed = false;
  function draw(view, board, seq, time) {
    if (disposed) return;
    const { w, h, d, s, c, cx, cy, scale, yaw } = view;
    if (w !== width || height !== h) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
    }
    camera.position.set(0, s * d, c * d);
    camera.up.set(0, c, -s);
    camera.lookAt(0, 0, 0);
    camera.fov = (2 * Math.atan((h * 0.5) / (d * scale)) * 180) / Math.PI;
    camera.setViewOffset(w, h, w * 0.5 - cx, h * 0.5 - cy, w, h);
    table.rotation.y = yaw;
    let n = 0;
    for (let i = 0; i < 64; i++) {
      if (!board[i]) continue;
      const p = pose(i, board[i], seq, time);
      if (!p) continue;
      const [x, z] = spot(i),
        height = p.y - half;
      obj.position.set(x, p.y, z);
      obj.scale.setScalar(1);
      obj.quaternion.setFromAxisAngle(axis.set(p.dz, 0, -p.dx), p.tilt);
      if (p.face === -1) obj.rotateX(Math.PI);
      obj.updateMatrix();
      discs.setMatrixAt(n, obj.matrix);
      obj.rotation.set(-Math.PI / 2, 0, 0);
      obj.position.set(x + 0.04 + height * 0.17, 0.003, z + 0.046 + height * 0.11);
      obj.scale.setScalar(1.18 - 0.31 * height);
      obj.updateMatrix();
      shades.setMatrixAt(n, obj.matrix);
      n++;
    }
    discs.count = shades.count = n;
    discs.instanceMatrix.needsUpdate = shades.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  canvas.addEventListener('webglcontextlost', failed);
  function dispose() {
    disposed = true;
    canvas.removeEventListener('webglcontextlost', failed);
    for (const mesh of table.children) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
      if (mesh.isInstancedMesh) mesh.dispose();
    }
    renderer.dispose();
  }
  return { draw, dispose };
}
