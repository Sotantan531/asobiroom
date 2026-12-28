import { meshTools } from '../asobi-mesh.js?v=stadium1228a';

// Cut each garment along horizontal profiles [height, width, depth, x, z].
// The same profiles also anchor piping, button plackets, soles and decals.
import {fieldKit} from './diamond/athlete.js?v=stadium1228a';
import {dressFace} from './diamond/flood.js?v=stadium1228a';
export function uniformKit(T) {
  const Batch = meshTools(T);
  const cloth = new T.MeshStandardMaterial({ roughness: 0.87, vertexColors: true });
  const gloss = new T.MeshStandardMaterial({ roughness: 0.28, metalness: 0.17, vertexColors: true });
  const skin = 0xc88762,
    lips = 0x984435,
    hair = 0x40221f,
    crease = 0x161728;
  const navy = 0x112750,
    blue = 0x11448e,
    red = 0xed4026,
    gold = 0xffb821,
    cream = 0xfff1d7,
    grey = 0xd5dce8;
  const round = new T.SphereGeometry(1, 10, 7);
  const elbow = new T.SphereGeometry(1, 12, 8);
  function shape(rings, segments = 20, tailored=false) {
    const p = [],
      u = [],
      ix = [];
    for (let j = 0; j < rings.length; j++) {
      const [y, rx, rz, cx = 0, cz = 0] = rings[j];
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const fold=tailored&&y>.06&&y<.48?
          (.0054*Math.sin(7*a+11*y)+.0037*Math.sin(12*a-24*y))*Math.sin((y-.06)*Math.PI/.42):0;
        p.push(cx+Math.cos(a)*(rx+fold),y,cz+Math.sin(a)*(rz+fold));
        u.push(i / segments, j / (rings.length - 1));
        if (j < rings.length - 1) {
          const k = j * segments + i,
            n = j * segments + ((i + 1) % segments);
          ix.push(k, k + segments, n, k + segments, n + segments, n);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }
  function face(g, hitter) {
    const head = new Batch(),
      shell = new Batch(),
      brow = 0x321c1b;
    head.add(
      shape(
        [
          [-.049,.076,.073],
          [-0.004, 0.08, 0.081],
          [0.062, 0.071, 0.073],
          [0.095, 0.071, 0.069],
          [0.11, 0.063, 0.065],
        ],
        16,
      ),
      skin,
    );
    head.add(
      shape(
        [
          [0.051, 0.001, 0.001, 0, 0.066],
          [0.062, 0.06, 0.065, 0, 0.047],
          [0.094, 0.095, 0.1, 0, 0.02],
          [0.13, 0.11, 0.113, 0, 0.009],
          [0.18, 0.115, 0.121],
          [0.237, 0.112, 0.119, 0, -0.009],
          [0.274, 0.08, 0.091, 0, -0.007],
          [0.296, 0.001, 0.001],
        ],
        24,
      ),
      skin,
    );
    head.add(round, hair, [0, 0.161, -0.049], [0, 0, 0], [0.114, 0.112, 0.092]);
    for (const s of [-1, 1]) {
      head.add(round, skin, [0.111 * s, 0.144, 0.002], [0, 0, 0], [0.024, 0.036, 0.019]);
      head.add(round, lips, [0.118 * s, 0.143, 0.013], [0, 0, 0], [0.008, 0.02, 0.008]);
      head.add(round, crease, [s * 0.044, 0.165, 0.114], [0, 0.27 * s, 0], [0.013, 0.014, 0.006]);
      head.add(round, cream, [s * 0.042, 0.17, 0.12], [0, 0.27 * s, 0], [0.003, 0.003, 0.002]);
      head.tube(
        brow,
        [
          [s * 0.026, 0.186, 0.12],
          [s * 0.05, 0.19, 0.11],
          [s * 0.073, 0.19, 0.094],
        ],
        0.0055,
        5,
        4,
      );
      head.tube(
        crease,
        [
          [s * 0.038, 0.141, 0.117],
          [s * 0.057, 0.14, 0.109],
          [s * 0.079, 0.136, 0.091],
        ],
        0.006,
        5,
        4,
      );
    }
    head.add(
      shape(
        [
          [0.116, 0.002, 0.002, 0, 0.119],
          [0.121, 0.02, 0.014, 0, 0.12],
          [0.13, 0.017, 0.024, 0, 0.12],
          [0.162, 0.009, 0.014, 0, 0.117],
          [0.173, 0.002, 0.002, 0, 0.11],
        ],
        10,
      ),
      skin,
    );
    head.tube(
      lips,
      [
        [-0.029, 0.096, 0.114],
        [0, 0.094, 0.122],
        [0.029, 0.096, 0.114],
      ],
      0.0032,
      5,
      6,
    );
    dressFace(head,round);
    head.mesh(g, cloth);
    const crown = hitter ? blue : navy;
    for(const s of [-1,1]){
      shell.tube(hitter?0x2c60a1:0x223863,[[s*.081,.195,-.122],[s*.081,.253,-.113],[s*.042,.303,-.088],[0,.328,-.019]],.0028,5,11);
      for(const a of [.42,1.01]){
        shell.add(round,0x091931,[s*.126*Math.cos(a),.242,-.014-.137*Math.sin(a)],[0,0,0],[.008,.006,.008]);
      }
    }
    shell.add(
      shape(
        [
          [0.191, 0.123, 0.131, 0, -0.009],
          [0.2, 0.131, 0.141, 0, -0.012],
          [0.239, 0.128, 0.137, 0, -0.014],
          [0.277, 0.114, 0.129, 0, -0.014],
          [0.31, 0.075, 0.099, 0, -0.018],
          [0.325, 0.034, 0.04, 0, -0.02],
          [0.327, 0.001, 0.001, 0, -0.02],
        ],
        24,
      ),
      crown,
    );
    // Bowed visor and rolled contrasting edge
    const brim = new T.Shape();
    brim.moveTo(-0.115, 0.05);
    brim.quadraticCurveTo(-0.132, 0.158, -0.087, 0.209);
    brim.quadraticCurveTo(0, 0.25, 0.087, 0.209);
    brim.quadraticCurveTo(0.132, 0.158, 0.115, 0.05);
    brim.quadraticCurveTo(0, 0.105, -0.115, 0.05);
    shell.plate(hitter ? red : blue, [0, 0.224, 0], brim, 0.012, 0.003, [Math.PI / 2 + 0.045, 0, 0]);
    shell.tube(
      gold,
      [
        [-.117,.211,.159],[-.108,.210,.183],[-.090,.209,.211],
        [-.045,.208,.227],[0,.208,.232],[.045,.208,.227],
        [.090,.209,.211],[.108,.210,.183],[.117,.211,.159],
      ],
      0.0035,
      5,
      14,
    );
    shell.add(round, hitter ? red : cream, [0, 0.328, -0.02], [0, 0, 0], [0.019, 0.009, 0.019]);
    for (const s of [-1, 1]) {
      shell.tube(
        hitter ? 0x2559a1 : blue,
        [
          [0, 0.327, -0.02],
          [0.072 * s, 0.306, 0.037],
          [0.097 * s, 0.256, 0.071],
          [0.1 * s, 0.213, 0.074],
        ],
        0.0028,
        5,
        7,
      );
      if (!hitter) continue;
      shell.add(round, crown, [0.114 * s, 0.163, -0.004], [0, 0, 0], [0.032, 0.087, 0.083]);
      shell.add(new T.TorusGeometry(0.024, 0.005, 5, 12), navy, [0.146 * s, 0.152, 0.004], [0, Math.PI / 2, 0]);
      shell.add(round, crease, [0.146 * s, 0.152, 0.004], [0, 0, 0], [0.002, 0.02, 0.02]);
      for (let j = 0; j < 3; j++)
        shell.add(round, navy, [0.118 * s, 0.247, -0.04 + 0.026 * j], [0, 0, 0], [0.012, 0.005, 0.008]);
    }
    // Embossed A badge
    shell.tube(
      cream,
      [
        [-0.028, 0.232, 0.128],
        [0, 0.291, 0.115],
        [0.028, 0.232, 0.128],
      ],
      0.0068,
      6,
      6,
    );
    shell.box(cream, [0, 0.25, 0.124], [0.036, 0.009, 0.012]);
    shell.mesh(g, gloss);
  }
  const trunk = [
    [-0.077, 0.003, 0.003],
    [-0.037, 0.159, 0.125],
    [0.033, 0.185, 0.133],
    [0.119, 0.193, 0.139],
    [0.157, 0.202, 0.15],
    [0.175, 0.192, 0.143],
    [0.208, 0.199, 0.138],
    [0.32, 0.211, 0.145],
    [0.434, 0.244, 0.16],
    [0.55, 0.254, 0.14],
    [0.598, 0.224, 0.114],
    [0.641, 0.13, 0.109],
    [0.665, 0.09, 0.088],
    [0.668, 0.003, 0.003],
  ];
  function shirt(g, hitter) {
    const b = new Batch(),
      top = hitter ? blue : cream,
      mid = hitter ? cream : navy;
    b.add(shape(trunk, 40, true), top);
    for(const s of [-1,1]){
      b.tube(hitter?0x0e3776:0xd7d0be,[[s*.182,.134,.064],[s*.156,.158,.093],[s*.1,.173,.123]],.004,5,7);
      b.tube(mid,[[s*.085,.643,-.087],[s*.149,.601,-.091],[s*.219,.548,-.075]],.005,5,6);
      b.tube(hitter?gold:red,[[s*.087,.633,-.091],[s*.154,.591,-.092],[s*.22,.538,-.076]],.003,5,6);
    }
    // Double piping and the folded inner collar.
    for(const side of [-1,1]) {
      b.tube(hitter?0x39669b:0xd4d1c4,
        [[side*.208,.227,.016],[side*.218,.343,.024],[side*.24,.442,.032],[side*.22,.545,.073]],
        .004,5,8);
      b.tube(hitter?0xe7a745:0xb34433,
        [[side*.092,.649,-.035],[side*.101,.645,.046],[side*.084,.631,.084],[side*.045,.594,.119]],
        .0047,5,8);
    }
    b.add(
      shape([
        [0.624,0.162,0.113],
        [0.634,0.149,0.115],
        [0.645,0.128,0.111],
        [0.665,0.095,0.093],
        [0.669,0.083,0.082],
      ],24),
      navy,
    );
    for (const s of [-1, 1]) {
      const seam = trunk.slice(2, -3).map(([y, rx, rz]) => [s * rx * 0.941, y, rz * 0.34]);
      b.tube(hitter ? gold : red, seam, 0.006, 5, 14);
      b.tube(
        mid,
        [
          [s * 0.09, 0.638, 0.077],
          [s * 0.069, 0.61, 0.105],
          [s * 0.033, 0.578, 0.13],
          [s * 0.004, 0.54, 0.145],
        ],
        0.008,
        5,
        8,
      );
      const shoulder = trunk.slice(2, -2).map(([y, rx, rz]) => [s * rx * 0.72, y, -rz * 0.696]);
      b.tube(hitter ? 0x2c66a7 : grey, shoulder, 0.005, 4, 15);
    }
    const placket = trunk.slice(2, 10).map(([y, , rz]) => [0.005, y, rz + 0.001]);
    b.tube(mid, placket, 0.005, 6, 15);
    for (const [x, y, z] of placket.slice(2).filter((_, i) => i % 2 === 1))
      b.add(round, mid, [x, y, z + 0.001], [0, 0, 0], [0.009, 0.009, 0.006]);
    b.add(
      shape([
        [-0.012, 0.158, 0.125],
        [0.008, 0.183, 0.137],
        [0.043, 0.193, 0.14],
        [0.063, 0.192, 0.14],
      ]),
      navy,
    );
    b.box(gold, [0, 0.036, 0.143], [0.067, 0.038, 0.012]);
    b.add(
      shape([
        [-0.084, 0.005, 0.005],
        [-0.059, 0.143, 0.117],
        [-0.021, 0.183, 0.131],
        [0.018, 0.183, 0.131],
      ]),
      grey,
    );
    // Chest crest stitched into the fabric.
    b.tube(
      mid,
      [
        [0.072, 0.411, 0.155],
        [0.113, 0.512, 0.139],
        [0.155, 0.408, 0.125],
      ],
      0.01,
      5,
      7,
    );
    b.tube(
      gold,
      [
        [0.082, 0.438, 0.154],
        [0.108, 0.441, 0.15],
        [0.138, 0.444, 0.136],
      ],
      0.006,
      5,
      5,
    );
    b.mesh(g, cloth);
    const digits = document.createElement('canvas');
    digits.width = digits.height = 256;
    const c = digits.getContext('2d');
    c.scale(2,2);
    c.font = '900 18px sans-serif';
    c.textAlign='center';c.fillStyle=hitter?'#fff9e8':'#162b48';
    c.fillText(hitter?'ASOBI':'PARK',64,20);
    c.font = '900 85px sans-serif';
    c.textAlign = 'center';
    c.strokeStyle = hitter ? '#0c1f42' : '#ddd';
    c.fillStyle = hitter ? '#fff3dc' : '#132c51';
    c.lineWidth = 7;
    c.strokeText(hitter?'18':'11',64,104);
    c.fillText(hitter?'18':'11',64,104);
    const map = new T.CanvasTexture(digits);
    map.colorSpace = T.SRGBColorSpace;
    const patch = new T.Mesh(
      new T.PlaneGeometry(0.231, 0.248),
      new T.MeshBasicMaterial({ map, alphaTest: 0.27, toneMapped: false }),
    );
    patch.rotation.y = Math.PI;
    patch.position.set(0, 0.399, -0.162);
    g.add(patch);
  }
  // Local Y is the long axis. The IK solver scales only the distance
  // between the two joints, keeping the thickness of cuffs and pads.
  function limbs(hitter) {
    const sleeve = new Batch(),
      fore = new Batch(),
      shin = new Batch(),
      thigh = new Batch(),
      shoe = new Batch();
    const stripe = hitter ? gold : red;
    sleeve.add(
      shape(
        [
          [-0.56, 0.05, 0.05],
          [-0.5, 0.065, 0.065],
          [-0.32, 0.077, 0.077],
          [-.181,.086,.089],
          [-.131,.081,.085],
          [-.084,.085,.087],
          [.036,.088,.091],
          [.132,.099,.097],
          [.188,.097,.096],
          [0.27, 0.103, 0.105],
          [0.5, 0.104, 0.107],
          [0.65, 0.085, 0.084],
          [0.76, 0.018, 0.017],
        ],
        14,
      ),
      hitter ? blue : cream,
    );
    sleeve.add(shape([[-.053,.079,.079],[.053,.0867,.0888]],14), stripe, [0, -0.275, 0]);
    sleeve.add(shape([[-.018,.0727,.0727],[.018,.0753,.0753]],14), navy, [0, -0.392, 0]);
    fore.add(
      shape(
        [
          [-0.56, 0.032, 0.032],
          [-0.44, 0.043, 0.043],
          [-0.1, 0.057, 0.057],
          [0.18, 0.069, 0.069],
          [0.4, 0.063, 0.063],
          [0.52, 0.046, 0.046],
        ],
        14,
      ),
      hitter ? navy : skin,
    );
    fore.add(shape([[-.08,.042,.042],[-.052,.046,.046],[.08,.052,.052]],14), stripe, [0, -0.39, 0]);
    thigh.add(
      shape(
        [
          [-0.54, 0.08, 0.078],
          [-.469,.085,.079],
          [-.408,.091,.085],
          [-.39,.087,.082],
          [-.326,.095,.09],
          [-.222,.099,.093],
          [0.06, 0.109, 0.104],
          [0.38, 0.113, 0.117],
          [0.59, 0.083, 0.093],
        ],
        14,
      ),
      grey,
    );
    shin.add(
      shape(
        [
          [-0.55, 0.053, 0.057],
          [-0.39, 0.052, 0.061],
          [-0.13, 0.071, 0.074],
          [0.22, 0.083, 0.086],
          [0.46, 0.076, 0.081],
          [0.53, 0.071, 0.074],
        ],
        14,
      ),
      navy,
    );
    shin.add(
      shape(
        [
          [-0.06, 0.081, 0.08],
          [0.05, 0.083, 0.088],
          [0.15, 0.09, 0.092],
          [0.3, 0.086, 0.087],
          [0.45, 0.084, 0.082],
          [0.59, 0.074, 0.077],
        ],
        14,
      ),
      grey,
    );
    for (const y of [-0.125, -0.193]) shin.add(shape([[-.0185,.075,.076],[.0185,.077,.079]],14), stripe, [0, y, 0]);
    shoe.add(
      shape(
        [
          [0.018, 0.005, 0.008, 0, 0.069],
          [0.023, 0.083, 0.151, 0, 0.062],
          [0.05, 0.084, 0.158, 0, 0.063],
          [0.063, 0.077, 0.149, 0, 0.06],
        ],
        16,
      ),
      cream,
    );
    shoe.add(
      shape(
        [
          [0.046, 0.08, 0.155, 0, 0.061],
          [0.079, 0.081, 0.152, 0, 0.06],
          [0.1, 0.071, 0.124, 0, 0.045],
          [0.127, 0.069, 0.083, 0, 0.005],
          [0.162, 0.062, 0.071, 0, -0.006],
          [0.164, 0.038, 0.061],
        ],
        16,
      ),
      hitter ? red : navy,
    );
    for (let j = 0; j < 3; j++)
      shoe.box(cream, [0, 0.129 - j * 0.008, 0.08 + j * 0.022], [0.089, 0.007, 0.012], [-0.28, 0, 0]);
    for (const s of [-1, 1]) {
      shoe.tube(
        cream,
        [
          [s * 0.071, 0.101, -0.029],
          [s * 0.081, 0.071, 0.06],
          [s * 0.072, 0.093, 0.099],
        ],
        0.008,
        4,
        7,
      );
      for (const z of [-0.046, 0.075, 0.147]) shoe.box(navy, [s * 0.039, 0.013, z], [0.024, 0.022, 0.024]);
    }
    const list = [sleeve, fore, thigh, shin, shoe].map((v) => v.geometry());
    const [upper, lower, quad, calf, cleat] = list;
    upper.scale(.8,1,.82);lower.scale(.82,1,.81);
    quad.scale(.908,1,.936);calf.scale(.883,1,.9);
    cleat.scale(.88,.94,.91);
    const wrist = new Batch();
    wrist.add(round, hitter ? cream : skin, [0, 0, 0], [0, 0, 0], [0.059, 0.062, 0.058]);
    if (hitter) {
      wrist.box(navy, [0, -0.008, 0.044], [0.062, 0.046, 0.03]);
      wrist.box(red, [0, -0.008, 0.06], [0.041, 0.021, 0.008]);
      for (let k = 0; k < 4; k++) {
        wrist.add(round, 0xece1d1, [0.04, (k - 1.5) * 0.023, 0], [0, 0, 0], [0.024, 0.012, 0.043]);
      }
    }
    // Opposing thumb, glove pads and curved knuckles around the handle.
    wrist.tube(hitter?0xfdf3dc:skin,[[-.047,-.019,.018],[-.05,.012,.034],[-.03,.039,.032],[-.01,.043,.023]],.017,7,9);
    for(let n=0;n<4;n++){
      const y=(n-1.5)*.022;
      wrist.tube(hitter?0xd0dae7:skin,[[.026,y,.028],[.047,y,.009],[.041,y,-.026],[.022,y,-.038]],.011,6,9);
      if(hitter)wrist.tube(0x254476,[[.047,y,.022],[.05,y,.011],[.05,y,.003]],.003,5,4);
    }
    const palm = wrist.geometry();
    const joint = (color, x, y, z) => new Batch().add(elbow, color, [0, 0, 0], [0, 0, 0], [x, y, z]).geometry();
    return {
      upper,
      lower,
      quad,
      calf,
      cleat,
      palm:palm.scale(.849,.85,.849),
      armJoint: joint(hitter ? navy : skin, .053,.053,.052),
      knee: joint(grey, .079,.076,.079),
    };
  }
  const glove = new Batch();
  glove.add(round, 0x894224, [0, -0.021, 0], [0, 0, 0], [0.145, 0.133, 0.065]);
  for (let k = 0; k < 5; k++) {
    const d = k - 2;
    glove.add(
      round,
      0xad6636,
      [d * 0.057, 0.066 - Math.abs(d) * 0.019, 0],
      [0, 0, -d * 0.22],
      [0.045, 0.117, 0.049],
    );
    glove.add(
      round,
      0xe3ae6c,
      [d * 0.058, 0.074 - Math.abs(d) * 0.018, 0.047],
      [0, 0, -d * 0.22],
      [0.029, 0.078, 0.007],
    );
  }
  for(const s of [-1,1]){
    glove.tube(0xd38948,[[s*.041,-.116,.04],[s*.126,-.041,.036],[s*.128,.061,.026],[s*.093,.128,.038]],.008,6,12);
    for(let k=0;k<4;k++)glove.box(0x41271c,[s*.102,.039*k-.043,.046],[.036,.009,.016],[0,0,-s*.21]);
  }
  const gloveGeo = glove.geometry();
  function player(parent, { helmet = false } = {}) {
    const trunk = new T.Group(),
      head = new T.Group();
    trunk.position.y = 0.762;
    head.position.y = 1.427;
    parent.add(trunk, head);
    shirt(trunk, helmet);
    face(head, helmet);
    head.scale.setScalar(.89);
    trunk.scale.set(.895,1,.896);
    parent.userData = { trunk, head, helmet };
  }
  function rig(g) {
    const group = new T.Group(),
      kit = limbs(g.userData.helmet);
    g.parent.add(group);
    const part = (geo) => {
      const m = new T.Mesh(geo, cloth);
      group.add(m);
      return m;
    };
    return {
      group,
      limbs: [0, 1].map(() => ({
        upper: part(kit.upper),
        lower: part(kit.lower),
        elbow: part(kit.armJoint),
        hand: part(kit.palm),
      })),
      legs: [0, 1].map(() => ({
        upper: part(kit.quad),
        lower: part(kit.calf),
        knee: part(kit.knee),
        shoe: part(kit.cleat),
      })),
    };
  }

  // Shared silhouettes, separate pivots for run cycle and glove reach.
  // One instanced mesh per moving part for the entire infield and outfield.
  function defense(scene, positions, runner=false) {
    return fieldKit(T,scene,positions,runner,{Batch,shape,trunk,round,cloth,gloveGeo,skin,cream,navy,blue,grey,red});
  }
  return { player, rig, gloveGeo, gloveMat: cloth, defense };
}
