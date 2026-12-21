// All figures, lettering and field materials are generated locally. No texture
// loader, network requests or per-frame canvases. Metres, Y up, -Z to centre.
function sequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
// These canvases are copied to Three textures only when their content changes.
// CPU-backed sources avoid WebKit stalling on the first canvas-to-WebGL copy.
export function textureCanvas(w, h = w) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d', { willReadFrequently: true });
}
function map(T, ctx, repeat = false) {
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}

export function fieldSurfaces(T, renderer, turf, stripe, soil) {
  const rand = sequence(121),
    grass = textureCanvas(256),
    sand = textureCanvas(512);
  grass.fillStyle = '#d4e2cc';
  grass.fillRect(0, 0, 256, 256);
  sand.fillStyle = '#efede7';
  sand.fillRect(0, 0, 512, 512);
  for (const c of [grass, sand]) {
    const n = c.canvas.width,
      im = c.getImageData(0, 0, n, n);
    for (let j = 0; j < n * n * 4; j += 4) {
      const x = (j / 4) % n,
        y = Math.floor(j / 4 / n),
        grain = (rand() - 0.5) * (c === grass ? 100 : 46);
      const r =
        (Math.sin((x / n) * 25.1327 + Math.sin((y / n) * 12.566)) + Math.cos(((y + x * 0.5) / n) * 37.699)) * 5 +
        grain;
      for (let k = j; k < j + 3; k++) im.data[k] += r;
    }
    c.putImageData(im, 0, 0);
  }
  // Blades and light/dark sand grains. Staggered rake tracks join on the tile boundaries.
  for (let i = 0; i < 4500; i++) {
    grass.fillStyle = rand() < 0.5 ? '#fff8' : '#32554035';
    grass.fillRect(rand() * 256, rand() * 256, 1, 2 + rand() * 4);
    sand.fillStyle = rand() < 0.5 ? '#fff9' : '#67291653';
    sand.fillRect(rand() * 512, rand() * 512, rand() * 2, rand() * 2);
  }
  for (let i = -512; i < 512; i += 6) {
    sand.strokeStyle = '#91583413';
    sand.beginPath();
    sand.moveTo(0, i);
    sand.lineTo(512, i + 512);
    sand.stroke();
  }
  turf.map = stripe.map = map(T, grass, true);
  soil.map = map(T, sand, true);
  turf.map.anisotropy = soil.map.anisotropy = Math.min(4, renderer.capabilities?.getMaxAnisotropy() ?? 1);
}

// Two ranges share the actual seat anchors used by makeStadiumCollision. In
// the last ~35m of flight only the visible banks need fully modelled spectators.
export function createGallery(T, Batch, G, { v, id, rows, sections, span, rad, A, crowdDensity }) {
  const rng = sequence(3242);
  const nearSeat = new Batch(),
    farSeat = new Batch(),
    fans = new Batch();
  nearSeat.box(v.seat, [0, 0.2, 0], [0.48, 0.09, 0.4]).box(v.seat, [0, 0.43, -0.21], [0.48, 0.44, 0.09]);
  nearSeat.box(0x263745, [0, 0.09, -0.05], [0.21, 0.18, 0.16]);
  farSeat
    .add(new T.PlaneGeometry(0.48, 0.4), v.seat, [0, 0.245, 0], [-Math.PI / 2, 0, 0])
    .add(new T.PlaneGeometry(0.48, 0.44), v.seat, [0, 0.43, -0.21]);
  const seats = [farSeat.geometry(), nearSeat.geometry()];
  // Jacket is tinted by the instance colour. The face, hat, shoes, and limbs
  // use their own vertex colour, including in the two-triangle distant impostor.
  const add = (geom, c, p, r, s) => fans.add(geom, c, p, r, s);
  const ball = new T.SphereGeometry(1, 6, 4);
  const shade = 0x192b43;
  fans.lathe(
    0xffffff,
    [0, 0.55, 0],
    [
      [0, -0.29],
      [0.17, -0.265],
      [0.186, -0.15],
      [0.192, 0.13],
      [0.125, 0.22],
      [0.06, 0.24],
      [0, 0.241],
    ],
    6,
  );
  add(ball, 0xe8aa80, [0, 0.905, 0.035], [0, 0, 0], [0.117, 0.145, 0.125]);
  add(
    new T.SphereGeometry(1, 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.46),
    shade,
    [0, 0.928, 0.02],
    [0, 0, 0],
    [0.13, 0.136, 0.14],
  );
  fans.box(shade, [0, 0.952, 0.14], [0.19, 0.022, 0.13]);
  for (const side of [-1, 1]) {
    fans.box(shade, [0.095 * side, 0.314, 0.162], [0.147, 0.135, 0.325]);
    add(new T.CylinderGeometry(0.069, 0.055, 0.28, 5), shade, [0.095 * side, 0.157, 0.29]);
    fans.box(0xd5e0e4, [0.095 * side, 0.052, 0.335], [0.135, 0.09, 0.2]);
    add(
      new T.CylinderGeometry(0.066, 0.055, 0.26, 5),
      0xffffff,
      [side * 0.185, 0.564, 0.067],
      [-0.37, 0, 0.08 * side],
    );
    add(
      new T.CylinderGeometry(0.049, 0.052, 0.23, 5),
      0xe8aa80,
      [side * 0.16, 0.49, 0.197],
      [1.08, 0, 0.25 * side],
    );
  }
  const audience = textureCanvas(48, 96);
  audience.fillStyle = '#fff';
  audience.beginPath();
  audience.roundRect(5, 24, 38, 49, 11);
  audience.fill();
  audience.fillStyle = '#dda784';
  audience.beginPath();
  audience.arc(24, 13, 12, 0, Math.PI * 2);
  audience.fill();
  audience.fillStyle = '#152c45';
  audience.fillRect(11, 2, 26, 9);
  for (const x of [8, 28]) audience.fillRect(x, 71, 12, 24);
  const figures = [new T.PlaneGeometry(0.51, 1.12).translate(0, 0.56, 0.08), fans.geometry()];
  const age = { value: -1 };
  const seatMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const materials = [
    new T.MeshBasicMaterial({ map: map(T, audience), alphaTest: 0.26, side: T.DoubleSide }),
    new T.MeshLambertMaterial({ vertexColors: true }),
  ];
  // A travelling wave stands up behind the ball. Only one uniform changes.
  for (const [i, m] of materials.entries()) {
    m.customProgramCacheKey = () => 'gallery-' + i;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.surge = age;
      shader.vertexShader =
        'uniform float surge;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        float tick=surge-abs(instanceMatrix[3].x)*.008;
        if(tick>0. && tick<3.) {
          float up=smoothstep(0.,.24,tick)*(1.-smoothstep(1.6,2.9,tick));
          transformed.y+=smoothstep(0.,.35,position.y)*up*(.29+.1*sin(tick*13.+instanceMatrix[3].z));
        }`,
        );
      if (i)
        shader.vertexShader = shader.vertexShader.replace(
          '#include <color_vertex>',
          `
        #include <color_vertex>
        if(color.b<.99) vColor.xyz=color;
      `,
        );
    };
  }
  const locations = [],
    dummy = new T.Object3D(),
    color = new T.Color();
  const palette =
    id === 'dome'
      ? [0x95cded, 0x284883, 0xcc4c51, 0xffce3d, 0xfbe8d8, 0x215187]
      : [0xc34342, 0x234966, 0xffdb75, 0x318474, 0xf9f0d4, 0x295191, 0xf57947, 0xdfded8];
  const perSection = 5;
  for (let start = 0; start < sections; start += perSection) {
    const limit = Math.min(start + perSection, sections),
      a = -A + (limit + start) * 0.5 * span;
    const n = rows * (limit - start) * 5;
    function make(geos, mats) {
      return geos.map((g, l) => {
        const o = new T.InstancedMesh(g, mats[l], n);
        G.add(o);
        return o;
      });
    }
    const chairs = make(seats, [seatMat, seatMat]),
      people = make(figures, materials);
    for (const section of people) section.userData.surge = age;
    let chairIndex = 0,
      personIndex = 0;
    for (let j = 0; j < rows; j++)
      for (let i = start; i < limit; i++)
        for (let k = 0; k < 5; k++) {
          const aa = -A + (i + 0.5) * span + ((k - 2) * span) / 6;
          const rr = rad(aa, 5 + j * 1.5 + 0.55);
          dummy.position.set(Math.sin(aa) * rr, 1.8 + j * 0.8, -Math.cos(aa) * rr);
          dummy.rotation.set(0, -aa, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          for (const o of chairs) o.setMatrixAt(chairIndex, dummy.matrix);
          chairIndex++;
          if (rng() > (crowdDensity === 1 ? 0.71 : 0.84)) continue;
          dummy.rotation.y += (rng() - 0.5) * 0.58;
          dummy.scale.set(1, 0.9 + rng() * 0.24, 1);
          dummy.updateMatrix();
          color.setHex(palette[Math.floor(rng() * palette.length)]).multiplyScalar(0.7 + 0.38 * rng());
          for (const o of people) {
            o.setMatrixAt(personIndex, dummy.matrix);
            o.setColorAt(personIndex, color);
          }
          personIndex++;
        }
    for (const o of people) o.count = personIndex;
    const center = rad(a, 6 + rows * 0.75);
    locations.push({ x: Math.sin(a) * center, z: -Math.cos(a) * center, chairs, people });
  }
  return {
    age,
    update(camera, celebration) {
      age.value = celebration;
      for (const { x, z, chairs, people } of locations) {
        const close = Math.hypot(x - camera.position.x, z - camera.position.z) < 39;
        chairs[0].visible = people[0].visible = !close;
        chairs[1].visible = people[1].visible = close;
      }
    },
  };
}

// Distant cloud layer on a sky dome. Sample one noise tile at three scales,
// leaving the skyline, towers and roofs as real geometry in front of it.
function atmosphere(T, G, bay) {
  const random = sequence(8191),
    n = 128,
    noise = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) noise[i] = random() * 256;
  const texture = new T.DataTexture(noise, n, n, T.RedFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.needsUpdate = true;
  const dome = new T.Mesh(
    new T.SphereGeometry(340, 32, 16),
    new T.ShaderMaterial({
      uniforms: { noiseTex: { value: texture }, sunset: { value: bay ? 1 : 0 } },
      vertexShader: `varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec3 vDir;
      uniform float sunset;
      uniform sampler2D noiseTex;
      float mist(vec2 p){return texture2D(noiseTex,p).r;}
      void main(){
        vec3 d=normalize(vDir);
        float ch=clamp(d.y*2.15,0.,1.);
        vec3 top=mix(vec3(.065,.43,.76),vec3(.37,.32,.64),sunset);
        vec3 low=mix(vec3(.94,.99,1.),vec3(1.,.75,.42),sunset);
        vec3 sky=mix(low,top,pow(ch,.65));
        vec3 sun=normalize(vec3(mix(-.45,.32,sunset),mix(.45,.18,sunset),-1.));
        float light=max(0.,dot(d,sun));
        vec2 p=d.xz/max(.055,d.y)*vec2(.014,.02);
        float cloud=mist(p)*.59+mist(p*2.1)*.26+mist(p*5.7)*.15;
        vec3 shade=mix(vec3(.95,.98,1.),vec3(1.,.73,.62),sunset);
        float cutoff=mix(.48,.54,sunset)+ch*.105;
        sky=mix(sky,shade,smoothstep(cutoff,cutoff+.12,cloud)*(.92-ch*.18)*smoothstep(.08,.24,ch));
        sky+=vec3(.95,.7,.45)*(.43*pow(light,30.)+.6*pow(light,220.)+smoothstep(.9992,.99945,light));
        gl_FragColor=vec4(sky,1.);
      }`,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  dome.renderOrder = -50;
  dome.frustumCulled = false;
  G.add(dome);
  return dome;
}

function addScoreboard(T, G, z, name) {
  const c = textureCanvas(768, 320),
    texture = map(T, c);
  const panel = new T.Mesh(
    new T.PlaneGeometry(23.25, 9.28),
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  G.add(panel);
  panel.position.set(0, 15, z + 0.574);
  const gold = '#ffcd4b';
  function paint({ hr = false, shots = 0, hrs = 0, score = 0, headline } = {}) {
    const g = c.createLinearGradient(0, 0, 768, 270);
    g.addColorStop(0, hr ? '#b7341e' : '#091634');
    g.addColorStop(0.7, hr ? '#f3631e' : '#154071');
    c.fillStyle = g;
    c.fillRect(0, 0, 768, 320);
    c.fillStyle = '#fff2';
    for (let i = 0; i < 768; i += 64) {
      c.beginPath();
      c.moveTo(i + 110, 0);
      c.lineTo(i + 134, 0);
      c.lineTo(i + 24, 320);
      c.lineTo(i, 320);
      c.fill();
    }
    c.fillStyle = gold;
    c.fillRect(0, 0, 768, 9);
    c.fillRect(0, 311, 768, 9);
    c.textAlign = 'center';
    c.font = 'bold 38px sans-serif';
    c.fillText('★   A S O B I R O O M   ★', 384, 69);
    c.fillStyle = '#fffbee';
    c.font = 'italic 1000 114px sans-serif';
    c.fillText(headline || (hr ? 'HOME RUN!' : name), 384, 195, 730);
    c.fillStyle = '#081930';
    c.fillRect(0, 235, 768, 72);
    c.fillStyle = '#e9fcff';
    c.font = 'bold 40px monospace';
    c.fillText('BALL ' + String(shots).padStart(2, '0') + '    HR ' + hrs + '   ' + score + ' PT', 384, 283, 730);
    for (let i = 0; i < 320; i += 5) {
      c.fillStyle = '#0002';
      c.fillRect(0, i, 768, 1);
    }
    texture.needsUpdate = true;
  }
  paint();
  return { paint, panel };
}
function decals(T, G, id, rad, H) {
  // Seat section and club pennants on the padding. Map follows the exact
  // radius of the padded wall without straight boards clipping at the corners.
  const c = textureCanvas(2048, 128),
    labels = ['ASOBIROOM', '★  DIAMOND  ★', 'HOME RUN', 'IMPACT  18'];
  c.fillStyle = id === 'dome' ? '#234886' : '#064d48';
  c.fillRect(0, 0, 2048, 128);
  for (let k = 0; k < 4; k++) {
    c.fillStyle = ['#e8e3c9', '#d34026', '#023949', '#f0b03f'][k];
    c.fillRect(k * 512 + 4, 3, 504, 122);
    c.fillStyle = k === 0 || k === 3 ? '#0d3042' : '#fff6e4';
    c.font = 'italic bold 66px sans-serif';
    c.textAlign = 'center';
    c.fillText(labels[k], k * 512 + 256, 86, 455);
  }
  const wallMap = map(T, c, true);
  const x = [],
    uv = [],
    ix = [];
  for (let j = 0; j < 12; j++) {
    const a = ((j - 6) * Math.PI) / 24 + 0.031,
      b = ((j - 5) * Math.PI) / 24 - 0.031;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        aa = a + (b - a) * t,
        r = rad(aa, -0.063),
        k = x.length / 3;
      for (let s = 0; s < 2; s++) {
        x.push(Math.sin(aa) * r, 0.51 + s * (H - 1.03), -Math.cos(aa) * r);
        uv.push(((j % 4) + 0.005 + t * 0.99) * 0.25, s);
      }
      if (i < 8) ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(x, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  G.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: wallMap, side: T.DoubleSide, toneMapped: false })));
  const paint = textureCanvas(512),
    r = sequence(1942);
  for (const cx of [92, 420]) {
    for (let i = 0; i < 105; i++) {
      const y = 255 + (r() - 0.5) * 250;
      paint.strokeStyle = i % 5 === 0 ? '#ffbb7f5c' : '#562d1c30';
      paint.lineWidth = 1 + r() * 5;
      const x = cx + (r() - 0.5) * 60;
      paint.beginPath();
      paint.moveTo(x, y);
      paint.quadraticCurveTo(x + 60 * (r() - 0.5), y - 12, x + 60 * (r() - 0.5), y - r() * 36);
      paint.stroke();
    }
  }
  for (let i = 0; i < 2700; i++) {
    paint.fillStyle = i % 4 ? '#3c241944' : '#ffe5bf88';
    paint.fillRect(r() * 512, r() * 512, 1 + r(), 1 + r());
  }
  const scuffs = new T.Mesh(
    new T.PlaneGeometry(3.15, 3.15),
    new T.MeshBasicMaterial({ map: map(T, paint), transparent: true, depthWrite: false }),
  );
  scuffs.rotation.x = -Math.PI / 2;
  scuffs.position.y = 0.029;
  G.add(scuffs);
}

export function addBallparkDetails(T, Batch, G, { id, v, rad, A, boardZ, rows, H }) {
  const metal = new Batch(),
    lit = new Batch(),
    flags = new Batch();
  const deep = 0x12283e,
    light = 0xc8d7e0,
    trim = 0xffd467;
  const top = 1.8 + rows * 0.8,
    step = (A * 2) / 96;
  const pt = (a, d, h) => [Math.sin(a) * rad(a, d), h, -Math.cos(a) * rad(a, d)];
  function beam(batch, c, a, b, width, height = width) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const vector = end.clone().sub(start);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), vector.clone().normalize());
    const angle = new T.Euler().setFromQuaternion(q);
    batch.box(
      c,
      start.lerp(end, 0.5).toArray(),
      [width, height, vector.length() + 0.018],
      [angle.x, angle.y, angle.z],
    );
  }
  // Side stands sit on the original swept boxes. The long dimension
  // follows the foul line. Wrap the caps, seats, barriers and access stairs
  // in the same frame instead of using a second stadium coordinate system.
  const coat = new T.CylinderGeometry(0.23, 0.193, 0.54, 6, 1, true);
  const face = new T.IcosahedronGeometry(0.152, 0);
  const cap = new T.CylinderGeometry(0.148, 0.173, 0.125, 6);
  const galleryMaterial = new T.MeshLambertMaterial({ vertexColors: true });
  const edges = [];
  for (const side of [-1, 1]) {
    const edge = new Batch();
    for (let j = 0; j < 7; j++) {
      const floor = 0.65 + j * 0.8;
      edge.space([side * (31 + j * 2.3), floor, -27 + j * 2.3], [0, side * A, 0]);
      edge.box(v.wall, [0, -0.35, -1.52], [57, 0.69, 0.086]);
      edge.box(v.wall, [-28.53 * side, -floor / 2, 0], [0.082, floor, 3]);
      edge.box(0x263c52, [0, 0.016, 0], [56.95, 0.032, 2.97]);
      edge.box(trim, [0, -0.046, -1.558], [57.2, 0.09, 0.08]);
      edge.box(trim, [-28.55 * side, -0.046, 0], [0.13, 0.09, 3]);
      if (j === 0 || j === 6) {
        for (let k = -28; k <= 28; k += 4) edge.box(light, [k, 0.457, -1.28], [0.066, 0.92, 0.063]);
        edge.box(light, [0, 0.925, -1.28], [56, 0.075, 0.08]);
        edge.box(light, [0, 0.55, -1.28], [56, 0.052, 0.063]);
        edge.box(deep, [-28 * side, 0.55, -0.71], [0.14, 0.99, 1.28]);
        edge.box(trim, [-28 * side, 1.06, -0.71], [0.17, 0.05, 1.31]);
      }
      for (let i = -26; i < 27; i += 2) {
        if ((i + 26) % 12 === 4) {
          edge.box(light, [i, 0.055, 0.05], [1.66, 0.11, 2.48]);
          continue;
        }
        const chair = (i + j) % 3 ? 0x236489 : 0x184564;
        edge.box(chair, [i, 0.32, 0.05], [1.38, 0.23, 1.32]);
        edge.box(chair, [i, 0.62, 0.62], [1.39, 1, 0.21]);
        if ((i + j) % 4) {
          const shirt = [0x316795, 0xe25a37, 0xffd456, 0xf9f4df, 0x35a196][(i + j * 3 + 31) % 5];
          for (const offset of [-0.33, 0.33]) {
            const y = offset < 0 ? 0.017 * j : 0;
            edge.add(coat, shirt, [i + offset, 0.706 + y, -0.062]);
            edge.add(face, 0xd99c77, [i + offset, 1.08 + y, -0.094]);
            edge.add(cap, deep, [i + offset, 1.182 + y, -0.094]);
          }
        }
      }
    }
    edges.push(edge.mesh(G, galleryMaterial));
  }
  metal.space();
  for (let i = 0; i < 96; i++) {
    const a = -A + i * step,
      b = a + step;
    beam(metal, 0xffbc44, pt(a, 0, H + 0.045), pt(b, 0, H + 0.045), 0.29, 0.12);
    beam(metal, deep, pt(a, 5, 1.8), pt(b, 5, 1.8), 0.28, 0.65);
    if (i % 2 === 0) metal.box(0x183243, pt(a, -0.023, H / 2), [0.045, H, 0.04], [0, -a, 0]);
    const outer = 5 + rows * 1.5;
    beam(metal, deep, pt(a, outer, top + 0.4), pt(b, outer, top + 0.4), 0.5, 1);
    beam(lit, trim, pt(a, outer - 0.29, top + 0.69), pt(b, outer - 0.29, top + 0.69), 0.1, 0.13);
    if (i % 4 === 0) {
      const yaw = -a;
      metal.box(light, pt(a, outer, top + 2.5), [0.095, 5, 0.095], [0, yaw, 0]);
      flags.space(pt(a, outer, top + 5), [0, yaw, 0]);
      flags.plate(
        [0xe64c37, 0x23468a, 0xffc83d, 0xf4eed6][(i / 4) % 4],
        [0, 0, 0],
        [
          [0, 0],
          [2.7, -0.7],
          [0, -1.25],
        ],
        0.04,
      );
    }
  }
  if (id !== 'dome') {
    for (const side of [-1, 1]) {
      for (const edge of [0.31, 0.63]) {
        const a = edge * side,
          ctr = pt(a, 8 + rows * 1.5, 0);
        metal.space(ctr, [0, -a, 0]);
        lit.space(ctr, [0, -a, 0]);
        for (const x of [-1.4, 1.4]) metal.box(deep, [x, top + 9, 0], [0.36, 18, 0.4]);
        for (let k = 0; k < 6; k++)
          metal.box(light, [0, top + 1.5 + 3 * k, 0], [0.18, 4.1, 0.22], [0, 0, (k % 2 ? 1 : -1) * 0.765]);
        metal.box(deep, [0, top + 19, 0], [12.6, 5.4, 0.56]);
        for (let x = 0; x < 10; x++)
          for (let y = 0; y < 4; y++) {
            lit.box(
              id === 'bay' ? 0xffefb8 : 0xe2eff3,
              [1.23 * (x - 4.5), top + 19 + 1.27 * (y - 1.5), 0.32],
              [0.99, 1, 0.29],
            );
          }
      }
    }
    metal.space();
    lit.space();
    if (id === 'bay') {
      // Cable-stayed bridge beyond the quay.
      metal.box(0x555574, [0, 10, -218], [420, 1.8, 4]);
      for (const x of [-68, 68]) {
        for (const d of [-1, 1]) {
          metal.box(0x93453c, [x + d * 3, 24, -218], [3.2, 52, 3]);
          for (let j = 1; j <= 8; j++) {
            beam(lit, 0xf4b271, [x + d * 3, 50 - j * 0.86, -217], [x + d * (j * 8), 10, -217], 0.24);
          }
        }
        metal.box(0xf08e55, [x, 46, -218], [9, 2, 3]);
      }
    }
  } else {
    for (let j = 0; j < 48; j++) {
      const at = (n, h) => [Math.sin((n * Math.PI) / 24) * 101, h, -70 - Math.cos((n * Math.PI) / 24) * 86];
      beam(metal, deep, at(j, 31), at(j + 1, 31), 2.25, 3.1);
      beam(lit, j % 2 ? 0x91efff : 0xffffff, at(j, 29.36), at(j + 0.91, 29.36), 2.1, 0.45);
      beam(lit, j % 6 === 0 ? 0xf86844 : 0x46a7ed, at(j, 32.9), at(j + 1, 32.9), 1.85, 0.49);
      beam(metal, 0x526175, at(j, 31), at(j, 56), 0.17);
    }
  }
  for (const side of [-1, 1]) metal.box(deep, [side * 9, 8, boardZ], [0.76, 16, 0.68]);
  metal.box(light, [0, 20.24, boardZ], [24.5, 0.42, 1.35]);
  metal.mesh(G, new T.MeshStandardMaterial({ roughness: 0.65, metalness: 0.18 }));
  lit.mesh(G, new T.MeshBasicMaterial({ toneMapped: false }));
  flags.mesh(G, new T.MeshLambertMaterial({ side: T.DoubleSide }));
  decals(T, G, id, rad, H);
  const sky = id !== 'dome' && atmosphere(T, G, id === 'bay');
  const board = addScoreboard(T, G, boardZ, v.name);
  return {
    board: board.paint,
    scorePanel: board.panel,
    update(camera) {
      if (sky) sky.position.copy(camera.position);
      // The side grandstands sit wholly outside a narrow home-plate camera.
      const skip = camera.position.z === 5.5 && camera.aspect < 1.53;
      for (const edge of edges) edge.visible = !skip;
    },
  };
}
