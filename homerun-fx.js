// Fixed-size reusable effect pools. No post-processing pass or per-frame geometry allocation.
export function createImpactFX(T, scene, camera, options) {
  const canvas = (size, draw) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    return c;
  };
  const glowCanvas = canvas(64, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.12, '#fff');
      g.addColorStop(0.35, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    }),
    glow = new T.CanvasTexture(glowCanvas);
  const target = document.getElementById('target');
  const cursor = document.getElementById('cursor');
  target.innerHTML = '<i class="targetReference"></i><b class="targetCountdown"></b>';
  const N = 160,
    pos = new Float32Array(N * 3),
    vel = new Float32Array(N * 3),
    col = new Float32Array(N * 3),
    sizes = new Float32Array(N),
    alpha = new Float32Array(N),
    life = new Float32Array(N),
    maxLife = new Float32Array(N);
  let cursorIndex = 0;
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  pg.setAttribute('color', new T.BufferAttribute(col, 3).setUsage(T.DynamicDrawUsage));
  pg.setAttribute('size', new T.BufferAttribute(sizes, 1));
  pg.setAttribute('alpha', new T.BufferAttribute(alpha, 1).setUsage(T.DynamicDrawUsage));
  const pm = new T.ShaderMaterial({
    uniforms: { map: { value: glow } },
    vertexShader: `attribute float size;attribute float alpha;varying vec3 vColor;varying float vAlpha;void main(){vColor=color;vAlpha=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*220./max(1.,-mv.z),1.,48.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D map;varying vec3 vColor;varying float vAlpha;void main(){gl_FragColor=vec4(vColor,texture2D(map,gl_PointCoord).a*vAlpha);}`,
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const points = new T.Points(pg, pm);
  points.frustumCulled = false;
  scene.add(points);
  function particle(p, vx, vy, vz, golden, age, size) {
    const i = cursorIndex++ % N,
      j = i * 3;
    pos[j] = p.x;
    pos[j + 1] = p.y;
    pos[j + 2] = p.z;
    vel[j] = vx;
    vel[j + 1] = vy;
    vel[j + 2] = vz;
    col[j] = golden ? 1 : 0.55;
    col[j + 1] = golden ? 0.42 + Math.random() * 0.4 : 0.85;
    col[j + 2] = golden ? 0.1 : 1;
    life[i] = maxLife[i] = age;
    sizes[i] = size;
    alpha[i] = 1;
    pg.attributes.size.needsUpdate = true;
    pg.attributes.color.needsUpdate = true;
  }
  const shockMaterial = new T.ShaderMaterial({
    uniforms: { age: { value: 1 }, color: { value: new T.Color(0xffdfa0) } },
    vertexShader:
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 vUv;uniform float age;uniform vec3 color;void main(){float r=length(vUv-.5)*2.;float ring=exp(-pow(abs(r-.75)*25.,2.));gl_FragColor=vec4(color,ring*(1.-age));}',
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const shock = new T.Mesh(new T.PlaneGeometry(1, 1), shockMaterial);
  scene.add(shock);
  shock.visible = false;
  let shockAge = 1;
  const slashPositions = new Float32Array(16 * 6),
    slashGeo = new T.BufferGeometry();
  slashGeo.setAttribute('position', new T.BufferAttribute(slashPositions, 3).setUsage(T.DynamicDrawUsage));
  const slashIndices = [];
  for (let i = 0; i < 15; i++) {
    const j = i * 2;
    slashIndices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  }
  slashGeo.setIndex(slashIndices);
  const slashMat = new T.MeshBasicMaterial({
    color: 0x80eaff,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const slash = new T.Mesh(slashGeo, slashMat);
  slash.frustumCulled = false;
  scene.add(slash);
  let slashLife = 0,
    slashCount = 0,
    rarity = 'normal';

  const K = 40,
    history = new Float32Array(K * 3),
    rp = new Float32Array(K * 6),
    uv = new Float32Array(K * 4),
    idx = [];
  for (let i = 0; i < K; i++) {
    uv[i * 4] = 0;
    uv[i * 4 + 1] = i / (K - 1);
    uv[i * 4 + 2] = 1;
    uv[i * 4 + 3] = i / (K - 1);
    if (i < K - 1) {
      let j = i * 2;
      idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
  }
  const rg = new T.BufferGeometry();
  rg.setAttribute('position', new T.BufferAttribute(rp, 3).setUsage(T.DynamicDrawUsage));
  rg.setAttribute('uv', new T.BufferAttribute(uv, 2));
  rg.setIndex(idx);
  const rm = new T.ShaderMaterial({
    uniforms: { color: { value: new T.Color(0x90eaff) }, opacity: { value: 0 } },
    vertexShader:
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 vUv;uniform vec3 color;uniform float opacity;void main(){float edge=pow(max(0.,1.-abs(vUv.x*2.-1.)),1.7);float tail=pow(1.-vUv.y,1.8);gl_FragColor=vec4(mix(color,vec3(1.),edge*.5),edge*tail*opacity);}',
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const ribbon = new T.Mesh(rg, rm);
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  let historyCount = 0,
    goldTrail = false,
    trailFade = 0;
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: 0xffcc59,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }),
  );
  halo.scale.set(0.65, 0.65, 0.65);
  scene.add(halo);
  const right = new T.Vector3(),
    previous = new T.Vector3(),
    sample = new T.Vector3();
  let carry = 0;
  function insert(ball) {
    history.copyWithin(3, 0, (K - 1) * 3);
    history[0] = ball.x;
    history[1] = ball.y;
    history[2] = ball.z;
    historyCount = Math.min(K, historyCount + 1);
    if (goldTrail && !options.gentle)
      particle(ball, Math.random() - 0.5, Math.random(), Math.random() - 0.5, true, 0.4, 0.11);
  }

  function reset() {
    life.fill(0);
    alpha.fill(0);
    historyCount = 0;
    trailFade = 0;
    rm.uniforms.opacity.value = 0;
    halo.material.opacity = 0;
    shock.visible = false;
    slashLife = 0;
    slashCount = 0;
    slashMat.opacity = 0;
    carry = 0;
    points.visible = slash.visible = ribbon.visible = halo.visible = false;
  }
  reset();
  return {
    layers: { points, shock, halo, ribbon },
    reset,
    swing(strong) {
      slashLife = 0.18;
      slash.visible = !options.gentle;
      slashCount = 0;
      slashMat.color.setHex(strong ? 0xff364e : 0x67eaff);
      slashMat.opacity = 0.65;
    },
    rarity(value) {
      rarity = value;
      goldTrail = value === 'gold';
      rm.uniforms.color.value.setHex(
        value === 'diamond' ? 0x7cfaff : value === 'silver' ? 0xd6e3ff : value === 'gold' ? 0xffb32f : 0x90eaff,
      );
    },
    batTrail(grip, tip, active) {
      if (!active || slashLife <= 0) return;
      slashPositions.copyWithin(6, 0, 15 * 6);
      grip.toArray(slashPositions, 0);
      tip.toArray(slashPositions, 3);
      slashCount = Math.min(16, slashCount + 1);
      slashGeo.attributes.position.needsUpdate = true;
      slashGeo.setDrawRange(0, Math.max(0, slashCount - 1) * 6);
    },
    hit(p, sweet, just, golden) {
      goldTrail = golden || rarity === 'gold';
      historyCount = 0;
      trailFade = 1;
      shock.position.copy(p);
      shock.quaternion.copy(camera.quaternion);
      shock.visible = !options.gentle;
      shockAge = 0;
      shockMaterial.uniforms.color.value.setHex(golden ? 0xffca64 : 0xb8f7ff);
      for (let i = 0; i < (options.gentle ? 5 : 28); i++) {
        let a = Math.random() * Math.PI * 2,
          z = Math.random() * 2 - 1,
          v = 2 + Math.random() * 5;
        particle(
          p,
          Math.cos(a) * v,
          Math.sin(a) * v + 1,
          z * v,
          golden,
          0.4 + Math.random() * 0.45,
          0.11 + Math.random() * 0.09,
        );
      }
      if (sweet && just) shockMaterial.uniforms.color.value.setHex(0xffd235);
      rm.uniforms.color.value.setHex(
        golden || rarity === 'gold'
          ? 0xffa62e
          : rarity === 'diamond'
            ? 0x78faff
            : rarity === 'silver'
              ? 0xd6e8ff
              : 0x8de9ff,
      );
    },
    celebrate(p) {
      for (let i = 0; i < (options.gentle ? 12 : 90); i++) {
        const a = (i / 90) * Math.PI * 2,
          v = 5 + Math.random() * 12;
        particle(
          p,
          Math.cos(a) * v,
          8 + Math.random() * 15,
          Math.sin(a) * v,
          true,
          1 + Math.random(),
          0.4 + Math.random() * 0.4,
        );
      }
    },
    update(dt, ball, active, strong, visualDt = dt) {
      cursor.classList.toggle('strongSwing', strong);
      if (slashLife > 0) {
        slashLife -= dt;
        if (slashLife <= 0) slash.visible = false;
        slashMat.opacity = Math.max(0, slashLife / 0.18) * 0.65;
      }
      if (shockAge < 1) {
        shockAge += visualDt / 0.4;
        shockMaterial.uniforms.age.value = Math.min(1, shockAge);
        shock.scale.setScalar(0.2 + shockAge * 3);
        shock.quaternion.copy(camera.quaternion);
        if (shockAge >= 1) shock.visible = false;
      }
      let any = false;
      for (let i = 0; i < N; i++) {
        if (life[i] > 0) {
          any = true;
          life[i] -= visualDt;
          const j = i * 3;
          vel[j + 1] -= 9.81 * visualDt;
          pos[j] += vel[j] * visualDt;
          pos[j + 1] += vel[j + 1] * visualDt;
          pos[j + 2] += vel[j + 2] * visualDt;
          alpha[i] = Math.max(0, life[i] / maxLife[i]);
        } else alpha[i] = 0;
      }
      if (any) {
        pg.attributes.position.needsUpdate = pg.attributes.alpha.needsUpdate = true;
      }
      points.visible = any;
      if (active) {
        // Fixed sample interval makes the visible ribbon the same length on 30/60/120 Hz screens.
        if (historyCount === 0) {
          insert(ball);
          carry = 0;
        } else if (dt > 0) {
          const step = 1 / 90;
          let tick = step - carry;
          for (; tick <= dt; tick += step) insert(sample.lerpVectors(previous, ball, tick / dt));
          carry = Math.max(0, dt + step - tick);
        }
        previous.copy(ball);
        trailFade = 1;
        halo.visible = true;
        halo.position.copy(ball);
        halo.material.opacity = goldTrail ? 0.8 : 0.2;
        halo.material.color.setHex(goldTrail ? 0xffc05e : 0xaaf5ff);
      } else {
        trailFade = Math.max(0, trailFade - dt * 2.5);
        halo.material.opacity = 0;
        halo.visible = false;
      }
      ribbon.visible = historyCount > 1 && trailFade > 0;
      if (!ribbon.visible) return;
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      for (let i = 0; i < historyCount; i++) {
        const j = Math.min(i, Math.max(0, historyCount - 1)) * 3,
          width = (1 - i / K) * (0.12 + (goldTrail ? 0.1 : 0));
        for (let side = 0; side < 2; side++) {
          const k = i * 6 + side * 3,
            s = side ? 1 : -1;
          rp[k] = history[j] + right.x * width * s;
          rp[k + 1] = history[j + 1] + right.y * width * s;
          rp[k + 2] = history[j + 2] + right.z * width * s;
        }
      }
      rg.attributes.position.needsUpdate = true;
      rg.setDrawRange(0, Math.max(0, historyCount - 1) * 6);
      rm.uniforms.opacity.value = trailFade;
    },
    target(delta, size) {
      target.classList.toggle('justRing', Math.abs(delta) <= 0.045);
      target.style.setProperty('--target-size', size + 'px');
    },
  };
}
