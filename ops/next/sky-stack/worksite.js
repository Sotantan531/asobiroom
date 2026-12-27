import {BASE,H,clamp,ease,mix,tolerance} from '../../labs/sky-stack/floors.js';
import {line,orb,bloom,glint,box} from '../../labs/life-jackpot/paint.js';
import {sample,block,gravity,slow} from './lift.js';
import {ship} from './skyship.js';
import {rng} from './cities.js';
import {camera,tile,plate,prism,poly,center,strut,tree,floor,roof,inset} from './scene-kit.js';

export const cameras=['立体','横から','上から'];
export function filmstrip(run){
  let length=0;
  const frames=run.rows.map(row=>{
    const look=Math.min(1040,row.tick/(row.focused?slow:1));
    const start=length,drop=start+look,impact=drop+row.release.time*1000;
    length=impact+(row.result.miss?1450:row.n===run.spec.goal-1?970:550);
    return {start,drop,impact,end:length,row};
  });
  return {frames,length};
}
export function rewind(strip,position){
  const frame=strip.frames.find(f=>f.end>position)||strip.frames.at(-1);
  const {row,drop,impact}=frame;
  const {stage,focused}=row;
  const tick=row.tick+Math.min(0,position-drop)*(focused?slow:1);
  const moving=position<drop;
  return {stage,row,moving,tick,release:moving?sample(stage,tick):row.release,
    flight:Math.max(0,(position-drop)/1000),age:(position-impact)/1000};
}
export function suspend(run,tick){
  return {stage:run.stage,release:sample(run.stage,tick),moving:true,tick,flight:0,age:-1};
}
function forecast(cam,stage,release,guide,fall){
  const {p,axis}=stage,{c,s}=cam;
  const surface={...p,y:p.y+.012};
  const ghost={...surface,[axis]:p[axis]+release.delta};
  const swatch={...surface};
  const span=axis==='x'?'a':'b';
  const size=p[span],q=size-Math.abs(release.delta);
  plate(cam,inset(surface,.032),'#fffbd641','#fff6c8',Math.max(.76,s*.022));
  const [x,y,z]=center(surface);
  for(const [a,b] of [[1,0],[0,1]])strut(cam,[x-p.a*a*.26,y,z-p.b*b*.26],[x+p.a*a*.26,y,z+p.b*b*.26],'#fffde5',.04);
  if(!guide)return;
  const ink=q<=0?'#ce264a':Math.abs(release.delta)<=tolerance(size)?'#fff46c':'#f2feff';
  if(q>0){
    swatch[axis]=Math.max(p[axis],ghost[axis]);
    swatch[span]=q;
    plate(cam,swatch,'#1d487942');
  }
  c.save();c.setLineDash([4,3]);
  plate(cam,ghost,q<=0?'#d9274135':'#fff7bc33','#153a64',Math.max(2.7,s*.059));
  plate(cam,ghost,null,ink,Math.max(1.43,s*.03));
  c.restore();
  const flow=center(ghost);
  if(fall>0)return;
  c.save();c.setLineDash([2.1,2.4]);
  const path=[center(block(stage,release))];
  for(let i=1;i<=14;i++)path.push(center(block(stage,release,i/14*release.time)));
  for(let i=1;i<path.length;i++)strut(cam,path[i-1],path[i],'#143366bc',.049);
  c.restore();
  orb(c,...cam.at(...flow),Math.min(5,s*.065),'#ffe655','#8d522b',1);
}
function rig(cam,stage,release,flight,t){
  const {p,axis,cable,height}=stage,{c,s}=cam;
  const [x,y,z]=center(p);
  const peak=y+H+cable+height;
  const rail=(distance,h)=>[x+(axis==='x'?distance:0),peak+h,z+(axis==='z'?distance:0)];
  const beam=(a,b,r=.053)=>{
    strut(cam,a,b,'#613745',r+.052);
    strut(cam,a,b,'#ffb13e',r);
  };
  const edge=3.95;
  for(let j=0;j<13;j++){
    const center=(j+.5)*edge*2/13-edge;
    beam(rail(center-edge/13,.05),rail(center,.35),.033);
    beam(rail(center,.35),rail(center+edge/13,.05),.033);
  }
  for(const h of [.05,.35])beam(rail(-edge,h),rail(edge,h),.084);
  ship(cam,rail,edge,t);
  const at=release.cart;
  const [a,b,d]=rail(at,.19);
  const carrier={x:a-.23,y:b+.14,z:d-.23,a:.46,b:.46};
  prism(cam,carrier,.38,['#ffed7e','#fe932a','#db492a'],'#602635');
  const [u,v]=cam.at(a,b-.05,d);
  orb(c,u,v,s*.103,'#203655','#ffbd3d',s*.022);
  orb(c,u,v,s*.054,'#f8d75e');
  const pos=block(stage,release);
  const hook=center(pos);
  const arrived=ease(flight/.34);
  const anchor=rail(at,-.17);
  const tip=hook.map((v,i)=>mix(v,anchor[i],arrived));
  beam(rail(at,-.06),tip,.033);
  if(!flight){
    const handles=tile(cam,inset(pos,.115));
    const p=cam.at(...tip);
    for(const q of handles)line(c,...p,...q,'#feffebab',Math.max(.7,s*.024));
  }
  orb(c,...cam.at(...tip),Math.max(1.5,s*.08),'#ffb747','#783032',1);
  const dir=release.air<0?-1:1,flag=rail(-edge*.86,.42);
  strut(cam,flag,rail(-edge*.86,.93),'#614151',.044);
  const [fx,fy]=cam.at(...rail(-edge*.86,.93));
  const momentum=Math.abs(release.air)/16;
  const u1=fx+Math.sign(axis==='x'?cam.cx:-cam.sx)*dir*s*(.14+.49*momentum);
  const y1=fy+s*(.24-Math.min(momentum,.8)*.27+Math.sin(t/88)*momentum*.045);
  poly(c,[[fx,fy],[u1,y1],[u1,y1+s*.119],[fx,fy+s*.176]],'#f75040','#7f2d38',.72);
  line(c,fx,fy+s*.095,u1,y1+s*.066,'#fff2d4',.94);
}
function sparks(cam,p,row,age,reduced){
  if(reduced||age<0||age>.83||!p)return;
  const {c,s}=cam;
  const random=rng(45435+row.n);
  const perfect=row.result.perfect;
  c.save();
  c.globalAlpha=clamp(1-age/.83);
  if(perfect)plate(cam,inset(p,-age*.38,.013),null,'#fbffda',Math.max(.9,s*.064*(1-age)));
  for(let j=0;j<(perfect?24:9);j++){
    const t=age-random()*.1;
    const a=random()*6.283;
    const speed=.65+random()*1.91;
    const [x,y]=cam.at(p.x+p.a/2+Math.cos(a)*(p.a*.5+t*speed),p.y+t*(3+random())-4.4*t*t,
      p.z+p.b/2+Math.sin(a)*(p.b*.5+t*speed));
    if(t<0)continue;
    if(perfect)glint(c,x,y,s*(.07+random()*.094),j%2?'#fff5ae':'#ffffff');
    else orb(c,x,y,s*.054,'#fffde5');
  }
  c.restore();
}

function fragment(cam,zone,row,seconds){
  if(seconds<0||seconds>1.8)return;
  const {result,stage,release}=row,{axis}=stage;
  const p=result.cut;
  if(!p)return;
  // Follow a split piece about its own centre. It carries the horizontal
  // speed at contact on a miss and is deflected outward on a partial cut.
  const side=Math.sign(result.delta)||1;
  const horizontal=release.vx+release.ax*release.time;
  const speed=result.miss?horizontal:.88*side+.21*horizontal;
  const dy=(release.vy-gravity*release.time)*(result.miss?1:.42);
  const chunk={...p,[axis]:p[axis]+speed*seconds+.5*release.ax*seconds**2,
    y:p.y+dy*seconds-.5*gravity*seconds**2};
  const angle=(result.miss?1.2:2.59)*side*seconds;
  cam.c.save();cam.c.globalAlpha=clamp(1.8-seconds);
  floor(cam,chunk,zone,false,false,angle);
  cam.c.restore();
}

function terrace(cam,zone,dark,t){
  const base={x:-3.12,z:-3.12,y:-.47,a:6.24,b:6.24};
  prism(cam,base,.78,['#7298ae','#21567b','#224670'],'#1d436a');
  prism(cam,inset(base,-.015,.055),.12,['#a3b68a','#5d9d89','#305979']);
  plate(cam,inset(base,.084,.072),'#9ba9b3','#f3e5ab',.9);
  for(let i=0;i<6;i++){
    plate(cam,{x:-3.02,z:-2.97+i,y:-.4,a:.26,b:.39},'#fff7aa');
    plate(cam,{x:-3.02+i,z:-3.04,y:-.4,a:.48,b:.19},'#fff7aa');
  }
  for(let j=0;j<5;j++)tree(cam,-2.55,-.43,2.61-j*1.21,.66+j*.081,zone);
  for(const z of [-2.65,2.65]){
    const shade=dark?'#fd7466':'#e77a27';
    for(const x of [-1.78,.38]){
      const q={x,z:z-.14,y:-.19,a:1.34,b:.29};
      prism(cam,q,.25,['#fee08b',shade,'#ba3932']);
    }
  }
}

export function buildView(view,area,state){
  const {c}=view;
  const {run,moment,t,mode=0,reduced,complete=false,crown=0,whole=false}=state;
  const {zone,plot,guide}=run.spec,dark=state.time===2;
  const {stage,row,release,moving,flight,age}=moment||{};
  const top=stage?.p||run.stack.at(-1);
  const landed=row?.result?.q;
  const after=landed&&age>=0;
  const a=center(top),b=center(after?landed:top);
  const origin=whole?[0,(run.stack.at(-1).y+1.3)*.5,0]:a.map((n,i)=>mix(n,b[i],after?ease(age/.4):0));
  const side=mode===1,plan=mode===2;
  const yaw=side?stage?.axis==='z'?-Math.PI/2:0:.78539816339;
  const pitch=side?.11:plan?1.361:.517;
  const size=whole?Math.min(area.w/9.6,area.h/(8.3+origin[1]*1.5)):
    Math.min(area.w/(side?11.65:10.64),area.h/(plan?11.3:side?6.56:9.01));
  if(size<1)return;
  const baseY=area.y+area.h*(whole?.5:side?.634:plan?.535:.572);
  const cam=camera(c,area.x+area.w/2,baseY,size,yaw,pitch,origin);
  const cutFront=stage&&Math.sign(row?.result.delta)*(stage.axis==='x'?cam.sx:cam.cx)>=0;
  c.save();c.lineJoin='round';
  if(!whole&&stage&&!moving)rig(cam,stage,release,flight,t);
  if(!cutFront&&row)fragment(cam,zone,row,age);
  if(cam.at(0,0,0)[1]<view.h+size*3.7)terrace(cam,zone,dark,t);
  for(const p of run.stack){
    if(p.number>top.number&&!after)break;
    if(p.number>top.number+1)break;
    const [x,y]=cam.at(...center(p));
    if(y<view.h+size*3.6)floor(cam,p,zone,dark);
  }
  if(after)sparks(cam,landed,row,age,reduced);
  if(complete||(after&&run.won&&landed?.number===run.spec.goal&&age>.31))
    roof(cam,run.stack.at(-1),zone,crown,t,plot);
  if(stage&&age<0){
    forecast(cam,stage,release,guide||state.replay,flight);
    const body=block(stage,release,flight);
    floor(cam,body,zone,dark,true);
    if(moving)rig(cam,stage,release,flight,t);
  }
  if(cutFront&&row)fragment(cam,zone,row,age);
  c.restore();
}

export function gauge(marker,stage,release,direction){
  const {p,axis}=stage;
  const size=axis==='x'?p.a:p.b;
  const limit=Math.max(3.87,size);
  const dx=Math.round(clamp(direction*release.delta/limit,-1,1)*477)/10;
  const half=size/limit*47.7;
  const perfect=tolerance(size)/limit*47.7;
  const wide=half.toFixed(3)+'%';
  if(marker.style.getPropertyValue('--half')!==wide){
    marker.style.setProperty('--half',wide);
    marker.style.setProperty('--precise',Math.max(.76,perfect).toFixed(3)+'%');
  }
  marker.style.setProperty('--cursor',50+dx+'%');
  const status=Math.abs(release.delta)<=tolerance(size)?'perfect':Math.abs(release.delta)<size?'overlap':'miss';
  if(marker.dataset.grade!==status)marker.dataset.grade=status;
}
