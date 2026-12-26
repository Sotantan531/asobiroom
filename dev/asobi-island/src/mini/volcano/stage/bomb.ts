import {Volcanic,Rings,paint,type MiniContext,clamp} from './base';
import {Fuse,PIT,REACH,SPRINT,posts} from '../sim/bomb';
import {Batch,Skin,brass,bronze,iron,copper,medallion,v,polar,tau,axisZ,pick,belt} from './models';
import {barrel,post,sag,woods} from '../../feature/stage/island';
import {fire} from '../../feature/stage/sun';

function deck(){
 const b=new Batch(1123),r=PIT+.51;
 b.rod(v(0,-.74),v(0,-.08),r-.19,0x481d16,Skin.Bark,40,r);
 for(let j=0;j<22;j++){
   const a=(2*j/22-1)*r+.014,z=a+2*r/22-.028;
   const half=(y:number)=>Math.sqrt(Math.max(0,r*r-y*y));
   const n=1+Math.floor((half(a)+half(z))/3.43);
   const joins=Array.from({length:n+1},(_,k)=>2*(k===0||k===n?k:k+b.random()*.48-.24)/n-1);
   for(let k=0;k<n;k++){
     const color=pick(b,woods);
     const x0=joins[k],x1=joins[k+1];
     const a0=v(x0*half(a)+.012,0,a),a1=v(x1*half(a)-.012,0,a);
     const z0=v(x0*half(z)+.012,0,z),z1=v(x1*half(z)-.012,0,z);
     b.quad(z0,z1,a1,a0,color,Skin.Wood,.8,1.19);
     for(const side of [x0,x1]){
       const x=side*(half(a)+half(z))*.5;
       b.rod(v(x,-.095,(a+z)*.5),v(x,.014,(a+z)*.5),.046,iron,Skin.Steel,6);
     }
   }
 }
 belt(b,v(),4.84,.009,0x351c1c,.157);
 belt(b,v(),1.72,.018,brass,.079,43);
 belt(b,v(),1.91,.019,bronze,.029,43);
 for(let i=0;i<40;i++){
   const a=tau*i/40;
   b.quad(polar(a,4.69,.017),polar(a+.072,4.69,.017),polar(a+.113,4.98,.017),polar(a+.041,4.98,.017),0xffc011,Skin.Grit);
   if(i%4===0)b.beam(polar(a,4.81,-.22),polar(a,5.41,-3.44),.46,.45,pick(b,woods),Skin.Wood,.08);
 }
 b.seal(v(0,.017),1.39,6,v(1,0,0),v(0,0,-1),0xd78b24);
 for(const p of posts){
   barrel(b,v(p.x,.008,p.z),1.29);
   b.rod(v(p.x,.39,p.z),v(p.x,.89,p.z),.62,0xa60c0c,Skin.Cloth,18);
   b.ring(v(p.x,.38,p.z),.59,.047,brass,Skin.Steel,18);
   b.ring(v(p.x,.9,p.z),.6,.047,brass,Skin.Steel,18);
   medallion(b,v(p.x,.65,p.z+.621),.21);
 }
 for(let j=0;j<16;j++){
   const a=tau*j/16;
   post(b,polar(a,r-.049,-.47),j>4&&j<12?1.32:.79,.141,1);
   const first=polar(a,r-.049,.17),last=polar(a+tau/16,r-.049,.17);
   sag(b,first,last,.12,.047);
   if(j>=5&&j<11)sag(b,first.setY(.57),last.setY(.57),.23,.044);
 }
 return b;
}
function bomb(){
 const b=new Batch();
 b.ball(v(),.57,.583,.57,0x212036,Skin.Steel,22,13);
 b.ring(v(0,-.11,0),.575,.041,copper,Skin.Steel,22);
 b.rod(v(0,.51),v(0,.73),.19,brass,Skin.Steel,12,.17);
 b.sweep([v(0,.66),v(.04,.83),v(.21,.92),v(.39,.83),v(.46,.68)],.064,0x713619,Skin.Rope,7);
 b.ring(v(0,0,.545),.21,.032,brass,Skin.Steel,19,axisZ);
 b.rod(v(0,0,.45),v(0,0,.56),.201,0xd52515,Skin.Melt,17);
 b.box(v(0,.05,.595),.061,.17,.045,0xffe89e,Skin.Melt,.02);
 b.ball(v(0,-.099,.595),.049,.049,.039,0xfff5d5,Skin.Melt,6,4);
 return b;
}

export class FuseView extends Volcanic<Fuse>{
 private orb;
 private ring;
 constructor(ctx:MiniContext){
   super(ctx,'pier',10,true);
   deck().mesh(this.root,this.material);
   this.orb=bomb().mesh(this.root,this.material);
   this.ring=new Rings(this,3);
 }
 protected present(s:Fuse){
   const t=s.time;
   this.cameraTo(v(.37*Math.cos(t*.31),10.45,12.9),v(0,.73,.41),14.31,11.52,t);
   this.ring.clear();
   const carrier=s.people[s.owner],victim=carrier?s.target(s.owner):-1;
   this.orb.visible=!!carrier;
   if(carrier){
     const tip=(p:typeof carrier)=>v(p.x+.61,1.83+.1*Math.cos(t*7),p.z+.14);
     const u=clamp((s.frame-s.since)/13);
     const from=s.people[s.previous];
     const q=from?tip(from):tip(carrier).setY(4.62);
     q.lerp(tip(carrier),u);q.y+=u*(1-u)*3.51;
     this.orb.position.copy(q);
     this.orb.rotation.z=.13*Math.cos(t*7);
     this.orb.scale.setScalar(.93+Math.cos(t*(s.remaining<100?19:9.84))*.047);
     fire(this.spray,q.x+.42,q.y+.79,q.z,.35,t*1.6);
     this.spray.add(q.x,q.y,q.z,2.21,2.21,0xff3005,s.remaining<120?.46:.21);
     this.ring.add(carrier.x,.041,carrier.z,REACH,s.remaining/s.times[s.round],s.locked?0xff8411:0xf72308,.76);
     if(victim>=0){
       const p=s.people[victim];this.ring.add(p.x,.046,p.z,.63,1,paint[victim],.91);
     }
   }
   for(const i of s.active){
     const p=s.people[i],a=this.actors[i],fresh=s.frame-p.attempt<18,hold=i===s.owner;
     const age=(s.frame-p.lost)/60;
     if(p.lost&&age>.78)a.hide();
     else{
       const h=p.lost?age*(2.45-age*4.21):0;
       a.position(p.x,h+.037,p.z,p.yaw,.94,.029);
       a.setAction(p.lost?'fall':fresh?'punch':p.dash?'jump':p.speed>.59?'run':hold?'scared':'idle',t,1,
         fresh?(s.frame-p.attempt)/60:!p.lost&&!p.dash&&p.speed>.59?p.stride/3.4:undefined);
       if(!p.lost)a.label(this.labels,1.94,hold?'爆弾':p.safe?'セーフ':'');
       this.sprint(p,.02,t,i);
     }
     const slot=this.slots.get(i);if(!slot)continue;
     if(p.lost)slot.info('観戦中',(s.order.indexOf(i)+1)+'位','lost').gauge();
     else{
       const cue=hold?(s.locked?'待って':victim<0?'追いかける！':'渡せる！'):carrier?'逃げろ！':'次の爆弾';
       slot.info(cue,'ダッシュ',hold?(victim>=0?'gold':'alert'):'').gauge(1-p.cool/SPRINT);
     }
   }
   for(const e of s.effects){
     if(e.kind!=='caught'||t-e.time>.82)continue;
     const age=t-e.time;
     this.spray.burst(v(e.x,e.y,e.z),age,2.51);
     for(let j=0;j<18;j++){
       const d=.41+age*(1.32+j%4*.54);
       this.spray.add(e.x+d*Math.cos(2.39*j),e.y+age*(j%4)*1.22,e.z+d*Math.sin(2.39*j),
         1.02+age,1.32+age,j%2?0x562831:0xff6721,.84*clamp(1.15-age*1.64));
     }
     if(age<.16)this.shake=1;
   }
   this.burst(s);
 }
}
