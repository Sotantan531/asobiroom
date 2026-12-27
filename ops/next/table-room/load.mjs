// CONTROLS=0 METER=1 node test-network.mjs PRIVATE_REFRESH_MAP > LOCAL_LOG
// node load.mjs LOCAL_LOG
// Counts from workerd describe this trace, not a Cloudflare usage report.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {names} from './common.js';

const trace=readFileSync(process.argv[2],'utf8').split(/\r?\n/);
const rows=[];
const empty=()=>({read:0,written:0,peakSqlBytes:0,peakRoomBody:0,steps:0});
let sql=empty();
let totals;
for(const line of trace){
  let m;
  if((m=/^TABLE-METER (\d+) (\d+) (\d+) (\d+)$/.exec(line))){
    const [read,written,db,body]=m.slice(1).map(Number);
    sql.read+=read;
    sql.written+=written;
    sql.peakSqlBytes=Math.max(sql.peakSqlBytes,db);
    sql.peakRoomBody=Math.max(sql.peakRoomBody,body);
    sql.steps+=Number(body>0);
  }else if((m=/^PASS workerd (\S+) (\d+) winner \d+ ms (\d+) (\{.*\})$/.exec(line))){
    const [,game,steps,,wire]=m;
    const traffic=JSON.parse(wire);
    assert.ok(sql.steps>=Number(steps),game+': missing SQL counters');
    assert.ok(traffic.http===4&&traffic.upgrade===4,game+': not a serial 3-guest trace');
    rows.push({game,moves:Number(steps),...traffic,...sql});
    sql=empty();
  }else if(line.startsWith('PASS wire totals '))totals=JSON.parse(line.slice(17));
  else if(line.trim())throw Error('Unexpected output: use the serial meter without controls');
}
assert.deepEqual(rows.map(r=>r.game).sort(),Object.keys(names).sort());
assert.deepEqual(sql,empty());
const sum=key=>rows.reduce((v,row)=>v+row[key],0);
for(const key of ['http','upgrade','tx','rx','sent','received'])assert.equal(sum(key),totals[key]);
const n=rows.length;
const average=key=>sum(key)/n;
const peak=key=>Math.max(...rows.map(r=>r[key]));
const wireBytes=sum('sent')+sum('received');
console.log('Local SQL cursors and WebSocket text payloads');
for(const r of rows)console.log(r.game,r.moves,'actions',r.read,'R',r.written,'W',r.sent+r.received,'bytes',r.peakRoomBody,'peak room payload');
console.log('Measured',JSON.stringify({games:n,moves:sum('moves'),...totals,wireBytes,read:sum('read'),written:sum('written'),
  peakSqlBytes:peak('peakSqlBytes'),peakRoomBody:peak('peakRoomBody')}));

// Scenario, not a quota guard. P1 and P2 opt in, one spectator and one
// reconnect. Estimated margins are not additional measured usage.
const entry=average('http')+average('upgrade');
const rpc=entry+3+1+2; // room calls, rank reads, one award, two alarms
const doReq=rpc+average('tx')/20;
const extraChecks=average('tx')*2+32; // cold room lookups and expiry
const extraWrites=20; // alarms, removal and index maintenance allowance
const seconds=(rpc+average('tx')+4)*.15+(rows.find(r=>r.game==='balance-tower').moves-1)*4/n;
const reads=average('read')+extraChecks;
const writes=average('written')+extraWrites;
const estimate=(visitors,share)=>{
  const games=Math.ceil(visitors*share/3);
  const count=x=>Math.ceil(x*games);
  return {visitors,share,games,https:count(entry),doRequests:count(doReq),
    sqlRead:count(reads),sqlWritten:count(writes),durationGBs:count(seconds*.128),
    webSocketBytes:count(wireBytes/n),D1:0};
};
console.log('Estimates only: daily traffic for this service in isolation');
for(const v of [100,1000,10000])console.log(JSON.stringify(estimate(v,.1)));
console.log(JSON.stringify(estimate(10000,1)));
console.log('Equivalent games at 100k writes with no other traffic:',Math.floor(100000/writes));
console.log('1000 ten-turn towers, additional wall time budget at 4s per turn after the first:',Math.ceil(1000*9*4*.128),'GB-s');
