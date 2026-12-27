// Small reference input chart for browser QA. No access to running clients.
import {readFileSync} from 'node:fs';
import {apply} from './apply.mjs';
import assert from 'node:assert/strict';
const files=JSON.parse(readFileSync(process.argv[2]));
apply(files);
const encode=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
function library(name){
  return encode(files['next/croon/'+name]
    .replaceAll('../../labs/croon/motion.js',encode(files['labs/croon/motion.js']))
    .replace(/from '\.\/([a-z0-9-]+\.js)'/g,(_,other)=>"from '"+library(other)+"'"));
}
const {describe}=await import(library('stars.js'));
const {solve}=await import(library('mechanics.js'));
if(process.argv[3]==='parity'){
  // Compare the same browser and Node calls without revealing any solutions in the deployed bundle.
  function vectors(solve){
    const rows=[];
    for(let kind=0;kind<6;kind++)for(let s=0;s<3;s++)for(let speed=0;speed<3;speed++)for(const dir of [-1,1]){
      const b={kind,s,speed,dir};
      for(let j=0;j<16;j++){
        const t=!j?0:j===15?647:(119*j+37*kind+s*31+19*speed-dir)%648;
        const {index,pocket,contacts,guide}=solve(b,t,true);
        rows.push([index,pocket,contacts,guide]);
      }
    }
    return rows;
  }
  console.log(JSON.stringify([vectors.toString(),vectors(solve)]));
}else{
  const chart={};
  for(let kind=0;kind<6;kind++)for(let s=0;s<3;s++)for(let speed=0;speed<3;speed++)for(const dir of [-1,1]){
    const b={kind,s,speed,dir};
    const key=describe(b);
    assert(!Object.hasOwn(chart,key));
    const cells={};
    for(let t=0;t<648;t++){
      const shot=solve(b,t);
      if(shot.won)cells.hit??=t;
      if(!shot.won)cells.miss??=t;
      if(shot.contacts&&shot.won)cells.contact??=t;
      if(cells.hit!=null&&cells.miss!=null&&cells.contact!=null)break;
    }
    chart[key]=cells;
  }
  console.log(JSON.stringify(chart));
}
