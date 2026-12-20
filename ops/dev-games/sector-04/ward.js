// The slabs, spill from the emergency lights and the threshold of each room
// use the same 11 m intervals as collision and blackout safety.
export function buildWard(T, scene, rooms) {
  const power = { value: 1 },
    glow = { value: 0 },
    darkness = { value: 0 },
    grids = [],
    pipes = [];
  const white = 0xfffcf5,
    teal = 0x49f3d5,
    metal = 0x43515e;
  let seed = 51;
  const noise = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed >>> 24;
  }
  const grit = new T.DataTexture(noise, 256, 256);
  grit.wrapS = grit.wrapT = T.RepeatWrapping;
  grit.generateMipmaps = true;
  grit.minFilter = T.LinearMipmapLinearFilter;
  grit.magFilter = T.LinearFilter;
  grit.needsUpdate = true;
  const shader = new T.ShaderMaterial({
    uniforms: { power, glow, darkness, grit: { value: grit } },
    vertexShader: `
   varying vec3 P, N, ink;
   varying float family;
   attribute float kind;
   void main(){
     vec4 p=instanceMatrix*vec4(position,1.);
     P=p.xyz; N=normalize(mat3(instanceMatrix)*normal);
     ink=instanceColor; family=kind;
     gl_Position=projectionMatrix*viewMatrix*p;
   }`,
    fragmentShader: `
  varying vec3 P,N,ink;
  varying float family;
  uniform float power,glow,darkness;
  uniform sampler2D grit;
  float edge(float v,float w){return 1.-smoothstep(w,w+max(fwidth(v),.0004),abs(fract(v+.5)-.5));}
  void main(){
    vec3 toEye=cameraPosition-P;
    float d=length(toEye),x=P.x-7.5;
    vec3 normal=normalize(N),eye=toEye/max(.01,d);
    vec2 uv=abs(normal.y)>.69?P.xz:abs(normal.z)>.69?P.xy:P.zy;
    vec3 grain=texture2D(grit,uv*.62).rgb;
    vec3 stain=texture2D(grit,uv*.018).rgb;
    float tex=.61+.38*grain.r+.33*stain.y;
    tex*=1.-.23*smoothstep(.57,.81,stain.z)*smoothstep(.24,.62,grain.z);
    float z=mod(P.z-.5,5.)-2.5;
    float nearest=clamp(floor((P.z-.5)/11.),0.,9.);
    float lateral=mod(nearest,2.)<.5?-x:x;
    float across=abs(P.z-(6.+11.*nearest));
    float refuge=1.-smoothstep(1.7,3.9,across);
    float spill=refuge*smoothstep(-.88,3.2,lateral);
    float trim=smoothstep(.0,.36,P.y)*smoothstep(0.,.32,3.1-P.y);
    float cove=1.-smoothstep(.1,.56,abs(abs(x)-2.5));
    float pool=1./(1.+z*z*.38+x*x*.092);
    vec3 tint=vec3(.67,.82,1.);
    vec3 mainLight=tint*(.218+pool*.986)*power+vec3(.006,.010,.019);
    vec3 cool=vec3(.55,1.,.923);
    vec3 incoming=cool*spill*(1.32+glow*.32);
    vec3 light=mainLight+incoming;
    vec3 base=ink;
    float ao=1.;
    vec3 spec=vec3(0.);
    if(family<.5){
      // Sealed concrete, expansion joints, worn lane paint and lamp reflections.
      base*=.96-.48*max(edge(uv.x-.5,.004),edge(uv.y,.004));
      float lane=abs(abs(x)-1.99);
      float wear=.75+.25*grain.g;
      if(lane<.053)base=vec3(.83,.72,.46)*wear;
      if(lane>.116&&lane<.132)base=vec3(.44,.51,.54)*wear;
      float zebra=mod(P.z-2.5,11.);
      if(zebra > 1.4 && zebra < 4.25 && abs(x)<.64) {
        float wedge=mod(zebra-2.-.53*(.64-abs(x)),1.4);
        if(wedge<.128&&zebra>1.81&&zebra<4.24)base=vec3(.54,.65,.61)*wear;
      }
      if(P.z>=110.&&P.z<111.&&abs(x)<.5){
        base=vec3(.047,.81,.37);
        light=vec3(1.);
      }
      float reflected=pow(max(dot(reflect(-eye,normal),normalize(vec3(-x,2.95,-z))),0.),24.);
      spec=tint*power*reflected*(.29+grain.r*.09)+incoming*.087;
      ao=1.-.54*cove*(1.-spill);
    }else if(family<1.5){
      float tile=edge(uv.x*.5,.0024);
      base*=1.-.34*tile;
      if(P.y<1.07) base=vec3(.046,.082,.101);
      if(abs(P.y-1.08)<.027||abs(P.y-1.19)<.012)base=vec3(.36,.415,.423);
      ao=.41+.59*trim;
    }else if(family<2.5){
      base*=1.-.45*max(edge(uv.x,.005),edge(uv.y*.5,.006));
      ao=.81;
    }else if(family<3.5){
      light=light*(.58+.32*normal.y)+.019;
      spec+=pow(1.-abs(dot(eye,normal)),4.)*tint*(.032+.122*power);
    }else if(family<4.5){
      // Every overhead tube loses power together. The adjacent rooms stay lit.
      light=vec3(.021)+vec3(1.21,1.43,1.39)*power;
    }else if(family<5.5){
      light=vec3(.42)+.73*cool*power+incoming;
      base*=.98-.36*max(edge(uv.x,.005),edge(uv.y,.005));
      ao=1.-.36*(1.-trim)*cove;
    }else if(family<6.5){
      light=vec3(1.15+glow*.45);
      tex=1.;
    }else if(family<7.5){
      light=vec3(.671,.91,.885)+mainLight*.34;
      ao=.56+.44*trim;
      if(P.y<1.08)base=vec3(.082,.227,.217);
      if(abs(P.y-1.08)<.048)base=vec3(.23,.56,.49);
    }else{
      light=vec3(.16)+mainLight+incoming;
      base=mix(vec3(.03,.03,.031),vec3(.93,.59,.139),step(.5,fract((P.y+P.x+P.z)*3.)));
    }
    vec3 color=base*tex*light*ao+spec;
    float haze=pow(d*(.018+darkness*.132),2.);
    gl_FragColor=vec4(mix(vec3(.00122,.0018,.00265),color,exp(-haze)),1.);
    #include <colorspace_fragment>
  }`,
  });
  const batches = [];
  const box = (x, y, z, w, h, d, tint = metal, kind = 3) => grids.push({ x, y, z, w, h, d, tint, kind });
  const tube = (x, y, z, r, length, tint) => pipes.push({ x, y, z, w: r, h: length, d: r, tint, kind: 3 });
  const record = (group, geometry, circular = false) => {
    const set = new T.InstancedMesh(geometry, shader, group.length);
    const tmp = new T.Object3D();
    if (circular) tmp.rotation.x = Math.PI / 2;
    const family = new Float32Array(group.length);
    group.forEach((o, i) => {
      tmp.scale.set(o.w, o.h, o.d);
      tmp.position.set(o.x, o.y, o.z);
      tmp.updateMatrix();
      family[i] = o.kind;
      set.setMatrixAt(i, tmp.matrix);
      set.setColorAt(i, new T.Color(o.tint));
    });
    geometry.setAttribute('kind', new T.InstancedBufferAttribute(family, 1));
    set.computeBoundingSphere();
    set.userData.ward = true;
    batches.push(set);
    scene.add(set);
  };

  const soft = 0x82929b,
    slate = 0x3c4d57;
  // Walls are cut at exactly the same coordinates as the navigable openings.
  box(7.5, -0.06, 56.5, 5, 0.12, 111, 0x64666a, 0);
  box(7.5, 3.1, 56.5, 5, 0.12, 111, 0x40464e, 2);
  for (const z of [1, 112]) box(7.5, 1.5, z, 5, 3, 0.12, soft, 1);
  for (const left of [true, false]) {
    const x = left ? 5 : 10,
      s = left ? 1 : -1;
    let last = 1;
    const wall = (a, b) => {
      const z = (a + b) / 2;
      box(x, 1.5, z, 0.12, 3, b - a, soft, 1);
      box(x + s * 0.088, 0.128, z, 0.091, 0.25, b - a, 0x222d30);
      box(x + s * 0.09, 0.862, z, 0.084, 0.103, b - a, slate);
      box(x + s * 0.14, 0.862, z, 0.028, 0.036, b - a, 0x9da7a7);
      for (let i = a + 1; i < b - 0.5; i += 1.98) box(x + s * 0.105, 0.8, i, 0.095, 0.146, 0.038, metal);
    };
    for (const r of rooms.filter((r) => r.left === left)) {
      wall(last, r.z);
      const cx = left ? 3 : 12,
        outer = left ? 1 : 14,
        z = r.z + 2;
      box(cx, -0.06, z, 4, 0.12, 4, 0x91a69e, 5);
      box(cx, 3.1, z, 4, 0.12, 4, slate, 5);
      box(outer, 1.5, z, 0.12, 3, 4, 0x839b9d, 7);
      for (const a of [-1, 1]) {
        const side = z + a * 2;
        box(cx, 1.5, side, 4, 3, 0.12, 0x8f999b, 7);
        box(x, 1.5, side, 0.36, 3, 0.164, metal);
        box(x + s * 0.189, 1.34, side, 0.025, 2.68, 0.067, teal, 6);
        box(x + s * 0.203, 0.435, side, 0.028, 0.82, 0.14, white, 8);
        box(cx, 2.987, z + a * 0.98, 2.33, 0.075, 0.349, metal);
        box(cx, 2.94, z + a * 0.98, 2.18, 0.046, 0.259, 0xc1fff4, 6);
        for (let i = 0; i < 3; i++)
          box(outer + s * 0.075, 2.39 - i * 0.069, z + a * 0.92, 0.025, 0.038, 0.79, metal);
      }
      box(x, 2.82, z, 0.351, 0.295, 4, slate);
      box(x + s * 0.18, 2.796, z, 0.033, 0.055, 4, teal, 6);
      box(x, 0.009, z, 0.11, 0.014, 3.84, teal, 6);
      for (const a of [-1, 1]) box(outer + s * 0.09, 1.5, z + a * 1.34, 0.082, 3, 0.057, metal);
      last = r.z + 4;
    }
    wall(last, 112);
    tube(x + s * 0.33, 2.46, 56.5, 0.109, 110.88, 0x394c59);
    tube(x + s * 0.66, 2.568, 56.5, 0.068, 110.88, left ? 0xac6b40 : 0x627382);
    tube(x + s * 0.662, 2.766, 56.5, 0.051, 110.88, 0x242f32);
    for (let z = 2; z < 112; z += 2.5) {
      tube(x + s * 0.33, 2.46, z, 0.137, 0.083, metal);
      tube(x + s * 0.66, 2.568, z, 0.089, 0.081, slate);
      box(x + s * 0.45, 2.862, z, 0.79, 0.09, 0.083, 0x738082);
    }
  }
  for (let z = 3; z < 112; z += 5) {
    box(7.5, 2.973, z, 2.55, 0.169, 0.519, metal);
    for (const a of [-1, 1]) box(7.5, 2.873, z + 0.1 * a, 2.218, 0.057, 0.116, 0xf2fffc, 4);
    box(7.5, 2.81, z + 1.65, 5, 0.225, 0.25, metal);
    box(7.5, 2.697, z + 1.65, 5, 0.023, 0.313, slate);
  }
  for (const a of [-1, 1]) {
    box(7.5 + a * 0.54, 1.164, 111.855, 1.068, 2.328, 0.112, 0x26554d);
    box(7.5 + a * 0.58, 1.63, 111.774, 0.605, 0.406, 0.065, 0x050a0b);
    box(7.5 + a * 1.127, 1.17, 111.761, 0.091, 2.34, 0.073, 0x43ffc3, 6);
    box(7.5 + a * 0.61, 0.997, 111.742, 0.921, 0.074, 0.081, 0xd8dddd);
  }
  box(7.5, 2.335, 111.75, 2.37, 0.095, 0.077, 0x49fec7, 6);
  for (const x of [7, 8]) box(x, 0.006, 110.5, 0.032, 0.008, 0.96, 0x59ffc1, 6);
  for (const z of [110, 111]) box(7.5, 0.006, z, 1, 0.008, 0.032, 0x59ffc1, 6);
  // Clamp rails and warning plates bracket each refuge. The open space
  // between them matches the four-metre opening in route.js.
  for (const r of rooms) {
    const s = r.left ? 1 : -1,
      x = r.left ? 5 : 10;
    for (const zz of [r.z - 0.36, r.z + 4.36]) {
      box(x + s * 0.101, 1.77, zz, 0.08, 0.92, 0.552, metal);
      box(x + s * 0.148, 1.472, zz, 0.009, 0.078, 0.484, 0xb5fff4, 6);
      for (let i = 0; i < 5; i++) box(x + s * 0.149, 1.68 + i * 0.083, zz, 0.012, 0.035, 0.354, 0x162328);
    }
    for (const zz of [r.z + 0.082, r.z + 3.918])
      for (let y = 0.16; y < 2.96; y += 0.33) box(x - s * 0.21, y, zz, 0.115, 0.124, 0.087, 0x425963);
  }
  for (let z = 4.4; z < 110; z += 10)
    for (let a = -1; a <= 1; a += 2) {
      box(7.5 + a * 0.91, 2.82, z, 0.32, 0.33, 0.18, slate);
      box(7.5 + a * 0.91, 2.78, z - 0.108, 0.12, 0.09, 0.062, 0x713c24);
    }
  record(grids, new T.BoxGeometry(1, 1, 1));
  record(pipes, new T.CylinderGeometry(1, 1, 1, 12), true);

  signs(T, scene, rooms);
  return {
    set(value, echo = 0) {
      power.value = value;
      glow.value = echo;
      darkness.value = 1 - value;
      scene.fog.density = 0.15 - value * 0.132;
    },
    shader,
    batches,
  };
}

// One atlas and a single mesh for painted plates. Numbered signs remain
// inside each bay on both rendering paths and use the same reading order.
function signs(T, scene, rooms) {
  const tex = document.createElement('canvas');
  tex.width = 768;
  tex.height = 12 * 128;
  const c = tex.getContext('2d');
  const vertices = [],
    indices = [],
    uv = [];
  for (let i = 0; i < 12; i++) {
    const code = i === 11 ? 'EXIT' : String(i + 1).padStart(2, '0');
    c.save();
    c.translate(0, i * 128);
    c.fillStyle = '#10252c';
    c.fillRect(0, 0, 768, 128);
    c.lineWidth = 3;
    c.strokeStyle = '#7aa69b';
    c.strokeRect(6, 6, 756, 116);
    c.textBaseline = 'middle';
    c.fillStyle = '#a9efdb';
    c.font = '900 92px Arial, sans-serif';
    c.fillText(code, 31, 69);
    if (i !== 11) {
      c.fillStyle = '#95e9ce';
      c.font = '800 55px system-ui';
      c.fillText('安全室', 171, 63);
      c.fillStyle = '#618982';
      c.fillRect(363, 19, 2, 90);
      c.fillStyle = '#cef7d3';
      c.font = '800 37px system-ui';
      c.fillText('廊下へ', 488, 63);
      c.font = '900 83px sans-serif';
      c.fillText(i % 2 ? '→' : '←', i % 2 ? 640 : 396, 67);
    } else {
      c.fillStyle = '#55ffc9';
      c.font = '900 72px system-ui';
      c.fillText('非常出口', 335, 61);
    }
    c.restore();
  }
  function plate(x, y, z, w, h, i) {
    const s = vertices.length / 3;
    vertices.push(
      x + w * 0.5,
      y + h * 0.5,
      z,
      x - w * 0.5,
      y + h * 0.5,
      z,
      x - w * 0.5,
      y - h * 0.5,
      z,
      x + w * 0.5,
      y - h * 0.5,
      z,
    );
    indices.push(s, s + 2, s + 1, s, s + 3, s + 2);
    const top = 1 - (i + 0.012) / 12,
      low = 1 - (i + 0.988) / 12;
    uv.push(0, top, 1, top, 1, low, 0, low);
  }
  for (const r of rooms) plate(r.left ? 3 : 12, 1.543, r.z + 3.93, 2.65, 0.445, r.index - 1);
  plate(7.5, 2.581, 111.78, 2.205, 0.368, 11);
  const map = new T.CanvasTexture(tex);
  map.colorSpace = T.SRGBColorSpace;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map })));
}
