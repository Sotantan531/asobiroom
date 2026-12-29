import assert from 'node:assert/strict';
import { C,circle,line,diamond,txt,lat,translate,path,tint,trace,tether,badge,heading,lockColor,sheet } from './ink.mjs';
import { canonical } from './survey.mjs';
import { decks,lockNames } from './atlas-data.mjs';

// Graph positions are intentionally schematic. Links are checked as an exact
// set against navigable surface transitions and verified stair endpoints.
const position={
  belfry:[440,330],westLoft:[768,330],choir:[1085,330],eastLoft:[1402,330],
  reading:[1754,330],abbot:[2135,257],cells:[2102,478],entryUp:[1085,478],
  tower:[440,685],apse:[1095,685],archive:[1764,685],scriptorium:[2129,685],
  cloister:[315,885],court:[555,885],vespers:[765,799],procession:[765,964],
  nave:[1095,885],east:[1466,885],library:[1812,885],
  confession:[554,1093],entry:[1095,1093],altar:[1272,980],
  refectory:[1725,1093],kitchen:[2129,1093],
  undercroft:[315,1327],ossuary:[678,1327],north:[963,1327],
  seal:[1272,1327],works:[1734,1327],cellar:[2129,1327],
  chapel:[862,1576],chapelHigh:[479,1576],escape:[1272,1548],
  westRun:[1529,1449],eastRun:[1529,1647],crossing:[1529,1548],
  junction:[1844,1548],out:[2129,1548],
};
const names={
  entry:'前室',entryUp:'踊り場',undercroft:'聖遺物庫',north:'北の地下回廊',chapelHigh:'北の踊り場',
  cells:'居住区',apse:'周歩廊',archive:'禁書庫',library:'図書室',refectory:'食堂',
  tower:'鐘楼下',court:'中庭',procession:'展示回廊',vespers:'晩祷の間',reading:'閲覧回廊',
};
const align={
  A:[[932,1018],[932,551]],B:[[971,1004],[971,561]],
  D:[[1537,795],[1537,435]],E:[[1921,782],[1921,409]],
};
const stairs={
  A:[932,619],B:[971,786],C:[440,526],D:[1537,565],E:[1921,565],
  F:[315,1173],G:[2129,1173],H:[1272,1102],I:[1184,932],J:[769,1452],K:[664,1576],
};
const bends={
  'ossuary/works':[[737,1206],[1671,1206]],
  'entry/refectory':[[1318,1148],[1518,1148]],
  'east/entry':[[1392,1042]],
  'east/refectory':[[1589,1010]],
  'cells/reading':[[2012,401]],
  'court/procession':[[648,964]],
  'eastLoft/reading':[],
  'abbot/eastLoft':[[2023,193],[1510,193]],
  'entry/procession':[[834,1026]],
  'apse/nave':[],
  'junction/north':[[1802,1697],[1067,1697]],
};
const lock={
  'apse/archive':'key','archive/library':'key','archive/scriptorium':'key',
  'ossuary/works':'lever','ossuary/undercroft':'lever',
  'north/ossuary':'altar','north/seal':'altar',
  'escape/seal':'dial','junction/out':'dial','junction/north':'dial',
};
const latch={
  'apse/archive':[1334,685],'archive/library':[1788,785],'archive/scriptorium':[1988,685],
  'ossuary/works':[1035,1206],'ossuary/undercroft':[497,1327],
  'north/ossuary':[806,1327],'north/seal':[1118,1327],
  'escape/seal':[1272,1442],'junction/out':[1987,1548],'junction/north':[1272,1697],
};
function label(q) {
  const [x,z]=position[q.id],name=names[q.id]||q.name;
  const isSplit=!!q.room;
  const r=20, h=31, w=31+Math.max(42,(name.length*25+5)/2);
  const fill=tint(q.room||q.id);
  const stroke=isSplit?'#a79b82':C.edge;
  let s=path(`M${-w+10} ${-h}H${w-8}L${w} ${-h+8}V${h-8}L${w-8} ${h}H${-w+10}L${-w} ${h-10}V${-h+10}Z`,
    fill,stroke,1.3,isSplit?'stroke-dasharray="7 3"':'');
  s+=badge(-w+22,0,q.code,r,stroke)+txt(19,0,name,24,C.ivory,'middle');
  return translate(tether(q.name+'　'+q.role,s),x,z,0,1,`data-node="${q.id}"`);
}
function leg(pts,stroke,width=3.4,att='') {
  return trace(pts,C.ink,width+10)+trace(pts,stroke,width,att);
}
function lockMark(x,z,tone) {
  return diamond(x,z,12,C.ink,tone,2.8)+circle(x,z,3,tone);
}
function edge(data,id) {
  const [a,b]=id.split('/'),u=data.nodes.get(a),v=data.nodes.get(b);
  const pts=[position[a],...(bends[id]||[]),position[b]];
  const tone=lockColor[lock[id]]||'#79959d';
  let s=leg(pts,tone,lock[id]?4.1:3.5);
  if(lock[id])s+=lockMark(...latch[id],tone);
  if(id==='abbot/reading') {
    const bypass=[position.reading,[1836,235],[2009,235],position.abbot];
    s+=leg(bypass,C.ice,3,'stroke-dasharray="8 5"')+lockMark(1921,235,C.ice);
  }
  const caption=u.name+' ↔ '+v.name+(lock[id]?'　'+lockNames[lock[id]]:'');
  return tether(caption,s,`data-edge="${id}"`);
}
function flight(f) {
  const code=f.code;
  const a=position[f.lower],b=position[f.higher];
  const pts=[a,...(align[code]||[]),b];
  let s=leg(pts,code==='H'?C.violet:C.jade,4.8);
  s+=badge(...stairs[code],code,18,code==='H'?C.violet:C.jade);
  return tether(code+'　'+f.name,s,`data-stair="${code}"`);
}
function floors() {
  let v='';
  for(const [level,z] of [[1,222],[0,624],[-1,1274]]) {
    v+=lat(88,z,decks[level].name,49,C.gold,'start',1);
    v+=lat(90,z+45,['−4.0 m','±0.0 m','+6.0 m'][level+1],19,C.faint,'start',.9);
    v+=line(185,z-16,185,z+50,C.edge,1.2);
  }
  for(const z of [570,1183])v+=line(82,z,2317,z,'#324b52',1.35,'stroke-dasharray="6 5"');
  v+=lat(320,231,'BELL TOWER',16,C.dim,'start',2.8)+lat(993,231,'CHOIR',16,C.dim,'start',2.7);
  v+=lat(88,1660,'−6.0 m',20,C.faint,'start',.8)+txt(188,1660,'礼拝堂だけが一段低い。階段 J と K で納骨堂へ戻る。',20,C.soft);
  return v;
}
function key() {
  const y=1782;
  let v=heading(84,1724,'凡例','CONNECTIVITY',2230);
  const elements=[
    [109,'普通の通路'],[427,'階段'],[691,'古い鍵','key'],
    [964,'巻き上げ機','lever'],[1293,'祭壇の紋章','altar'],[1617,'封印の石盤','dial'],
    [1960,'書棚の近道','bookSwitch'],
  ];
  for(const [x,title,kind] of elements){
    const color=lockColor[kind]||(title==='階段'?C.jade:'#79959d');
    v+=line(x,y,x+68,y,color,3.8,kind==='bookSwitch'?'stroke-dasharray="7 4"':'');
    if(kind)v+=lockMark(x+34,y,color);
    if(title==='階段')v+=badge(x+34,y,'A',17,C.jade);
    v+=txt(x+87,y,title,22,C.label);
  }
  return v;
}
function progression(data) {
  const y=1891;
  const steps=['探索開始','古い鍵を入手','巻き上げ機を作動','祭壇に紋章を設置','石盤を三度回す'];
  let s=txt(90,y-19,'到達可能な室数',25,C.ivory)+lat(91,y+21,'PROGRESSION',16,C.edge,'start',2.5);
  for(const [i,name] of steps.entries()){
    const x=430+396*i;
    const count=data.surveyed[i].rooms.length;
    s+=lat(x,y,count,46,i===4?C.gold:C.ivory,'middle',.5);
    s+=txt(x+48,y,name,22,C.label);
    if(i<4)s+=path(`M${x+259} ${y}h42l-10 -6m10 6l-10 6`,'none',C.edge,1.8);
  }
  return s;
}
export function links(data) {
  assert.deepEqual(new Set(Object.keys(position)),new Set(data.nodes.keys()));
  assert.deepEqual(new Set(data.flights.map(f=>f.code)),new Set(Object.keys(stairs)));
  for(const d of data.doors.filter(d=>d.lock)){
    const portal=data.m.portals.find(p=>p.id===d.id);
    assert(portal&&lock[canonical(portal.a,portal.b)]===d.lock,d.id);
  }
  const gated={portcullis:'ossuary/works',ossuaryWest:'ossuary/undercroft',return:'north/ossuary',
    refuge:'north/seal',escapeGate:'escape/seal',postern:'junction/north',lastDoor:'junction/out'};
  for(const [id,edge] of Object.entries(gated))assert.equal(data.gates.find(g=>g.id===id)?.lock,lock[edge]);
  assert.deepEqual(data.surveyed.map(stage=>stage.rooms.length),[25,26,28,29,30,30]);
  for(const id of [...Object.keys(bends),...Object.keys(lock)])assert(data.edges.has(id),id);
  const rings=[...data.edges].sort((a,b)=>Number(!!lock[a])-Number(!!lock[b]));
  let s=floors();
  s+=rings.map(id=>edge(data,id)).join('');
  s+=data.flights.map(flight).join('');
  s+=[...data.nodes.values()].map(label).join('');
  s+=key()+progression(data);
  const caption=`全 ${data.rooms.size} 室　／　同じ高さの接続 ${rings.length} 組　／　階段 ${data.flights.length} 本`;
  return sheet({
    number:5,title:'聖堂の経路グラフ',kicker:'CIRCULATION    /    ROOM NETWORK',
    height:2060,north:false,subtitle:caption,
    footer:'接続関係を示す模式図。方位と距離は各階の平面図を参照。',
    note:'破線の枠は同じ室内の別区画。交差する線は室名の枠でのみつながる。',
    hash:data.hash,body:s,
  });
}
