import {Volcano,action,idle,seats,error} from './base';
export const HEATS=4;
export const LIMIT=462;
export const REVEAL=88;
export const VISIBLE=39;
export const seconds=(frames:number)=> (frames/60).toFixed(2);
export class Furnace extends Volcano{
 readonly duration=37;
 readonly targets=Array.from({length:HEATS},(_,n)=>6*(19+n*6+Math.floor(this.random()*9)));
 readonly people=seats.map(i=>({
   x:(this.enabled.slice(0,i).filter(Boolean).length-(this.active.length-1)*.5)*3.92,
   start:0,stop:0,measured:0,reward:0,score:0,miss:0
 }));
 private readonly plan=seats.map(()=>({round:-1,start:0,stop:0}));
 round=0;begin=0;reveal=0;
 get target(){return this.targets[this.round]}
 get age(){return this.frame-this.begin}
 elapsed(i:number){
   const p=this.people[i];return p.start?(p.stop||this.frame)-p.start:0;
 }
 protected cpu(i:number,level:number,r:()=>number){
   if(this.reveal)return idle;
   const a=this.plan[i];
   if(a.round!==this.round){
     a.round=this.round;
     a.start=18+Math.floor(51*r());
     const jitter=Math.round(error(r)*([.41,.232,.146,.072][level]*this.target+3));
     a.stop=a.start+Math.max(42,this.target+jitter);
   }
   return action(this.age>=a.start&&this.age<a.stop);
 }
 private resolve(){
   this.reveal=this.frame;
   for(const i of this.active){
     const p=this.people[i];
     const d=p.start&&p.stop?Math.abs(p.measured-this.target):180;
     p.miss+=d;
     p.reward=p.start&&p.stop?Math.max(0,600-6*d-Math.round(d*d/32)):0;
     p.score+=p.reward;
     this.fx(d<=5?'finish':d<32?'coin':'trip',i,p.x,.89,1.02);
   }
 }
 protected play(){
   if(this.reveal){
     if(this.frame-this.reveal>=REVEAL){
       if(this.round===HEATS-1)return true;
       this.round++;this.begin=this.frame;this.reveal=0;
       for(const p of this.people)p.start=p.stop=p.measured=p.reward=0;
     }
     return false;
   }
   for(const i of this.active){
     const p=this.people[i],k=this.keys[i];
     if(p.stop)continue;
     if(!p.start&&k.tap)p.start=this.frame;
     else if(p.start&&k.release){
       p.stop=this.frame;p.measured=p.stop-p.start;
     }
   }
   // No event or score leaks another player’s stop to an observer.
   if(this.age>=LIMIT||this.active.every(i=>this.people[i].stop))this.resolve();
   return false;
 }
 protected points(i:number){return this.people[i].score}
 protected tiebreak(a:number,b:number){return this.people[a].miss-this.people[b].miss}
 protected status(_i:number){
   return '第 '+(this.round+1)+' 回　目標 '+(this.target/60).toFixed(1)+'秒';
 }
}
