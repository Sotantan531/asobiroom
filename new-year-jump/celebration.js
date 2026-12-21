// Reusable takeoff rings, a burst of metallic paper, and outdoor shells.
// Every trajectory is evaluated from elapsed time, including after frame skips.
export function celebration(T, scene) {
  const group = new T.Group();
  scene.add(group);
  const ring = (inner, outer, color) => {
    const mesh = new T.Mesh(
      new T.RingGeometry(inner, outer, 80),
      new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.rotation.x = -Math.PI * 0.5;
    group.add(mesh);
    return mesh;
  };
  const first = ring(0.97, 1, 0xffefb8),
    second = ring(0.936, 1, 0xffbb42);
  const spot = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { density: { value: 0.64 } },
      vertexShader: `varying vec2 gradient;
    void main(){gradient=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 gradient; uniform float density;
    void main(){gl_FragColor=vec4(.087,.046,.12,density*(1.-smoothstep(.1,1.,length(gradient))));}`,
    }),
  );
  spot.rotation.x = -Math.PI / 2;
  scene.add(spot);
  const ticker = new T.Object3D(),
    tint = new T.Color();
  const foil = new T.InstancedMesh(
    new T.PlaneGeometry(0.056, 0.109),
    new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
    116,
  );
  foil.frustumCulled = false;
  foil.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const motes = Array.from({ length: foil.count }, (_, k) => {
    foil.setColorAt(k, tint.set([0xffca42, 0xfffce2, 0xff6950, 0xffd989, 0x88e5ec, 0xff9234][k % 6]));
    const a = Math.random() * Math.PI * 2;
    return {
      a,
      delay: Math.random() * 0.14,
      speed: 0.74 + 1.78 * Math.random(),
      vy: 3.2 + Math.random() * 3.4,
      phase: Math.random() * 9,
    };
  });
  group.add(foil);
  const count = 42 * 7;
  const g = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const colors = new T.BufferAttribute(new Float32Array(count * 3), 3);
  points.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', points);
  g.setAttribute('color', colors);
  const fireworks = new T.Points(
    g,
    new T.PointsMaterial({
      size: 0.116,
      vertexColors: true,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  );
  fireworks.frustumCulled = false;
  group.add(fireworks);
  const shots = Array.from({ length: count }, (_, index) => {
    const i = Math.floor(index / 42);
    tint.setHSL(i / 7, 0.86, 0.68);
    colors.setXYZ(index, tint.r, tint.g, tint.b);
    const angle = index * 2.39996;
    const y = ((index % 42) + 0.5) / 21 - 1,
      r = Math.sqrt(1 - y * y);
    return {
      x: (i % 2 ? 1 : -1) * (1 + i * 0.75),
      y: 3 + (i % 3) * 1.25,
      z: -6 - i * 0.81,
      vx: r * 3.1 * Math.cos(angle),
      vy: y * 3.1,
      vz: r * 3.1 * Math.sin(angle),
      delay: 0.06 + i * 0.12,
    };
  });
  function clear() {
    group.visible = false;
    foil.visible = fireworks.visible = first.visible = second.visible = false;
  }
  clear();
  function shadow(floor, h) {
    spot.position.set(0, floor + 0.008, 0.036);
    spot.scale.set(0.92 + h * 0.49, 0.61 + h * 0.37, 1);
    spot.material.uniforms.density.value = 0.5 - h * 0.73;
  }
  function jump(t, ground, success) {
    group.visible = true;
    for (const [i, r] of [first, second].entries()) {
      const p = (t - i * 0.051) / (success ? 0.63 : 0.355);
      r.visible = p >= 0 && p < 1;
      if (!r.visible) continue;
      r.position.y = ground + 0.012 + i * 0.004;
      r.material.opacity = Math.sin(Math.PI * Math.pow(p, 0.53)) * 0.88;
      r.scale.setScalar(0.24 + (success ? 1.51 : 0.62) * (1 - (1 - p) ** 2));
    }
  }
  function burst(t, ground, stage, close) {
    jump(t, ground, true);
    foil.visible = t < 1.67;
    foil.count = close ? motes.length : 75;
    if (foil.visible) {
      for (let k = 0; k < foil.count; k++) {
        const m = motes[k],
          age = Math.max(0, t - m.delay),
          radius = 0.37 + age * m.speed;
        const height = 0.43 + m.vy * age - 3.21 * age * age;
        const size = t <= m.delay || height < 0 ? 0 : Math.max(0, Math.min(1, (1.66 - t) * 3.2));
        const a = m.a + 0.29 * Math.sin(age * 2);
        ticker.position.set(radius * Math.cos(a), height, Math.sin(a) * radius * 0.64);
        ticker.rotation.set(m.phase + age * 5, a + age * 9, m.phase - age * 4);
        ticker.scale.setScalar(size);
        ticker.updateMatrix();
        foil.setMatrixAt(k, ticker.matrix);
      }
      foil.instanceMatrix.needsUpdate = true;
    }
    fireworks.visible = [1, 3, 5, 6, 9].includes(stage);
    if (fireworks.visible) {
      for (let k = 0; k < count; k++) {
        const { x, y, z, vx, vy, vz, delay } = shots[k],
          age = t - delay;
        if (age < 0) points.setXYZ(k, 0, -10, 0);
        else points.setXYZ(k, x + vx * age, y + vy * age - 0.8 * age * age, z + vz * age);
      }
      points.needsUpdate = true;
      fireworks.material.opacity = Math.min(1, Math.max(0, (1.65 - t) * 2.3));
    }
  }
  return { clear, jump, burst, shadow, spot, group };
}
