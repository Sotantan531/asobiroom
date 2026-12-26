import {BeachStage,Batch,Skin,v,tau,paint,dark,cream,ink,brass,axisX,axisY,axisZ,type MiniContext,set4,clamp,seats} from './base'
import {Pirates} from '../rules/pirates'
import {buoy} from './rides'
import {bush,hibiscus,palm,barrel,pennants,post} from '../../feature/stage/island'

function hull(b:Batch,color:number,trim:number){
  const outline=(u:number,w:number)=>{
    const a=u*tau,fwd=Math.cos(a)
    return v(Math.sin(a)*(.412+w*.229)*(1.04-Math.max(0,fwd)*.359),
      -.317+.789*w+Math.pow(Math.abs(fwd),2.45)*w*.115,
      fwd*(.784+w*.266))
  }
  for(let i=0;i<6;i++)b.grid(25,3,i===5?color:i===4?trim:i%2?0xbe6c30:0x93451d,Skin.Wood,(u,w)=>outline(u,(i+w)/6))
  for(const y of [.328,.884,1])b.sweep(Array.from({length:29},(_,k)=>outline(k/28,y)),y===1?.044:.027,y===1?brass:ink,y===1?Skin.Steel:Skin.Rope,6)
  b.grid(26,5,0xc97732,Skin.Deck,(u,w)=>{
    const p=outline(u,.9)
    p.y=.329
    p.x*=1-w;p.z*=1-w
    return p
  })
  for(const side of [-1,1]){
    const a=v(side*.574,.521,-.31)
    b.rod(v(side*.479,-.084,-.358),a,.047,0xe8a941,Skin.Steel,7)
    b.ball(a,.081,.081,.081,brass,Skin.Steel)
    const end=v(side*.461,.535,.596)
    b.rod(v(side*.378,-.074,.53),end,.038,0xffc242,Skin.Steel,7)
    b.ball(end,.069,.069,.069,brass,Skin.Steel)
    for(let k=0;k<3;k++){
      const p=outline((k*.064+.172)*side,.654)
      const axis=v(side,0,Math.cos((k*.064+.172)*tau)*.51).normalize()
      b.ring(p,.072,.019,brass,Skin.Steel,12,axis,5)
      b.ball(p,.067,.065,.065,ink,Skin.Plain,9,6)
    }
  }
  b.seal(v(0,.421,1.087),.151,5,axisX,axisY,brass)
  b.sweep([v(0,.491,.512),v(0,.654,.906),v(0,.786,1.248)],.044,0x804020,Skin.Wood,8)
  b.ball(v(0,.787,1.248),.083,.083,.083,brass,Skin.Steel)
  // The ensign is intentionally offset from the captain's face.
  const p=v(-.377,.343,-.538)
  post(b,p,1.564,.046,1)
  b.ball(v(p.x,1.933,p.z),.065,.081,.065,brass,Skin.Steel)
  b.grid(14,6,trim,Skin.Cloth,(u,w)=>v(p.x-.74*u,1.291+w*.556+.084*Math.sin(6.4*u),p.z+.103*Math.sin(4.4*u)))
  b.sweep(Array.from({length:11},(_,k)=>v(p.x-.074*k,1.847+.084*Math.sin(.64*k),p.z+.103*Math.sin(.44*k))),.021,color,Skin.Cloth)
  for(const sign of [-1,1]){
    const pos=(x:number,y:number,z:number)=>v(p.x+x-.389,1.534+y,p.z+.047+sign*z)
    b.ball(pos(0,.061,.082),.137,.109,.034,cream,Skin.Plain,12,7)
    for(const side of [-1,1]){
      b.ball(pos(.058*side,.059,.113),.034,.041,.018,ink)
      b.rod(pos(-.134,-.068+.058*side,.102),pos(.118,-.068-.058*side,.102),.019,cream,Skin.Plain)
    }
  }
}
function turret(b:Batch){
  b.rod(v(0,-.159,0),v(0,.023,0),.174,brass,Skin.Steel,12)
  b.ball(v(),.176,.174,.153,ink,Skin.Steel,14,9)
  b.rod(v(0,0,0),v(0,.181,.637),.15,0x263456,Skin.Steel,12,.121)
  const axis=v(0,.185,.644).normalize()
  for(const h of [.27,.742,1])b.ring(v(0,h*.18,h*.629),h<.6?.148:.129,.027,brass,Skin.Steel,16,axis)
  b.ball(v(0,.182,.648),.111,.106,.027,0x040815)
}
function cove(b:Batch){
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const x=side*(7.51+.476*Math.sin(j*3.682)),z=-5.83+j*2.413
      b.rock(v(x,-.51,z),1.45,1.435,1.571,0x705f58,Skin.Crags,10,0x498828)
      bush(b,v(x-side*.34,.731,z),1.31,15)
      hibiscus(b,v(x-side*.812,.948,z+.461),.283,side===1?0xffbf04:0xff3116)
      if(j===1)palm(b,v(x,.816,z),4.61,side*.11,1.02,1)
    }
    barrel(b,v(6.71*side,.054,2.029),1.052)
  }
  for(let k=-5;k<=5;k++)for(const side of [-1,1]){
    const n=b.size
    buoy(b,k%2?0xe22b2a:0xfabe23)
    b.deform(p=>p.multiplyScalar(.709).add(v(k*1.074,0,side*3.521)),n)
  }
  for(const side of [-1,1]){
    const a=v(side*6.33,2.12,-4.27),end=v(0,2.32,-4.96)
    post(b,v(a.x,-.61,a.z),2.839,.103)
    pennants(b,a,end,.43,13,[0x1a2236,cream,0xff3120,0xffb602],.271)
  }
  post(b,v(0,-.64,-4.96),3.131,.11)
}
export class PiratesView extends BeachStage<Pirates>{
  private readonly boats=set4(i=>this.part(b=>hull(b,paint[i],dark[i])))
  private readonly guns=set4(()=>this.part(turret))
  private readonly reef=this.repeats(3,b=>{
    b.rock(v(0,-.32,0),1,.962,.96,0x745866,Skin.Crags,9,0x258342)
    bush(b,v(.102,.496,.12),.748,12)
    hibiscus(b,v(-.31,.645,.413),.226,0xff3914)
  })
  private readonly projectiles=this.repeats(12,b=>{
    b.ball(v(),.17,.17,.17,0x0d1828,Skin.Steel,14,9)
    b.ring(v(),.167,.021,0xff6216,Skin.Melt,12,axisX)
  })
  private readonly pins=set4(i=>this.repeats(5,b=>{
    for(let k=0;k<3;k++)b.ring(v(0,.014*k,0),.824-k*.064,.037,k===1?paint[i]:cream,k===1?Skin.Melt:Skin.Plain,32,axisY,6)
    for(const side of [-1,1]){
      for(const a of [axisX,axisZ])b.rod(a.clone().multiplyScalar(.551*side),a.clone().multiplyScalar(.932*side),.051,paint[i],Skin.Melt)
    }
  },false))
  constructor(ctx:MiniContext){super(ctx,6,'boat');this.part(cove)}
  protected renderGame(s:Pirates){
    this.frameView(8.248,8.506,.39,-.011,.025,39.2)
    this.sea.flow(s.time,.231*s.time,.624)
    this.reef.clear();this.projectiles.clear()
    for(const r of s.rocks)this.reef.add(r.x,0,r.z,r.r*1.098)
    for(const i of seats){
      this.pins[i].clear()
      const p=s.crew[i],b=this.boats[i],g=this.guns[i],aim=s.aim(i)
      b.visible=g.visible=s.enabled[i]
      if(!b.visible)continue
      const speed=Math.hypot(p.vx,p.vz),under=s.afloat(i)?0:(s.frame-p.under)/60
      const y=.037+.057*Math.cos(4.5*s.time+i)-Math.min(2.53,under*under*3.411)
      const track=aim?Math.atan2(aim.dst.x-p.x,aim.dst.z-p.z):p.yaw
      const recoil=clamp(1-(s.frame-p.shot)/12),ouch=clamp(1-(s.frame-p.crash)/17)
      b.position.set(p.x,y,p.z)
      b.rotation.set(-.023*speed,p.yaw,.049*Math.sin(2.67*s.time+i)+under*1.5+.22*ouch,'YXZ')
      b.scale.setScalar(.781)
      g.position.set(p.x+Math.sin(track)*.422,y+.563,p.z+Math.cos(track)*.422)
      g.rotation.set(-recoil*.313,track,.037*Math.cos(s.time*5.6+i))
      g.scale.setScalar(.731-.103*recoil)
      if(!s.afloat(i)){
        if(under<.61)this.spray.burst(v(p.x,.14,p.z),under,1.256,true)
        if(under>.804)b.visible=g.visible=false
        this.hud.pin('復活 '+((s.sink/60)-under).toFixed(1),p.x,.59,p.z,'cold')
        continue
      }
      const status=!s.vulnerable(i)?'無敵':p.hp===3?'♥♥♥':p.hp===2?'♥♥':'♥'
      const hero=this.actor(s,i,p.x,y+.244,p.z,.585,ouch?'hit':recoil?'punch':speed>.61?'ride':'angry',status,Math.sin(track)*.516,.103)
      hero.shadow.visible=false
      if(!s.vulnerable(i))this.glitter(p.x,.267,p.z,s.time,1.111)
      this.sea.contact(i,p.x+.036,p.z,.824,.826)
      this.wake(p.x,.037,p.z,s.time,speed/2.89,.883,p.yaw)
      if(this.labels.local.includes(i)&&aim&&s.frame-p.shot>=s.reload)this.pins[i].add(aim.dst.x,.121,aim.dst.z,.719,3*s.time)
    }
    for(const shell of s.shots){
      const age=(s.frame-shell.land)/60
      const {src,dst}=shell
      if(age>=0){
        this.spray.burst(v(dst.x,.27,dst.z),age,.966,shell.victim<0)
        continue
      }
      const flight=shell.land-shell.fired,t=(s.frame-shell.fired)/flight
      const arc=(u:number)=>{
        const a=.15+.85*u
        return v(src.x+(dst.x-src.x)*a,.723-.454*u+u*(1-u)*(2.56+flight*.091),src.z+(dst.z-src.z)*a)
      }
      const pos=arc(t)
      this.pins[shell.player].add(dst.x,.128,dst.z,.715+t*.423,4*s.time)
      this.projectiles.add(pos.x,pos.y,pos.z,1,s.time*5,.19)
      for(let k=1;k<=7;k++){
        if(t<k*.019)break
        const trail=arc(t-k*.019),r=.236-.017*k
        this.spray.add(trail.x,trail.y,trail.z,r,r,k===1?0xffe773:0xfdb056,.678-.082*k,0)
      }
      if(t<.211)this.spray.burst(arc(0),t,.588)
    }
    const me=s.crew[this.focusSeat],ready=s.frame-me.shot>=s.reload
    const text=me.under+s.sink>s.frame?'船を修理中…':s.frame-me.crash<23?'被弾！':s.frame<98?'近くの船に自動照準':''
    this.hud.note(this.hud.shared?(s.time<2.5?"近くの船を自動で狙うよ":""):text,s.frame-me.crash<23?'warn':'gold')
    this.hud.meter('砲弾',(s.frame-me.shot)/s.reload,ready?'発射OK':'装填中',ready?'#ffc823':'#29dfee')
  }
  protected override gauge(s:Pirates,i:number){const p=s.crew[i];return !s.afloat(i)?'修理中':p.points+'点　'+(s.frame-p.shot>=s.reload?'OK':'装填中')}
}
