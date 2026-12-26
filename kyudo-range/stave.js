// Construction of a namisun bow. All fittings are placed on material
// stations and evaluated in the same section frames as the two limbs.
import { T, Batch, TAU, pigment, sequence, surface, vec } from './engine.js?v=kyudo20261227';
import { THREADS, GRIPS } from './flight.js?v=kyudo20261227';
import { visualBow, kgFor, MODELS, stringFor, STRINGS } from './bows.js?v=kyudo20261227';
import { UPPER, LOWER, hornRows, crossSection, yumiPath } from './yumi.js?v=kyudo20261227';

function contour(t) {
  return Math.sign(t) * Math.abs(t) ** 0.51;
}

// Swept rectangular section with rounded edges. Heights run from motohazu
// to urahazu, including the lips on each face of a binding.
function sweep(rows, n, layered = false) {
  const p = [], uv = [], idx = [], color = [];
  for (let i = 0; i < rows.length; i++) {
    const [y, w, h, tone = 1] = rows[i];
    for (let j = 0; j <= n; j++) {
      const a = j * TAU / n;
      const x = contour(Math.cos(a)), z = contour(Math.sin(a));
      p.push(w * x, y, h * z);
      uv.push(j / n, (y - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]));
      const k = tone * (!layered ? 1 : Math.abs(z) < 0.35 ? 0.65 : Math.abs(z) < 0.82 ? 1.18 : 1);
      color.push(k, k, k);
      if (i && j < n) {
        const l = (i - 1) * (n + 1) + j;
        const u = l + n + 1;
        idx.push(l, u, l + 1, l + 1, u, u + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Weld the shading normal across the UV seam.
  const normal = g.attributes.normal;
  const v = vec(), w = vec();
  for (let i = 0; i < normal.count; i += n + 1) {
    v.fromBufferAttribute(normal, i).add(w.fromBufferAttribute(normal, i + n)).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(i + n, v.x, v.y, v.z);
  }
  return g;
}

function dimensions(s) {
  const t = Math.abs(s) / (s < 0 ? LOWER : UPPER);
  const k = 1 - 0.315 * t ** 1.4;
  return [0.0131 * k, 0.0083 * (0.96 * k + 0.04)];
}

function base(fine) {
  const rows = [];
  const n = fine ? 32 : 9;
  for (let i = -n; i <= 2 * n; i++) {
    const s = i < 0 ? LOWER * i / n : UPPER * i / (2 * n);
    rows.push([s, ...dimensions(s)]);
  }
  return sweep(rows, fine ? 16 : 6, true);
}

function collar(at, w, h, height, n = 12) {
  return sweep([
    [at - height / 2, w * 0.82, h * 0.79, 0.8],
    [at - height * 0.38, w, h],
    [at + height * 0.38, w, h],
    [at + height / 2, w * 0.82, h * 0.79, 0.8],
  ], n);
}

function fittings(fine) {
  const horn = new Batch(), silk = new Batch(), inlay = new Batch();
  const n = fine ? 14 : 5;
  for (const sign of [-1, 1]) {
    const end = sign > 0 ? UPPER : -LOWER;
    const points = hornRows(sign, fine);
    horn.add(sweep(sign > 0 ? points : points.reverse(), n), 0x76482e);
    // A loop round the notch, two legs meeting on the belly, and the
    // bound tail of the eye. They deform in the same material frame as
    // the horn. Keep their dye independent of the decorative silk.
    const dye=sign>0?0xd22e24:0x215cc7;
    const eye=[];
    for(let j=0;j<=16;j++){
      const t=j*Math.PI/8;
      const z=.0117*Math.cos(t);
      eye.push([.0105*contour(Math.sin(t)),end-sign*(.003-.003*Math.cos(t)),z]);
    }
    horn.tube(dye,eye,.00155,fine?7:4,fine?24:12);
    for(const side of [-1,1])horn.tube(dye,[
      [side*.0104,end-sign*.003,.002],[side*.007,end-sign*.002,.0103],
      [side*.0011,end-sign*.012,.0121],[side*.0007,end-sign*.028,.0134],
    ],.00125,fine?6:4,fine?7:3);
    if (fine) {
      horn.add(collar(end - sign * 0.029, 0.0106, 0.0084, 0.0025, n), 0xe6be7e);
      horn.add(collar(end + sign * 0.001, 0.0107, 0.0115, 0.0045, n), dye);
    }
  }
  // Rattan rings at the tips, above and below the arrow pass and handle.
  for (const s of [-LOWER + 0.064, -0.13, 0.053, 0.237, UPPER - 0.071]) {
    const [x, z] = dimensions(s);
    const height = s === 0.053 ? 0.011 : 0.024;
    silk.add(fine ? collar(s, x + 0.0014, z + 0.0015, height, n) :
      sweep([[s - height / 2, x + 0.0014, z + 0.0015], [s + height / 2, x + 0.0014, z + 0.0015]], n));
    if (fine) {
      for (const f of [-0.36, 0.36])
        horn.add(collar(s + height * f, x + 0.0019, z + 0.0019, 0.0014, n), 0xdabe82);
    }
  }
  for (const at of fine ? [-0.161, -0.202, 0.251, 0.267] : [-0.161, 0.251]) {
    const [x, z] = dimensions(at);
    inlay.add(collar(at, x + 0.0007, z + 0.0008, at === -0.161 ? 0.009 : 0.0048, n));
  }
  // Sankaku-to crest on the outward face. The three lengths distinguish
  // it from the wrapping strips and remain flush as the limb bends.
  if (fine) for (let i = 0; i < 3; i++) {
    const y = -0.172 - i * 0.008;
    inlay.plate(0xffffff, [0.0127, y, 0], [
      [-0.005 + i * 0.0008, -0.001], [0, 0.002], [0.005 - i * 0.0008, -0.001], [0, -0.004],
    ], 0.00055, 0, [0, Math.PI / 2, 0]);
  }
  return { horn: horn.geometry(), silk: silk.geometry(), inlay: inlay.geometry() };
}

function handle(fine) {
  const leather = new Batch();
  leather.add(sweep([
    [-0.119, 0.0133, 0.009],
    [-0.113, 0.0153, 0.0119],
    [-0.089, 0.0161, 0.0126],
    [-0.027, 0.0165, 0.0129],
    [0.037, 0.0159, 0.0123],
    [0.046, 0.0147, 0.0102],
    [0.049, 0.0132, 0.0088],
  ], fine ? 16 : 6));
  if (fine) {
    const spiral = [];
    for (let i = 0; i <= 9 * 18; i++) {
      const a = i * TAU / 18;
      const t = i / (9 * 18);
      spiral.push([
        contour(Math.cos(a)) * (0.016 + Math.sin(Math.PI * t) * 0.0005),
        -0.109 + t * 0.15,
        contour(Math.sin(a)) * (0.0122 + Math.sin(Math.PI * t) * 0.0007),
      ]);
    }
    leather.tube(0xbcb1a1, spiral, 0.00056, 4, spiral.length - 1);
  }
  return leather.geometry();
}

function arrowPass(fine) {
  const rows = [[0.058, 0.0135, 0.0095]];
  const count = fine ? 34 : 1;
  for (let i = 0; i < count; i++) {
    const y = 0.06 + i * 0.165 / count;
    const w = 0.015 - 0.00065 * i / count;
    const h = 0.0107 - 0.00045 * i / count;
    // The natural join in the cane is near the eye line at basic yatsuka.
    const tone = i === 8 ? 0.48 : 1 - 0.032 * (i % 3);
    if (fine) rows.push([y, w - 0.0004, h - 0.0004, 0.63 * tone]);
    rows.push([y + 0.00068, w, h, tone], [y + 0.165 / count - 0.00072, w, h, tone]);
  }
  rows.push([0.225, 0.013, 0.009]);
  return sweep(rows, fine ? 14 : 6);
}

// Relief is shallow enough to retain the arrow pass and the wrapped
// handle. The joints belong to the bamboo outer lamination only.
function nodes(){
  const b=new Batch();
  for(const at of [-.517,-.324,.363,.59,.822,1.049,1.262]){
    const [w,h]=dimensions(at);
    b.add(sweep([[-.011,0,.95],[-.003,.00036,1],[-.001,.00071,.83],
      [.0006,.00094,.74],[.003,.00067,.97],[.012,0,.95]]
      .map(([dy,r,c])=>[at+dy,w+r+.00005,h+r+.00005,c]),14,true));
  }
  return b.geometry();
}

function grain(model) {
  const carbon = model.id === 'sojin', woven = model.id === 'genpo';
  const rng = sequence(1743);
  const map = pigment(128, 512, (c, w, h) => {
    c.fillStyle = '#f0ede7';
    c.fillRect(0, 0, w, h);
    if (carbon || woven) {
      for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
        const k = ((x - y) / 4) & 3;
        c.fillStyle = k > 1 ? '#9b9eaa77' : '#ffffff88';
        c.fillRect(x, y, k > 1 ? 4 : 3, k > 1 ? 3 : 4);
      }
    }
    if (carbon) return;
    for (let i = 0; i < 144; i++) {
      const x = rng() * w;
      c.strokeStyle = i % 3 ? '#754c2022' : '#fffcef88';
      c.beginPath();
      c.moveTo(x, 0);
      c.bezierCurveTo(x + 3, 140, x - 2, 340, x, h);
      c.stroke();
    }
    if (model.id !== 'chikucho') return;
    for (const y of [31, 109, 183, 251, 316, 393, 477]) {
      c.fillStyle = '#94622863';
      c.fillRect(0, y, w, 2);
      c.fillStyle = '#fff0bdac';
      c.fillRect(0, y + 2, w, 1.4);
    }
  });
  map.anisotropy = 4;
  return map;
}

// Rotate each neutral section and its material normal, preserving the
// original transverse dimensions. Never accumulate deformation on redraw.
function deform(g, path, thickness = 1) {
  const { position, normal } = g.attributes;
  const state = g.userData.reference ??= {
    p: position.array.slice(), n: normal.array.slice(),
  };
  const { p, n } = state, frame = {};
  let last = NaN;
  for (let i = 0; i < position.count; i++) {
    const j = 3 * i, s = p[j + 1], z = p[j + 2] * thickness;
    if (last !== s) crossSection(path, last = s, frame);
    position.setXYZ(i, p[j], frame.y - frame.s * z, frame.z + frame.c * z);
    normal.setXYZ(i, n[j], frame.c * n[j + 1] - frame.s * n[j + 2] / thickness,
      frame.s * n[j + 1] + frame.c * n[j + 2] / thickness);
  }
  position.needsUpdate = normal.needsUpdate = true;
}

// Parallel plies of the white loop string, twisted yellow fibres, or
// uneven amber deposits. Tile along the cord without using gameplay RNG.
function stringFinish(spec) {
  const wax=spec===STRINGS.kohaku;
  const loop=spec===STRINGS.yuki;
  const random=sequence(209);
  const map=pigment(32,256,(ctx,w,h)=>{
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y++){
      const phase=(loop?1:6)*w*y/h;
      const resin=wax?.12*(1+Math.sin(4*Math.PI*y/h))+.07*random():0;
      for(let x=0;x<w;x++){
        const ply=Math.cos((x+phase)*Math.PI/4);
        ctx.fillStyle='rgba(56,27,8,'+((loop?.036:.078)*(1+ply)+resin+.04*random())+')';
        ctx.fillRect(x,y,1,1);
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.y=14;
  return map;
}
export function makeBow(scene, soft) {
  const bow = new T.Group();
  scene.add(bow);
  const parts = [];
  function attach(geo, name, color, roughness, metalness = 0) {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true });
    const part = surface(bow, geo, m, [0, 0, 0]);
    part.name = name;
    part.frustumCulled = false;
    parts.push(part);
    return m;
  }
  const { horn, silk, inlay } = fittings(!soft);
  const wood = attach(base(!soft), 'yumi', 0xffffff, 0.38);
  const joint = attach(nodes(),'take-fushi',0xffffff,.61);
  const grip = attach(handle(!soft), 'nigirikawa', 0x78543d, 0.89);
  const binding = attach(silk, 'silk-bindings', 0xa7462a, 0.81);
  const accents = attach(inlay, 'crest', 0xffffff, 0.45, 0.19);
  attach(horn, 'horn-nocks', 0xffffff, 0.5);
  attach(arrowPass(!soft), 'yazurito', 0xe3c391, 0.79);
  const points = new T.BufferGeometry().setFromPoints([vec(), vec(), vec()]);
  const string = new T.Line(points, new T.LineBasicMaterial({ color: 0xfff1c8, transparent: true }));
  string.name = 'tsuru';
  string.frustumCulled = false;
  bow.add(string);
  const shaft = vec(), up = vec(0, 1, 0);
  const serving = new T.MeshStandardMaterial({ color: 0xad823c, roughness: 0.93 });
  const threads = [0, 1].map(() => surface(bow, new T.CylinderGeometry(0.0012, 0.0015, 1, 6), serving, [0, 0, 0]));
  // At normal viewing distances the one-pixel line remains legible.
  // Close up, the hemp has a physical width on both sides of the serving.
  const hemp = new T.MeshStandardMaterial({color:0xf1e1b8,roughness:.86,transparent:true});
  const cord = soft ? null : [0,1].map(() => surface(bow,new T.CylinderGeometry(.00083,.00083,1,6),hemp,[0,0,0]));
  const knots=[0xcd3227,0x215cc7].map((color,i)=>{
    const mesh=surface(bow,new T.CylinderGeometry(.00168,.0021,1,soft?5:9),
      new T.MeshStandardMaterial({color,roughness:.8}),[0,0,0]);
    mesh.name=i?'motohazu-loop':'urahazu-loop';
    return mesh;
  });
  let spec=STRINGS.kise;
  let model = MODELS.shiranagi, kg = 13, last = null, fading = false;
  function draw(d, snap = 0, nocked = 1) {
    if (last && Math.abs(last.d - d) < 1e-6 && Math.abs(last.snap - snap) < 0.00001
      && Math.abs(last.nocked - nocked) < 1e-4) return;
    const path = yumiPath(model, d, snap, nocked);
    const thickness = Math.min(1.15, Math.pow(kg / 13, 0.12));
    for (const part of parts) deform(part.geometry, path, part.name === 'yumi' ? thickness : 1);
    const p = points.attributes.position;
    const { upper, lower, mid } = path;
    p.setXYZ(1, mid.x, mid.y, mid.z);
    for (let i = 0; i < 2; i++) {
      const tip = (i ? lower : upper).tip;
      p.setXYZ(i * 2, tip.x, tip.y, tip.z);
      const length=shaft.subVectors(tip, mid).length();
      shaft.normalize();
      const sleeve = threads[i];
      sleeve.scale.y = i ? 0.076 : 0.014;
      sleeve.position.copy(mid).addScaledVector(shaft, sleeve.scale.y * 0.5);
      sleeve.quaternion.setFromUnitVectors(up, shaft);
      const knot=knots[i];
      knot.scale.y=spec===STRINGS.yuki?.059:.041;
      knot.position.copy(tip).addScaledVector(shaft,-knot.scale.y*.5);
      knot.quaternion.copy(sleeve.quaternion);
      if (cord) {
        const strand=cord[i];
        strand.scale.set(spec.radius/.00083,length-sleeve.scale.y,spec.radius/.00083);
        strand.position.copy(mid).addScaledVector(shaft,sleeve.scale.y+strand.scale.y*.5);
        strand.quaternion.copy(sleeve.quaternion);
      }
    }
    p.needsUpdate = true;
    last = { d, snap, nocked };
  }
  draw(0, 0, 0);
  function fade(amount) {
    const next = amount > 0;
    if (!next && !fading) return;
    for (const { material: m } of parts) {
      if (next !== fading) {
        m.transparent = next;
        m.depthWrite = !next;
        m.needsUpdate = true;
      }
      m.opacity = 1 - amount * 0.72;
    }
    hemp.opacity = string.material.opacity = 1 - amount * 0.52;
    fading = next;
  }
  function set(c) {
    const next = visualBow(c);
    const chosen=stringFor(c);
    if(cord && (spec!==chosen||!hemp.map)){
      hemp.map?.dispose();
      hemp.map=stringFinish(chosen);
      hemp.bumpMap=hemp.map;
      hemp.bumpScale=chosen===STRINGS.kohaku?.000047:.000021;
      hemp.needsUpdate=true;
    }
    spec=chosen;
    hemp.color.set(spec.color);
    hemp.roughness=spec.rough;
    string.material.color.copy(hemp.color);
    serving.color.set(spec===STRINGS.kohaku?0x663119:spec===STRINGS.yuki?0xc4a16c:0xad823c);
    if (next !== model || !wood.map) {
      const previous = wood.map;
      model = next;
      wood.map = grain(model);
      wood.bumpMap = soft ? null : wood.map;
      wood.bumpScale = 0.00008;
      if (!previous) wood.needsUpdate = true;
      previous?.dispose();
    }
    kg = kgFor(c);
    wood.color.set(model.color);
    if (c.finish === 'smoked') wood.color.lerp(new T.Color('#764a2f'), 0.55);
    if (c.finish === 'natural') wood.color.lerp(new T.Color('#dfc188'), 0.52);
    wood.roughness = (c.finish === 'urushi' ? 0.24 : 0.55) + (model.id === 'chikucho' ? 0.18 : 0);
    const carbon=['sojin','genpo'].includes(model.id);
    wood.metalness=carbon?.22:0;
    joint.color.copy(wood.color);
    bow.getObjectByName('take-fushi').visible=model.id==='chikucho';
    grip.color.set((GRIPS[c.grip] || GRIPS.brown).color);
    binding.color.set((THREADS[c.thread] || THREADS.red).color);
    accents.color.set(model.accent);
    last = null;
  }
  return { bow, draw, set, fade };
}

// A compact instanced copy for each bow model. WebGL blends the two
// neighbouring solutions of the constrained beam instead of stretching the
// braced bow all the way to kai. The lightweight mesh uses a single target.
export function otherBow(model, soft, spec=STRINGS.kise) {
  const { silk, horn, inlay } = fittings(false);
  const b = new Batch();
  b.add(base(false), model.color);
  b.add(handle(false), 0x724832);
  b.add(arrowPass(false), 0xe3c391);
  b.add(silk, 0xa54431);
  b.add(horn);
  b.add(inlay, model.accent);
  if(!soft&&model.id==='chikucho')b.add(nodes(),model.color);
  const template = b.geometry();
  function at(d, nocked=1) {
    const path = yumiPath(model, d, 0, nocked);
    deform(template, path);
    const mesh = new Batch().add(template);
    const mid = path.mid;
    for (const tip of [path.upper.tip, path.lower.tip]) {
      const p=vec().copy(tip), q=vec().copy(mid);
      const edge=p.clone().lerp(q,(spec===STRINGS.yuki?.059:.041)/p.distanceTo(q));
      mesh.tube(spec.color,[q.toArray(),edge.toArray()],spec.radius*1.65,4,1);
      mesh.tube(tip===path.upper.tip?0xcd3227:0x215cc7,[edge.toArray(),p.toArray()],.002,4,1);
    }
    return mesh.geometry();
  }
  const g = at(0), n = soft ? 1 : 5;
  for (let i = 1; i <= n; i++) {
    const full = at(i / n);
    for (const k of ['position', 'normal']) (g.morphAttributes[k] ??= []).push(full.getAttribute(k));
  }
  // Independent rest string. Before nocking and after recoil it must be
  // on the centre of the bow, not 20 mm to one side in the nocked shape.
  const empty = at(0, 0);
  for (const k of ['position','normal']) g.morphAttributes[k].push(empty.getAttribute(k));
  g.computeBoundingSphere();
  return g;
}
