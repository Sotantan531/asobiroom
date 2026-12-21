import { T } from './three.js?v=20261220';
import { SPEC, HALF, PIN_Z, DECK_END, gutterProfile } from './physics.js?v=20261220';
import { meshTools } from '../asobi-mesh.js?v=20261220';
const Batch = meshTools(T),
  pi = Math.PI;
const pitch = SPEC.lanePitch;
const navy = 0x101b38,
  blue = 0x214471,
  iron = 0x62728b,
  black = 0x080e1b,
  bronze = 0xd48442;
const sky = 0x4ff3fe,
  peach = 0xff754d,
  warm = 0xffecce;

// Varnished maple, with 39 real board widths. The reflection streaks
// follow the camera across the ceiling coffers and the masking panel.
function finish(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 world;varying vec3 N;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;N=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec3 world;varying vec3 N;
      uniform float laneCenter;
      uniform float oil;
      uniform float oilOn;
      uniform float flash;
      uniform float ballZ;
      float hash(float p){return fract(sin(p*119.375+55.67)*14633.32);}
      float soft(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
      void main(){
        vec2 p=world.xz;
        float x=mod(p.x+.95,1.9)-.95;
        float u=world.z>0.?p.x:x;
        float board=(u+.52705)/.0270282;
        float plank=floor(board);
        float width=min(.5,max(.002,fwidth(board)));
        float shift=hash(plank+8.);
        float along=p.y*.61+shift;
        float seam=soft(fract(board)-.5,.487,.02);
        float split=soft(fract(along)-.5,.996*.5,max(.002,fwidth(along)));
        float vein=sin(u*1650.+cos(p.y*2.+plank)*2.2+sin(p.y*4.+plank*.34));
        vec3 wood=mix(vec3(.39,.166,.053),vec3(.85,.536,.213),.45+.45*shift);
        wood*=.99+.046*vein*(1.-width*2.)-.33*(1.-seam*split)*(1.-width*2.);
        float spots=.68+.3*cos((p.y-.19)*1.55)+.23*exp(-abs(p.y+18.1));
        wood*=spots*(.94-.23*x*x);
        float live=1.-step(.53,abs(world.x-laneCenter));
        if(p.y<0.){
          wood*=.73+.27*live;
          float map=oilOn*live*(1.-smoothstep(oil,oil+1.2,-p.y));
          wood=mix(wood,vec3(.019,.27,.43),map*.61);
          wood+=vec3(.1,.65,.78)*soft(p.y+oil,.025,.015)*oilOn*live;
        }
        vec3 ray=reflect(normalize(world-cameraPosition),normalize(N));
        float v=max(.02,ray.y);
        float gloss=.26+.10*smoothstep(-oil-2.,-oil,p.y);
        vec2 roof=p+ray.xz*(3.46/v);
        vec2 box=abs(mod(roof+vec2(.95,2.075),vec2(1.90,4.05))-vec2(.95,2.025));
        float blur=.07+.035/v;
        float lamp=soft(box.x,.42,blur)*soft(box.y,.37,min(.6,blur*1.8));
        float strip=soft(box.x-.76,.034,max(.04,blur*.56));
        vec3 spec=mix(vec3(.008,.042,.07),vec3(.83,.81,.63),lamp);
        spec+=vec3(.042,.37,.51)*strip;
        float panel=(p.y+17.63)/max(.001,-ray.z);
        float mask=soft(p.y+17.63-panel*.01,15.,2.)*step(.01,panel)*
          (1.-smoothstep(1.36,3.1,abs(panel*v-1.67)));
        float dx=mod(p.x+panel*ray.x+.95,1.9)-.95;
        vec3 orange=vec3(.98,.142,.04);
        vec3 cyan=vec3(.052,.5,.86);
        spec+=mask*mix(orange,cyan,smoothstep(.15,.55,abs(dx)))*.48;
        float edge=smoothstep(.33,.55,abs(x))*step(p.y,0.);
        float wave=exp(-abs(p.y-ballZ)*1.4)*live;
        wood+=edge*mix(vec3(.03,.088,.14),vec3(.07,.48,.53),wave);
        wood+=flash*live*vec3(.23,.136,.032)*smoothstep(12.,18.,-p.y);
        vec3 color=wood+gloss*spec*(.45+.45*smoothstep(0.,.28,v));
        if(N.y<.6)color=wood*.3;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}

function trough(center) {
  const vertices = [],
    normals = [],
    faces = [];
  const steps = 18;
  for (let j = 0; j <= 1; j++)
    for (let i = 0; i <= steps; i++) {
      const p = gutterProfile(-1 + (2 * i) / steps);
      vertices.push(center + p.x, p.y, j ? PIN_Z + 0.381 : 0);
      normals.push(-Math.sin(p.angle), Math.cos(p.angle), 0);
    }
  for (let i = 0; i < steps; i++) {
    const k = i + steps + 1;
    faces.push(i, i + 1, k, k, i + 1, k + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setIndex(faces);
  return g;
}

function marks(batch, x) {
  const triangle = new T.Shape();
  triangle.moveTo(0, 0.056);
  triangle.lineTo(-0.017, -0.039);
  triangle.lineTo(0, -0.02);
  triangle.lineTo(0.017, -0.039);
  triangle.closePath();
  const arrow = new T.ShapeGeometry(triangle);
  for (let i = -3; i <= 3; i++) {
    batch.add(arrow, 0x42281c, [x + i * 0.135, 0.002, -4.57 + Math.abs(i) * 0.22], [-pi / 2, 0, 0]);
    for (const z of [-2.1, 0.78, 3.68]) {
      const r = i === 0 ? 0.011 : 0.007;
      batch.add(new T.CircleGeometry(r, 12), 0x3c2720, [x + i * 0.135, 0.002, z], [-pi / 2, 0, 0]);
    }
  }
  batch.box(0x331d19, [x, 0.001, 0.001], [SPEC.laneWidth, 0.002, 0.0254]);
  for (const side of [-1, 1])
    for (const i of [1, 2]) {
      batch.box(0x633621, [x + side * i * 0.135, 0.001, -10.9 - i * 1.1], [0.026, 0.0016, 0.86]);
    }
}

function marquee(scene, ids, uniforms) {
  const canvas = document.createElement('canvas');
  canvas.width = ids.length * 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const panels = new Batch();
  ids.forEach((id, i) => {
    ctx.save();
    ctx.translate(i * 256, 0);
    const gradient = ctx.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, '#11376c');
    gradient.addColorStop(0.55, '#07152d');
    gradient.addColorStop(1, '#194372');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 4)
      for (let y = 0; y < 128; y += 4) {
        ctx.fillStyle = '#81bbff16';
        ctx.fillRect(x, y, 2, 2);
      }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(128, 63);
      ctx.scale(side, 1);
      ['#ed584c', '#ffad49', '#45ecff'].forEach((c, j) => {
        const x = 55 + j * 21;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 24, -33);
        ctx.lineTo(x + 37, -33);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 37, 33);
        ctx.lineTo(x + 24, 33);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      });
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffdd92';
    ctx.font = 'bold 11px Arial';
    ctx.fillText('A S O B I R O O M', 128, 20);
    ctx.font = 'italic 900 75px Arial';
    ctx.fillStyle = '#fff7df';
    ctx.fillText(String(i + 1).padStart(2, '0'), 126, 90);
    ctx.fillStyle = '#6edef5';
    ctx.font = 'bold 10px Arial';
    ctx.fillText('P O C K E T   B O W L I N G', 128, 115);
    ctx.restore();
    const g = new T.PlaneGeometry(1.79, 0.894);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) * 0.992 + i + 0.004) / ids.length);
    panels.add(g, 0xffffff, [id * pitch, 1.409, PIN_Z + 0.692]);
    // Ten recessed diodes along the impact curtain, in the same batch
    // as the lane numbers. Trigger each diode on actual pinfall.
    for (let k = 0; k < 10; k++)
      panels.add(new T.PlaneGeometry(0.069, 0.026), 0xffffff, [
        id * pitch + (k - 4.5) * 0.101,
        0.666,
        DECK_END - 1.278,
      ]);
  });
  const screen = new T.CanvasTexture(canvas);
  screen.colorSpace = T.SRGBColorSpace;
  return panels.mesh(
    scene,
    new T.ShaderMaterial({
      uniforms: { ...uniforms, screen: { value: screen } },
      vertexShader: `varying vec2 panelUV;varying vec3 panel;
      void main(){panelUV=uv;panel=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `varying vec2 panelUV;varying vec3 panel;
      uniform sampler2D screen;uniform float laneCenter;uniform float flash;uniform float down;
      void main(){
        vec3 base=texture2D(screen,panelUV).rgb;
        float x=abs(panel.x-laneCenter);
        float here=1.-step(.95,x);
        float wave=1.-smoothstep(0.,.25,abs(x-(1.-flash)));
        float filled=step(x,down*.089);
        base*=.51+.56*here;
        if(panel.y<.8){
          float count=1.+floor((panel.x-laneCenter+.505)/.101);
          float on=here*step(count,down);
          vec3 tint=mix(vec3(.055,.72,.84),vec3(.99,.37,.13),step(7.,count));
          base=mix(vec3(.021,.054,.089),tint,on);
        }
        base+=here*(vec3(.94,.32,.056)*wave*flash+vec3(.021,.113,.1)*filled);
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
}

function architecture(walls, steel, light, ids) {
  const mid = pitch * 0.5,
    width = ids.length * pitch + 1.36;
  walls.box(0x080f21, [mid, 3.91, -8], [width, 0.21, 34]);
  walls.box(0x070f1d, [mid, -0.61, -8], [width, 0.3, 34]);
  walls.box(0x0c1420, [mid, 1.8, -21.8], [width, 5, 0.14]);
  // Ribbed ceiling, coupled bays and recessed stacks of fluorescent tubes.
  for (let z = 4.05; z > -19; z -= 4.05) {
    walls.box(0x1a2b49, [mid, 3.675, z - 1.97], [width, 0.18, 0.19]);
    steel.box(0x48607c, [mid, 3.57, z - 1.97], [width, 0.039, 0.095]);
    for (const id of ids) {
      const x = id * pitch;
      walls.box(navy, [x, 3.64, z], [1.03, 0.16, 0.91]);
      steel.box(iron, [x, 3.55, z], [0.96, 0.055, 0.77]);
      for (const k of [-1, 0, 1])
        light.box(k === 0 ? 0xfaeed8 : 0xb6dfff, [x, 3.518, z + k * 0.219], [0.87, 0.021, 0.168]);
      for (const side of [-1, 1]) {
        walls.box(blue, [x + side * 0.751, 3.67, z], [0.081, 0.18, 3.91]);
        light.box(sky, [x + side * 0.751, 3.568, z], [0.026, 0.028, 3.75]);
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = mid + side * (width * 0.5);
    walls.box(navy, [x, 1.58, -8], [0.16, 4.6, 30]);
    for (let j = 0; j < 13; j++) {
      const z = 6 - j * 2.1;
      walls.box(j % 2 ? 0x182e4f : 0x213858, [x - side * 0.12, 1.9, z], [0.16, 2.46, 2.01]);
      steel.box(0x263249, [x - side * 0.24, 1.63, z + 1], [0.13, 3.9, 0.14]);
      for (let i = 0; i < 4; i++) {
        walls.box(0x9a512e, [x - side * 0.23, 0.43, z - 0.76 + i * 0.46], [0.038, 0.86, 0.26]);
        steel.box(0x526587, [x - side * 0.227, 2.5, z - 0.53 + i * 0.33], [0.06, 1.08, 0.076], [0.4, 0, 0]);
      }
      for (const s of [-1, 1]) {
        light.box(
          s > 0 ? sky : peach,
          [x - side * 0.24, 1.51, z + s * 0.22],
          [0.05, 0.067, 0.92],
          [s * 0.8, 0, 0],
        );
      }
    }
    for (const h of [0.43, 0.91, 2.97]) {
      steel.box(black, [x - side * 0.27, h, -8], [0.12, 0.145, 30]);
      light.box(h === 0.91 ? peach : sky, [x - side * 0.34, h, -8], [0.014, 0.037, 30]);
    }
    // Metal ventilation duct with stepped bands and a suspension bar.
    const pipe = [
      [0.115, 0],
      [0.135, 0.02],
      [0.135, 29],
      [0.115, 29.02],
    ];
    steel.lathe(iron, [x - side * 0.48, 3.41, -22], pipe, 16, [pi / 2, 0, 0]);
    for (let z = -20; z < 7; z += 2.4) {
      steel.lathe(
        0x9cacc1,
        [x - side * 0.48, 3.41, z],
        [
          [0.144, 0],
          [0.144, 0.045],
        ],
        14,
        [pi / 2, 0, 0],
      );
      steel.box(iron, [x - side * 0.48, 3.7, z], [0.028, 0.31, 0.038]);
    }
  }
}

function machine(scene) {
  const table = new T.Group(),
    sweep = new T.Group();
  scene.add(table, sweep);
  const housing = new Batch(),
    cups = new Batch(),
    blade = new Batch();
  housing.box(iron, [0, 0, -18.65], [1.38, 0.11, 1.18]);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j <= i; j++) {
      const p = [(j - i / 2) * SPEC.pinSpacing, -0.157, PIN_Z - i * SPEC.pinSpacing * Math.sqrt(0.75)];
      cups.lathe(
        0x192536,
        p,
        [
          [0.031, 0],
          [0.046, 0.006],
          [0.046, 0.018],
          [0.033, 0.061],
          [0.041, 0.112],
        ],
        12,
      );
      housing.lathe(
        0xaab5c8,
        p,
        [
          [0.048, 0.017],
          [0.048, 0.026],
          [0.034, 0.03],
        ],
        12,
      );
    }
  for (const sign of [-1, 1]) {
    housing.box(iron, [sign * 0.585, 0.39, -18.682], [0.073, 0.79, 0.088]);
    blade.box(iron, [sign * 0.708, 0.47, 0], [0.047, 0.96, 0.058]);
    blade.lathe(
      black,
      [sign * 0.708, 0, -0.049],
      [
        [0.046, 0],
        [0.046, 0.11],
      ],
      16,
      [pi / 2, 0, 0],
    );
  }
  blade.box(0xc56d26, [0, 0, 0], [1.49, 0.139, 0.091]);
  blade.box(navy, [0, -0.055, 0.045], [1.45, 0.033, 0.011]);
  for (let i = -8; i <= 8; i++)
    blade.box(i % 2 ? black : 0xffc65c, [i * 0.076, 0.012, 0.049], [0.038, 0.096, 0.009], [0, 0, -0.41]);
  const mat = new T.MeshStandardMaterial({ metalness: 0.17, roughness: 0.42 });
  housing.mesh(table, mat);
  cups.mesh(table, new T.MeshStandardMaterial({ roughness: 0.72, side: T.DoubleSide }));
  blade.mesh(sweep, mat);
  return { table, sweep };
}

function returns(wall, metal, light) {
  // Pair return above the subway. A through opening and enclosed liner
  // keep the returning ball clear of the body and between the two rails.
  const shell = new T.Shape();
  shell.moveTo(-0.203, 0);
  shell.lineTo(-0.203, 0.27);
  shell.quadraticCurveTo(-0.198, 0.467, 0, 0.46);
  shell.quadraticCurveTo(0.198, 0.467, 0.203, 0.27);
  shell.lineTo(0.203, 0);
  shell.closePath();
  const cut = new T.Path();
  cut.absarc(0, 0.27, 0.126, 0, pi * 2, true);
  shell.holes.push(cut);
  for (const b of [wall, metal, light]) b.space([0.95, 0, 1.15]);
  wall.plate(blue, [0, 0, 0], shell, 0.592, 0.009);
  wall.lathe(
    black,
    [0, 0.27, 0.004],
    [
      [0.124, 0],
      [0.124, 0.582],
    ],
    32,
    [pi / 2, 0, 0],
  );
  metal.lathe(
    iron,
    [0, 0.27, 0.586],
    [
      [0.128, 0],
      [0.143, 0.009],
      [0.14, 0.023],
      [0.126, 0.028],
    ],
    36,
    [pi / 2, 0, 0],
  );
  light.lathe(
    sky,
    [0, 0.27, 0.609],
    [
      [0.136, 0],
      [0.131, 0.005],
    ],
    36,
    [pi / 2, 0, 0],
  );
  for (const side of [-1, 1]) {
    const x = 0.078 * side;
    metal.tube(
      0xb1cad5,
      [
        [x, 0.151, 0.48],
        [x, 0.179, 0.7],
        [x, 0.19, 1.18],
        [x, 0.19, 2.05],
        [x, 0.208, 2.21],
        [x, 0.276, 2.261],
      ],
      0.0145,
      10,
      28,
    );
    wall.box(navy, [side * 0.144, 0.123, 1.34], [0.052, 0.131, 1.68]);
    light.box(peach, [side * 0.171, 0.153, 1.34], [0.006, 0.013, 1.64]);
  }
  for (const z of [0.81, 1.5, 2.19]) {
    metal.box(iron, [0, 0.095, z], [0.32, 0.181, 0.046]);
    wall.box(0x0d1725, [0, 0.019, z], [0.37, 0.038, 0.102]);
  }
  for (const b of [wall, metal, light]) b.space();
}

export function buildLane(scene, ids, uniforms) {
  const walls = new Batch(),
    metal = new Batch(),
    light = new Batch(),
    wood = new Batch(),
    channels = new Batch();
  architecture(walls, metal, light, ids);
  const distance = -DECK_END;
  wood.box(0xffffff, [0.95, -0.106, 3.5], [pitch * ids.length + 1.18, 0.212, 7]);
  for (const lane of ids) {
    const x = lane * pitch;
    wood.box(0xffffff, [x, -0.1, -distance * 0.5], [SPEC.laneWidth, 0.2, distance]);
    marks(walls, x);
    for (const s of [-1, 1]) {
      const cx = x + s * (HALF + SPEC.gutterWidth / 2);
      channels.add(trough(cx));
      const start = PIN_Z + 0.381;
      channels.box(
        0xffffff,
        [cx, -SPEC.gutterDepth - 0.007, (start + DECK_END) / 2],
        [SPEC.gutterWidth, 0.014, start - DECK_END],
      );
      // Lift cap, gutter seam and kickback match the lane's solid bodies.
      metal.box(iron, [x + s * (HALF + SPEC.gutterWidth + 0.025), -0.047, -8.95], [0.05, 0.109, 17.9]);
      walls.box(0x16243b, [x + s * 0.875, -0.039, DECK_END / 2], [0.126, 0.111, distance]);
      light.box(sky, [x + s * 0.858, 0.018, DECK_END / 2], [0.013, 0.005, distance]);
      walls.box(black, [x + s * 0.787, 0.118, -18.995], [0.05, 0.559, 2.19]);
      walls.box(blue, [x + s * 0.876, 1.381, -19.5], [0.155, 2.89, 3.73]);
      light.box(peach, [x + s * 0.838, 0.419, -18.995], [0.012, 0.022, 2.19]);
      metal.box(iron, [x + s * 0.732, 0.75, -18.65], [0.042, 1.78, 0.048]);
      metal.box(blue, [x + s * 0.816, 0.128, -17.52], [0.13, 0.26, 0.35]);
      light.box(warm, [x + s * 0.814, 0.16, -17.34], [0.069, 0.116, 0.009]);
    }
    walls.box(black, [x, -0.451, DECK_END - 0.71], [1.56, 0.12, 1.42]);
    walls.box(black, [x, 0.065, DECK_END - 1.4], [1.58, 1.1, 0.16]);
    // Belt, padded impact curtain, recessed indicator strip and side
    // panels sit behind the playable deck, clear of the sweep and ball.
    const back = DECK_END - 1.32;
    walls.box(0x18263e, [x, 0.83, back - 0.052], [1.55, 0.522, 0.092]);
    metal.box(0x2c4362, [x, 0.669, back + 0.01], [1.42, 0.139, 0.029]);
    walls.box(black, [x, 0.666, back + 0.032], [1.08, 0.075, 0.018]);
    for (let j = -5; j <= 5; j++) {
      walls.box(j % 2 ? 0x0c1627 : 0x0d1a30, [x + j * 0.129, 0.287, back + 0.007], [0.124, 0.56, 0.015]);
      metal.box(0x2d405a, [x + j * 0.129, 0.549, back + 0.021], [0.099, 0.019, 0.016]);
    }
    for (const sign of [-1, 1]) {
      light.box(sky, [x + sign * 0.59, 0.667, back + 0.032], [0.042, 0.017, 0.018]);
      metal.box(0x3a4a64, [x + sign * 0.79, 0.494, -19.021], [0.034, 0.162, 2.15]);
      light.box(0x59b2d0, [x + sign * 0.771, 0.48, -19.021], [0.006, 0.013, 2.07]);
      for (let j = 0; j < 6; j++) {
        const z = -18.107 - j * 0.312;
        metal.box(0x2f3d59, [x + sign * 0.773, 0.659, z], [0.037, 0.118, 0.191], [0.13, 0, 0]);
        metal.box(0x536887, [x + sign * 0.789, 0.856, z], [0.033, 0.02, 0.252]);
      }
    }
    walls.box(0x0b1524, [x, 1.89, PIN_Z + 0.532], [1.887, 2.055, 0.226]);
    metal.box(0x4a608a, [x, 1.413, PIN_Z + 0.638], [1.855, 0.985, 0.099]);
    light.box(lane % 2 ? sky : peach, [x, 0.9, PIN_Z + 0.68], [1.812, 0.026, 0.065]);
    light.box(warm, [x, 0.823, PIN_Z + 0.38], [1.527, 0.023, 0.143]);
    for (let i = 0; i < 6; i++) {
      walls.box(0x253553, [x, 2.16 + i * 0.13, PIN_Z + 0.661], [1.849, 0.061, 0.106], [-0.22, 0, 0]);
    }
    for (let j = -2; j <= 2; j++) metal.box(0x537195, [x + j * 0.368, 1.98, PIN_Z + 0.685], [0.24, 0.024, 0.028]);
  }
  returns(walls, metal, light);
  const boards = wood.mesh(scene, finish(uniforms));
  walls.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.79, side: T.DoubleSide }));
  metal.mesh(scene, new T.MeshStandardMaterial({ metalness: 0.34, roughness: 0.35, side: T.DoubleSide }));
  channels.mesh(scene, new T.MeshStandardMaterial({ color: 0x47536e, metalness: 0.36, roughness: 0.28 }));
  light.mesh(scene, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const displays = marquee(scene, ids, uniforms);
  const bumpers = new Batch();
  for (const s of [-1, 1]) {
    bumpers.lathe(
      0x137fbe,
      [s * (HALF + 0.03), 0.105, PIN_Z + 0.55],
      [
        [0, 0],
        [0.03, 0.012],
        [0.03, -PIN_Z - 0.565],
        [0, -PIN_Z - 0.55],
      ],
      12,
      [pi / 2, 0, 0],
    );
    bumpers.box(0x83efff, [s * (HALF + 0.03), 0.134, (PIN_Z + 0.55) * 0.5], [0.007, 0.003, -PIN_Z - 0.55]);
  }
  const raised = bumpers.mesh(scene, new T.MeshStandardMaterial({ roughness: 0.38 }));
  return { ...machine(scene), raised, boards, displays };
}
