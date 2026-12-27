import {hangerSegments} from '/dev/refresh/hanger-toss/rig.js?v=20261220';
import {place} from '/dev/refresh/labs/trick-shot-room/plot.js';
import {crossing} from './gates.js';

const palette=['#64ffe1','#ffc24d'];
const steel='#102d39',pink='#ff9bad',tau=Math.PI*2;
const clamp=(v,min,max)=>Math.min(max,Math.max(v,min));
const arc=(p,r,i,n)=>[p[0]+r*Math.cos(i*tau/n),p[1]+r*Math.sin(i*tau/n),p[2]];
const vec=v=>[v.x,v.y,v.z];

// The rings and the light at the hanger's actual body pivot are purely
// optical. No additional collision bodies or forces enter the world.
function models(T,scene){
  const rack=new T.Group();
  const model=(geometry,color,opacity=1)=>{
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,
      depthWrite:opacity===1,toneMapped:false}));
    return mesh;
  };
  const wire=new T.TorusGeometry(1.05,.05,8,56);
  const outer=new T.TorusGeometry(1.12,.04,8,56);
  const rays=new T.TorusGeometry(1.045,.19,8,56);
  const bezel=new T.BoxGeometry(.17,.085,.12);
  const hoops=palette.map(color=>{
    const body=new T.Group();
    const core=model(wire,color);
    const glow=model(rays,color,.19);
    const border=new T.Mesh(outer,new T.MeshStandardMaterial({
      color:'#2e4e58',metalness:.72,roughness:.39
    }));
    const ticks=new T.InstancedMesh(bezel,border.material,8);
    const mark=new T.Matrix4();
    for(let i=0;i<8;i++){
      mark.makeRotationZ(i*tau/8);
      mark.setPosition(...arc([0,0,0],1.21,i,8));
      ticks.setMatrixAt(i,mark);
    }
    body.add(core,border,glow,ticks);
    rack.add(body);
    return {body,core,glow,ticks};
  });
  const light=model(new T.SphereGeometry(.018,12,8),'#fcfff7');
  rack.add(light);scene.add(rack);
  return {rack,hoops,light};
}

export function rings({ui,T,reduce,sound}){
  const ctx=document.getElementById('surface').getContext('2d');
  const {focus}=ui;
  const {project}=focus;
  let set,gate,signs=[],count=0,age=0,pivot=null,ghost=null,cached=[],sample;
  const inside=([x,y,z])=>z>-1&&z<1&&x>-96&&x<focus.width+96&&y>-96&&y<focus.height+96;
  function init(target,compare=null){
    focus.markers(target);
    gate=target;signs=[];count=0;age=0;pivot=null;sample=null;
    set&&(set.rack.visible=!!target);
    if(target){
      cached=target.gates.map(p=>Array.from({length:41},(_,i)=>arc(p,target.size,i,40)));
      if(set)position();
    }
    ghost=compare;
  }
  function position(){
    set.hoops.forEach(({body},i)=>{
      body.position.fromArray(gate.gates[i]);body.scale.setScalar(gate.size);
    });
  }
  function update(film,now=film?.duration,notify=true){
    if(!film)return;
    if(!notify){signs=[];sample=film.sample(now);}
    age=now;
    if(!gate||count===film.count&&notify)return;
    count=film.count;
    const data=film.data;
    for(let i=0;i<2;i++){
      const p=gate.gates[i];
      if(signs[i]||notify&&data[count*9-6]<p[2])continue;
      const c=crossing(film,p);
      if(c.t==null||now<c.t)continue;
      const hit=Math.hypot(c.x,c.y)<=gate.size*1000;
      signs[i]={t:c.t,hit};
      if(hit&&notify)sound.play(i?'swing':'hook',i+1);
    }
  }
  function display({scene,hangers,ready,gpu},filming){
    if(!gate){if(set)set.rack.visible=false;return;}
    if(!filming)ready.visible=!hangers[0].visible;
    pivot=vec(hangers[0].visible?hangers[0].position:ready.position);
    if(!gpu)return;
    if(!set){set=models(T,scene);position();}
    set.rack.visible=true;
    set.light.position.fromArray(pivot);
    set.hoops.forEach(({glow,core,ticks},i)=>{
      ticks.rotation.z=reduce.matches?0:Math.min(age,.86)*(i?-.72:.72);
      const status=signs[i];
      core.material.color.set(!status?palette[i]:status.hit?'#b6ff95':'#ea787c');
      const pulse=!reduce.matches&&status?.hit?clamp(1-(age-status.t)*4,0,1):0;
      glow.material.opacity=.17+.5*pulse;
      glow.scale.setScalar(1+.17*pulse);
    });
  }
  function dot([x,y],r,color){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function line(a,b,color,weight){
    ctx.strokeStyle=color;ctx.lineWidth=weight;
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  }
  function path(list,color,width,trim=false){
    ctx.beginPath();
    let moved=false;
    for(const p of list){
      const q=project(p);
      if(!(trim?inside(q):q[2]>-1&&q[2]<1)){moved=false;continue;}
      if(!moved){ctx.moveTo(q[0],q[1]);moved=true;}
      else ctx.lineTo(q[0],q[1]);
    }
    if(document.getElementById('app').classList.contains('tsContrast'))width*=1.65;
    ctx.lineWidth=width+2;ctx.strokeStyle='#092b37a8';ctx.stroke();
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function label(center,i){
    const ring=gate.gates[i];
    const state=signs[i];
    const side=i?1:-1;
    const color=!state?palette[i]:state.hit?'#c7ffa4':'#ffb0af';
    const edge=project([ring[0],ring[1]+gate.size,ring[2]]);
    const radius=Math.hypot(center[0]-edge[0],center[1]-edge[1]);
    if(!ui.gpu||radius<9||document.getElementById('app').classList.contains('tsContrast'))
      path(cached[i],color,Math.max(1.8,Math.min(4,radius*.13)));
    if(!inside(center))return;
    if(state?.hit&&!reduce.matches){
      const p=clamp((age-state.t)*3,0,1);
      if(p<1){
        ctx.globalAlpha=1-p;
        for(let j=0;j<12;j++){
          const hit=project(arc(ring,(1.1+p)*gate.size,j,12));
          dot(hit,2+p,color);
        }
        ctx.globalAlpha=1;
      }
    }
    if(sample)return;
    const tag=[clamp(center[0]+side*(radius+17),12,focus.width-12),center[1]-9];
    line(tag,center,steel,2.3);line(tag,center,color,.95);
    dot(tag,11,steel);dot(tag,9.5,color);
    ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle=steel;
    ctx.fillText(state?.hit?'✓':String(i+1),tag[0],tag[1]+4);
  }
  function trace(film,old){
    if(!film)return;
    ctx.setLineDash(old?[5,5]:[]);
    const d=film.data,pathPoints=[];
    const n=Math.min(film.count,Math.ceil((film.catchAt??film.duration)*120)+1);
    for(let i=0;i<n;i+=2){
      const j=i*9;
      pathPoints.push([d[j+1],d[j+2],d[j+3]]);
    }
    path(pathPoints,old?pink:'#7ffada',old?1.6:1.9,true);
    ctx.setLineDash([]);
    if(old&&age<=film.duration){
      const p=film.sample(age);
      for(const [a,b] of hangerSegments){
        const p1=project(place(p,a)),p2=project(place(p,b));
        if(!inside(p1)&&!inside(p2))continue;
        line(p1,p2,steel,3.6);line(p1,p2,pink,1.9);
      }
    }
  }
  function overlay(film,showTrace=true){
    if(!gate&&!film)return;
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';
    if(film&&showTrace)trace(film,false);
    if(ghost)trace(ghost,true);
    if(gate){
      gate.gates.forEach((p,i)=>label(project(p),i));
      if(pivot&&!sample){
        const at=project(pivot);
        if(inside(at)){dot(at,5,steel);dot(at,3.4,'#fffffa');}
      }
    }
    if(film&&sample&&showTrace){
      const position=place(sample,[0,.19,0]);
      const point=[clamp(position[0],sample[8]-.59,sample[8]+.59),film.rod.y,film.rod.z];
      const a=project(position),b=project(point);
      if(inside(a)&&inside(b)){
        line(a,b,'#183d4caa',3.5);line(a,b,'#ffea94',1.6);
        dot(a,4,steel);dot(a,2.4,'#ffea94');dot(b,4,steel);dot(b,2.4,'#91ffef');
      }
    }
    ctx.restore();
  }
  function dispose(){if(set)for(const {ticks} of set.hoops)ticks.dispose();}
  return {init,update,display,overlay,dispose,compare(other){ghost=other;},get hits(){return signs;}};
}
