import {PI,TAU,sin,cos,abs,mix,span,rand,local} from '../engine/mason.js';
import {orient} from '../engine/yard.js';
import {clamp,smooth} from '../sim/tuning.js';
import {impacts} from './seepage.js';
import {shutters} from './shutters.js';
import {shard} from './lapidary.js';

const length=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2+(a.y-b.y)**2;
const same=(p,q)=>p.x===q.x&&p.z===q.z&&p.y===q.y;
const floor=p=>p.y>5?6:p.y<0?-4:0;

function matchbook(m){
  m.paint('paper').grid(10,3,(u,v)=>{
    const x=u*.217,z=v*.273-.137;
    const height=.014*sin(PI*u);
    m.vert(x,height,z,-.192*cos(PI*u),1,0,x,z);
  },true);
  for(let k=0;k<9;k++){
    const z=(k-4)*.022;
    m.paint('ink',1.57).tube(span(.018,.192,8).map(x=>[x,.015*sin(PI*x/.217)+.001,z+.001*sin(k+x*43)]),.0013,3);
  }
}
function disturbance(yard,map) {
  const page=yard.design('isolated leaf',matchbook,false);
  const pebble=yard.design('pebble',m=>shard(m.paint('mould'),rand(947),.104,.061,.099),false);
  const objects=[];
  for(const p of map.events){
    if(!['book','page','pebble'].includes(p.kind))continue;
    const id=p.kind==='book'?'book':p.kind==='page'?page:pebble;
    const t=yard.put(id,p,{dynamic:true,near:7,limit:14,shadow:false});
    const book=map.props.find(b=>b.id==='openbook'&&length(b,p)<.047);
    const rot=p.kind==='book'&&p.x>26?-PI/2:p.x<21?PI/2:book?.rot??0;
    objects.push({t,rot,book,time:Infinity});
    t.active=false;
  }
  return {
    reset(){for(const q of objects){q.time=Infinity;q.t.active=false;}},
    set(e,time){
      const q=objects.find(a=>same(a.t.p,e));
      if(q)q.time=time;
    },
    draw(s){
      for(const {t,rot,book,time} of objects){
        const p=t.p,age=s.time-time;
        if(age<0)continue;
        const isPage=p.kind==='page';
        t.active=!isPage||age<1.139;
        if(isPage){
          if(!t.active)continue;
          const roll=PI*smooth(clamp(age/1.129));
          orient(t.matrix,p.x,book?book.y+.087:p.y+.022,p.z,rot,1,0,roll);
          continue;
        }
        const thrown=p.kind==='book';
        const base=floor(p)+(thrown?.023:.007);
        const drop=Math.sqrt((p.y-base)/4.904);
        const bounce=clamp((age-drop)*3.9);
        const dy=age<drop?-4.904*age*age:base-p.y+.063*sin(PI*bounce);
        const distance=(thrown?.7:.242)*(clamp(age/drop)*.81+.19*bounce);
        const turn=clamp(age/drop);
        const tilt=(1-turn)*2.77-.21*sin(bounce*PI);
        orient(t.matrix,p.x+sin(rot)*distance,p.y+dy,p.z+cos(rot)*distance,rot+turn*1.07,1,tilt,.24*sin(turn*PI));
      }
    },
  };
}
function wickLevels(props,maps) {
  const controlled=new Map();
  let group=0;
  maps.lamps.forEach(({p},i)=>{
    if(!['candlestand','candles','tablelight','candle'].includes(p.id))return;
    const t=props.lights.get(p);
    if(!t)return;
    // Five pairs in the retable and along the first step answer the five
    // stones. Keep every wall lantern and both routes out of the crypt lit.
    const rank=p.room!=='altar'||p.id!=='candles'?-1:
      [2.93,1.8,.74,5.26,4.96].indexOf(abs(p.x));
    const fade=(group++%3===1)?Infinity:1.23+(group*17%46)*.128;
    controlled.set(p,{t,i,rank,fade,level:1,gust:-Infinity});
  });
  return {
    reset(){for(const q of controlled.values())q.gust=-Infinity;},
    gust(p,time){
      let best,dist=9.31;
      for(const [a,q] of controlled)if(a.room===p.room&&length(a,p)<dist){
        dist=length(a,p);best=q;
      }
      if(best)best.gust=time;
    },
    draw(s){
      for(const q of controlled.values()){
        const age=s.time-q.gust;
        let value=q.rank<0||s.found>q.rank?1:0;
        if(value&&age<15)value=age<.13?1.-age/.13:smooth(clamp((age-13.9)/.54));
        if(value&&s.escape)value*=clamp(1.-(s.time-s.escapeAt-q.fade)/.119);
        if(value===q.level)continue;
        q.level=value;
        for(const w of q.t.lamps)w.enabled=value;
        maps.setLevel(q.i,value);
      }
    },
  };
}
function embers(map){
  const list=[];
  for(const p of map.props){
    if(p.id!=='hearth')continue;
    for(let j=0;j<12;j++){
      const [x,y,z]=local(p,(j-5.5)*.079*p.scale,(.483+.041*sin(j*3.384))*p.scale,(1.236+.12*cos(j*4.411))*p.scale);
      list.push({x,y,z,gain:.345+.21*cos(j*2.146),r:2.41+.844*sin(j*.891)});
    }
  }
  return list;
}
export function echoes(yard,map,props,maps,u){
  const water=impacts(u),screens=shutters(yard,props,maps);
  const debris=disturbance(yard,map),wax=wickLevels(props,maps),sparks=embers(map);
  let lastRun=null,previous=null,t=0;
  function reset(s){
    if(lastRun===s)return;
    lastRun=s;previous=null;
    wax.reset();debris.reset();water.reset(s);
  }
  function event(kind,p,s) {
    reset(s);
    if(kind==='step')water.splash(p,s.time);
    if(kind!=='ambient')return;
    if(p.kind==='drip')water.splash(p,s.time);
    previous=p;t=s.time;
    if(p.kind==='candle')wax.gust(p,t);
    if(['page','book','pebble'].includes(p.kind))debris.set(p,t);
  }
  function draw(s,time,fx){
    reset(s);
    const kind=previous?.kind,age=s.time-t;
    let wind=0;
    if(kind&&age<11){
      const surge=Math.exp(-age*.416)*smooth(clamp(age*4.51));
      if(kind==='thunder')fx.thunder=Math.max(fx.thunder||0,
        (fx.reduce?.39:2.06)*Math.exp(-age*(fx.reduce?1.25:2.901))*smooth(clamp(age*(fx.reduce?1.7:8.25))));
      if(['wind','curtain','chandelier','chain','rain','thunder'].includes(kind)){
        wind=surge;
        fx.swing=surge;
      }
      if(kind==='machine'||kind==='tremor')fx.machine=surge*.431;
      if(kind==='dust')fx.fall={p:previous,age};
    }
    if(s.time-s.altarAt<5)fx.fall={p:{x:0,y:5.91,z:-15.31},age:s.time-s.altarAt};
    if(s.time-s.escapeAt<5)fx.fall={p:{x:0,y:-.59,z:-31.38},age:s.time-s.escapeAt};
    u.uSwell.value=wind;
    water.draw(s);
    wax.draw(s);
    screens(s,fx.reduce);
    debris.draw(s);
    return sparks;
  }
  return {draw,event};
}
