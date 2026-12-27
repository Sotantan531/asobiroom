import {H,base,clamp} from '../../labs/sky-stack/floors.js';
import {line,orb,box,bloom} from '../../labs/life-jackpot/paint.js';
import {job} from './cities.js';
import {camera,tile,plate,prism,poly,center,strut,tree,floor,roof,inset} from './scene-kit.js';

const plots=[[-3.48,1.9],[3.48,1.9],[0,-3.64]];
function pedestal(cam){
  const square={x:-6.4,z:-6.4,y:-.51,a:12.8,b:12.8};
  const {c,s}=cam;
  prism(cam,inset(square,-.012,-.36),.47,['#70a6c6','#174071','#0c3163'],'#21376c');
  prism(cam,square,.37,['#80cc84','#377b75','#23536e'],'#336494');
  for(let i=0;i<4;i++){
    const street=[
      {x:-5.84,z:4.32,y:-.5,a:11.68,b:1.37},
      {x:-5.84,z:-1.18,y:-.5,a:11.68,b:.98},
      {x:-.63,z:-1.14,y:-.5,a:1.26,b:5.56},
      {x:5.61,z:-5.65,y:-.5,a:.65,b:11.34}
    ][i];
    plate(cam,street,'#486c8b','#e6e7cb',.9);
    if(i<2)for(let j=0;j<10;j++)plate(cam,{x:-5.4+j*1.14,z:street.z+street.b*.5,y:-.49,a:.71,b:.065},'#ffeaa6');
  }
  for(let j=0;j<6;j++)for(const x of [-1.27,1.27])
    plate(cam,{x,z:4.41+j*.21,y:-.49,a:.43,b:.132},'#fffce7');
  for(const [x,z] of plots){
    const panel={x:x-2.18,z:z-2.18,a:4.36,b:4.36,y:-.44};
    prism(cam,panel,.08,['#b2d1ce','#598aa7','#245274']);
    plate(cam,inset(panel,.03,.01),'#95adbc','#e8f6ee',.85);
  }
  const pts=tile(cam,square);
  for(let i=0;i<4;i++){
    const [x,y]=pts[i],[u,v]=pts[(i+1)%4];
    if(x<u)continue;
    for(let j=1;j<16;j+=2){
      const f=j/16;
      line(c,x+(u-x)*f,y+(v-y)*f+s*.12,x+(u-x)*(f+.047),y+(v-y)*(f+.047)+s*.12,'#cbe7f0',s*.09);
    }
  }
}

function signal(cam,x,z,night){
  const {c,s}=cam;
  strut(cam,[x,-.49,z],[x,.5,z],'#14406a',.08);
  const [u,v]=cam.at(x,.51,z);
  if(night)bloom(c,u,v,s*.45,'#ffdb52',.95);
  orb(c,u,v,s*.098,night?'#fff9a7':'#fff9ea');
}

function crane(cam,x,z,h,selected,t){
  const {c,s}=cam;
  const color=selected?'#ffbf3d':'#dfeef2',rim=selected?'#ae5619':'#52788a';
  const beam=(a,b,w=.07)=>{strut(cam,a,b,rim,w+.045);strut(cam,a,b,color,w)};
  const u=x-1.53,v=z-.27;
  beam([u,0,v],[u,h+.5,v],.16);
  beam([u+.27,0,v+.14],[u+.27,h,v+.14],.11);
  for(let i=0;i<Math.floor(h/.57);i++)beam([u,i*.57,v],[u+.27,(i+.88)*.57,v+.14],.059);
  beam([u-.47,h,v],[u+3.21,h,v],.15);
  beam([u,h+.5,v],[u+2.68,h,v],.048);
  prism(cam,{x:u-.22,y:h+.15,z:v-.22,a:.46,b:.49},.49,
    [color,'#448dbd','#265379'],rim);
  const a=u+1.83+Math.sin(t*.001+x)*.74;
  const bottom=h-1.12+Math.sin(t*.0016+z)*.23;
  strut(cam,[a,h,v],[a,bottom,v],'#133265',.055);
  orb(c,...cam.at(a,bottom,v),Math.max(1.5,s*.083),'#cf472d');
}
function landmark(cam,x,z,zone,phase,t){
  const night=phase===2;
  const {c,s}=cam;
  const k=2.44;
  if(zone===2||zone===1){
    crane(cam,x,z,zone===2?1.52:3.3,true,t);
    prism(cam,{x:x-.61,y:.12,z:z-.54,a:1.4,b:.93},.61,['#fff4c5','#ec8462','#d04e42']);
    return;
  }
  for(const dx of [-1,1])strut(cam,[x+dx*.84,-.51,z],[x,k,z],'#204f77',.19);
  const [u,v]=cam.at(x,k,z);
  const r=s*1.51;
  orb(c,u,v,r,null,'#f9fbf1',Math.max(1.4,s*.13));
  orb(c,u,v,r*.72,null,'#4075a3',Math.max(.7,s*.072));
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6+t*.000245;
    const m=u+Math.sin(a)*r,n=v-Math.cos(a)*r;
    line(c,u,v,m,n,'#f9fbf1',Math.max(.6,s*.064));
    const shade=['#ff663d','#ffcd45','#217bd1'][i%3];
    box(c,m-s*.184,n,s*.37,s*.34,s*.07,shade,'#143b76',.7);
    if(night)bloom(c,m,n,s*.3,'#fff381',1);
  }
  orb(c,u,v,s*.17,'#fff7b5','#275b7c',.8);
}
export function island(view,area,state){
  const {c}=view,{zone,plot,time,runs,crown,t,labels,rotate}=state;
  const angle=Math.PI*.25+rotate*Math.PI/2;
  const preview=camera(c,0,0,1,angle,.517);
  const refs=[];
  refs.push(...tile(preview,{x:-6.5,z:-6.5,a:13,b:13,y:-1.45}));
  const layouts=plots.map(([x,z],i)=>{
    const spec=job(zone*3+i);
    const run=runs[spec.id];
    const selected=plot===i&&labels;
    const h=run?.won?run.stack.at(-1).y+3:selected?spec.goal*H+.6:3.6;
    refs.push(...tile(preview,{x:x-1.82,z:z-1.82,a:3.64,b:3.64,y:h}));
    return {x,z,i,spec,run,selected,h};
  });
  refs.push(preview.at(-4.55,4.1,-3.41));
  const top=Math.min(...refs.map(p=>p[1])),bottom=Math.max(...refs.map(p=>p[1]));
  const size=Math.min(area.w/19.6,(area.h-(labels?22:8))/(bottom-top+.77));
  if(size<1)return [];
  const cam=camera(c,area.x+area.w*.5,area.y+area.h*.5-size*(top+bottom)*.5+(labels?10:0),size,angle,.517);
  const {s,depth}=cam,list=[],markers=[];
  const segment=(x,z,draw)=>list.push({distance:depth(x,0,z),draw});
  const cast=tile(cam,{x:-6.44,z:-6.44,a:12.88,b:12.88,y:-1.6});
  poly(c,cast,'#0d2e6677');
  pedestal(cam);
  for(let j=0;j<5;j++){
    for(const x of [-5.99,5.17])segment(x,4.64-2.31*j,()=>signal(cam,x,4.64-2.31*j,time===2));
  }
  for(let j=0;j<4;j++){
    const x=((j*.259+t*.000063)%1)*10.44-5.22;
    const z=4.68+(j%2)*.61;
    segment(x,z,()=>{
      const p={x:x-.38,y:-.21,z:z-.2,a:.83,b:.41};
      const main=['#e44146','#4a65e3','#ff9d49','#15b9bf'][j];
      prism(cam,p,.26,[main,main,'#204879'],'#164469');
      prism(cam,inset(p,.165,.14),.16,['#f7fdfa','#367aa2','#305184']);
    });
  }
  segment(-4.55,-3.41,()=>landmark(cam,-4.55,-3.41,zone,time,t));
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const x=2.88+.98*i,z=-5.33+1.37*j;
    segment(x,z,()=>tree(cam,x,-.5,z,1.13+((i*13+j*5)%6)*.14,zone));
  }
  for(const {x,z,i,spec,run,selected,h} of layouts){
    segment(x,z,()=>{
      const shift=p=>({...p,x:x+p.x,z:z+p.z});
      const site=shift(base());
      floor(cam,site,zone,time===2);
      if(run?.won){
        for(const p of run.stack.slice(1))floor(cam,shift(p),zone,time===2);
        roof(cam,shift(run.stack.at(-1)),zone,crown,t,i);
      }else{
        if(selected){
          const deck={...site,y:spec.goal*H};
          c.save();c.setLineDash([3,3]);
          const ends=tile(cam,deck);
          tile(cam,site).forEach((p,i)=>line(c,...p,...ends[i],'#ffffc5dc',1.3));
          plate(cam,deck,'#fff4a63b','#fffbdd',1.5);c.restore();
        }
        crane(cam,x,z,selected?Math.max(1.8,spec.goal*H*.76):1.83,selected,t);
      }
      if(selected)plate(cam,inset(site,-.028,.005),null,'#ffff9e',clamp(s*.055,1.5,3.8));
      if(labels){
        const [u,v]=cam.at(x,h,z);
        markers[i]={x:u,y:v-2,i,selected};
      }
    });
  }
  list.sort((a,b)=>a.distance-b.distance).forEach(obj=>obj.draw());
  for(const {x,y,i,selected} of markers){
    const r=clamp(s*.44,11,19),fill=selected?'#fff184':'#f4fbff',ink='#0a3463';
    poly(c,[[x-r*.52,y+r*.64],[x+r*.52,y+r*.64],[x,y+r*1.47]],fill,ink,1.6);
    orb(c,x,y,r,fill,ink,2);
    c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
    c.font='900 '+Math.round(r*1.14)+'px system-ui';c.fillText(i+1,x,y);
  }
  return markers;
}
