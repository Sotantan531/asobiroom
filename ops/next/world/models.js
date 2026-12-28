import * as T from '../vendor/three-0.170.0.js';
import {parks} from './atlas.js';
import {points,roads} from './walk.js';
const pi=Math.PI,full=2*pi;
const navy='#223961',chalk='#fffee9',red='#ff5838',mint='#38cabe',yellow='#ffce33',gold='#ffa628',pine='#145453';
const steel='#496486',ink='#192b4b',cream='#ffe3b0',warm='#fff0a0',aqua='#55e5ed';
const sin=Math.sin,cos=Math.cos;
const tones=[red,yellow,mint,'#5970e4','#f377ab',gold,navy,'#50aad9'];
const leaf=[['#268e8c','#4bb6a7','#368899'],['#ff78a1','#ffadd2','#95c95a'],
  ['#48bb77','#8aca55','#179a83'],['#f2613f','#ed9425','#ebbf35']];
function tree(p,x,z,h,k,t){
  const d=leaf[k][t%3];
  p.shadow(x+.07,z-.08,h*.95,h*.86);
  p.drum(x,h*.20,z,h*.057,h*.4,'#93502f',1,8);
  if(t%2===0){
    for(let j=0;j<3;j++){
      const y=h*(.45+j*.214);
      p.drum(x,y,z,h*(.32-j*.055),h*.47,d,0,8);
      if(k===0)p.drum(x,y+.06*h,z,h*(.264-j*.046),h*.39,chalk,0,8);
    }
  }else{
    p.stone(x,h*.61,z,h*.32,h*.4,h*.32,d);
    p.stone(x+.12*h,h*.65,z+.065*h,h*.22,h*.24,h*.24,leaf[k][(t+1)%3]);
    if(k===0)p.stone(x,h*.83,z,h*.29,h*.2,h*.29,chalk);
  }
}
function post(p,x,z,h,night){
  p.drum(x,h*.5,z,.058,h,navy,1,8);
  p.drum(x,.09,z,.14,.18,navy,1,8);
  p.drum(x,h,z,.14,.1,navy,1,8);
  p.ball(x,h+.17,z,.16,.2,.16,night?warm:chalk,true);
  p.drum(x,h+.4,z,.2,.15,navy,0,8);
  if(night)p.glow(x,h+.24,z+.13,1.18,1.18,yellow);
}
function flag(p,x,y,z,h,color){
  p.drum(x,y+h/2,z,.044,h,chalk,1,8);
  p.ball(x,y+h,z,.09,.09,.09,yellow);
  for(let i=0;i<5;i++)
    p.box(x+.075+i*.125,y+h-.27,z+.06*sin(i*1.6),.14,.39-.058*i,.065,color,0,0,0,true);
}
function base(p,d,book,night){
  const center=d.i===8,k=book.when.palette;
  const r=center?4.53:4;
  const lawn=d.i===3?'#5b7b84':d.i===7?'#89b39b':['#d8eee7','#9cdb86','#7ad670','#dec675'][k];
  p.set(d.x,0,d.z);
  p.drum(0,-.81,0,r*1.052,.10,night?'#479dc2':'#c1fff3',1,32,0,0,true);
  p.drum(0,-.48,0,r,.64,'#e99059',1,32);
  p.drum(0,-.27,0,r+.025,.16,'#ffd37d',1,32);
  p.drum(0,-.114,0,r+.016,.22,lawn,1,32);
  p.drum(0,.003,0,r*.802,.012,cream,1,32);
  p.ring(0,.025,0,r*.79,'#fff6d1',true,.025);
  const neighbours=roads.filter(e=>e.includes(d.i)).map(e=>points[e.find(k=>k!==d.i)]);
  for(const e of neighbours){
    const a=Math.atan2(e.x-d.x,e.z-d.z);
    p.box(sin(a)*r*.72,.015,cos(a)*r*.72,1.6,.03,r*.57,cream,a);
  }
  if(!center){
    const score=book.regions[d.i];
    p.drum(0,.035,2.82,.86,.05,chalk,1,20);
    p.drum(0,.074,2.82,.733,.05,d.color,1,20);
    p.ring(0,.11,2.82,.55,score.month?yellow:chalk,true,.055,true);
    for(let j=0;j<6;j++){
      const dx=(j<3?1:-1)*(1.12+.32*(j%3)),z=2.45-(j%3)*.21;
      p.drum(dx,.075,z,.14,.13,j%3+(j<3?0:3)<score.played?yellow:'#ffffff',1,8);
    }
    for(let i=0;i<17;i++){
      const a=i/17*full,x=sin(a)*3.66,z=cos(a)*3.66;
      if(neighbours.some(e=>Math.cos(a-Math.atan2(e.x-d.x,e.z-d.z))>.928))continue;
      if(i%2===0&&z<.83)tree(p,x,z,1.65+.58*sin(i*1.56),k,i/2+d.i);
      else if(i===3||i===14||i===7)post(p,x,z,1.28,night);
      else{
        p.stone(x,.23,z,.49,.4,.45,d.i===3?navy:pine);
        for(let j=0;j<3;j++){
          const t=j*2.65;
          p.ball(x+.23*cos(t),.51,z+.22*sin(t),.128,.135,.124,
            k===0?chalk:tones[(d.i+i+j)%6]);
        }
      }
    }
    p.shadow(.18,-.62,6.4,5.1,.063);
    if(score.month)flag(p,-2.45,0,1.16,1.7,yellow);
  }
}
function infrastructure(p,book,night){
  for(const d of points)base(p,d,book,night);
  for(const [a,b] of roads){
    const from=points[a],to=points[b],x=to.x-from.x,z=to.z-from.z;
    const d=Math.hypot(x,z);
    p.set(from.x,0,from.z,Math.atan2(x,z));
    const edge=b===8?4.46:3.92;
    const len=d-3.87-edge;
    const mid=3.87+len/2;
    p.box(0,-.21,mid,1.84,.4,len,'#814e42');
    const n=Math.ceil(len/.32);
    for(let i=0;i<n;i++)
      p.box(0,.013,3.87+len*(i+.5)/n,1.98,.075,len/n-.018,i%2?'#ffbe70':'#ffda94');
    for(const sign of [-1,1]){
      const x=sign*.88;
      p.box(x,.41,mid,.08,.075,len,chalk);
      for(let i=0;i<=2;i++){
        const z=3.88+i*len/2;
        p.drum(x,-.14,z,.085,1.46,navy,1,8);
        p.ball(x,.6,z,.098,.095,.1,i===1?red:yellow,night);
      }
    }
  }
  p.set(0,0,0);
}

// The entrance takes its silhouette and colours from Asobiroom's own mark.
function gate(p,book,night){
  p.shadow(.1,-.3,5.9,5.7);
  p.drum(0,.1,0,1.8,.2,navy,1,32);
  p.drum(0,.26,0,1.71,.13,cream,1,32);
  p.drum(0,.34,0,1.6,.095,'#2cc6ce',1,32);
  p.ring(0,.42,0,1.56,chalk,true,.04);
  for(let i=0;i<8;i++){
    const a=i*full/8;
    const x=sin(a),z=cos(a);
    const on=!!book.regions[i].month;
    p.drum(x*1.42,.55,z*1.42,.155,.34,on?gold:navy,1,8);
    p.ball(x*1.42,.79,z*1.42,.15,.18,.15,on?yellow:chalk,true);
    if(night&&on)p.glow(x*1.42,.8,z*1.42,.91,.91,yellow);
    const d=(i+.5)*full/8;
    if(i%2)post(p,3.85*sin(d),3.85*cos(d),1.55,night);
    else tree(p,3.83*sin(d),3.83*cos(d),2,book.when.palette,i);
  }
  p.drum(0,.78,0,.99,.94,gold,1,20);
  p.drum(0,1.18,0,1.07,.24,chalk,1,20);
  p.ring(0,2.62,0,1.81,yellow,false,.12,true);
  p.ring(0,2.62,-.19,1.84,gold,false,.12);
  p.box(-.2,2.27,0,1.62,1.69,.52,ink);
  p.drum(-.2,3.1,0,.81,.52,ink,1,32,pi/2);
  for(const x of [-.64,-.22]){
    p.ball(x,2.67,.28,.17,.225,.065,chalk);
    p.ball(x+.07,2.7,.342,.076,.105,.048,ink);
  }
  p.box(.58,2.46,.57,1.04,2.24,.19,red,-.57);
  p.ball(.89,2.44,.9,.099,.1,.09,navy);
  for(let i=0;i<9;i++){
    const a=i*pi/8;
    p.ball(1.8*cos(a),2.62+1.8*sin(a),.205,.072,.072,.068,chalk,true);
  }
}
function stadium(p){
  p.drum(0,.45,-.17,2.36,.83,'#1a6797',1,32);
  p.drum(0,.77,-.17,2.42,.24,chalk,1,32);
  p.drum(0,.92,-.17,2.26,.1,'#1caf88',1,32);
  p.ring(0,.99,-.17,2.11,chalk,true,.018);
  for(let i=0;i<19;i++){
    const a=pi*(i/18+.5);
    const c=i%3===0?chalk:i%3===1?red:navy;
    p.box(sin(a)*2.16,1.15,cos(a)*2.16-.17,.36,.52,.53,c,a);
  }
  for(const x of [-2.1,2.1]){
    p.drum(x,1.48,-1.15,.10,2.91,navy,1,8);
    p.box(x,2.91,-1.15,1.3,.8,.26,steel);
    for(let i=0;i<3;i++)for(let j=0;j<2;j++)
      p.box(x-.39+i*.39,2.75+j*.32,-.99,.29,.23,.11,warm,0,0,0,true);
  }
  for(const [x,z,h] of [[-1,-.65,.82],[.32,-1,.86],[-.45,.04,1]]){
    p.ball(x,1+.82*h,z,.44*h,.83*h,.44*h,chalk);
    p.drum(x,1+1.76*h,z,.19*h,.72*h,chalk);
    for(let i=0;i<2;i++)p.drum(x,1+(1.56+i*.24)*h,z,.202*h,.115*h,red);
    p.ball(x,1+2.22*h,z,.28*h,.35*h,.28*h,chalk);
  }
  p.ball(.91,1.64,.69,.78,.78,.78,'#eb3559');
  for(const [x,y,z] of [[.67,2.27,1.09],[1.02,2.32,1.07],[.91,2.03,1.35]])p.ball(x,y,z,.096,.097,.099,ink);
}

function carnival(p,d,kit,night,tick){
  const {pen,scene}=kit;
  const wheel=new T.Group();
  wheel.position.set(d.x,2.71,d.z-.56);
  scene.add(wheel);
  const rim=pen(wheel);
  for(const z of [-.28,.28]){
    rim.ring(0,0,z,2.03,chalk,false,.037);
    rim.ring(0,0,z,1.91,red,false,.018);
    rim.ring(0,0,z,.69,yellow,false,.066,true);
  }
  const cabins=[];
  for(let i=0;i<10;i++){
    const c=tones[i%6],angle=full*i/10,x=sin(angle)*2,z=cos(angle)*2;
    rim.beam(0,0,0,x,z,.25,.033,chalk);
    rim.beam(x,z,-.33,x,z,.33,.067,navy);
    rim.ball(x,z,.35,.09,.09,.09,warm,true);
    const group=new T.Group();
    group.position.set(x,z,0);
    wheel.add(group);
    const q=pen(group);
    q.box(0,-.43,0,.55,.53,.59,c);
    q.box(0,-.36,.31,.42,.24,.04,night?warm:'#227298',0,0,0,night);
    q.box(0,-.14,0,.66,.1,.68,chalk);
    q.finish();
    cabins.push(group);
  }
  rim.finish();
  for(const s of [-1,1]){
    p.beam(s*1.45,0,.07,0,2.71,.07,.13,red);
    p.beam(s*1.32,0,-1.3,0,2.71,-1.3,.13,red);
    p.box(s*1.32,.2,.15,.65,.34,.66,chalk);
  }
  p.drum(0,2.71,-.54,.36,1.85,red,1,20,pi/2);
  p.drum(0,2.71,.39,.26,.13,yellow,1,20,pi/2,0,true);
  p.box(0,.48,1,1.5,.96,.74,navy);
  for(let i=-3;i<=3;i++)p.box(i*.25,1.02,1,.255,.17,1.11,i%2===0?red:chalk,0,0,.12);
  tick.push(t=>{
    wheel.rotation.z=t*.28;
    for(const car of cabins)car.rotation.z=-t*.28;
  });
}
function observatory(p){
  p.drum(0,.26,0,2.35,.51,navy,1,32);
  p.drum(0,.65,-.24,1.94,.62,'#4076c5',1,32);
  p.drum(0,1.43,-.24,1.48,1.7,chalk,1,32);
  p.drum(0,2.11,-.24,1.54,.2,navy,1,32);
  p.ball(0,2.25,-.24,1.48,1.23,1.48,'#298fe2');
  p.box(0,2.8,-.21,.54,1.19,1.96,navy);
  for(let j=0;j<10;j++){
    const a=j*full/10;
    p.box(sin(a)*1.46,1.42,cos(a)*1.46-.24,.37,.57,.09,j===0?gold:'#135990',a);
  }
  p.box(0,.91,1.41,.59,.93,.35,navy);
  for(let i=0;i<4;i++)p.box(0,.12*i+.05,2.03-.19*i,.99,.19,.25,chalk);
  const tube=(a,b,r,c)=>p.beam(a*1.08,2.6+a*.69,a*1.16-.5,b*1.08,2.6+b*.69,b*1.16-.5,r,c);
  tube(.13,1.54,.36,cream);
  tube(.7,.8,.39,red);
  tube(1.32,1.57,.45,navy);
  tube(1.56,1.59,.349,aqua,true);
  p.ring(-1.45,3.52,-.24,.66,gold,false,.065,false,-.2);
  p.ball(-1.44,3.53,-.24,.4,.42,.4,red);
  p.ball(-.95,3.98,-.25,.17,.17,.17,yellow);
}
function mansion(p,night){
  const wall='#51466d',roof='#2b2950',glint=night?'#fe9354':'#ffcc67';
  p.box(0,1.12,-.27,3.3,2.17,2.48,wall);
  p.box(0,2.33,-.27,3.62,.32,2.78,roof);
  for(const side of [-1,1]){
    const x=side*1.32,h=side>0?2.76:3.4;
    p.drum(x,h/2,.04,.79,h,'#675484',1,8);
    p.drum(x,h-.04,.04,.87,.22,roof,1,8);
    p.drum(x,h+.71,.04,1.02,1.6,roof,0,8);
    p.ball(x,h+1.55,.04,.103,.117,.102,yellow);
    for(let i=0;i<2;i++){
      p.box(x,.82+i*1.06,1.016,.31,.56,.08,glint,0,0,0,true);
      p.box(x,.82+i*1.06,1.067,.39,.073,.07,navy);
      p.box(x-.2,.82+i*1.06,1.04,.058,.64,.07,roof);
      p.box(x+.2,.82+i*1.06,1.04,.058,.64,.07,roof);
      if(night)p.glow(x,.82+i*1.06,1.17,1.3,1.3,glint);
    }
  }
  p.box(0,.71,1.07,.85,1.41,.35,ink);
  p.drum(0,1.26,1.05,.426,.37,ink,1,20,pi/2);
  p.drum(0,2.11,1.21,.3,.18,chalk,1,20,pi/2,0,true);
  p.beam(0,2.1,1.33,.13,2.23,1.33,.036,navy);
  for(const x of [-.15,.15])p.ball(x,.98,1.29,.085,.095,.055,glint,true);
  p.drum(.01,2.76,-.48,1.64,.97,roof,0,8);
  for(const sign of [-1,1]){
    p.box(sign*.72,.49,1.47,.15,.96,.16,steel);
    p.ball(sign*.72,.98,1.47,.13,.146,.13,glint,true);
    p.box(sign*2.18,.38,1.34,.5,.8,.3,'#7e89a0',0,sign*.12);
  }
}

function circus(p,night){
  p.drum(0,.14,-.12,2.18,.28,navy,1,32);
  p.drum(0,1,-.12,1.96,1.74,chalk,1,32);
  for(let j=0;j<24;j++){
    const a=j*full/24;
    const c=j%2?chalk:red;
    if(j>1&&j<23)p.box(1.93*sin(a),1.1,1.93*cos(a)-.12,.53,1.65,.18,c,a);
    p.awning(0,2.49,-.12,2.23,1.22,24,a,c);
    p.ball(sin(a)*2.03,1.88,cos(a)*2.03-.12,.32,.3,.32,c);
    p.ball(sin(a)*2.19,1.97,cos(a)*2.19-.12,.078,.08,.08,warm,night);
  }
  p.drum(0,1.84,-.12,2.19,.16,red,1,32);
  p.box(0,.97,1.87,1.12,1.75,.19,navy);
  p.drum(0,1.58,1.97,.52,.08,navy,1,20,pi/2);
  p.drum(0,3.12,-.12,.3,.27,yellow);
  flag(p,0,3.21,-.12,1.51,red);
  for(let i=0;i<5;i++){
    const side=i<3?-1:1,x=2.07*side,z=.65;
    const a=x+sin(i*2.5)*.38,y=2.58+.64*cos(i*2.6);
    p.beam(x,0,z,a,y,z,.017,navy);
    p.ball(a,y,z,.34,.43,.36,tones[i]);
    p.ball(a-.14,y+.16,z+.25,.076,.11,.07,chalk,true);
  }
}
function castle(p){
  p.box(0,.81,-.19,3.37,1.62,2.54,cream);
  p.box(0,1.93,-.75,1.56,3.8,1.5,chalk);
  p.box(0,3.65,-.76,1.7,.62,1.67,'#5674db',0,0,.26);
  p.drum(0,4.22,-.76,1.27,.96,navy,0,4);
  flag(p,0,4.67,-.76,1.05,yellow);
  for(let t=0;t<4;t++){
    const x=t%2===0?-1.54:1.54,z=t>1?-1.16:.85,h=t>1?3.46:2.27;
    p.drum(x,h/2,z,.61,h,chalk,1,12);
    p.drum(x,h-.1,z,.704,.41,cream,1,12);
    p.box(x,h-.83,z+.59,.21,.41,.08,navy);
    if(t>1)p.drum(x,h+.8,z,.93,1.52,'#3b6fc6',0,8);
    else for(let i=0;i<8;i++){
      const a=i*full/8;
      p.box(x+.56*sin(a),h+.23,z+.56*cos(a),.25,.38,.25,chalk,a);
    }
  }
  p.box(0,.6,1.17,1,1.25,.21,navy);
  p.drum(0,1.14,1.17,.49,.21,navy,1,20,pi/2);
  p.box(0,2.41,.015,.45,1.47,.13,red);
  p.ball(0,2.69,.15,.17,.17,.096,yellow);
  for(const x of [-.51,.51])p.box(x,2.74,.038,.2,.62,.1,navy);
}

function temple(p){
  p.drum(0,.08,-.27,2.32,.12,mint,1,32);
  p.box(0,.23,-.55,3.29,.46,2.58,cream);
  for(const x of [-1.35,-.63,.63,1.35]){
    for(const z of [-1.31,.39])p.box(x,1.22,z,.16,1.55,.16,red);
    p.box(x,1.28,.41,.19,.12,.21,gold);
  }
  p.box(0,1.3,-.85,2.4,1.68,1.3,'#fff3b9');
  for(let i=-3;i<=3;i++)p.box(i*.37,1.3,-.18,.05,1.66,.069,navy);
  for(let i=0;i<3;i++)p.box(0,.07+i*.115,1.18-.19*i,1.35,.168,.28,cream);
  for(let tier=0;tier<2;tier++){
    const y=1.97+tier*1.33;
    for(let j=0;j<3;j++){
      const e=j*.56+tier*.9;
      p.box(0,y+j*.22,-.62,4.03-e,.28,3.28-e,pine);
      p.box(0,y+j*.22-.105,-.62,4.07-e,.065,3.33-e,'#88e4b7');
    }
    for(let j=0;j<2;j++){
      const x=(2-tier*.47)*(j*2-1);
      p.box(x,y+.08,-.61,.52,.21,3.32-tier*.9,pine,0,(j*2-1)*.39);
      p.ball(x,y-.24,1-tier*.45,.19,.23,.19,red);
    }
    if(tier===0){
      p.box(0,2.93,-.6,1.95,1.23,1.47,chalk);
      for(const x of [-.8,0,.8])p.box(x,2.88,.15,.11,.92,.16,red);
    }
  }
  p.drum(0,4.01,-.64,.38,.69,gold,0,8);
  p.ball(0,4.45,-.64,.14,.16,.14,yellow);
  for(const sign of [-1,1]){
    const x=sign*1.31;
    p.drum(x,.34,1.52,.39,.2,sign===1?ink:chalk,1,20);
    p.drum(x,.22,1.52,.4,.12,'#ebac69',1,20);
  }
}
function mine(p){
  p.stone(-1.12,1.12,-.6,1.43,2.04,1.48,steel);
  p.stone(.23,1.39,-.96,1.94,2.38,1.63,'#6e7abc');
  p.stone(1.35,.74,-.24,1.26,1.21,1.36,'#474785');
  const colors=['#96fffc','#53a4ff','#de8bff','#ff78ba','#f2fc96'];
  for(let i=0;i<5;i++){
    const x=(i-2)*.77,z=i%2-.91,y=2.02-Math.abs(x)*.36,r=-x*.33;
    const c=colors[i];
    p.drum(x,y+1,z,.53,1.98,c,1,6,0,r);
    p.drum(x-sin(r)*1.32,y+1+cos(r)*1.32,z,.53,.73,c,0,6,0,r);
    p.glow(x-sin(r)*1.64,y+1+cos(r)*1.64,z+.07,1,1,c);
  }
  p.box(0,.79,.81,1.57,1.72,.41,ink);
  p.box(0,1.63,1.06,2.1,.23,.29,'#aa5729');
  for(const s of [-1,1]){
    p.box(s*.86,.85,1.08,.21,1.71,.23,'#ba702a',0,s*.09);
    p.box(s*.42,.13,1.69,.10,.087,1.89,steel);
    p.ball(s*.94,1.72,1.25,.11,.13,.12,warm,true);
    if(s<0)continue;
    p.box(1.57,.48,1.39,.81,.55,.75,red);
    for(let i=-1;i<=1;i++)p.stone(1.55+i*.21,.82,1.41,.22,.246,.24,colors[i+2]);
  }
  for(let j=0;j<5;j++)p.box(0,.086,1.1+j*.32,1.06,.06,.13,'#8c6045');
}
export function buildPark(kit,scene,book,night){
  const p=kit.pen(),tick=[];
  infrastructure(p,book,night);
  gate(p,book,night);
  const draw=[stadium,null,observatory,mansion,circus,castle,temple,mine];
  for(const d of parks){
    p.set(d.x,0,d.z);
    if(d.i===1)carnival(p,d,{pen:kit.pen,scene},night,tick);
    else draw[d.i](p,night);
  }
  p.set(0,0,0);
  for(let i=0;i<47;i++){
    const a=full*i/47+.13,r=18+1.39*cos(i*17.12),x=sin(a)*r,z=cos(a)*r;
    const c=i%4===1?'#68c0b4':i%3===0?'#64c3d9':'#5486ac';
    p.stone(x,-.87,z,.95+.68*Math.abs(cos(i)),.5+.38*sin(37*i),.9,c);
    if(i%3===0)p.stone(x+.74,-.85,z-.64,.63,.54,.51,'#89d1c9');
    if(i%5===2)p.stone(x+.62,-.58,z+.11,.53,.54,.64,chalk);
  }
  p.finish();
  return tick;
}

export function mascot(kit,scene){
  const root=new T.Group();
  scene.add(root);
  const b=kit.pen(root);
  b.shadow(0,0,1.43,.92,.12);
  b.ball(0,.58,0,.322,.39,.29,navy);
  b.ball(0,.61,.14,.24,.29,.19,cream);
  b.ball(0,1.04,0,.41,.41,.4,ink);
  for(const s of [-1,1]){
    b.ball(s*.14,1.04,.373,.122,.163,.08,chalk);
    b.ball(s*.14+.02,1.06,.45,.056,.081,.027,navy);
    b.ball(s*.36,.66,.12,.105,.2,.109,red);
  }
  b.drum(0,1.33,0,.456,.122,yellow,1,20);
  b.ball(0,1.39,0,.365,.193,.368,gold);
  b.ball(0,1.607,0,.086,.087,.086,red);
  b.box(0,.66,-.285,.51,.53,.24,red);
  b.box(0,.72,-.425,.31,.14,.06,yellow);
  b.finish();
  const shoes=[-1,1].map(s=>{
    const foot=new T.Group();
    foot.position.set(s*.147,.209,0);
    root.add(foot);
    const p=kit.pen(foot);
    p.ball(0,0,.048,.146,.125,.204,red);
    p.finish();
    return foot;
  });
  return (walker,moving,reduce)=>{
    root.position.set(walker.pos.x,.086,walker.pos.z);
    root.rotation.y=walker.angle;
    const swing=moving&&!reduce?sin(walker.steps):0;
    for(const [i,foot] of shoes.entries()){
      const v=swing*(2*i-1);
      foot.position.set(i===0?-.135:.135,.209+.112*Math.max(0,v),v*.225);
    }
  };
}
