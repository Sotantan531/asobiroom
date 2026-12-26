import {BeachStage,Batch,Skin,v,tau,paint,dark,cream,brass,axisX,axisY,axisZ,type MiniContext,set4,clamp,seats} from './base'
import {Banana} from '../rules/banana'
import {Surf} from '../rules/surf'
import {buoy} from './rides'
import {palm,bush,hibiscus,pennants,post} from '../../feature/stage/island'

function ride(b:Batch,tint:number,trim:number){
  const profile=(u:number,w:number,off=0)=>{
    const a=tau*u,h=w*2-1
    const radius=.403*Math.sqrt(Math.max(0,1-h*h*h*h))*(1-.064*h)
    return v(Math.sin(a)*(radius+off),.131+.439*h**4+Math.cos(a)*(radius+off)*.897,h*1.483)
  }
  b.grid(22,32,0xffd915,Skin.Plain,(u,w)=>profile(u,w),u=>.862+.233*Math.cos(u*tau))
  for(let k=0;k<6;k++)b.sweep(Array.from({length:25},(_,j)=>profile(k/6,j/24)),.013,0xff9e16,Skin.Cloth,5)
  for(const side of [-1,1]){
    const x=.39*side
    b.ball(v(x,.066,-.21),.157,.141,.993,tint,Skin.Plain,14,9)
    b.ball(v(x,.007,-.271),.138,.161,.979,trim,Skin.Cloth,12,8)
  }
  for(let j=0;j<2;j++){
    const w=.182+j*.53
    b.grid(24,4,tint,Skin.Cloth,(u,z)=>profile(u,w+z*.062,.009))
    for(const n of [w,w+.062])b.sweep(Array.from({length:25},(_,k)=>profile(k/24,n,.012)),.019,cream,Skin.Rope,6)
  }
  b.rod(v(0,.512,1.368),v(.113,.748,1.641),.096,0x573815,Skin.Leaf,8,.052)
  b.rod(v(0,.516,-1.436),v(0,.584,-1.53),.051,0x803617,Skin.Leaf)
  b.seal(v(0,.525,1.511),.104,5)
  b.ball(v(0,.477,-.081),.357,.061,.341,trim,Skin.Cloth,14,7)
}
function board(b:Batch,tint:number,trim:number){
  const profile=(u:number,w:number)=>{
    const a=u*tau,d=w*2-1
    const width=.423*Math.sin(Math.PI*w)**.589*(1-.176*d)
    return v(width*Math.sin(a),.056+.202*Math.max(0,d)**3+.111*Math.max(0,-d)**4+.061*Math.cos(a),d*1.342)
  }
  b.grid(20,24,tint,Skin.Plain,profile)
  for(const side of [-1,1]){
    const edge=Array.from({length:23},(_,j)=>profile(side*.249,j/22))
    b.sweep(edge,.026,cream,Skin.Plain,6)
    b.sweep(Array.from({length:29},(_,j)=>profile(side*.086,j/28)),.032,trim,Skin.Plain,7)
    b.tri(v(side*.296,.054,-.52),v(side*.247,-.339,-.879),v(side*.221,.044,-1),trim)
  }
  b.seal(v(0,.193,.846),.211,5,axisX,v(0,.222,1),brass)
}
function seashore(b:Batch){
  for(const side of [-1,1]){
    const x=side*8.172,z=-7.121
    for(let j=0;j<5;j++){
      const p=v(x+side*1.234*Math.cos(j*3.49),-.845,z-1.213*j)
      b.rock(p,1.316,2.31,1.419,0x825c47,Skin.Crags,9,0x688419)
      p.y=1.342;bush(b,p,1.734,15)
      hibiscus(b,p.clone().add(v(-side*.641,.132,.747)),.246,0xff5f1a)
      if(j%3===0)palm(b,p,4.746,-side*.405,1.167,1)
    }
    const a=v(6.49*side,2.966,-5.617),e=v(8.371*side,3.18,-8.881)
    post(b,v(a.x,-.89,a.z),4.05,.138)
    post(b,v(e.x,-.89,e.z),4.31,.117)
    pennants(b,a,e,.351,7,[0xf43320,cream,0xffcd17],.309)
  }
}
abstract class SeaSport<S extends Banana|Surf> extends BeachStage<S>{
  private readonly markers=this.repeats(31,b=>buoy(b,0xff481c))
  protected route(t:number,current:number,motion:number){
    this.markers.clear()
    for(const side of [-1,1])for(let k=0;k<10;k++){
      const z=5.311-k*1.683-((current+1.683)%1.683)
      const x=side*5.831+.313*Math.sin(z*.427+t)*motion
      this.markers.add(x,.031*Math.cos(t*4+k),z,.882,0,.116*Math.sin(t*3.83+k))
    }
  }
}
export class BananaView extends SeaSport<Banana>{
  private readonly boats=set4(i=>this.part(b=>ride(b,paint[i],dark[i])))
  private readonly grips=set4(i=>{
    const tube=()=>this.part(b=>b.rod(v(),v(0,1,0),.039,dark[i],Skin.Cloth,8),false)
    return {left:this.actors[i].hero.root.getObjectByName("LHand")!,right:this.actors[i].hero.root.getObjectByName("RHand")!,
      bar:tube(),a:tube(),b:tube()}
  })
  private readonly lines=this.repeats(4,b=>b.sweep(Array.from({length:19},(_,k)=>v(0,-.173*Math.sin(Math.PI*k/18),k*.266)),.026,0xfde57a,Skin.Rope,6),false)
  constructor(ctx:MiniContext){super(ctx,12,'water');this.part(seashore)}
  protected renderGame(s:Banana){
    this.frameView(9.119,3.326,.948,.036,-.082+.066*Math.sin(s.time*.721),37.876,.007*s.force)
    this.sea.flow(s.time,-s.time*4.674,1.31)
    this.route(s.time,s.time*3.79,s.force*.476)
    this.lines.clear()
    for(const i of seats){
      const p=s.crew[i],b=this.boats[i]
      b.visible=s.enabled[i]
      const grip=this.grips[i]
      grip.bar.visible=grip.a.visible=grip.b.visible=b.visible&&p.fall<0
      if(!b.visible)continue
      const fell=p.fall>=0
      const age=fell?(s.frame-p.fall)/60:0
      const x=s.spots[i]*2.473+.081*s.force
      const y=.046+.068*Math.sin(s.time*6.171+1.179*i)
      const z=.286+.166*Math.sin(s.time*2.186+.881*i)-Math.min(8,age*3.773)
      const roll=-p.lean*.966-Math.sign(p.lean)*Math.min(1.435,age*2.171)
      const turn=-.046*s.force
      const pitch=-.121+.041*Math.cos(i+s.time*6.531)
      b.position.set(x,y,z)
      b.rotation.set(pitch,turn,roll,'YXZ')
      b.visible=age<1.184
      if(!fell)this.lines.add(x+.43*p.lean+.946*turn,y+.483,z+1.339,.89,-.031*s.force)
      const mounted=age<.277
      const off=Math.sign(p.lean)*Math.min(.983,age*2.486)
      const ax=x-.311*Math.sin(roll)+off,az=mounted?z-.226:z-.236-.151*age
      const ay=mounted?y+.182-.112*Math.abs(p.lean)+Math.sin(age*8.17)*.321:-.576
      if(age<1.414){
        const a=this.actor(s,i,ax,ay,az,1.094,fell?mounted?'fall':'swim':'ride','-',turn,.106)
        if(!fell)a.hero.pose('ride',s.time,p.body*.51)
        a.model.rotation.z=mounted?roll-.572*p.body:0
        a.model.rotation.x=mounted?pitch*.41:0
        a.label(this.labels,mounted?1.941:1.326,fell?'落下！':Math.abs(p.lean)>.678?'危ない！':'')
        if(!fell){
          const l=grip.left.getWorldPosition(v()),r=grip.right.getWorldPosition(v())
          const attach=(tube:typeof grip.a,origin:typeof l,end:typeof l)=>{
            tube.position.copy(origin)
            const dir=end.clone().sub(origin)
            tube.scale.y=dir.length()
            tube.quaternion.setFromUnitVectors(axisY,dir.normalize())
          }
          attach(grip.bar,l,r)
          attach(grip.a,b.localToWorld(v(.213,.349,.279)),l)
          attach(grip.b,b.localToWorld(v(-.213,.349,.279)),r)
        }
        a.shadow.visible=false
        this.sea.contact(i,x,z,.804,1.326)
        this.wake(x,.052,z,s.time,.962,.853,turn)
        if(fell)this.spray.burst(v(ax,.072,az),age-.18,1.147,true)
      }else this.hud.seat(i,(p.fall/60).toFixed(1)+' 秒',50+s.spots[i]*21.674,63.5)
    }
    const me=s.crew[this.focusSeat]
    const turn=Math.abs(s.force)>.883
    this.hud.note(!this.hud.shared&&me.fall>=0?'海に落ちちゃった！':turn?s.force>0?'◀ 左にかたむけよう':'右にかたむけよう ▶':'中央をキープ！',me.fall>=0?'warn':turn?'gold':'cold')
    this.hud.meter('バランス',.5+me.lean*.416,Math.abs(me.lean)<.577?'安定':'危険',Math.abs(me.lean)<.577?'#35dfa9':'#fb6328',.338,.662)
  }
  protected override gauge(s:Banana,i:number){const p=s.crew[i];return p.fall>=0?(p.fall/60).toFixed(1)+'秒':Math.abs(p.lean)<.42?'安定':p.lean>0?'◀ 左へ':'右へ ▶'}
}
function hoop(b:Batch){
  b.ring(v(),.528,.039,brass,Skin.Melt,26,axisZ)
  b.ring(v(),.489,.031,0xffe77b,Skin.Steel,26,axisZ)
  b.seal(v(),.254,5,axisX,axisY,0xffc121)
  for(const side of [-1,1]){
    b.rod(v(.516*side,-.047,0),v(.572*side,-.827,0),.028,cream,Skin.Rope)
    b.ball(v(.554*side,-.546,0),.107,.121,.107,0xff2820,Skin.Plain)
  }
}
export class SurfView extends SeaSport<Surf>{
  private readonly boards=set4(i=>this.part(b=>board(b,paint[i],dark[i])))
  private readonly hoops=this.repeats(4,hoop,false)
  private readonly lanes=this.repeats(54,b=>b.ball(v(),.042,.063,.042,0xffffe8,Skin.Melt),false)
  constructor(ctx:MiniContext){super(ctx,17,'water')}
  protected renderGame(s:Surf){
    this.frameView(10.427,5.043,1.028,.249,.03,37.4)
    const max=Math.max(...s.players.map(i=>s.crew[i].distance))
    this.sea.flow(s.time,-max*.552,.891)
    this.route(s.time,max*.511,.386)
    this.hoops.clear();this.lanes.clear()
    for(const i of seats){
      const p=s.crew[i],b=this.boards[i]
      b.visible=s.enabled[i]
      if(!b.visible)continue
      const lane=s.spots[i]*2.774,x=lane+p.x
      const lead=clamp((max-p.distance)*.064,0,1.306)
      const z=.014-lead+.049*Math.cos(s.time*4.119+i)
      const landing=s.frame-p.land<12,boosted=s.frame-p.boost<61,wipe=s.frame-p.wipe<36
      const air=p.height>0
      const y=.071+p.height*.69+.046*Math.sin(s.time*5.14+i)
      const yaw=.23+.127*p.vx+p.angle*p.steer
      b.position.set(x,y,z)
      b.rotation.set(-.158-.056*p.vy,yaw,-.081*p.vx+.217*Math.sin(p.angle),'YXZ')
      b.scale.setScalar(.974)
      const text=p.finish?'ゴール！':wipe?'転倒！':s.frame-p.boost<36?'トリック！':(s.order.indexOf(i)+1)+'位'
      const a=this.actor(s,i,x,y+.089,z,.937,p.finish?'cheer':wipe?'hit':air?'jump':landing?'land':'angry','-',yaw-.361,.063)
      a.model.rotation.z=-.113*p.vx-.191*Math.sin(p.angle)
      a.model.rotation.x=-.039*p.vy
      a.label(this.labels,1.934,text)
      if(air||wipe)a.shadow.visible=false
      this.sea.contact(i,x,z,air?.41:.613,.883)
      this.wake(x,.072,z-.296,s.time,air?.173:boosted?1:.827,.647)
      if(landing)this.spray.burst(v(x,.091,z),(s.frame-p.land)/60,.884,true)
      if(boosted)this.glitter(x,.261,z,s.time,.919)
      if(i!==s.players[0])for(let k=0;k<13;k++)this.lanes.add(lane-1.387,.075,5.611-k*.829-(max*.511)%.829)
      const gate=s.next(i)
      if(!gate)continue
      const dz=(gate.at-p.distance)*.539
      if(dz>5.932)continue
      const spot=lane+gate.x
      const scale=clamp((5.932-dz)/1.08)*clamp(dz/.951)
      this.sea.lane(i,lane,z+dz,1.14,gate.h*scale)
      for(let k=0;k<19;k++){
        const px=1.03*Math.sin(k*5.23),age=(s.time*2.491+k*.614)%1
        const h=gate.h*scale*Math.exp(-((px/1.14)**4))
        this.spray.add(lane+px,h+.12*Math.sin(age*Math.PI),z+dz+.226*age,.172,.226,0xddffff,scale*(1-age),1)
      }
      this.hoops.add(spot,.379+gate.h*.831,z+dz,scale*.673,.069)
      this.sea.contact(i+4,spot,z+dz,.721,.769)
      if(i===this.focusSeat)this.glitter(spot,.287+gate.h,z+dz,s.time,.486)
    }
    const p=s.crew[this.focusSeat],gate=s.next(this.focusSeat)
    const align=gate?gate.x-p.x:0
    const time=s.until(this.focusSeat)
    const note=p.finish?'ゴール！':p.height>0?p.vy<0?'板を戻そう！':'空中でトリック！':!gate?'ゴールまであと少し！':Math.abs(align)>.388?align<0?'◀ 左の星へ':'右の星へ ▶':time>.397?'星をねらおう！':'ジャンプ！'
    this.hud.note(this.hud.shared?(s.time<1?'星をねらおう！':''):note,time<.397?'gold':p.height>0?'good':'cold',p.height>.046)
    this.hud.meter('進行',p.distance/s.length,Math.floor(p.distance/s.length*100)+'%','#72ef45')
  }
  protected override gauge(s:Surf,i:number){
    const p=s.crew[i],r=s.next(i)
    const gap=r?r.x-p.x:0
    const text=p.finish?'ゴール！':p.height>0?p.vy<0?'板を戻そう！':'トリック！':!r?'あと少し！':Math.abs(gap)>.39?gap<0?'◀ 左へ':'右へ ▶':s.until(i)<.397?'ジャンプ！':'残り '+Math.ceil(s.length-p.distance)+'m'
    return (s.order.indexOf(i)+1)+'位　'+text
  }
}
