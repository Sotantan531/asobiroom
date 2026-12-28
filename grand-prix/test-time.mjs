// Time exactly the verifier used by the room. No Worker credentials,
// simulator network, production data or challenge submissions. CPU totals
// include Node's entire process. They are not Cloudflare billing numbers.
import {strict as assert} from 'node:assert';
import {stroke,complete} from './sport-referee.mjs';
import * as pool from './billiards-round.mjs';
import * as lane from './bowling-round.mjs';

function measure(fn,sample){
  const cpu=process.cpuUsage(),now=performance.now();
  const v=fn();
  const ms=performance.now()-now,used=process.cpuUsage(cpu);
  sample.wall.push(ms);
  sample.cpu.push((used.user+used.system)/1000);
  return v;
}
function report(input){
  const stats={};
  for(const [key,series] of Object.entries(input)){
    const ordered=series.slice(4).sort((a,b)=>a-b);
    const at=f=>Number(ordered[Math.round(f*(ordered.length-1))].toFixed(3));
    stats[key+'MS']={first:Number(series[0].toFixed(3)),p50:at(.5),p95:at(.95),max:at(1)};
  }
  return stats;
}
function sample(id,n){
  const first={cpu:[],wall:[]},duplicate={cpu:[],wall:[]};
  let accepted=0,bytes=0;
  const count=id==='kyudo'?4:3;
  for(let i=0;i<n;i++){
    const seed=Math.imul(i+1,0x9e3779b9)>>>0;
    const turn={seed};
    let total=0;
    for(let j=0;j<count;j++){
      const move=command(id,seed,j,i);
      const judge=()=>stroke(id,turn,j,move,180000);
      const result=measure(judge,first);
      assert.equal(result.changed,true);
      const echo=measure(judge,duplicate);
      assert.equal(echo.changed,false);
      assert.equal(echo.stroke,result.stroke);
      total+=result.stroke.points;
      accepted++;
    }
    assert(complete(id,turn,total));
    bytes+=Buffer.byteLength(JSON.stringify(turn.strokes));
  }
  console.log(JSON.stringify({id,accepted,meanLedgerBytes:Math.round(bytes/n),first:report(first),
    duplicate:report(duplicate)}));
}

function command(id,seed,j,i){
  if(id==='kyudo'){
    // 12.4 s of aim corrections at the real controller's 5 Hz.
    const path=Array.from({length:124},(_,k)=>String.fromCharCode(120+((k+i)%9-4))).join('');
    return [600,4000,4000,0,0,0,0,0,12400,0,btoa(path)];
  }
  if(id==='bowling'){
    const edge=lane.layout(seed,j).right?1:-1;
    return [edge*[35,25,15][j],(i%3-1)*3100,(i%7-3)*190,5500+(i%10)*430];
  }
  const spec=pool.layout(seed,j),cue=spec.positions[0];
  return pool.release(Math.atan2(cue.x-spec.contact.x,cue.z-spec.contact.z)+.007*(i%5-2),
    .4+(i%5)*.14,(j-1)*.5,(i%3-1)*.3);
}
console.log('Local Node',process.version,'measurements. First 4 excluded from warm percentiles.');
for(const game of ['kyudo','billiards','bowling'])sample(game,24);
