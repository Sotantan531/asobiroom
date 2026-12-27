import {vault} from '../core/vault.js';
import {measure,contestMonth,monthly,total} from './solstice.js';
const leap=t=>t===null||Number.isFinite(t)&&t>=-12000&&t<=1300;
const stamps=['季節のきざし','時を編む人','輪になって','時報係','渡り星','月詠み','十二夜','暦の達人','千分の一'];
const list=x=>Array.isArray(x)&&x.length===12&&x.every(a=>a===null||a&&leap(a.tap)&&
  Number.isSafeInteger(a.at)&&measure(a.tap).ok);
const latest=x=>x&&Number.isSafeInteger(x.month)&&monthly(x.month).length===3&&
  Array.isArray(x.taps)&&x.taps.length>0&&x.taps.length<=3&&x.taps.every(leap);
function valid(d){
  try{
    return list(d.months)&&Array.isArray(d.last)&&d.last.length<=28&&d.last.every(leap)&&
      d.items&&Object.entries(d.items).every(([i,at])=>stamps[i]&&Number.isSafeInteger(at))&&
      Number.isInteger(d.runs)&&d.runs>=0&&Number.isInteger(d.streak)&&d.streak>=0&&
      (d.series===null||latest(d.series))&&(d.best===null||latest(d.best)&&d.best.taps.length===3)&&
      (d.recent===null||d.recent&&Array.isArray(d.recent.taps)&&d.recent.taps.every(leap)&&
        d.recent.taps.length>0&&d.recent.taps.length<=4&&Number.isInteger(d.recent.month)&&
        d.recent.month>=0&&d.recent.month<12);
  }catch{return false;}
}
export const notes=vault('jumper-lanterns',()=>({
  months:Array(12).fill(null),last:[],items:{},runs:0,streak:0,series:null,best:null,recent:null
}),valid);
export const badges=stamps;
export const sum=d=>d.months.reduce((a,m)=>a+(m?measure(m.tap).stars:0),0);
export async function write(round){
  const {kind,month,taps,own=0,at=Date.now()}=round;
  const received=[],tap=taps[own],result=measure(tap);
  if(kind==='learn'||kind==='invite')return received;
  await notes.change(d=>{
    d.recent={month,taps};
    d.last=[...d.last,tap].slice(-28);d.runs++;
    d.streak=result.ok?d.streak+1:0;
    const add=(i,condition)=>{if(condition&&!Object.hasOwn(d.items,i)){d.items[i]=at;received.push(stamps[i]);}};
    if(kind==='tour'&&result.ok&&(!d.months[month]||measure(d.months[month].tap).ms>result.ms)){
      d.months[month]={tap,at};
    }
    if(kind==='cup'){
      const {series}=round;
      if(series.taps.length<3)d.series=series;
      else{
        if(!d.best||d.best.month<series.month||d.best.month===series.month&&total(series.taps)>total(d.best.taps))
          d.best=series;
        if(d.series?.month===series.month)d.series=null;
      }
    }
    add(0,result.ok);
    add(1,d.streak>=3);
    add(2,taps.length>1&&taps.every(x=>measure(x).ok));
    add(3,kind==='real'&&result.ok);
    add(4,[0,3,6,9].every(i=>d.months.slice(i,i+3).some(Boolean)));
    add(5,d.best&&total(d.best.taps)>=2400);
    add(6,d.months.every(Boolean));
    add(7,sum(d)===36);
    add(8,result.ok&&result.ms<=1);
  });
  return received;
}
export const freshCup=()=>({month:contestMonth(Date.now()),taps:[]});
