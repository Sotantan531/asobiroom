import {fielders,bases,path} from './flight.js';
import {cap} from './clubs.js';
const mix=(x,a,b)=>a+(b-a)*x;
export function location(q,event,pitch=0){
  if(q<.42)return null;
  if(q<1){
    const u=(q-.42)/.58,bend=u*u*u;
    const target=[.025,.12,-.039][pitch];
    return [-.6*(1-u)+target*u+(pitch===1?.368*Math.sin(u*Math.PI):0),
      2.096+.564*u-.337*u*u-(pitch===2?1.587:1.343)*bend,
      -17.737+u*17.737];
  }
  if(!event?.shot)return [0,.98,-Math.min(2,(q-1)*18)];
  return path(event,event.ruling.stop*Math.min(1,q-1));
}
export function fielderPose(q,event,i){
  const [x,z]=fielders[i];
  const e=event?.ruling;
  if(!e?.spot||q<=1||e.fielder!==i)return [x,0,z];
  const f=Math.min(1,(q-1)*e.stop/e.pickup);
  return [mix(f,x,e.spot[0]),Math.max(0,(f-.91)*11*(e.spot[1]-1.67)),mix(f,z,e.spot[2])];
}
export function runnerPose(q,event,i,prior){
  if(i&&!prior[i-1])return null;
  let [x,z]=bases[i];
  const advance=event?.ruling.bases||0;
  if(!advance||q<1)return i?[x,0,z]:null;
  const step=Math.min(advance,4-i);
  const d=cap((q-1)*step*1.027,0,step);
  const from=i+Math.min(Math.floor(d),step-1);
  const ratio=d+i-from;
  const a=bases[from],b=bases[(from+1)%4];
  return [mix(ratio,a[0],b[0]),.123*Math.abs(Math.sin(d*14)),mix(ratio,a[1],b[1])];
}
