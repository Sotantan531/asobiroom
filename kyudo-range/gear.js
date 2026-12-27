import { T, Batch, TAU, pigment, vec, sequence } from './engine.js?v=kyudo20261227';
import { ARROWS, THREADS, FEATHERS } from './flight.js?v=kyudo20261227';
import { makeBow, otherBow } from './stave.js?v=kyudo20261227';
import { MODELS, STRINGS, visualBow } from './bows.js?v=kyudo20261227';

export const FORWARD = vec(0, 0, -1);
export { LENGTH } from './anchor.js?v=kyudo20261227';

function feathers(key) {
  const random = sequence(164);
  return pigment(256, 64, (c) => {
    c.fillStyle = FEATHERS[key].color;
    c.fillRect(0, 0, 256, 64);
    if (key === 'hawk' || key === 'eagle')
      for (let i = -25; i < 256; i += 51) {
        c.fillStyle = key === 'hawk' ? '#382723db' : '#14110fbb';
        c.beginPath();
        c.moveTo(i, 64);
        c.quadraticCurveTo(i + 23, 30, i + 44, 0);
        c.lineTo(i + 65, 0);
        c.lineTo(i + 16, 64);
        c.fill();
      }
    for (let i = -64; i < 300; i += 3) {
      c.strokeStyle = i % 2 ? '#3e2c341a' : '#fff6e47f';
      c.beginPath();
      c.moveTo(i, 64);
      c.quadraticCurveTo(i + 17, 30, i + 45 + 3 * random(), 0);
      c.stroke();
    }
    c.fillStyle = '#7d623d77';
    c.fillRect(0, 61, 256, 3);
  });
}
function vanes(bakeBackFaces = false) {
  const g = new T.BufferGeometry();
  // A 13 cm vane tapers to the wrap before the holding fingers. Looking
  // from the nock down -Z, the upper vane of the haya curls clockwise (+X).
  const rows = [
    [0.027, 0.005],
    [0.036, 0.012],
    [0.052, 0.017],
    [0.082, 0.018],
    [0.111, 0.017],
    [0.132, 0.013],
    [0.157, 0.005],
  ];
  const p = [],
    uv = [],
    idx = [];
  rows.forEach(([z, h], i) => {
    const u = (z - 0.027) / 0.13;
    // Keep the quill embedded even in the six-sided fallback shaft.
    // The web bows more at its free edge and twists gently along the shaft.
    for (let k = 0; k < 3; k++) {
      const rise = (h - 0.0038) * k / 2;
      const y = 0.0038 + rise;
      const x = 0.005 * (rise / 0.0142) ** 2 + 0.16 * (u - 0.5) * y;
      const j = p.length / 3;
      p.push(x, y, -z);
      uv.push(u, k / 2);
      if (i && k) idx.push(j - 4, j - 3, j - 1, j - 1, j - 3, j);
    }
  });
  // Supporting arrows share the single-sided uniform material. Give the
  // underside its own winding and normals without changing every uniform.
  if (bakeBackFaces) {
    const offset = p.length / 3;
    p.push(...p);
    uv.push(...uv);
    for (let i = idx.length - 1; i >= 0; i--) idx.push(offset + idx[i]);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const b = new Batch();
  for (let i = 0; i < 3; i++) b.add(g, 0xffffff, undefined, [0, 0, (i * TAU) / 3]);
  return b.geometry();
}

// Batch reverses the winding too. Keep instance matrices right-handed so
// the WebGL and software renderers agree on face culling and lighting.
function mirror(g) {
  return new Batch().add(g, 0xffffff, undefined, undefined, [-1, 1, 1]).geometry();
}

// Material-specific shaft profiles. Keep the nock, point, arrow pass
// and contact diameter at the fingers independent of material selection.
function shaftTube(sides,material='dural') {
  const carbon=material==='carbon', bamboo=material==='bamboo';
  const rows=[[.008,.0041],[.022,.0045],[.203,.0045]];
  if(bamboo){
    for (const z of [.269,.483,.715,.886]) {
      rows.push([z-.018,.00433],[z-.003,.00448],[z-.001,.0047],
        [z+.001,.00466],[z+.003,.0045],[z+.017,.00432]);
    }
  }else if(carbon)rows.push([.253,.00422],[.672,.00422],[.73,.0045]);
  rows.push([.943,.0045],[.958,.0041]);
  const g=new T.LatheGeometry(rows.map(([z,r])=>new T.Vector2(r,z)),sides).rotateX(-Math.PI/2);
  const {uv,position}=g.attributes;
  const colors=[];
  for(let i=0;i<position.count;i++){
    const z=-position.getZ(i);
    uv.setY(i,z);
    const node=bamboo&&[.269,.483,.715,.886].some(a=>Math.abs(z-a)<.002);
    const k=node?.58:1;
    colors.push(k,k,k);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

function shaftFinish(material) {
  const rng=sequence(39);
  // UV follows the circumference and the shaft length. Wrap an oblique
  // carbon weave, fine longitudinal bamboo fibres or brushed aluminium.
  return pigment(32,512,c=>{
    c.fillStyle='#fff'; c.fillRect(0,0,32,512);
    if(material==='bamboo'){
      for(let x=0;x<32;x++){
        c.fillStyle='rgba(103,58,23,'+(.26*rng())+')';
        c.fillRect(x,0,1,512);
      }
    }else if(material==='carbon'){
      for(let y=0;y<512;y+=3)for(let x=0;x<32;x+=4){
        c.fillStyle=(x/4+y/3)%2?'#999faa':'#eceef2';
        c.fillRect((x+y)%32,y,4,3);
      }
    }else for(let i=0;i<235;i++){
      c.fillStyle='rgba(132,145,154,'+(.15*rng())+')';
      c.fillRect(0,Math.floor(512*rng()),32,1);
    }
  });
}

function bindings(thread, color, sides) {
  // Nock binding, rear and front quill bindings.
  for(const [centre,width] of [[.011,.010],[.023,.010],[.162,.012]])
    thread.add(new T.CylinderGeometry(.0051,.0051,width,sides),color,[0,0,-centre],[Math.PI/2,0,0]);
}

function fittings(steel, compact) {
  // The tip, not the centre of the shaft, lies at the integrated point.
  steel.lathe(
    0xd2d4dd,
    [0, 0, -0.951],
    [
      [0, -0.002],
      [0.006, -0.002],
      [0.006, 0.03],
      [0.004, 0.039],
      [0, 0.044],
    ],
    compact ? 6 : 10,
    [-Math.PI / 2, 0, 0],
  );
  // Carve two cheeks out of the same circular profile. The serving
  // passes vertically through the 3.4 mm throat at z=0. Keep the bottom
  // of the slot behind it, including the small bevel at the entry.
  const ivory=0xfff7d9;
  steel.add(new T.CylinderGeometry(.0048,.0044,.0094,compact?8:16),ivory,[0,0,-.0063],[Math.PI/2,0,0]);
  const edge=new T.Shape();
  const limit=Math.acos((compact?.00172:.00194)/.00465);
  edge.absarc(0,0,.00465,-limit,limit,false);
  edge.closePath();
  const jaw=new T.ExtrudeGeometry(edge,{depth:.0052,curveSegments:compact?3:6,
    bevelEnabled:!compact,bevelSegments:2,bevelSize:.00024,bevelThickness:.00036});
  for(const side of [1,-1])steel.add(jaw,ivory,[0,0,-.0016],undefined,[side,1,1]);
}

export function buildGear(scene, soft) {
  const yumi = makeBow(scene, soft);
  const arrowPool = Array.from({ length: 24 }, () => new T.Object3D()),
    npcPool = Array.from({ length: 72 }, () => new T.Object3D());
  // The review must leave the actual shaft in the target and leave the
  // circular pool intact even in a six-person, four-arrow team match.
  const replayArrow = new T.Object3D(), spareArrow = new T.Object3D();
  const reserves = [new T.Object3D(),new T.Object3D()];
  const all = arrowPool.concat(npcPool, replayArrow, spareArrow,reserves),
    batches = [];
  for (const a of all) {
    a.visible = false;
    a.otoya = a === spareArrow;
  }
  function batch(geo, mat, otoya) {
    const m = new T.InstancedMesh(geo, mat, all.length);
    m.count = 0;
    m.frustumCulled = false;
    m.userData.arrowBatch = true;
    m.userData.otoya = otoya;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(m);
    scene.add(m);
    return m;
  }
  const steel = new Batch(),
    thread = new Batch();
  fittings(steel, false);
  bindings(thread, 0xffffff, 8);
  // The material belongs to the shaft, not to the active camera or the
  // current shooter. Reuse at most 3 shafts + 6 mirrored pairs of vanes,
  // independent of the roster size or how often the players change.
  const shafts = new Map(), plumage = new Map(), finishes = new Map();
  const threads = Object.fromEntries(Object.entries(THREADS).map(([k,v])=>[k,new T.Color(v.color)]));
  const haya = vanes(), otoya = mirror(haya);
  function shaft(stock) {
    if (!shafts.has(stock)) {
      const mat = new T.MeshStandardMaterial({
        vertexColors: true, color: stock==='carbon' ? '#30343a' : stock==='bamboo' ? '#c9955a' : '#bcc6d4',
        roughness: stock==='dural' ? .26 : stock==='carbon' ? .37 : .62,
        metalness: stock==='dural' ? .4 : 0,
      });
      shafts.set(stock, batch(shaftTube(soft?8:14, stock), mat));
    }
    return shafts.get(stock);
  }
  function vanesFor(key) {
    if (!plumage.has(key)) {
      const mat = new T.MeshStandardMaterial({ side:T.DoubleSide, roughness:.87 });
      plumage.set(key, [batch(haya,mat,false),batch(otoya,mat,true)]);
    }
    return plumage.get(key);
  }
  const plain = {shaft:shaft('dural'), vanes:vanesFor('white'), thread:threads.red};
  const wraps = batch(thread.geometry(), new T.MeshStandardMaterial({roughness:.73}));
  const hardware = batch(steel.geometry(), new T.MeshStandardMaterial({vertexColors:true,metalness:.44,roughness:.39}));
  let current = plain;
  function finishFor(c) {
    const stock = Object.hasOwn(ARROWS,c.arrow) ? c.arrow : 'dural';
    const feather = Object.hasOwn(FEATHERS,c.feather) ? c.feather : 'white';
    const thread = Object.hasOwn(threads,c.thread) ? c.thread : 'red';
    const id = stock + '/' + feather + '/' + thread;
    let finish = finishes.get(id);
    if (!finish) {
      const body = shaft(stock), pair = vanesFor(feather);
      if (!body.material.map) {
        body.material.map = shaftFinish(stock);
        body.material.needsUpdate = true;
      }
      if (!pair[0].material.map) {
        pair[0].material.map = feathers(feather);
        pair[0].material.needsUpdate = true;
      }
      finish = {shaft:body,vanes:pair,thread:threads[thread]};
      finishes.set(id,finish);
    }
    return finish;
  }
  function set(c) {
    yumi.set(c);
    current = finishFor(c);
  }
  // Bind when a pool slot is issued, including releases between two frames.
  // A preview, spare or reserve arrow defaults to the current equipment.
  function equip(a,c) {
    a.finish = c ? finishFor(c) : current;
  }
  function sync() {
    for (const b of batches) b.count = 0;
    for (const a of all) {
      if (!a.visible || (reserves.includes(a) && !a.owner?.visible)) continue;
      a.updateMatrix();
      const f = a.finish || current;
      const vane = f.vanes[Number(a.otoya)];
      vane.setMatrixAt(vane.count++, a.matrix);
      f.shaft.setMatrixAt(f.shaft.count++, a.matrix);
      wraps.setColorAt(wraps.count, f.thread);
      wraps.setMatrixAt(wraps.count++, a.matrix);
      hardware.setMatrixAt(hardware.count++, a.matrix);
    }
    if (wraps.count) wraps.instanceColor.needsUpdate = true;
    for (const b of batches) {
      b.visible = b.count > 0;
      if (b.visible) b.instanceMatrix.needsUpdate = true;
    }
  }
  return { ...yumi, arrowPool, npcPool, replayArrow, spareArrow, reserves, set, equip, sync };
}

export function supportingGear(soft = true, split = false) {
  // A scene allocates only combinations actually used by the roster.
  const meshes={};
  function lazy(id,build){
    let value;
    Object.defineProperty(meshes,id,{enumerable:true,get:()=>value??=build()});
  }
  for(const model of Object.keys(MODELS))for(const bowSize of ['nami','nobi']){
    const m=visualBow({model,bowSize});
    for(const [key,string] of Object.entries(STRINGS)){
      lazy('yumi-'+(m.beamId||m.id)+(key==='kise'?'':'-'+key),()=>otherBow(m,soft,string));
    }
  }
  if(split){
    // Colour the carried vanes and thread independently without cloning
    // whole shaft geometries for every possible outfit.
    lazy('vane-haya',()=>vanes(true));
    lazy('vane-otoya',()=>mirror(meshes['vane-haya']));
    lazy('wrapping',()=>{
      const b = new Batch();
      bindings(b,0xffffff,6);
      return b.geometry();
    });
  }
  for(const [stock,color] of Object.entries({dural:0x999693,carbon:0x323642,bamboo:0xc9955a})){
    const suffix=stock==='dural'?'':'-'+stock;
    lazy('shaft'+suffix,()=>{
      const arrow = new Batch();
      arrow.add(shaftTube(6,stock),color);
      fittings(arrow,true);
      if(!split){
        arrow.add(vanes(true),0xf5ebce);
        bindings(arrow,0xc9422b,6);
      }
      return arrow.geometry();
    });
    lazy('otoya'+suffix,()=>mirror(meshes['shaft'+suffix]));
  }
  return meshes;
}
