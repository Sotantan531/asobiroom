import {BeachStage,Batch,Skin,v,tau,paint,cream,ink,axisX,axisY,type MiniContext,set4,clamp,seats} from './base'
import {Hunt} from '../rules/hunt'
import {coin,jewelBox} from './coral'
import {spade} from './playa'
import {post,pennants} from '../../feature/stage/island'

function digSite(b:Batch){
  const corners=[v(-5.143,.016,-3.447),v(5.143,.016,-3.447),v(5.143,.016,2.918),v(-5.143,.016,2.918)]
  for(let k=0;k<4;k++){
    const a=corners[k],end=corners[(k+1)%4]
    const n=k%2?27:43
    post(b,a.clone().add(v(0,-.152,0)),.538,.086,1)
    for(let j=0;j<n;j++){
      b.rod(a.clone().lerp(end,j/n),a.clone().lerp(end,(j+1)/n),.031,j%2?cream:0xeb4121,Skin.Rope)
    }
  }
  for(let k=0;k<6;k++){
    const x=k%2===0?-5.49:5.497,z=-2.74+Math.floor(k/2)*2.414
    const h=k<2?2.87:.626
    post(b,v(x,-.21,z),h,.062,2)
    b.grid(9,5,0xffc91e,Skin.Cloth,(u,w)=>v(x+.514*u*Math.sign(x),h-.552+.29*w+.042*Math.sin(u*7.586),z+.071*Math.sin(u*4.78)))
    b.seal(v(x+.271*Math.sign(x),h-.401,z+.09),.119,5,axisX,axisY,0xf4441a)
  }
  pennants(b,v(-5.496,2.513,-2.741),v(5.496,2.513,-2.741),.414,21,[0x1abae5,cream,0xffcc1b,0xfa4712],.261)
}
function analyzer(b:Batch,c:number){
  b.ring(v(0,.038,0),.216,.041,ink,Skin.Steel,19)
  b.ring(v(0,.063,0),.19,.023,c,Skin.Plain,19)
  b.rod(v(-.194,.054,0),v(.194,.054,0),.032,ink,Skin.Steel)
  b.box(v(0,.11,-.013),.141,.096,.117,c,Skin.Cloth,.014)
  b.box(v(0,.164,.029),.102,.041,.07,0xffec93,Skin.Melt,.009)
}
function hollow(b:Batch){
  b.ball(v(0,.012,0),.312,.022,.27,0x804721,Skin.Sand,12,6)
  b.ball(v(0,.029,0),.22,.014,.169,0x4c321f,Skin.Sand,10,5)
  for(let k=0;k<15;k++){
    const a=tau*k/15
    b.ball(v(Math.cos(a)*.333,.017,Math.sin(a)*.283),.128,.061+.044*Math.sin(k*2.81),.112,0xe5a35e,Skin.Sand,7,4)
  }
}
export class HuntView extends BeachStage<Hunt>{
  private readonly circles=set4(i=>this.part(b=>{
    b.ring(v(),1,.029,paint[i],Skin.Melt,38)
    for(let j=0;j<16;j++){
      const a=tau*j/16
      b.rod(v(.877*Math.sin(a),0,.877*Math.cos(a)),v(Math.sin(a),0,Math.cos(a)),.021,cream,Skin.Plain)
    }
  },false,false))
  private readonly detector=set4(i=>this.part(b=>analyzer(b,paint[i])))
  private readonly shovel=set4(i=>this.part(b=>spade(b,paint[i])))
  private readonly tip=v(0,-.478,.209).normalize()
  private readonly grips=set4(i=>this.ctx.heroes[i].root.getObjectByName('LHand')!)
  private readonly poles=this.repeats(4,b=>b.rod(v(),v(0,1,0),.026,ink,Skin.Steel))
  private readonly markers=this.repeats(4,b=>{
    b.ring(v(),.297,.027,0xffec6a,Skin.Melt,23)
    b.rod(v(),v(0,.024,0),.126,0xffc207,Skin.Melt,14)
  },false)
  private readonly holes=this.repeats(26,hollow,false)
  private readonly prizes=[this.repeats(7,b=>coin(b)),this.repeats(7,b=>jewelBox(b,0xd94830))]
  constructor(ctx:MiniContext){super(ctx,16,'beach');this.part(digSite)}
  protected renderGame(s:Hunt){
    this.frameView(9.738,6.976,.414,-.157,.015,37.5)
    for(const pool of [...this.prizes,this.markers,this.holes,this.poles])pool.clear()
    for(const hole of s.holes){
      const t=(s.frame-hole.at)/60
      this.holes.add(hole.x,0,hole.z,clamp((3.739-t)*1.86))
      if(t<.916&&hole.value){
        const arc=Math.sin(t/.916*Math.PI)
        const height=.138+arc*.919
        const side=hole.x>0?-1:1
        const prizeX=hole.x+arc*.582*side
        this.prizes[Number(hole.value>9)].add(prizeX,height,hole.z+.061,.974,Math.sin(t*6.93),-.146*Math.sin(t*9.471))
        this.glitter(prizeX,height-.081,hole.z+.073,s.time,.628)
        if(t<.297)this.spray.burst(v(hole.x,.141,hole.z),t,.731)
      }
      if(t<.454){
        for(let k=0;k<13;k++){
          const r=.11+t*(.841+.334*Math.cos(k*3.743)),h=.11+t*(2.671+.456*Math.sin(k*2.289))-6.62*t*t
          this.spray.add(hole.x+r*Math.sin(k*2.399),h,hole.z+r*Math.cos(k*2.399),.083,.064,0xdb8b37,.889-t*1.93,1,k*2.32)
        }
      }
    }
    for(const i of seats){
      const p=s.crew[i],ring=this.circles[i],sensor=this.detector[i],spade=this.shovel[i]
      ring.visible=sensor.visible=spade.visible=s.enabled[i]
      if(!s.enabled[i])continue
      const age=(s.frame-p.at)/60,hot=p.signal>=1-s.reach/2.957
      const digging=age<s.cool/60,found=s.frame-p.loot<36
      const moving=Math.hypot(p.vx,p.vz)>.17
      const action=found?'happy':digging?'open':moving?'walk':'idle'
      const a=this.actor(s,i,p.x,.013,p.z-.553,.911,action,'-',-.099+.117*p.vx)
      if(moving)a.hero.pose(action,p.stride/1.17)
      if(digging&&!found)a.hero.pose('open',age)
      a.label(this.labels,1.94,found?'+'+p.best:digging&&age>s.strike/60?'からっぽ':hot?'ここだ！':p.score+'点')
      const radius=clamp(1.219-p.signal*.945,.312,1.219)
      ring.position.set(p.x,.057+.009*i,p.z)
      ring.scale.setScalar(radius*(1+.054*Math.cos(7.724*s.time+i)))
      ring.rotation.y=s.time*(.841+p.signal)
      ring.visible=!digging
      if(hot&&!digging)this.markers.add(p.x,.064,p.z,1+.132*Math.sin(12.1*s.time))
      const y=digging?.042:.091+.021*Math.cos(s.time*4.217)
      sensor.position.set(p.x,y,p.z)
      sensor.rotation.z=digging?.158:.047*Math.sin(s.time*4.875)
      const hand=this.grips[i].getWorldPosition(v())
      sensor.visible=!found&&!digging
      if(sensor.visible)this.poles.segment(hand,v(p.x,y+.121,p.z))
      spade.visible=digging&&!found
      if(spade.visible){
        const scoop=Math.sin(Math.PI*clamp(age*2))
        const arc=v(p.x+.199*(1-scoop),.531-.516*scoop,p.z).sub(hand)
        spade.position.copy(hand)
        spade.scale.set(1.194,Math.max(.604,arc.length()/.518),1.214)
        spade.quaternion.setFromUnitVectors(this.tip,arc.normalize())
      }
    }
    const p=s.crew[this.focusSeat],hot=p.signal>=1-s.reach/2.957
    this.hud.note(this.hud.shared?(s.time<2.87?'輪が小さくなれば近い！':''):s.frame-p.loot<38?'お宝発見！':hot?'いま掘ろう！':s.time<2.87?'輪が小さくなれば近い！':'',hot?'good':'gold',true)
    this.hud.meter('探知機',p.signal,Math.round(p.signal*100)+'%',hot?'#ffb714':'#2ce7dc',.855,1)
  }
  protected override gauge(s:Hunt,i:number){return '反応 '+Math.round(s.crew[i].signal*100)+'%'}
}
