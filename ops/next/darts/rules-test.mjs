// Pure numeric checks on the real preview sources. This script does not get
// copied to the client by apply(). Run: node rules-test.mjs authorized.json
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {apply} from './apply.mjs';
const base=JSON.parse(readFileSync(process.argv[2],'utf8'));
const candidate={...base};
apply(candidate);
const files=Object.keys(candidate).filter(key=>candidate[key]!==base[key]);
assert(files.every(key=>key.startsWith('darts/')||key.startsWith('next/darts/')));
for(const key of files) {
  const conflict={...base,[key]:key.startsWith('next/')?'unrelated':base[key]+base[key]};
  const before={...conflict};
  assert.throws(()=>apply(conflict));
  assert.deepEqual(before,conflict);
}
assert.throws(()=>apply(candidate));
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const modes=base['darts/modes.js'];
const prefs=modes.slice(modes.indexOf('function pointsOf'),modes.indexOf('function checkoutRoute'));
const scene=base['darts/board.js'];
const ruler=scene.slice(scene.indexOf('const scaleMM'),scene.indexOf('const boardSize'));
const flight=base['darts/flight.js'];
const units=flight.slice(flight.indexOf('const depth ='),flight.indexOf('function dartMesh'));
const api=runInNewContext([prefs,ruler,units,read('physics.js'),read('profile.js'),
  '({route,solveFlight,pointsOf,finishes})'].join('\n'),
  {rules:{out:'double',bull:'split'},localStorage:{getItem:()=>null}});
let checks=0;
for(const out of ['double','master','open'])for(const bull of ['split','fat']){
  const rules={out,bull};
  const r=runInNewContext([prefs,read('profile.js'),'({route,pointsOf,finishes})'].join('\n'),
    {rules,localStorage:{getItem:()=>null}});
  const targets=[{key:'SB',n:25,m:1,v:50},{key:'DB',n:25,m:2,v:50}];
  for(let n=1;n<=20;n++)for(let m=1;m<=3;m++)targets.push({n,m,key:'SDT'[m-1]+n,v:n*m});
  const possible=new Set(targets.filter(r.finishes).map(r.pointsOf));
  for(let count=1;count<=3;count++){
    for(let n=1;n<=180;n++) {
      const shots=r.route(n,count);
      assert.equal(shots.length>0,possible.has(n),[out,bull,count,n].join(' '));
      if(shots.length){
        assert(shots.length<=count);
        assert(r.finishes(shots.at(-1)));
        assert.equal(shots.reduce((sum,h)=>sum+r.pointsOf(h),0),n);
      }
      checks++;
    }
    for(const v of [...possible])for(const hit of targets)possible.add(v+r.pointsOf(hit));
  }
}
const gear={weight:20,barrel:'ストレート',shaft:'ミディアム',flight:'スタンダード'};
const t=.23,s=[0,38,720],v=[11,-1060,1680/t];
const a=api.solveFlight(s,v,gear,[]);
assert.deepEqual(s,[0,38,720]);
assert(a.seconds>t && a.seconds<.24);
assert.equal(a.last.pos[2],2400);
let lastZ=0;
for(let i=0;i<=100;i++) {
  const p=a.sample(a.seconds*i/100);
  assert(p.pos[2]>lastZ);lastZ=p.pos[2];
  assert(Math.abs(Math.hypot(...p.direction)-1)<1e-8);
}
const heavier=api.solveFlight(s,v,{...gear,weight:26},[]);
const thin=api.solveFlight(s,v,{...gear,flight:'スリム'},[]);
assert(heavier.seconds<a.seconds && thin.seconds<a.seconds);
const pin={x:a.last.pos[0],y:a.last.pos[1],dir:a.last.direction,roll:.48,
  mesh:{neck:53,shaftDelta:0,body:[[18,2.3],[23,3.5],[48,3.5],[53,2.35]],
  fins:[[74,.7],[85,8.7],[95,13.3],[104,13.7],[112,5.2],[113,.7]]}};
const contact=api.solveFlight(s,v,gear,[pin]);
assert.equal(contact.contacts.length,1);
assert(Math.hypot(pin.x-contact.last.pos[0],pin.y-contact.last.pos[1])>0.5);
const isolated=api.solveFlight(s,v,gear,[{...pin,x:pin.x+100}]);
assert.deepEqual(isolated.last.pos,a.last.pos);
console.log({files:files.length,checkouts:checks,flight:a.seconds,contact:contact.contacts[0].part});
