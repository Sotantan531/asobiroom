// node --experimental-vm-modules ops/next/reversi/duel.mjs PRIVATE_DEV_MAP
import {fixtures,modules} from '../table-core/test-map.mjs';
import {analyse} from './engine.js';
const {initial,legal,move,counts,choose}=await modules(fixtures(process.argv[2]))('reversi/rules.js');
const openings=[[19,18,17,9],[26,20,29,34],[37,29,21,20],[44,45,46,54]];
let tally=0,w=0,l=0,d=0;
const ms=420;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
for(const opening of openings) for(const us of [1,-1]){
 let board=initial(),turn=1, pass=false,n=0,old=[],now=[],depths=[];
 while(n<60){
   const options=legal(board,turn);
   if(!options.length){ if(pass)break;turn*=-1;pass=true;continue; }
   pass=false;
   let pick;
   if(n<4) pick=options.find(o=>o.i===opening[n]) || options[Math.min(n,options.length-1)];
   else if(turn===us){
     let t=performance.now(),r=analyse(board,turn,{ms,depth:9,multi:false});
     now.push(performance.now()-t);depths.push(r.depth);pick=options.find(o=>o.i===r.rows[0].i);
   }else{
     let t=performance.now();pick=choose(board,turn,20);old.push(performance.now()-t);
   }
   board=move(board,pick,turn);turn*=-1;n++;
 }
 const [b,a]=counts(board),diff=(b-a)*us;
 if(diff>0)w++;else if(diff<0)l++;else d++;
 tally+=diff;
 console.log({opening,us,diff,old:Math.round(mean(old)),now:Math.round(mean(now)),depth:mean(depths).toFixed(2)});
}
console.log({w,l,d,tally});
