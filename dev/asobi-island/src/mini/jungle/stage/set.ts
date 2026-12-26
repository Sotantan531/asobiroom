import * as T from 'three';
import type {MiniContext, MiniView, MiniSim, Motion} from '../../../contracts';
import {Clay,PI,TAU,Sequence,v,offset,polar,type Point} from '../../../world/mesh';
import {Workshop} from '../../../world/workshop';
import {JungleHUD,color} from './overlay';
import {cap, seats, type Cue, type CueName, type Jungle} from '../rules/base';

const sounds:Record<CueName,string>={
 land:'step',smash:'hit',grab:'coin',jump:'jump',shoot:'slide',bull:'cheer',step:'step',spin:'boost',
 warn:'warn',splash:'splash',go:'pop',finish:'cheer',gong:'thud',bee:'crash',crack:'thud',miss:'thud',
 coin:'coin',win:'cheer',select:'click',shift:'slide',lift:'pop',swing:'boost',stroke:'splash',drop:'crash',
 glint:'coin',alert:'warn',chime:'count'
};
type Burst={origin:Point;born:number;velocity:Point;spread:number;color:number;life:number};
class Spangles {
 private readonly mat=new T.MeshBasicMaterial({toneMapped:false});
 private readonly count=224;
 private readonly shards=new T.InstancedMesh(new T.OctahedronGeometry(1),this.mat,this.count);
 private readonly active:Burst[]=[];
 private readonly temp=new T.Object3D();
 private readonly tint=new T.Color();
 private readonly rng=new Sequence(2374);
 constructor(root:T.Group){
   this.shards.count=0;this.shards.name='Spray, leaves & coins';this.shards.frustumCulled=false;
   this.shards.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(this.shards);
 }
 emit(p:Point,time:number,kind:CueName,seat:number){
   const spray=kind==='stroke'||kind==='splash';
   const hit=kind==='smash'||kind==='miss'||kind==='drop';
   const trail=kind==='step'||kind==='land'||kind==='jump'||kind==='swing';
   const spark=['grab','bull','coin','win','glint','finish','lift','spin'].includes(kind);
   if(!hit&&!spray&&!spark&&!trail)return;
   const n=kind==='finish'?43:spray?19:trail?6:13;
   const y=hit||spark?.71:.08;
   for(let i=0;i<n;i++){
     if(this.active.length>=this.count)this.active.shift();
     const t=this.rng.angle(),s=this.rng.between(.7,2.9);
     const c=spray?[0xe3fdff,0x97ebff,0xffffff]:hit?[0xff6425,0xffd34a,0xfffaf1]:trail?[0xffebaa,0xead496,0xfcfbdd]:[0xffeb4d,0xffc010,0xfff8b8,0xffffff,color[seat]];
     this.active.push({origin:offset(p,Math.sin(t)*.26,y,Math.cos(t)*.26),born:time,
       velocity:polar(t,s,trail?this.rng.between(.68,1.54):this.rng.between(1.37,4.16)),
       spread:this.rng.between(.041,.092),color:this.rng.pick(c),life:trail?.27:.44+this.rng.between(0,.25)});
   }
 }
 update(time:number){
   let k=0;
   for(let i=this.active.length-1;i>=0;i--){
     const b=this.active[i],t=time-b.born;
     if(t>b.life||t<0){this.active.splice(i,1);continue}
     const m=this.temp;
     m.position.copy(b.origin).addScaledVector(b.velocity,t);m.position.y-=5.1*t*t;
     m.rotation.set(7*t,11*t,5*t);
     const s=b.spread*Math.sqrt(1-t/b.life);
     m.scale.set(s,s*1.55,s*.63);m.updateMatrix();
     this.shards.setMatrixAt(k,m.matrix);this.shards.setColorAt(k,this.tint.setHex(b.color));k++;
   }
   this.shards.count=k;this.shards.instanceMatrix.needsUpdate=true;
   if(this.shards.instanceColor)this.shards.instanceColor.needsUpdate=true;
 }
}

interface Performer{
 group:T.Group;shade:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;motion:Motion;
 since:number;head:Point;scale:number;
}
type Place={x:number;y:number;z:number};
export abstract class SetScene<S extends Jungle> implements MiniView {
 readonly root:T.Group;
 readonly ws:Workshop;
 readonly ui:JungleHUD;
 readonly actors:Performer[];
 readonly sun=new T.DirectionalLight(0xfff1d7,2.42);
 readonly hemi=new T.HemisphereLight(0xf4fffe,0xffdbac,1.73);
 readonly rim=new T.DirectionalLight(0x99deff,.66);
 readonly camera:T.PerspectiveCamera;
 readonly local:number[];
 readonly random:Sequence;
 readonly focus:number;
 protected readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private restore:()=>void;
 private emitted=-1;
 private lastFrame=-1;
 private previous?:Jungle;
 private readonly fx:Spangles;
 private readonly played=new Map<string,number>();
 protected sim!:S;
 protected time=0;
 protected constructor(readonly ctx:MiniContext,readonly id:number,shadow=12){
   const {scene,camera,heroes,quality,focus}=ctx;
   this.focus=focus;
   this.local=ctx.local?.length?[...new Set(ctx.local)]:[focus];
   this.random=new Sequence(9934*id+4567);
   const prevFog=scene.fog,prevSky=scene.background;
   const pos=camera.position.clone(),rotation=camera.quaternion.clone(),up=camera.up.clone();
   const {near,far,fov}=camera;
   const original=heroes.map(({root})=>({root,parent:root.parent,rotation:root.quaternion.clone(),
      at:root.position.clone(),scale:root.scale.clone(),visible:root.visible}));
   this.restore=()=>{
     for(const {root,parent,rotation,at,visible,scale} of original){
       root.removeFromParent();parent?.add(root);
       root.position.copy(at);root.scale.copy(scale);root.quaternion.copy(rotation);root.visible=visible;
     }
     Object.assign(camera,{near,far,fov});camera.position.copy(pos);camera.quaternion.copy(rotation);camera.up.copy(up);
     camera.updateProjectionMatrix();camera.updateMatrixWorld();scene.fog=prevFog;scene.background=prevSky;
   };
   this.ws=new Workshop(scene);this.root=this.ws.root;this.root.name='Jungle • '+id;
   this.ui=new JungleHUD(ctx);this.fx=new Spangles(this.root);this.camera=camera;
   this.actors=seats.map(i=>{
     const group=this.ws.add('Explorer '+(i+1)),actor=heroes[i].root;
     actor.position.set(0,0,0);actor.rotation.set(0,0,0);actor.scale.setScalar(1);actor.visible=true;group.add(actor);
     const shade=new T.Mesh(new T.PlaneGeometry(1.81,1.27).rotateX(-PI*.5),
       new T.MeshBasicMaterial({color:0x301022,map:this.ws.shade,transparent:true,opacity:.66,depthWrite:false}));
     shade.renderOrder=2;this.root.add(shade);
     return {group,shade,motion:'idle',since:0,head:v(),scale:1};
   });
   scene.background=new T.Color(0x67d6fb);scene.fog=new T.FogExp2(0x98ebed,.015);
   this.root.add(this.sun,this.sun.target,this.hemi,this.rim);this.rim.position.set(1,1,-2);
   this.sun.castShadow=quality>=1;
   const size=quality>=3?2048:1024;
   const map=this.sun.shadow;map.mapSize.set(size,size);
   Object.assign(map.camera,{left:-shadow,right:shadow,bottom:-shadow,top:shadow,near:.25,far:72});
   map.normalBias=.018;map.bias=-.00026;map.radius=2;map.camera.updateProjectionMatrix();
   camera.near=.1;camera.far=260;camera.up.set(0,1,0);
 }
 mesh(d:Clay,name:string,material:T.Material=this.ws.matte,parent:T.Object3D=this.root,casts=true){
    return d.finish(parent,material,name,casts,true);
 }
 prop(name:string,draw:(d:Clay)=>void,material:T.Material=this.ws.matte,parent:T.Object3D=this.root){
   const d=new Clay();draw(d);return this.mesh(d,name,material,parent);
 }
 protected frame(target:Point,width:number,tilt:number,yaw=0,fov=34){
    const c=this.camera,aspect=Math.max(.38,Math.min(c.aspect,1.81));
    const d=width*.5/(aspect*Math.tan(fov*PI/360));
    const fog=this.ctx.scene.fog;
    if(fog instanceof T.FogExp2)fog.density=(this.id===30?.032:.015)*Math.min(1,aspect/1.55);
    const a=tilt*PI/180;
    c.position.copy(target).add(polar(yaw,d*Math.cos(a),d*Math.sin(a)));
    c.fov=fov;c.lookAt(target);c.updateProjectionMatrix();c.updateMatrixWorld();
    this.sun.target.position.copy(target);
    this.sun.position.copy(target).add(v(-12,19,11));
 }
 protected actor(i:number,p:Place,yaw:number,motion:Motion,size=1,ground:number|null=p.y,localTime?:number,label?:string){
    const a=this.actors[i];
    a.group.visible=true;a.scale=size;a.group.scale.setScalar(size);
    a.group.position.set(p.x,p.y,p.z);a.group.rotation.set(0,yaw,0,'YXZ');
    if(ground!==null){
      a.shade.visible=true;
      a.shade.position.set(p.x,ground+.017,p.z);a.shade.rotation.y=yaw;
      const h=Math.max(0,p.y-ground);
      a.shade.scale.setScalar(size*(1+.13*h));
      a.shade.material.opacity=.64/(1+1.63*h);
    }
    if(a.motion!==motion||this.time<a.since){a.motion=motion;a.since=this.time}
    this.ctx.heroes[i].pose(motion,localTime??this.time-a.since);
    a.head.set(p.x,p.y+1.84*size,p.z);
    if(label!==undefined)this.ui.tag(i,a.head,label);
    return a.group;
 }
 protected lane(i:number,spacing:number){
   return (this.sim.active.indexOf(i)-(this.sim.active.length-1)*.5)*spacing;
 }
 protected chirp(name:string,volume=.63){
   const last=this.played.get(name)??-Infinity;
   if(this.time-last>.077){this.ctx.sound(name,volume);this.played.set(name,this.time)}
 }
 private signal(cue:Cue){
   if(cue.serial<=this.emitted)return;
   this.emitted=cue.serial;if(this.sim.frame-cue.frame>10)return;
   const {player,kind}=cue;
   const local=player<0||this.local.includes(player);
   this.chirp(sounds[kind],(local?.81:.35)*(kind==='stroke'||kind==='step'?.42:1));
   if(player>=0&&this.actors[player].group.visible)this.fx.emit(this.actors[player].group.position,this.time,kind,player);
 }
 protected abstract draw(s:S,dt:number):void;
 update(model:MiniSim,dt:number){
   const s=model as S;
   if(s!==this.previous||this.lastFrame>s.frame){
     this.emitted=-1;this.played.clear();this.previous=s;
   }
   this.sim=s;this.time=s.time;this.ui.reset();
   for(const a of this.actors)a.group.visible=a.shade.visible=false;
   this.draw(s,dt);
   this.ws.update({camera:this.camera,dt,active:-1,overview:false,round:1,time:s.time,quality:this.ctx.quality,bridge:3});
   for(const cue of s.cues)this.signal(cue);
   this.fx.update(this.time);this.ui.draw();
   this.lastFrame=s.frame;
 }
 dispose(){
   this.restore();this.ui.dispose();this.ws.dispose();
 }
}
