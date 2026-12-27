import {evaluate} from './season.js';
const batter=p=>p.previous.half<8&&p.previous.half%2===0;
export const medals=[
  ['cup','金の杯','青波カップで優勝する',(s,a)=>a.rank===1],
  ['bat','虹のバット','大会で本塁打を3本以上打つ',(s,a)=>a.homers>=3],
  ['ace','鉄の肩','相手を無安打、無得点に抑えて勝つ',s=>s.games.some(m=>m.winner===0&&m.hits[1]===0&&m.half<8)],
  ['speed','快速列車','三塁打を打つ',(s,a,p)=>p.some(v=>v.ruling.kind==='three')],
  ['plate','芯の一撃','手動打撃で芯を捉えて安打を打つ',(s,a,p)=>p.some(v=>v.manual&&v.precision&&v.ruling.bases)],
  ['sky','星空の彼方','推定140 m以上の本塁打を打つ',(s,a,p)=>p.some(v=>v.ruling.kind==='hr'&&v.shot.distance>=140)],
  ['four','一振りの奇跡','満塁本塁打を打つ',(s,a,p)=>p.some(v=>v.crossed.length===4)],
  ['freeze','白銀の夏','合宿でフリーズを引く',s=>s.drills.some(d=>d.ice)]
];
export function awards(s){
  const plays=s.games.flatMap(m=>m.record.filter(batter));
  const a=evaluate(s);
  return medals.filter(([,,,ok])=>ok(s,a,plays)).map(([id])=>id);
}
