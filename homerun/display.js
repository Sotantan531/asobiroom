// Same Three scene, camera, batter pose and ball path in both renderers.
// A missing or lost WebGL context must never consume a pitch.
export function display(T, scene, camera, onLost, onRestore) {
  const field = document.getElementById('field');
  const projection = document.getElementById('projection');
  let gl = null,
    lost = false,
    software,
    width = 1,
    height = 1,
    ratio = 1;
  try {
    const context = field.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (context) {
      gl = new T.WebGLRenderer({ canvas: field, context, antialias: true });
      gl.outputColorSpace = T.SRGBColorSpace;
      gl.toneMapping = T.ACESFilmicToneMapping;
      gl.toneMappingExposure = 1.13;
    }
  } catch {
    gl = null;
  }
  function select() {
    projection.hidden = !!gl && !lost;
    document.getElementById('engine').hidden = projection.hidden;
    if (!projection.hidden && !software) software = illustrate(T, projection, camera);
    resize(width, height, ratio);
  }
  function resize(w, h, dpr) {
    width = w;
    height = h;
    ratio = dpr;
    if (gl && !lost) {
      if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio);
      gl.setSize(w, h, false);
    } else software.resize(w, h, dpr);
  }
  field.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    select();
    onLost();
  });
  field.addEventListener('webglcontextrestored', () => {
    lost = false;
    select();
    onRestore();
  });
  select();
  return {
    get software() {
      return !gl || lost;
    },
    get info() {
      return gl?.info;
    },
    get capabilities() {
      return gl?.capabilities;
    },
    getPixelRatio() {
      return ratio;
    },
    resize,
    render(park, club, state, rarity) {
      if (gl && !lost) gl.render(scene, camera);
      else software.draw(park, club, state, rarity);
    },
    close() {
      gl?.dispose();
    },
  };
}

function illustrate(T, element, camera) {
  const c = element.getContext('2d', { alpha: false });
  let w = 1,
    h = 1,
    scale = 1;
  const scratch = new T.Vector3(),
    v = new T.Vector3();
  const navy = '#112448',
    red = '#e54427',
    cream = '#fff4d9',
    amber = '#ffc332';
  function resize(width, height, dpr) {
    w = width;
    h = height;
    scale = Math.min(dpr, 1.5);
    element.width = Math.round(w * scale);
    element.height = Math.round(h * scale);
    c.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function project(x, y, z) {
    v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const depth = -v.z;
    if (depth <= 0.02) return null;
    v.applyMatrix4(camera.projectionMatrix);
    return {
      x: (v.x + 1) * w * 0.5,
      y: (1 - v.y) * h * 0.5,
      s: (h * 0.5 * camera.projectionMatrix.elements[5]) / depth,
    };
  }
  function point(p) {
    return project(p.x, p.y, p.z);
  }
  function path(fill, points) {
    if (!points.length || points.some((p) => !p)) return;
    c.beginPath();
    for (const p of points) c.lineTo(p.x, p.y);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  function line(col, a, b, weight) {
    if (!a || !b) return;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.strokeStyle = col;
    c.lineWidth = Math.max(0.7, weight);
    c.stroke();
  }
  function dot(col, p, r, ry = r) {
    if (!p) return;
    c.beginPath();
    c.ellipse(p.x, p.y, Math.max(0.6, r), Math.max(0.6, ry), 0, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function parkView(park, menu) {
    const bay = park.id === 'bay',
      dome = park.id === 'dome';
    const sky = c.createLinearGradient(0, 0, 0, h * 0.5);
    sky.addColorStop(0, dome ? '#243354' : bay ? '#605eaa' : '#1676bf');
    sky.addColorStop(1, dome ? '#a4bbc9' : bay ? '#ffbd70' : '#b3e6ff');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    dot('#fffadb', { x: w * 0.75, y: 0.2 * h }, h * 0.064);
    const center = project(0, 0, -130),
      base = Math.min(h * 0.79, Math.max(0.25 * h, center?.y || 0.38 * h));
    c.fillStyle = '#32754a';
    c.fillRect(0, base, w, h);
    c.fillStyle = '#294057';
    c.fillRect(0, base - h * 0.115, w, h * 0.115);
    const seats = Math.max(3, Math.floor(w / 128));
    const tones = ['#f36840', '#38819b', '#edcd82', cream, '#5294d5'];
    for (let j = 0; j < 7; j++)
      for (let x = 0; x < w; x += seats) {
        c.fillStyle = tones[(Math.floor(x / seats) * 7 + j * 3) % 5];
        c.fillRect(x, base - h * 0.11 + j * 0.011 * h, seats * 0.68, seats * 0.68);
      }
    c.fillStyle = park.id === 'dome' ? '#142850' : '#104436';
    c.fillRect(0, base - 0.035 * h, w, 0.035 * h);
    c.fillStyle = amber;
    c.fillRect(0, base - 0.035 * h, w, 2);
    for (let i = 0; i < 8; i++) {
      const x = (w * (i + 0.5)) / 8;
      c.fillStyle = navy;
      c.fillRect(x, base - h * 0.182, 2, h * 0.071);
      c.fillRect(x - 1.8 * seats, base - h * 0.182, seats * 3.6, seats * 1.9);
      c.fillStyle = cream;
      c.fillRect(x - 1.5 * seats, base - h * 0.182 + 1, seats * 2.99, seats * 1.39);
    }
    c.fillStyle = navy;
    c.fillRect(w * 0.395, base - h * 0.169, w * 0.21, h * 0.081);
    c.fillStyle = cream;
    c.textAlign = 'center';
    c.font = 'italic bold ' + Math.max(11, Math.min(w * 0.024, h * 0.033)) + 'px sans-serif';
    c.fillText('HOME RUN', w * 0.5, base - 0.115 * h, w * 0.19);
    if (menu) return;
    for (let i = 0; i < 15; i++) {
      const a = project(0, 0, -(10 * i + 2)),
        b = project(0, 0, -(10 * i + 12));
      if (!a || !b) continue;
      c.fillStyle = i % 2 ? '#3a8a54' : '#3d9258';
      c.fillRect(0, b.y, w, a.y - b.y + 0.5);
    }
    const home = project(0, 0.037, 0);
    path('#b86c48', [project(-24, 0.01, -24), project(0, 0.01, -43), project(24, 0.01, -24), project(0, 0.01, 3)]);
    path('#377945', [
      project(-17.4, 0.02, -19.4),
      project(0, 0.02, -36.8),
      project(17.4, 0.02, -19.4),
      project(0, 0.02, -2),
    ]);
    for (const s of [-1, 1]) {
      line(cream, home, project(s * 70, 0.04, -70), Math.max(1, h * 0.004));
      for (const z of [-0.915, 0.915])
        line(cream, project(s * 0.37, 0.03, z), project(s * 1.59, 0.03, z), h * 0.003);
      for (const x of [0.37, 1.59])
        line(cream, project(s * x, 0.03, -0.915), project(s * x, 0.03, 0.915), h * 0.004);
    }
    dot(cream, home, h * 0.043, h * 0.018);
    const m = project(0, 0.21, -18.44);
    if (m) dot('#c88157', m, 2.8 * m.s, 0.4 * m.s);
  }
  function world(object, x = 0, y = 0, z = 0) {
    scratch.set(x, y, z).applyMatrix4(object.matrixWorld);
    return point(scratch);
  }
  function athlete(team, g, rig, hitter, menu) {
    if (!g.visible || !g.parent?.visible) return;
    const center = world(g, 0, 0.77, 0);
    if (!center || center.x < -w || center.x > 2 * w || center.y < -h || center.y > 2 * h) return;
    const s = center.s,
      shirt = hitter ? '#174d99' : cream;
    const neck = world(g, 0, 1.32, 0),
      head = world(g.userData.head, 0, 0.16, 0);
    if (!neck || !head) return;
    for (const leg of rig.legs) {
      const knee = world(leg.knee),
        shoe = world(leg.shoe, 0, 0.075, 0);
      line('#d6deec', center, knee, s * 0.209);
      line(navy, knee, shoe, s * 0.13);
      line('#dce3eb', knee, world(leg.lower), s * 0.158);
      dot(hitter ? red : navy, shoe, s * 0.133, s * 0.07);
    }
    line(shirt, center, neck, s * 0.381);
    line(navy, center, world(g, 0, 0.79, 0), s * 0.36);
    if (!menu && hitter) {
      c.fillStyle = cream;
      c.font = 'bold ' + s * 0.15 + 'px sans-serif';
      c.fillText('18', center.x, center.y - s * 0.24);
    }
    for (const arm of rig.limbs) {
      const elbow = world(arm.elbow),
        hand = world(arm.hand);
      line(shirt, neck, elbow, s * 0.168);
      line(hitter ? navy : '#d89569', elbow, hand, s * 0.111);
      dot(cream, hand, s * 0.067);
    }
    dot('#df996c', head, s * 0.115, s * 0.15);
    dot(navy, { x: head.x, y: head.y - s * 0.057 }, s * 0.139, s * 0.114);
    if (menu) {
      dot(red, { x: head.x - s * 0.033, y: head.y - s * 0.023 }, s * 0.165, s * 0.023);
      for (const side of [-1, 1])
        dot('#241c1d', { x: head.x + s * (side * 0.044 - 0.02), y: head.y + s * 0.035 }, s * 0.012, s * 0.019);
      line(
        '#713d2b',
        { x: head.x - s * 0.032, y: head.y + s * 0.084 },
        { x: head.x + s * 0.017, y: head.y + s * 0.083 },
        0.006 * s,
      );
    }
    if (hitter) {
      const p = world(team.bat, 0, -0.12),
        q = world(team.bat, 0, 0.84);
      line('#ca8347', p, q, s * 0.046);
      line('#e9b76a', world(team.bat, 0, 0.35), q, s * 0.091);
      line(navy, world(team.bat, 0, 0.45), world(team.bat, 0, 0.48), s * 0.096);
    }
  }
  function draw(park, team, state, rarity) {
    const menu = state === 'menu';
    c.lineCap = 'round';
    camera.updateMatrixWorld();
    team.pitcher.updateMatrixWorld(true);
    team.pitcherRig.group.updateMatrixWorld(true);
    parkView(park, menu);
    for (const g of team.fielders) {
      const p = point(g.position),
        head = project(g.position.x, g.position.y + 1.55, g.position.z);
      if (!p || !head || p.x < 0 || p.x > w) continue;
      line(cream, p, head, p.s * 0.32);
      dot(navy, head, p.s * 0.16);
    }
    athlete(team, team.pitcher, team.pitcherRig, false, menu);
    athlete(team, team.batter, team.hitterRig, true, menu);
    if (team.landingMarker.visible) {
      const target = point(team.landingMarker.position);
      if (target) dot('#ffcc4444', target, target.s, target.s * 0.49);
    }
    if (team.ball.visible) {
      const p = point(team.ball.position);
      if (!p) return;
      const size = Math.max(3, p.s * 0.075);
      dot(navy, p, size + 1);
      dot(
        rarity === 'gold' ? amber : rarity === 'silver' ? '#b8d3f8' : rarity === 'diamond' ? '#5affff' : cream,
        p,
        size,
      );
      c.beginPath();
      c.arc(p.x - size, p.y, size, -0.86, 0.86);
      c.lineWidth = Math.max(1, size * 0.09);
      c.strokeStyle = red;
      c.stroke();
    }
  }
  return { draw, resize };
}
