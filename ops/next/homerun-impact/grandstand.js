import {uniformKit} from '../../homerun/kits.js?v=20261220';
import {meshTools} from '../../asobi-mesh.js?v=20261220';
import {randomFor} from './mound.js';


// Complete the bowl behind the catcher for side/impact replays. Batting
// keeps the existing fair-field contacts. No new gameplay collision proxy.
export function seesBack(camera){
  const e=camera.matrixWorld.elements;
  return e[10]<.52||Math.abs(e[8])>.55||camera.position.z>10;
}
export function backstop(T,parent,palette){
  const Batch=meshTools(T),rng=randomFor(52,19),ground=new Batch(),lights=new Batch(),guests=new Batch();
  const shell=new T.Group();
  const torso=new T.CylinderGeometry(.204,.177,.54,6),head=new T.IcosahedronGeometry(.15,0);
  parent.add(shell);
  const crowd=[0x5b78b4,0xe97545,0x497b68,0xdee7f9,0xe8c858,0x486087];
  // Profile the front rows seen in the pitcher's view, with padded bays
  // and a recessed rail instead of a featureless plane behind the plate.
  const cap=new T.SphereGeometry(.14,8,5,0,2*Math.PI,0,Math.PI/2);
  const jacket=new T.LatheGeometry([[.16,0],[.174,.25],[.188,.381],[.14,.455],[.074,.484]].map(([x,y])=>new T.Vector2(x,y)),9);
  const face=new T.SphereGeometry(1,8,6);
  const n=31,step=4.02/n;
  // Outer ring of seats, railings, segmented clay track and booth windows.
  for(let i=0;i<n;i++){
    const a=(i-(n-1)/2)*step;
    const floor=(b,r=0)=>b.space([Math.sin(a)*r,0,Math.cos(a)*r],[0,a,0]);
    floor(ground);floor(lights);floor(guests);
    const w=r=>r*step*1.055;
    for(let j=0;j<7;j++){
      const r=1.7+1.64*j;
      ground.box(palette.turf,[0,-.056,r],[w(r+.85),.09,1.66]);
    }
    ground.box(palette.soil,[0,-.036,12.12],[w(13.2),.04,2.42]);
    ground.box(palette.wall,[0,1.13,13.23],[w(13.23),2.27,.31]);
    if(Math.abs(a)<.67){
      for(const s of [-1,1]){
        const x=s*w(13.2)*.236;
        ground.box(0x0f2527,[x,1.09,13.046],[.913,2.16,.069]);
        ground.box(i%2?0x13534d:0x15493f,[x,1.092,13.002],[.884,2.085,.09]);
        ground.box(0x28635b,[x,2.103,12.945],[.866,.032,.045]);
        ground.box(0x093733,[x,.172,12.945],[.878,.165,.047]);
        ground.box(0x163134,[x,.506,12.95],[.886,.037,.024]);
      }
      ground.box(0x152039,[0,2.182,13.01],[w(13.3),.096,.29]);
      ground.box(0xc89754,[0,2.223,12.847],[w(13.3),.041,.023]);
      ground.box(0x445366,[0,2.389,13.212],[w(13.3),.038,.046]);
    }
    ground.box(0x18263c,[0,2.22,13.33],[w(13.33),.13,.54]);
    ground.box(0x879bb3,[.81,3.28,13.35],[.041,2.14,.045]);
    ground.box(0xc6d9df,[0,4.14,13.35],[w(13.4),.037,.042]);
    for(let j=0;j<9;j++){
      const r=13.85+j*1.15,y=2.23+j*.695;
      ground.box(0x28354b,[0,y-.41,r],[w(r+.59),.82,1.2]);
      if(i%7===1){
        ground.box(0x8c92a4,[0,y+.094,r],[w(r-.4),.17,.68]);
        continue;
      }
      const count=Math.floor(w(r)/.69);
      for(let k=0;k<count;k++){
        const x=(k-(count-1)/2)*.68;
        ground.box(palette.seat,[x,y+.39,r+.19],[.57,.77,.17]);
        if(rng()<.18)continue;
        const color=crowd[Math.floor(rng()*crowd.length)];
        if(Math.abs(a)<.48&&j<4){
          const seated=y+.307+.037*Math.cos(i*31+k*3+j);
          const skin=[0xae6448,0xc48660,0xf2be8c][(i+k+j)%3];
          guests.add(jacket,color,[x,seated,r-.112],[-.13,0,0],[1.12,1,.87]);
          guests.add(face,skin,[x,seated+.586,r-.18],[0,0,0],[.12,.155,.122]);
          for(const s of [-1,1]){
            guests.add(face,color,[x+s*.189,seated+.294,r-.179],[-.24,0,s*.09],[.069,.146,.069]);
            guests.add(face,skin,[x+s*.17,seated+.174,r-.29],[1.05,0,-s*.1],[.057,.145,.047]);
          }
          guests.add(cap,0x132548,[x,seated+.62,r-.158]);
          guests.box(0x213954,[x,seated+.633,r-.309],[.19,.016,.13]);
          continue;
        }
        guests.add(torso,color,[x,y+.55,r-.07]);
        guests.add(head,0xdf9874,[x,y+.94,r-.153]);
        guests.box(0x15223b,[x,y+1.03,r-.175],[.275,.09,.32]);
      }
    }
    ground.box(0x112943,[0,9.24,24.23],[w(24.23),2.17,1.81]);
    ground.box(0x47839b,[0,9.51,23.27],[w(22.3),.96,.082]);
    lights.box(i%3===0?0xff6445:0x6bdada,[0,8.67,23.26],[w(23.1),.23,.076]);
    ground.box(0x27344c,[0,10.48,21.41],[w(23.5),.45,7.72]);
    lights.box(0xf2dcaa,[0,10.18,18.04],[w(16.92),.23,.46]);
  }
  ground.mesh(shell,new T.MeshStandardMaterial({roughness:.75}));
  guests.mesh(shell,new T.MeshLambertMaterial());
  lights.mesh(shell,new T.MeshBasicMaterial({toneMapped:false}));
  return shell;
}

const base=[[0,0],[19.36,-19.36],[0,-38.72],[-19.36,-19.36],[0,0]];
// Reuse the field crew's instancing and stride. This keeps the additional
// work at three draw calls, even in a bases-loaded scenario.
import {runnerAt} from './diamond-field.js';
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
      b.position.set(p.x,p.run?.07*Math.abs(Math.cos(t*14+i)):0,p.z);
      b.rotation.set(p.run?.147:0,p.yaw,0,'YXZ');
      this.team.pose(b,t*14+i,p.run?1:0);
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
