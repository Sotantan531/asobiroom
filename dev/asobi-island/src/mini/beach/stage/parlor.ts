import {BeachStage,Batch,Skin,v,tau,paint,cream,ink,brass,axisX,type MiniContext,set4,clamp,seats} from './base'
import {Shells} from '../rules/shells'
import {Chests} from '../rules/chests'
import {coin} from './coral'
import {smooth} from '../rules/base'

function scallop(b:Batch){
  // Pink fluted ridges and a rolled inner lip. No distinguishing mark may track the hermit.
  const point=(u:number,w:number)=>{
    const a=tau*u,swirl=.033*Math.cos(a*12),r=Math.cos(w*Math.PI/2)*(.654+swirl)
    return v(Math.sin(a)*r,.079+.776*Math.sin(w*Math.PI/2)+swirl*(1-w),Math.cos(a)*r)
  }
  for(let k=0;k<12;k++){
    b.grid(6,10,k%2?0xff8f84:0xffa67f,Skin.Cloth,(u,w)=>point((u+k)/12,w),u=>.798+.34*Math.cos(u*tau))
    b.sweep(Array.from({length:11},(_,j)=>point(k/12,j/10)),Array.from({length:11},(_,j)=>.019-.00144*j),0xffe6cf,Skin.Plain,6)
  }
  b.ring(v(0,.087,0),.629,.056,0xffe8cd,Skin.Plain,38)
  b.ring(v(0,.131,0),.638,.023,0xe83c29,Skin.Plain,38)
  b.sweep(Array.from({length:26},(_,k)=>{
    const a=k*.391,r=.241-k*.0094
    return v(Math.cos(a)*r,.826+.131*Math.sin(k*.07),Math.sin(a)*r)
  }),Array.from({length:26},(_,k)=>.082-.00225*k),0xf67367,Skin.Plain,9)
  b.seal(v(0,.347,.614),.189,5,axisX,v(0,.902,-.411),brass)
}
function hermit(b:Batch){
  b.ball(v(0,.346,0),.371,.293,.379,0xec4319,Skin.Plain,18,10)
  b.ball(v(0,.308,.166),.311,.192,.274,0xffdba3,Skin.Plain,16,9)
  for(const side of [-1,1]){
    for(let j=0;j<3;j++)b.sweep([v(side*.236,.271,-.18+j*.183),v(side*.401,.241,-.142+j*.211),v(side*(.572-.041*j),.046,-.181+j*.222)],[.081,.068,.026],0xff4720,Skin.Plain,6)
    const eye=v(side*.126,.691,.168)
    b.rod(v(side*.08,.447,.044),eye,.031,0xfa421a)
    b.ball(eye,.121,.129,.108,cream,Skin.Plain,14,8)
    b.ball(v(side*.132,.686,.26),.069,.089,.045,ink)
    b.ball(v(side*.126-.017,.724,.3),.021,.026,.014,cream)
    const claw=v(side*.427,.426,.223)
    b.rod(v(side*.209,.301,.106),claw,.071,0xd63516)
    b.ball(claw,.146,.146,.129,0xff3411,Skin.Plain)
    b.sweep([claw,v(side*.532,.531,.231),v(side*.504,.643,.26)],[.104,.073,.014],0xf83117,Skin.Plain)
    b.sweep([claw,v(side*.382,.54,.239),v(side*.402,.611,.239)],[.074,.052,.008],0xff651c,Skin.Plain)
  }
  b.sweep([v(-.116,.324,.437),v(-.061,.285,.442),v(.061,.285,.442),v(.116,.324,.437)],[.009,.018,.018,.009],0x772113,Skin.Plain,7)
}
function treasury(b:Batch,tint:number,lid:boolean){
  if(lid){
    b.grid(14,6,tint,Skin.Wood,(u,w)=>v((w-.5)*1.168,.376*Math.sin(Math.PI*u),.423+.421*Math.cos(Math.PI*u)))
    for(const side of [-1,1]){
      b.grid(13,2,tint,Skin.Wood,(u,w)=>v(side*.58,(1-w)*.372*Math.sin(Math.PI*u),.426+(1-w)*.42*Math.cos(Math.PI*u)))
    }
    for(const x of [-.537,-.292,.292,.537]){
      b.sweep(Array.from({length:14},(_,k)=>v(x,.374*Math.sin(Math.PI*k/13),.423+.421*Math.cos(Math.PI*k/13))),.051,brass,Skin.Steel,7)
    }
    b.box(v(0,.016,.419),1.247,.074,.899,brass,Skin.Steel,.017)
    b.box(v(0,.015,.879),.273,.232,.089,brass,Skin.Steel,.025)
    b.seal(v(0,.002,.954),.113,5)
  }else{
    b.box(v(0,.283,0),1.166,.524,.854,tint,Skin.Wood,.046)
    for(const x of [-.539,-.289,.289,.539]){
      b.box(v(x,.274,0),.092,.531,.903,brass,Skin.Steel,.021)
      for(const y of [.133,.403])b.ball(v(x,y,.458),.024,.026,.026,0xe88e20,Skin.Steel)
    }
    b.box(v(0,.057,0),1.251,.093,.921,brass,Skin.Steel,.022)
    b.box(v(0,.513,0),1.244,.074,.926,0xa85f1a,Skin.Steel,.021)
    for(let k=0;k<19;k++)b.ball(v(Math.cos(k*2.43)*.39,.58-.022*(k%3),Math.sin(k*3.17)*.305),.092,.064,.119,0xffc327,Skin.Steel,8,5)
  }
}
const row=(j:number)=>(j-2)*1.97
abstract class Selection<S extends Shells|Chests> extends BeachStage<S>{
  private readonly rings=set4(i=>this.part(b=>{
    b.ring(v(),.781,.053,paint[i],Skin.Melt,31)
    b.ring(v(),.85,.027,cream,Skin.Plain,31)
    b.tri(v(-.164,.019,.894),v(.164,.019,.894),v(0,.022,.672),paint[i],Skin.Melt)
  },false))
  protected positions(s:S,on:boolean){
    const shown=s.phase>=s.reveal
    for(const i of seats){
      const p=s.crew[i],ring=this.rings[i]
      const lock=p.locked>=0
      const canSee=this.labels.local.includes(i)&&!lock
      ring.visible=s.enabled[i]&&(shown?lock:on&&canSee)
      if(!s.enabled[i])continue
      const win=s instanceof Shells?p.cursor===s.correct:s.crew[i].won>0
      const result=shown?!lock?'未選択':win?s instanceof Shells?'正解！':'+'+s.crew[i].won+'枚':s instanceof Shells?'はずれ':s.crew[i].trapped?'封印！':'かぶった！':lock&&!this.hud.shared?'決定！':''
      const x=s.spots[i]*2.524
      this.actor(s,i,x,.023,-1.198,1.067,shown?lock&&win?'cheer':'sad':lock?'clap':'idle',result,-.044*x)
      if(ring.visible){
        ring.position.set(row(p.cursor),.089+.018*i,1.56)
        ring.scale.setScalar(1+.011*Math.sin(s.time*4.271)+.057*i)

      }
    }
  }
}
export class ShellsView extends Selection<Shells>{
  private readonly bowls=this.repeats(5,scallop)
  private readonly pet=this.part(hermit)
  constructor(ctx:MiniContext){super(ctx,11,'beach')}
  protected renderGame(s:Shells){
    this.frameView(10.412,4.609,.683,.05,0,35.5)
    this.positions(s,s.answering)
    this.bowls.clear()
    const shown=s.phase>=s.reveal
    const motion=s.turn,r=smooth(s.progress),flight=Math.sin(Math.PI*r)
    const lift=shown?smooth((s.phase-s.reveal)/19):1-smooth((s.phase-s.hide+17)/17)
    for(let j=0;j<5;j++){
      const k=s.outside(j),side=!motion?0:motion[0]===k?1:motion[1]===k?-1:0
      const tx=side===1?motion![1]:side===-1?motion![0]:k
      const x=row(k)+(row(tx)-row(k))*r
      const spread=motion&&Math.abs(motion[1]-motion[0])>1?1.377*Math.min(1,flight*1.52):.787*flight
      const z=1.533+side*spread
      const h=j===s.puzzle.home?lift:0
      this.bowls.add(x,.029+(side>0?.068:.332)*flight*Math.abs(side)+h*.754,z-.276*h,1,.157*side*flight,.15*side*flight,-.21*h)
      if(j===s.puzzle.home){
        this.pet.visible=h>.028
        this.pet.position.set(x,.016+h*.032*Math.sin(s.time*5.618),z+.187*h)
        this.pet.rotation.y=.25*Math.cos(s.time*4.283)
        if(h>.82)this.glitter(x,.407,z+.277,s.time,.824)
      }
    }
    if(s.answering)for(let k=0;k<5;k++)this.hud.pin(String(k+1),row(k),.299,2.383,!this.hud.shared&&s.crew[this.focusSeat].cursor===k?'gold':'')
    const me=s.crew[this.focusSeat]
    const msg=shown?'正解は '+(s.correct+1)+' 番！':s.answering?me.locked>=0?'決定！':'どの貝かな？':s.moving?'よく見て！':'ヤドカリを覚えよう！'
    this.hud.note(this.hud.shared&&s.answering?'あと '+((s.reveal-s.phase)/60).toFixed(1)+'秒':msg,shown?'good':s.answering?'gold':'cold',true)
    this.hud.meter(s.answering?'残り':'シャッフル',s.answering?(s.reveal-s.phase)/(s.reveal-s.answerAt):s.crossed/s.puzzle.swaps.length,
      s.answering?((s.reveal-s.phase)/60).toFixed(1)+'秒':s.crossed+'/'+s.puzzle.swaps.length)
  }
  protected override gauge(s:Shells,i:number){
    const p=s.crew[i]
    return s.answering?p.locked>=0?'決定！':(p.cursor+1)+' 番':p.right+' 回正解'
  }
}
export class ChestsView extends Selection<Chests>{
  private readonly treasure=[0x954325,0xcc2721,0xeda618].map(c=>({
    base:this.repeats(5,b=>treasury(b,c,false)),lid:this.repeats(5,b=>treasury(b,c,true))
  }))
  private readonly coins=this.repeats(24,b=>coin(b,.179))
  private readonly locks=this.repeats(5,b=>{
    b.ring(v(0,.131,0),.122,.038,0xffcb3f,Skin.Steel,22,v(0,0,1))
    b.box(v(),.419,.287,.147,0x981618,Skin.Steel,.032)
    b.box(v(0,.091,0),.433,.055,.166,0xffc029,Skin.Steel,.017)
    b.ball(v(0,-.009,.071),.052,.065,.024,ink)
    b.box(v(0,-.057,.074),.067,.079,.031,ink)
  })
  constructor(ctx:MiniContext){super(ctx,15,'beach')}
  protected renderGame(s:Chests){
    this.frameView(10.237,4.171,.668,.103,0,35.233)
    const shown=s.phase>=s.reveal
    this.positions(s,s.picking)
    for(const pool of this.treasure){pool.base.clear();pool.lid.clear()}
    this.coins.clear();this.locks.clear()
    const rank=s.ranking
    for(let k=0;k<5;k++){
      const x=row(k),z=1.559,amount=s.cash[k],c=this.treasure[k===rank[0]?2:amount>=6?1:0]
      const age=Math.max(0,(s.phase-s.reveal)/60)
      const locked=s.barred[k]>0,win=s.bids[k]===1&&!locked,loss=s.bids[k]>1||locked
      const scale=k===rank[0]?1.113:k===rank[1]?1.041:.974
      const shake=loss?.093*Math.cos(39.61*age)*Math.exp(-4.05*age):0
      c.base.add(x+shake,.004,z,scale)
      c.lid.add(x+shake,.004+.56*scale,z-.425*scale,scale,0,0,win?-1.42*smooth(age/.413):0)
      const mine=s.guarding&&s.crew[this.focusSeat].pickedAt>=0&&s.crew[this.focusSeat].pick===k&&!this.hud.shared
      const price=(mine?'自分・':'')+amount+'枚'
      this.hud.pin(locked?'封印':price,x,.218,2.318,loss?'warn':mine?'cold':k===rank[0]?'gold':'')
      if(locked)this.locks.add(x,.695,z+.586,1.427)
      if(shown&&s.duel){
        const attempts=s.players.filter(i=>s.crew[i].sealed===k)
        if(attempts.length)this.hud.pin(attempts.map(i=>(i+1)+'P').join('・')+'の予想',x,1.21,2.054,locked?'warn':'cold')
      }
      if(win){
        for(let j=0;j<6;j++){
          const u=clamp((age-j*.137)/1.124)
          if(u<=0||u>=1)continue
          this.coins.add(x+.378*Math.sin(j*2.41)*u,.639+Math.sin(Math.PI*u)*1.711,z+.187,.97,.819*Math.sin(5.371*u+j*.634),.394*u)
        }
        this.glitter(x,.769,z+.283,s.time,.924)
      }
      if(loss)this.spray.burst(v(x,.821,z),age,.852)
    }
    const p=s.crew[this.focusSeat]
    const left=Math.max(0,s.until-s.phase)
    const countdown=(left/60).toFixed(1)+'秒'
    const result=this.hud.shared?'結果発表！':p.locked<0?'時間切れ！':p.won?'ひとりじめ！':p.trapped?'封印された！':'かぶった！'
    const instruction=s.guarding?'相手の狙いを予想して封印！':s.duel?'ほしい宝箱を選ぼう！':'誰も選ばない宝箱は？'
    const note=shown?result:this.hud.shared?instruction+'　'+countdown:p.locked>=0?'決定！':instruction
    this.hud.note(note,shown?p.won?'good':'warn':s.guarding?'cold':'gold',true)
    this.hud.meter(s.duel?s.guarding?'封印':'選択':'残り',left/(s.until-(s.guarding?s.protect:s.open)),countdown)
  }
  protected override gauge(s:Chests,i:number){
    const p=s.crew[i]
    return s.phase>=s.reveal?s.scores[i]+'枚':p.locked>=0?'決定！':(p.cursor+1)+'番・'+s.cash[p.cursor]+'枚'
  }
}
