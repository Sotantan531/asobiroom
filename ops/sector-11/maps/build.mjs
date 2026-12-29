import assert from 'node:assert/strict';
import { survey } from './survey.mjs';
import { whole } from './whole.mjs';
import { plan } from './plans.mjs';
import { links } from './links.mjs';
import { decks,levelOf,pointName,roman } from './atlas-data.mjs';
import { X,Z,unit } from './symbols.mjs';

const data=survey();
const {m,rooms,nodes,flights,doors,gates,poi,edges,approach,hash}=data;
const pages=[
  {name:'立体図',file:'01-cathedral',svg:whole(data)},
  ...[0,1,-1].map(level=>({name:decks[level].name,level,file:decks[level].file,svg:plan(data,level)})),
  {name:'経路図',file:'05-network',svg:links(data)},
];
const count=(s,pattern)=>(s.match(pattern)||[]).length;
for(const {svg} of pages) {
  assert(!svg.match(/(?:undefined|\bNaN\b|Infinity|<script|onload=)/));
  assert.equal(count(svg,/@@FONT@@/g),1);
}
const plans=pages.slice(1,4).map(p=>p.svg).join('');
assert.equal(count(plans,/data-slab=/g),m.floors.length);
assert.equal(count(plans,/data-point=/g),poi.length+m.hunters.length+1);
assert.equal(count(plans,/data-gate=/g),gates.length);
assert.equal(count(plans,/data-door=/g),doors.length);
assert.equal(count(plans,/data-flight=/g),flights.reduce((sum,f)=>sum+f.levels.length,0));
assert.equal(count(pages[0].svg,/data-axon-slab=/g),m.floors.length);
assert.equal(count(pages[0].svg,/data-axon-stair=/g),flights.length);
assert.equal(count(pages[4].svg,/data-node=/g),nodes.size);
assert.equal(count(pages[4].svg,/data-stair=/g),flights.length);
assert.equal(count(pages[4].svg,/data-edge=/g),edges.size);
const xyz=({x,y,z})=>({x,y,z});
const placed=poi.map(p=>({
  id:p.id,level:p.level,room:p.room,type:p.type,name:pointName(p),
  group:p.type==='shard'?roman[p.group]:null,...xyz(p),approach:xyz(approach.get(p.id)),
}));
const starts=[{...m.spawn,id:'start',name:'探索の開始点',type:'spawn'},
  ...m.hunters.map((p,i)=>({...p,id:'hunter-'+(i+1),name:'石像 '+(i+1),type:'hunter'}))].map(p=>({...p,level:levelOf(p.y)}));
const routes=Object.entries(data.loops).flatMap(([level,loops])=>loops.map(q=>({
  level:Number(level),metres:q.length,order:q.rooms,path:q.points.map(xyz),
})));
const surveyInfo={
  title:'隔離区画11｜沈黙の聖堂　設計図の座標・経路',revision:hash,
  units:'m',axes:'X 東、Y 上、Z 南。大聖堂の床を Y = 0 とする。',
  floorPlan:{width:2400,height:1800,pixelsPerMetre:unit,origin:[X(0),Z(0)]},
  scope:'移動グラフ上で開閉扉は解錠後に通行可能とする。経路の長さは実際のゲーム内の所要時間を示さない。',
  rooms:[...rooms.values()].map(({id,code,name,level,role,x,z})=>({id,code,name,level,role,label:[x,z]})),
  slabs:m.floors.map(f=>({...f,level:levelOf(f.y)})),
  nodes:[...nodes.values()].map(({id,code,name,level})=>({id,code,name,level})),
  connections:[...edges].sort().map(p=>p.split('/')),
  stairs:flights.map(f=>({...f,kind:f.arc?'spiral':'straight'})),
  gates,doors,sites:placed,starts,routes,stages:data.surveyed,
};
process.stdout.write(JSON.stringify({pages,survey:surveyInfo}));
