// Client and DEV Worker share just the moving tool and the admission rules.
// Rails, impact and the fact of a real play are still self-reported.
export const shift='forge-shift', team='forge-team';
export const tickRate=180, deadline=8*tickRate, notches=24;
export const ok=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
export function month(now=Date.now()){
  const d=new Date(now+9*3600000);
  return d.getUTCFullYear()*100+d.getUTCMonth()+1;
}

// Travel distances are in the model's metres. Periods are multiples of
// the physics tick. All cabins use the same 24-section metal cup.
export const tools=[
  // motion, home z, x throw, z throw, period, offset, wind, lateral bias
  [0,2.55,.125,0,576,0,0,0],
  [1,2.57,0,.27,624,5,0,0],
  [2,2.59,.18,.14,816,6,0,0],
  [3,2.55,.14,.18,984,5,0,0],
  [0,2.67,.30,0,552,10,-1.28,0],
  [4,2.57,.26,.15,840,9,0,0],
  [1,2.56,0,.29,528,1,1.15,.082],
  [2,2.60,.215,.24,720,8,0,-.06],
  [3,2.6,.235,.225,720,12,-1.42,0],
  [5,2.54,.245,.19,1008,2,1.08,-.04],
  [4,2.6,.345,.235,744,7,-1.3,.06],
  [5,2.56,.33,.22,864,15,1.34,.05]
];

export function target(line,phase,tick,out={}){
  const [gear,z,xSpan,zSpan,period,initial,wind,x]=tools[line];
  const a=2*Math.PI*((phase+initial)/notches+tick/period);
  const u=Math.sin(a),v=Math.cos(a);
  out.x=x+xSpan*(gear===5?2*u*v:gear===4?u*(1.45-.45*u*u):u);
  out.z=z+zSpan*(gear===3?2*u*v:gear===4?2*v*v-1:gear===1?u:v);
  out.wind=wind;
  out.turn=a;
  return out;
}

export function lines(seed){
  if(!ok(seed,1,2147483647))throw RangeError('Line seed');
  let n=seed;
  return [0,4,8].map(base=>{
    n^=n<<13;n^=n>>>17;n^=n<<5;
    return base+((n>>>0)%4);
  });
}

export function program(c,b,skew,phase){
  if(!ok(c,0,254)||!ok(b,0,475)||![-4,0,4].includes(skew)||!ok(phase,0,notches-1))return false;
  if(c&&c<48)return false;
  if(b&&(!c||b<c+5))return false;
  return true;
}

function aligned(line,phase,t,x,z){
  const point=target(line,phase,t);
  return Math.hypot(point.x*1000-x,point.z*1000-z);
}

// Row layout: close, open, delay, start mark, ending, first descent to
// rim height (tick, x, z), final tick, final x,y,z, relative speed,
// last uninterrupted settled ticks. Distances and speeds in mm and mm/s.
export function inspect(line,row){
  if(!ok(line,0,tools.length-1)||!Array.isArray(row)||row.length!==14)return null;
  const [c,b,d,p,status,t,u,v,stop,x,y,z,speed,dwell]=row;
  if(!program(c,b,d,p)||!ok(status,0,2)||!ok(stop,1,deadline)||!ok(t,0,stop)||
    c>=stop||!ok(x,-1500,1500)||!ok(y,-660,4200)||!ok(z,-1100,4300)||
    !ok(u,-1500,1500)||!ok(v,-1100,4300)||!ok(speed,0,40000)||!ok(dwell,0,33))return null;
  if(!t&&(u!==0||v!==0||y<515)||t&&t<50)return null;
  const centre=t?aligned(line,p,t,u,v):null;
  const radius=aligned(line,p,stop,x,z);
  const win=status===1;
  // Accept up to one millimetre of rounding on comparisons only.
  if(dwell&&(radius>189.5||y>334.5||speed>650))return null;
  if(win){
    if(!c||!b||t<240||b>t||t>stop-33||dwell!==33||y<128||centre>950)return null;
  }else if(dwell>=33||status===2&&stop!==deadline||status===0&&
    (y>211&&Math.abs(x)<1199&&z<3749&&z>-599||radius<187.5&&y>-400))return null;
  const distance=centre===null?null:Math.round(centre);
  const centreBonus=win?Math.max(0,300-2*distance):0;
  const timeBonus=win?Math.max(0,100-Math.max(0,stop-495)):0;
  const score=win?600+centreBonus+timeBonus:0;
  const stars=win?distance<=48?3:distance<=115?2:1:0;
  return {win,distance,centreBonus,timeBonus,score,stars};
}
export function proof(mode,seed,rows){
  return {v:1,mode,seed,rows};
}
export function verify(mode,seed,data,score){
  if(![shift,team].includes(mode)||!ok(seed,1,2147483647)||!ok(score,0,3000)||
      data?.v!==1||data.mode!==mode||data.seed!==seed||
      !Array.isArray(data.rows)||data.rows.length!==3||
      Object.keys(data).sort().join(',')!=='mode,rows,seed,v')return false;
  const ids=lines(seed);
  let sum=0;
  for(let i=0;i<3;i++){
    const hit=inspect(ids[i],data.rows[i]);
    if(!hit)return false;
    sum+=hit.score;
  }
  return score===sum;
}
