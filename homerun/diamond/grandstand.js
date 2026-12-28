import {uniformKit} from '../../homerun/kits.js?v=stadium1228a';
import {meshTools} from '../../asobi-mesh.js?v=stadium1228a';

const base=[[0,0],[19.36,-19.36],[0,-38.72],[-19.36,-19.36],[0,0]];
// Reuse the field crew's instancing and stride. This keeps the additional
// work at six draw calls, even in a bases-loaded scenario.
import {runnerAt} from './diamond-field.js?v=stadium1228a';
export class Runners{
  field(play,t){
    if(!this.group)this.update(true,0,null);
    this.group.visible=true;
    for(const [i,b] of this.team.players.entries()){
      const r=play.runs.find(r=>r.n===(i+1)%4);
      const p=r&&runnerAt(r,t);
      if(!p||!r.n&&t<.425){
        b.position.y=-42;this.team.pose(b,0);continue;
      }
      const strength=Math.min(1,p.speed/7.8),phase=p.phase+i;
      b.position.set(p.x,.058*strength*Math.abs(Math.cos(phase)),p.z);
      b.rotation.set(strength*.14,p.yaw,0,'YXZ');
      this.team.pose(b,phase,strength);
    }
    this.team.sync();
  }
  constructor(T,scene){
    this.T=T;this.scene=scene;
    this.mask=0;
  }
  update(active,mask,flight,replay=false){
    if(!active){
      if(this.group)this.group.visible=false;
      return;
    }
    if(!this.group){
      this.group=new this.T.Group();
      this.scene.add(this.group);
      this.team=uniformKit(this.T).defense(this.group,base.slice(1,5),true);
    }
    if(!flight||replay)this.mask=mask;
    this.group.visible=!!this.mask;
    if(!this.mask)return;
    const age=flight?.age||0;
    for(const [i,b] of this.team.players.entries()){
      const n=i+1;
      const max=flight?.foul||flight?.out||flight?.verdict?.out?0:flight?.verdict?.bases||4;
      const gain=Math.min(max,Math.max(0,age-.18)/3.93);
      if(i===3||!(this.mask&(1<<i))||n+gain>=4){
        b.position.y=-42;
        this.team.pose(b,0);
        continue;
      }
      const idx=n+Math.floor(gain);
      const t=Math.min(1,.037+gain%1),[x,z]=base[idx],[nx,nz]=base[idx+1];
      const run=age>.18&&gain<max;
      b.position.set(x+(nx-x)*t,run?.067*Math.abs(Math.cos(age*14+i)):0,z+(nz-z)*t);
      b.rotation.y=Math.atan2(nx-x,nz-z);
      b.rotation.x=run?.097:0;
      this.team.pose(b,age*14+i,run?1:0);
    }
    this.team.sync();
  }
}

// A suspended light gantry follows the ellipse at 147 m. Its centre line
// stays outside fair territory. Return the bank centres for the projected
// bloom pass in both the WebGL and software views.
export function gantry(T,parent){
  const Batch=meshTools(T);
  const steel=new Batch(),emitters=new Batch(),lamps=[];
  const n=84;
  const point=i=>[147*Math.sin(i*Math.PI*2/n),-70-122*Math.cos(i*Math.PI*2/n)];
  for(let i=0;i<n;i++){
    const [x1,z1]=point(i),[x2,z2]=point(i+1);
    const x=(x1+x2)/2,z=(z1+z2)/2;
    const a=Math.atan2(z1-z2,x2-x1),w=Math.hypot(x2-x1,z1-z2);
    for(const part of [steel,emitters])part.space([x,34.5,z],[0,a,0]);
    steel.box(0x1c3051,[0,0,0],[w+.15,1.6,.83]);
    steel.box(0x212f47,[0,2.66,0],[.26,4.55,.26]);
    for(const j of [-1,1]){
      steel.box(0x7f91b4,[j*w*.25,1.74,0],[w*.55,.158,.235],[0,0,-j*.36]);
      emitters.box(j>0?0x6ce6ec:0x909cf9,[0,j*.61,.439],[w,.16,.081]);
    }
    emitters.box(Math.floor(i/4)%2?0xffb04a:0x2f6795,[0,0,.445],[w*.94,.41,.086]);
    if(i%4!==2)continue;
    steel.box(0x15243f,[0,-2.08,0],[8.41,2.65,.56],[.47,0,0]);
    for(let h=0;h<2;h++)for(let j=0;j<7;j++)
      emitters.box(0xfff4d9,[(j-3)*1.12,-2.84+h*.957,.15+h*.461],[.96,.93,.133],[.47,0,0]);
    lamps.push([x,32.15,z,14.5]);
  }
  steel.mesh(parent,new T.MeshLambertMaterial());
  emitters.mesh(parent,new T.MeshBasicMaterial({toneMapped:false}));
  return lamps;
}
