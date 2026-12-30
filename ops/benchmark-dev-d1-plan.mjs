import {devPopularity,popularityPlan,countsRows,rangePieces,DAY,floorDay,visitTotal} from './dev-read-queries.mjs';
const now=1797994800000+3600000,today=floorDay(now);
const ids={plays:'zero-dive',kyudo_play:'kyudo',sector_play:'sector-01',sector02_play:'sector-02',yacht_play:'yacht',darts_play:'darts',bowling_play:'bowling',gunman_play:'gunman'};
const keys=['site_visit',...Object.keys(ids)],out={};
function capture(){
 const calls=[];
 const db={prepare(sql){const p={sql,params:[],bind(...args){this.params=args;return this},all(){calls.push({sql:this.sql,params:this.params});return {results:[]}}};return p},batch:ps=>ps.map(p=>p.all())};return {db,calls};
}
let {db,calls}=capture();await devPopularity(db,now,ids);out.popularity={old:calls[2],new:calls[1],ready:calls[0],labels:popularityPlan(now,Object.keys(ids)).labels,ids};
({db,calls}=capture());
const lo=0,hi=now+1,start=0;const old=()=>db.prepare("SELECT date(e.created/1000,'unixepoch','+9 hours') k,j.key metric,SUM(CAST(j.value AS INTEGER)) n FROM zero_events e,json_each(e.delta_json) j WHERE e.created>=? AND e.created<? AND j.key IN ("+keys.map(()=>'?').join(',')+") GROUP BY k,j.key").bind(lo,hi,...keys).all();
await countsRows(db,lo,hi,keys,'day',start,old);out.overview={old:calls[2],new:calls[1],ready:calls[0]};
({db,calls}=capture());await visitTotal(db,today-30*DAY,now);out.visits={old:calls[2],new:calls[1],ready:calls[0]};
console.log(JSON.stringify(out));
