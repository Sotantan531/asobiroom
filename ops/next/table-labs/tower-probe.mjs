// node --experimental-vm-modules ops/next/table-labs/tower-probe.mjs PRIVATE_REFRESH_JSON
import {fixtures,modules} from '../table-core/test-map.mjs';
import {tower,risk} from './tower.js';
import {decide} from './tower-kernel.js';
const load=modules(fixtures(process.argv[2]));
const C=await load('bowling/cannon-es.js');
const row=process.argv.slice(3).map(Number);
let p=tower.initial();
for(const q of row){
  const t=performance.now(),d=decide(C,p,q);
  if(!d){console.log('illegal',q);break;}
  console.log('pull',q,tower.where(p.slots[q]),risk(p,q).text,'collapsed',d.action[1],
    'fallen',d.fallen.length,'bytes',d.frame.length,Math.round(performance.now()-t)+'ms');
  p={...tower.play(p,d.action),frame:d.frame};
  if(p.win)break;
}
