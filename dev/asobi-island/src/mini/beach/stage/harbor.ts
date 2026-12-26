import {BeachStage,Batch,Skin,v,paint,dark,cream,ink,brass,axisX,axisY,axisZ,type MiniContext,set4,clamp,seats} from './base'
import {Skip} from '../rules/skip'
import {Angling} from '../rules/angling'
import {smooth} from '../rules/base'
import {fish} from './coral'
import {palm,pennants,hibiscus,barrel,post,bush} from '../../feature/stage/island'

function harbor(b:Batch){
  for(const side of [-1,1]){
    const x=side*5.841
    post(b,v(x,-1.52,-1.334),4.613,.139,2)
    b.ball(v(x,3.068,-1.334),.183,.151,.183,brass,Skin.Steel)
    barrel(b,v(x-.416*side,.025,-.826),.967)
    barrel(b,v(x-.261*side,.025,.011),.674)
    for(let k=0;k<6;k++){
      const px=side*(7.48+.52*Math.sin(k*2.41)),z=-4.416+k*1.907
      b.rock(v(px,-1.214,z),1.365,1.683,1.264,0x75665e,Skin.Crags,9,0x6b921e)
      bush(b,v(px,.247,z),1.19,12)
      if(k%2===0)hibiscus(b,v(px-side*.563,.719,z+.219),.249,k%4===0?0xff3914:0xffd411)
      if(k<2)palm(b,v(px,.201,z),5.429,-side*.54,1.41,1)
    }
  }
  const a=v(-5.841,2.984,-1.334),e=v(5.841,2.984,-1.334)
  pennants(b,a,e,.43,22,[0xff4d1a,cream,0xffb11d,0x1895ef],.317)
}
abstract class Pier<S extends Skip|Angling> extends BeachStage<S>{
  constructor(ctx:MiniContext,id:number){super(ctx,id,'pier');this.part(harbor)}
  private readonly ties=set4(i=>this.part(b=>{
    b.box(v(0,.015,1.031),1.493,.042,.627,paint[i],Skin.Cloth,.037)
    b.box(v(0,.036,1.031),1.337,.034,.536,dark[i],Skin.Cloth,.024)
    b.seal(v(0,.071,1.268),.17,5,axisX,axisZ)
  }))
  protected lineUp(s:S){
    this.sea.flow(s.time,0,.671)
    for(const i of seats){
      this.ties[i].visible=s.enabled[i]
      this.ties[i].position.x=s.spots[i]*2.68
    }
  }
}
export class SkipView extends Pier<Skip>{
  private readonly stones=set4(i=>this.part(b=>{
    b.ball(v(),.177,.072,.133,0x485569,Skin.Stone,16,9)
    b.ring(v(),.107,.035,paint[i],Skin.Melt,17)
  }))
  private readonly ripple=this.repeats(24,b=>{
    b.ring(v(),.61,.037,cream,Skin.Plain,28)
    b.ring(v(0,.008,0),.439,.021,0x7be4ff,Skin.Melt,22)
  },false)
  private readonly rays=set4(i=>this.part(b=>{
    b.rod(v(),v(0,0,1.027),.031,cream,Skin.Plain)
    b.rod(v(0,0,1.021),v(0,0,1.331),.103,paint[i],Skin.Melt,10,.002)
  }))
  constructor(ctx:MiniContext){super(ctx,13)}
  protected renderGame(s:Skip){
    const t=(s.phase-s.fire)/60
    const fly=s.phase>=s.fire,prologue=s.phase<s.powerAt
    const lead=Math.max(...s.crew.map(p=>p.dist))
    const progress=smooth((t+.032)/1.056)
    const tracking=Math.min(4.61,lead*.111)*progress
    this.frameView(10.614,4.137+1.431*progress,.733-progress*.604,.413+tracking,.057-.211*progress,36.964)
    this.lineUp(s)
    this.ripple.clear()
    for(const i of seats){
      const p=s.crew[i],stone=this.stones[i],ray=this.rays[i]
      stone.visible=ray.visible=s.enabled[i]
      if(!s.enabled[i])continue
      const x=s.spots[i]*2.68
      const armed=p.charge>=0
      const action=fly?armed?t<.38?'punch':p.wet?p.bounce>2?'happy':'sad':'surprise':'tired':armed?'roll':'item'
      const a=this.actor(s,i,x,.064,1.062,1.042,action,'-',-.081*x,.07)
      if(action==='punch')a.hero.pose(action,t+.096)
      const tag=fly?(armed?'':'未投球'):prologue?Math.round(p.angle)+'°':armed?'決定！':Math.round(p.spin*100)+'%'
      a.label(this.labels,1.926,tag)
      const hand=a.hero.root.getObjectByName('RHand')!
      hand.getWorldPosition(stone.position)
      stone.visible=!fly||armed&&!p.wet&&s.phase<s.end
      stone.scale.setScalar(fly?1.127:.769)
      stone.rotation.y=s.time*p.spin*39.714
      ray.visible=prologue
      ray.position.set(x-.343,.87,1.292)
      ray.rotation.x=p.angle*Math.PI/180
      if(!fly||!armed)continue
      const z=1.931+p.dist*.125
      stone.position.set(x,-.604+p.height*2.441,z)
      const splash=(s.phase-p.splash)/60
      if(splash<.68){
        const u=clamp(splash/.681)
        this.ripple.add(x,-.64,z-splash*.38,.143+u)
        this.spray.burst(v(x,-.634,z),splash,.431,true)
      }
      if(stone.visible){
        this.sea.contact(i,x,z,.237,.247)
        this.spray.add(x,stone.position.y,z,.52,.419,paint[i],.517)
        this.hud.pin(p.bounce+'回',x,stone.position.y+.331,z,'gold')
      }
    }
    const p=s.crew[this.focusSeat]
    const ready=p.charge>=0
    const note=fly?p.wet?p.bounce+'回 跳ねた！':'':prologue?p.locked?'角度決定！':'左右で角度を決めよう':ready?'投球準備OK！':'回転を連打、強さを決定！'
    this.hud.note(this.hud.shared?(fly?'':prologue?'角度を決めよう！':'回転を連打、強さを決定！'):note,prologue?'cold':ready?'good':'gold',fly)
    if(prologue)this.hud.meter('角度',(p.angle-3)/24,Math.round(p.angle)+'°','#60df66',.151,.338)
    else if(!fly){
      const power=ready?p.power:s.meter
      this.hud.meter('強さ',power,Math.round(power*100)+'%','#ffbd19',.866,1)
    }else this.hud.meter('飛距離',p.dist/40,p.dist.toFixed(1)+' m')
  }
  protected override gauge(s:Skip,i:number){
    const p=s.crew[i]
    return s.phase<s.powerAt?Math.round(p.angle)+'°':s.phase<s.fire?'強さ '+Math.round((p.charge>=0?p.power:s.meter)*100)+'%':p.bounce+' 回'
  }
}

function float(b:Batch,tint:number) {
  b.ball(v(),.097,.153,.097,cream,Skin.Plain,11,7)
  b.rod(v(0,.016,0),v(0,.084,0),.103,tint,Skin.Cloth,11,.087)
  b.rod(v(0,.084,0),v(0,.261,0),.023,ink,Skin.Plain,7)
  b.ball(v(0,.261,0),.037,.051,.037,0xff831a,Skin.Melt)
}
export class AnglingView extends Pier<Angling>{
  private readonly bob=set4(i=>this.part(b=>float(b,paint[i])))
  private readonly catchables=[
    this.repeats(4,b=>fish(b,0xff651b,0xffab1a)),
    this.repeats(4,b=>fish(b,0x0d93dc,0xfbc328)),
    this.repeats(4,b=>fish(b,0xffc511,0xf54914))
  ]
  private readonly rod=set4(i=>this.part(b=>{
    b.rod(v(),v(0,1,0),.039,0xdc8332,Skin.Wood,8,.015)
    b.rod(v(0,-.13,0),v(0,.173,0),.051,dark[i],Skin.Rope,8)
    b.rod(v(0,.91,0),v(0,1,0),.021,paint[i],Skin.Melt,7)
    for(let k=1;k<6;k++)b.ring(v(0,k*.163,0),.029,.017,brass,Skin.Steel,12)
    b.rod(v(-.062,.179,0),v(.08,.179,0),.071,brass,Skin.Steel,12)
  }))
  private readonly lines=[0xe6f9ff,0xffc612,0xff1a17].map(tint=>this.repeats(24,b=>b.rod(v(),v(0,1,0),.011,tint,Skin.Melt,6),false))
  constructor(ctx:MiniContext){super(ctx,14)}
  protected renderGame(s:Angling){
    this.frameView(10.549,4.651,.273,1.731,.052,36.452)
    this.lineUp(s)
    for(const pool of [...this.catchables,...this.lines])pool.clear()
    for(const i of seats){
      const p=s.crew[i],bob=this.bob[i],rod=this.rod[i]
      rod.visible=bob.visible=s.enabled[i]
      if(!s.enabled[i])continue
      const x=s.spots[i]*2.68,c=s.current(i)
      const age=(s.frame-p.catch)/60,jump=smooth(age/.427),release=smooth((age-.666)/.49)
      const failed=(s.frame-p.loss)/60
      const winding=s.caught(i)&&s.pads[i].a
      const power=p.tension
      const a=this.actor(s,i,x,.063,1.07,1.054,age<1?'happy':failed<.987?'sad':winding?'ride':'item','-',.162,.064)
      a.label(this.labels,1.928,age<1.097?'+'+(p.last/1000).toFixed(2)+' kg':failed<.98?'逃げた！':s.caught(i)?p.length.toFixed(1)+' m':'…')
      const hand=a.hero.root.getObjectByName('RHand')!
      hand.getWorldPosition(rod.position)
      const tip=v(x-.653,1.981-.921*power+.059*Math.cos(s.time*6+i),2.519+.135*p.pull)
      const arc=tip.clone().sub(rod.position)
      rod.scale.y=arc.length()
      rod.quaternion.setFromUnitVectors(axisY,arc.normalize())
      const fx=x+.419*Math.cos(4.63*s.time+c.phase)*p.pull
      const fz=2.264+Math.min(1.859,.317*p.length)
      const fy=-.618+.058*Math.cos(s.time*4.281+i)-.056*p.pull
      bob.position.set(fx,fy,fz);bob.rotation.z=-.316*Math.cos(i+s.time*3.36)
      const endpoint=v(fx,fy+.266,fz)
      if(age<1.1){
        const t=age/1.1,weight=p.last<800?0:p.last<1390?1:2
        const hook=v(x-.151-.552*jump+.101*t,-.381+jump*1.502-release*1.266,2.57-.41*jump)
        const tilt=.707+Math.sin(t*14.82)*.267,size=.581+.539*jump
        this.catchables[weight].add(hook.x,hook.y,hook.z,size,0,tilt)
        bob.visible=false
        endpoint.set(hook.x+.543*Math.cos(tilt)*size,hook.y+.543*Math.sin(tilt)*size,hook.z)
        this.glitter(hook.x,hook.y,hook.z,s.time,.712)
        this.spray.burst(v(x,-.622,2.261),age,.767,true)
      }else if(s.caught(i)){
        this.sea.contact(i,fx,fz,.41,.331)
        this.wake(fx,fy+.083,fz,s.time,p.pull*.661,.351)
        if(p.pull>.72)this.spray.add(fx,fy+.14,fz,.311,.151,0xe5ffff,.883,2)
      }
      const silk=this.lines[power>.844?2:power>.676?1:0]
      const sag=age<1.1?.042:.28*Math.max(0,1-power*1.16)**2
      let prev=tip
      for(let j=1;j<=6;j++){
        const t=j/6,next=tip.clone().lerp(endpoint,t)
        next.y-=4*t*(1-t)*sag
        silk.segment(prev,next)
        prev=next
      }
    }
    const me=s.crew[this.focusSeat]
    const label=s.frame-me.catch<58?'釣れた！':s.frame-me.loss<57?'逃げられた！':!s.caught(this.focusSeat)?'アタリを待とう…':me.tension>.844?'糸をゆるめて！':me.tension<.144?'巻こう！':'引きに合わせて巻こう'
    this.hud.note(this.hud.shared?(s.time<1.5?'引きに合わせて巻こう！':''):label,me.tension>.844?'warn':'gold',true)
    this.hud.meter('張力',me.tension,Math.round(me.tension*100)+'%',me.tension>.844?'#ff4317':me.tension>.676?'#ffbb15':'#46e644',.171,.771)
  }
  protected override gauge(s:Angling,i:number){
    const p=s.crew[i]
    return !s.caught(i)?(p.grams/1000).toFixed(2)+' kg':(p.tension>.844?'ゆるめる！':'巻く')+' '+Math.round(p.tension*100)+'%'
  }
}
