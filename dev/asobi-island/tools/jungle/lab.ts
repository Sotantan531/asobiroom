import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {createHero} from '../../src/art';
import {gameInfo} from '../../src/mini/catalog';
import {createJungle} from '../../src/mini/jungle/sim';
import {createJungleView} from '../../src/mini/jungle/view';
import {type Jungle,seats} from '../../src/mini/jungle/rules/base';
import type {MiniContext,MiniView} from '../../src/contracts';
import {artDefs} from '../../src/ui/art';
import {controls} from '../../src/input';
import {miniScreen,miniLive} from '../../src/ui/mini';
import {createMatch} from '../../src/game/engine';
import '../../src/ui/base.css';
import '../../src/ui/board.css';
import '../../src/ui/mini.css';

const query=new URLSearchParams(location.search);
const quality=Number(query.get('q')??2),seed=Number(query.get('seed')??962),level=Number(query.get('level')??2);
const active=(query.get('active')??'0123').split('').map(Number);
const focus=Number(query.get('focus')??active[0]),local=(query.get('local')??String(focus)).split('').map(Number);
const get=(id:string)=>document.getElementById(id)!;
document.body.insertAdjacentHTML('afterbegin',artDefs());
const renderer=new T.WebGLRenderer({canvas:get('sea') as HTMLCanvasElement,antialias:quality>0,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.NeutralToneMapping;
renderer.toneMappingExposure=1.08;
renderer.shadowMap.enabled=quality>0;
renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene();
if(quality>0){
 const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
 scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.34;
 room.dispose();pmrem.dispose();
}
const camera=new T.PerspectiveCamera(36,innerWidth/innerHeight,.1,600);
const heroes=await Promise.all(seats.map(i=>createHero(i,quality>0)));
const audio:string[]=[];
const ctx:MiniContext={local,scene,camera,heroes,overlay:get('overlay'),sound:name=>audio.push(name),focus,quality};
let view:MiniView|undefined,sim:Jungle;
const match=createMatch({mode:'free',humans:local.length,level,heroes:[0,1,2,3],game:19},seed);
match.challenge.players=active;
const clock=()=>performance.now();
function start(id:number){
 view?.dispose();view=undefined;
 if(ctx.overlay.childElementCount||scene.children.length)throw Error('Stage left scene content');
 for(const a of heroes)if(a.root.parent)throw Error('Hero still attached');
 audio.length=0;
 const t=clock();
 match.challenge.id=id;sim=createJungle(id,seed,active) as Jungle;
 view=createJungleView(id,ctx);
 if(!query.has('bare')){
   get('ui').innerHTML=miniScreen(match,focus,false);
   get('controls').innerHTML=controls(gameInfo(id),local);
 }
 return clock()-t;
}
function shot(id:number,time:number){
 const build=start(id);
 const command=seats.map(()=>null);
 for(let k=0;k<Math.round(time*60)&&!sim.done;k++)sim.tick(command,level);
 view!.update(sim,1/60);miniLive(get('ui'),get('controls'),sim,match,focus);
 renderer.render(scene,camera);
 Object.assign(window,{view,sim});
 const {calls,triangles}=renderer.info.render;
 return {build,calls,triangles,...renderer.info.memory,time:sim.time};
}
function audit(id:number){
 const build=start(id);const command=seats.map(()=>null);
 let updates=0,total=0;
 const wrong=new Set<string>();
 const visible=new Set<number>();
 let count=0;
 do {
   const t=clock();view!.update(sim,1/60);total+=clock()-t;updates++;
   scene.updateMatrixWorld(true);
   scene.traverse(obj=>{
     if(obj.matrixWorld.elements.some(n=>!Number.isFinite(n)))wrong.add(obj.name+' transform');
   });
   for(const i of seats){
     const p=heroes[i].root;
     const group=p.parent;
     if(group?.visible){
       visible.add(i);
       if(!active.includes(i))wrong.add('inactive '+i+' appeared');
     }
   }
   if(!sim.done)for(let k=0;k<16&&!sim.done;k++)sim.tick(command,level);
   else if(count===0)count++;
   else break;
 }while(true);
 if(!audio.length)wrong.add('missing cue');
 for(const i of active)if(!visible.has(i))wrong.add('missing '+i);
 const allocations=new Set<unknown>();
 const record=(o:T.EventDispatcher<any>)=>{if(allocations.has(o))return;allocations.add(o);o.addEventListener('dispose',()=>allocations.delete(o))};
 scene.traverse(obj=>{
   if(obj instanceof T.SkinnedMesh)return;
   if(obj instanceof T.Mesh||obj instanceof T.Sprite){
     if(!(obj instanceof T.Sprite)){
       record(obj.geometry);
       const pos=obj.geometry.getAttribute('position');
       for(const x of pos.array)if(!Number.isFinite(x))wrong.add(obj.name+' vertices');
       if(obj.geometry.index)for(const x of obj.geometry.index.array)if(x>=pos.count)wrong.add(obj.name+' index');
     }
     record(obj.material);
     if(obj.material.map)record(obj.material.map);
     if(obj instanceof T.InstancedMesh)record(obj);
   }
 });
 const allocated=allocations.size;
 view!.dispose();view=undefined;
 if(allocations.size)wrong.add(allocations.size+' unreleased resources');
 if(scene.children.length||ctx.overlay.childElementCount)wrong.add('scene or overlay leak');
 return {build,updates,average:total/updates,allocated,audio:audio.length,issues:[...wrong]};
}
Object.assign(window,{shot,audit,ctx,scene,camera,renderer,T});
if(query.has('id'))shot(Number(query.get('id')),Number(query.get('at')??1));
