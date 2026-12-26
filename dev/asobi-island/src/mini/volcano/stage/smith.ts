import {Smith} from '../sim/smith';
import {Volcanic,type MiniContext,paint,clamp} from './base';
import {Batch,Skin,v,at,Copies,copper,iron,brass,medallion,gear,axisZ} from './models';
import {fire} from '../../feature/stage/sun';

function anvil(i:number){
 const b=new Batch(144);
 b.box(v(0,-.24),4.08,.45,4.66,0x95451a,Skin.Deck,.063);
 b.box(v(0,-.2,2.28),4.1,.28,.21,paint[i],Skin.Grit,.04);
 medallion(b,v(0,-.21,2.41),.29);
 const o=v(.48,0,.4);
 b.rod(o,at(o,0,.71,0),.6,0x803421,Skin.Wood,12,.48);
 for(const y of [.14,.53])b.ring(at(o,0,y,0),.53,.086,brass,Skin.Steel,14);
 b.box(at(o,0,.62,0),1.34,.17,.77,iron,Skin.Steel,.05);
 b.box(at(o,0,.82,0),.74,.32,.62,iron,Skin.Steel,.073);
 b.box(at(o,.19,1.04,0),1.84,.24,.83,0x565465,Skin.Steel,.047);
 b.rod(at(o,1.07,1.02,0),at(o,1.51,1.08,0),.18,iron,Skin.Steel,8,.051);
 b.box(v(0,.28,-1.44),3.86,.64,1.18,0x685259,Skin.Crags,.029);
 for(let j=0;j<13;j++){
   b.rock(v((j-6)*.271,.58,-1.44),.22,.26,.31,j%2?0xff4402:0x513128,Skin.Melt,6);
 }
 for(const side of [-1,1]){
   b.rod(v(1.84*side,.23,-1.5),v(1.84*side,4.51,-1.5),.226,iron,Skin.Steel,9);
   for(const y of [1.34,2.31,4.31])b.rod(v(1.84*side,y,-1.5),v(1.84*side,y+.18,-1.5),.279,copper,Skin.Steel,9);
 }
 b.box(v(0,3.53,-1.44),3.77,1.01,1.48,0x50323a,Skin.Crags,.066);
 b.box(v(0,3.03,-1.44),3.81,.17,1.63,brass,Skin.Steel,.056);
 gear(b,v(0,3.58,-.52),.66,.124,11,axisZ);
 medallion(b,v(0,3.58,-.39),.46,paint[i]);
 return b;
}
function hammer(){
 const b=new Batch();
 b.rod(v(-.22,0),v(1,0),.057,0x944316,Skin.Wood,8);
 b.box(v(.819,0),.34,.64,.361,iron,Skin.Steel,.073);
 b.box(v(.819,.029),.36,.143,.383,brass,Skin.Steel,.042);
 return b;
}
export class SmithView extends Volcanic<Smith>{
 private stands;
 private tools;
 private metal;
 private pumps;
 constructor(ctx:MiniContext){
   super(ctx,'forge');
   const style=document.createElement('style');
   style.textContent='.ve-panel .ve-gauge:after{background:linear-gradient(#93ff49,#08c454);box-shadow:0 0 .18em #46ffa5}';
   this.labels.root.append(style);
   this.stands=this.actors.map((_a,i)=>anvil(i).mesh(this.root,this.material));
   this.tools=new Copies(this,hammer(),4);
   const b=new Batch();b.box(v(),1.24,.113,.329,0xffffff,Skin.Steel,.042);
   b.rod(v(.61,0),v(.979,0),.15,0xffffff,Skin.Steel,6,.019);
   this.metal=new Copies(this,b,4);
   const pump=new Batch();
   for(let j=0;j<5;j++)pump.rod(v(0,j*.168),v(0,j*.168+.18),.291,j%2?0xd65704:0x89381d,Skin.Cloth,9,.406);
   pump.rod(v(0,.83),v(0,.97),.4,brass,Skin.Steel,12);
   this.pumps=new Copies(this,pump,4);
 }
 protected present(s:Smith){
   const t=s.time,span=1.24+s.active.length*4.2;
   this.cameraTo(v(0,5.79,12.42),v(0,1.04,.6),span,Math.max(6.4,span/1.88),t);
   this.tools.clear();this.metal.clear();this.pumps.clear();
   for(const [i,m] of this.stands.entries()){
     m.visible=s.enabled[i];if(!m.visible)continue;
     const p=s.people[i],a=this.actors[i],x=p.x,age=s.frame-p.at;
     const feed=s.keys[i].b&&!p.cool;
     m.position.x=x;
     a.position(x-.73,.013,.36,1.11,1.14);
     a.setAction(p.cool?'scared':age<22?'punch':feed?'item':'idle',t,1,age<22?age/60:undefined);
     a.label(this.labels,1.94,p.cool?'過熱！':age>=8&&age<26?p.last?'+'+p.last:'ミス':'');
     const swing=age<4?.84+age*.112:age<9?1.288-(age-4)*.313:age<12?.036:.036+clamp((age-12)/9)*.804;
     this.tools.at(x-.27,1.511,.48,1,0,0,swing);
     const glow=Math.abs(p.heat-s.goal)<.151;
     this.metal.at(x+.566,1.201,.413,.76+.35*clamp(p.hit/24),0,0,0,p.heat>.89?0xffeb67:glow?0xff8f11:p.heat>.42?0xff461a:0x9f9da0,1,1);
     this.pumps.at(x+1.46,.1,-.32,1,0,0,0,undefined,feed?.67+.29*Math.sin(25*t):1);
     for(const dx of [-.91,0,.91])fire(this.spray,x+dx,.71,-1.44,.53+p.heat,t+dx);
     this.spray.add(x+.69,1.26,.44,1.74,.54,0xff5d08,p.heat*.67);
     this.slots.get(i)?.info(p.cool?'冷却中':glow?'叩け！':p.heat<s.goal?'加熱':'冷ます',p.chain+'連',p.cool?'alert':glow?'nice':'')
      .gauge(0,'#cf3439',p.heat,s.goal-.15,s.goal+.15);
   }
   this.burst(s);
 }
}
