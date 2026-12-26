import {T,BeachStage,Batch,Skin,v,tau,paint,cream,ink,brass,axisX,axisY,axisZ,type MiniContext,seats,set4} from './base'
import {Dive} from '../rules/dive'
import {noise} from '../../feature/stage/weather'

function coral(b:Batch,x:number,y:number,z:number,size:number,c:number) {
  const root=v(x,y,z),dir=b.random()>.5?-1:1
  for(let i=0;i<5;i++){
    const dx=(i-2)*.148
    const h=size*(.616+.351*b.random())
    const joint=v(x+dx*size,y+.412*h,z+.107*i)
    const tip=v(joint.x+dir*.33*dx*h,joint.y+.341*h,joint.z+.035)
    b.sweep([root,joint,tip],[.14*h,.097*h,.062*h],c,Skin.Cloth,6)
    b.ball(tip,.062*h,.074*h,.062*h,c,Skin.Cloth,7,4)
    for(const side of [-1,1]){
      const mid=joint.clone().add(v(side*.128,.078,.021).multiplyScalar(size))
      const crown=mid.clone().add(v(side*.027,.134+.163*b.random(),-.094).multiplyScalar(size))
      b.sweep([joint,mid,crown],[.068*h,.052*h,.042*h],c,Skin.Cloth,5)
      b.ball(crown,.043*h,.046*h,.043*h,c,Skin.Cloth,6,4)
    }
  }
}
function kelp(b:Batch,x:number,y:number,z:number,size:number){
  for(let k=0;k<7;k++){
    const a=k*2.399,h=size*(.514+.719*b.random())
    b.grid(4,7,k%2?0x2caa5e:0x98cf26,Skin.Leaf,(u,w)=>{
      const span=.173*(u-.5)*Math.sin(Math.PI*w)**.731
      const d=.361*w
      return v(x+(Math.sin(a)*d+span*Math.cos(a)+.082*Math.sin(6*w+a))*h,
          y+w*h,z+(Math.cos(a)*d-span*Math.sin(a)+.057*Math.cos(u*4))*h)
    })
  }
}
/** Shared reef and rod catch model. The narrow bands follow the changing cross
 * section. Separate fin ribs catch the sun as a fish twists clear of the water. */
export function fish(b:Batch,color:number,accent:number){
  const point=(u:number,w:number)=>{
    const a=tau*u
    const r=Math.sin(w*Math.PI)**.653*(1.175-.355*w)
    return v(.568-w*1.091+.018*Math.sin(a*3)*r,.268*Math.cos(a)*r-.019*w,.151*Math.sin(a)*r)
  }
  const rims=[0,.233,.342,.613,.718,1]
  for(let k=0;k<5;k++){
    b.grid(16,6,k%2?cream:color,Skin.Plain,(u,w)=>point(u,rims[k]+(rims[k+1]-rims[k])*w),
      u=>.89+.139*Math.cos(u*tau))
    if(k>0)b.sweep(Array.from({length:17},(_,j)=>point(j/16,rims[k])),.01,ink,Skin.Plain,5)
  }
  const fin=(u:number,w:number)=>{
    const h=(w-.5)*2,r=Math.sin(u*Math.PI*.5)
    return v(-.371-.273*u-.047*u*h*h,.241*h*(.218+r*.782)+.059*u*u,.039*r*Math.cos(tau*u))
  }
  b.grid(9,9,accent,Skin.Plain,fin,(_u,w)=>.926+.254*Math.sin(Math.PI*w))
  b.sweep(Array.from({length:10},(_,i)=>fin(1,i/9)),.015,ink,Skin.Plain)
  for(let i=1;i<5;i++){
    b.sweep(Array.from({length:8},(_,j)=>fin(j/7,i/5)),.009,color,Skin.Plain,5)
  }
  const dorsal=(u:number,w:number)=>{
    const rise=Math.sin(Math.PI*u)**.554
    return v(.204-.461*u-.112*w,.193+.144*rise*w-.08*u,.042*rise*Math.sin(w*3))
  }
  b.grid(11,5,accent,Skin.Plain,dorsal)
  b.sweep(Array.from({length:12},(_,i)=>dorsal(i/11,1)),.013,color,Skin.Plain,7)
  for(const side of [-1,1]){
    const eye=v(.364,.048,side*.137)
    b.ball(eye,.091,.092,.027,ink,Skin.Plain,11,8)
    b.ball(v(.364,.048,side*.153),.081,.086,.029,cream,Skin.Plain,12,9)
    b.ball(v(.383,.048,side*.175),.052,.057,.022,ink)
    b.ball(v(.403,.074,side*.193),.016,.018,.011,cream)
    b.sweep([v(.561,-.028,0),v(.521,-.062,side*.048),v(.473,-.068,side*.081),v(.451,-.054,side*.096)],
      [.013,.014,.009,.003],ink,Skin.Plain,6)
    b.grid(8,4,accent,Skin.Plain,(u,w)=>{
      const r=.146*w*Math.sin(Math.PI*u)**.564
      return v(.119-.079*u-.22*w,-.093*u-.044*w-r*.617,side*(.123+r))
    })
    b.sweep([v(.087,-.011,side*.126),v(.027,-.039,side*.177),v(-.143,-.154,side*.258)],
      [.009,.014,.006],color,Skin.Plain,5)
  }
}
export function coin(b:Batch,r=.231){
  b.rod(v(0,0,-.041),v(0,0,.041),r,brass,Skin.Steel,21)
  b.ring(v(0,0,.044),r*.847,.019,0xffdc54,Skin.Steel,21,axisZ)
  b.seal(v(0,0,.059),r*.742,5,axisX,axisY,0xffeb8b)
}
function gem(b:Batch,color:number,dark:number) {
  const ring=(k:number,h:number,r:number)=>v(Math.sin(tau*k/7)*r,h,Math.cos(tau*k/7)*r)
  for(let k=0;k<7;k++){
    b.tri(ring(k,0,.271),ring(k+1,0,.271),v(0,-.293,0),k%2?color:dark,Skin.Steel)
    b.quad(ring(k,0,.271),ring(k+1,0,.271),ring(k+1,.169,.174),ring(k,.169,.174),k%2?dark:color,Skin.Melt)
    b.tri(ring(k,.169,.174),ring(k+1,.169,.174),v(0,.169,0),0xb8eafd,Skin.Steel)
  }
}
export function jewelBox(b:Batch,c:number){
  b.box(v(0,-.047,0),.643,.318,.433,c,Skin.Wood,.023)
  b.grid(12,5,c,Skin.Wood,(u,w)=>v(.637*(w-.5),.086+.163*Math.sin(Math.PI*u),.209*Math.cos(Math.PI*u)))
  b.box(v(0,.066,0),.67,.052,.451,brass,Skin.Steel,.014)
  for(const x of [-.239,.239]){
    b.box(v(x,-.047,0),.073,.331,.462,brass,Skin.Steel,.013)
    b.sweep(Array.from({length:11},(_,k)=>v(x,.079+.165*Math.sin(Math.PI*k*.1),.207*Math.cos(Math.PI*k*.1))),.039,brass,Skin.Steel,7)
  }
  b.seal(v(0,.016,.237),.15,5,axisX,axisY,0xffe467)
}
export function subMask(b:Batch,tint:number){
  // Flexible frame sits just outside the cheeks, leaving the eyes and eyebrows visible.
  const path=[[-.228,.279,.318],[-.198,.348,.338],[-.076,.366,.371],[.076,.366,.371],[.198,.348,.338],[.228,.279,.318],[.211,.218,.331],[.092,.181,.361],[.032,.205,.379],[0,.249,.382],[-.032,.205,.379],[-.092,.181,.361],[-.211,.218,.331],[-.228,.279,.318]]
  b.sweep(path.map(([x,y,z])=>v(x,y,z)),.028,tint,Skin.Plain,8)
  b.sweep([v(-.196,.308,.344),v(-.138,.334,.371),v(-.092,.339,.376)],.009,cream,Skin.Plain,6)
  for(const side of [-1,1])b.sweep([v(side*.221,.274,.316),v(side*.328,.248,.211),v(side*.35,.213,.027)],.027,ink,Skin.Cloth)
  b.sweep([v(.081,.083,.285),v(.322,.108,.237),v(.382,.31,.154),v(.425,.686,.077)],.028,tint,Skin.Plain,8)
  b.rod(v(.421,.657,.081),v(.442,.748,.061),.036,brass,Skin.Steel)
}
function relief(b:Batch){
  b.grid(68,18,0xf2b670,Skin.Sand,(u,w)=>{
    const x=u*32-16,z=6-w*16
    return v(x,-2.512+.066*Math.cos(x*2.39+z*3.41)+.082*Math.sin(x*1.13+z),z)
  },(u,w)=>.83+.27*Math.sin(7*u+12*w))
  for(let k=0;k<17;k++){
    const x=(k-8)*1.33,z=-4.14-b.random()*3.629
    const h=.596+b.random()*1.845
    b.rock(v(x,-2.906,z),1.272,h,1.362,0x246991,Skin.Crags,8,0x298e89)
    if(k%3===0)coral(b,x,-3.002+h,z,.943,0xf64a63)
    else kelp(b,x,-2.961+h,z,.978)
    const under=-1.83-b.random()*.869
    if(k%2)coral(b,x,-2.897,under,.716+.453*b.random(),k%3?0xe568cf:0xff8219)
    kelp(b,x+.491,-2.83,under-.263,.76)
  }
  for(const side of [-1,1]){
    for(let k=0;k<5;k++){
      const x=7.78*side,z=.56-k*1.448
      b.rock(v(x,-2.947,z),1.43,2.29,1.351,0x74457e,Skin.Crags,9,0x1ebd91)
      coral(b,x-side*.42,-.789,z,1.45,k%2?0xff5763:0xf363d1)
      kelp(b,x-side*.469,-.893,z,1.31)
    }
  }
}
function waterwall(){
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{t:{value:0}},
    vertexShader:`
      varying vec2 pos;
      void main(){
        pos=uv;
        vec3 p=position;
        p.y+=.084*pos.y*sin(50.*pos.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${noise}
      varying vec2 pos;
      uniform float t;
      void main(){
        vec2 p=pos;
        float q=p.x-p.y*.088+.01*sin(t*.87);
        float rays=pow(abs(sin(103.*q+.23*t)*sin(46.*q)),3.)*.821;
        float caustic=mist(vec2(12.*p.x,2.*p.y-.256*t));
        vec3 rgb=mix(vec3(.002,.017,.132),vec3(.005,.49,.661),pow(p.y,1.511));
        rgb+=vec3(.027,.339,.417)*rays*p.y*.586+vec3(.016,.177,.261)*caustic*p.y;
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const wall=new T.Mesh(new T.PlaneGeometry(39,8.11,94,2),mat)
  wall.position.set(0,-2.443,-9.364)
  return wall
}
export class DiveView extends BeachStage<Dive>{
  private readonly rear=waterwall()
  private readonly shoal=[this.repeats(11,b=>fish(b,0xff6020,0xff8b16)),this.repeats(11,b=>fish(b,0x387bdb,0xffc627))]
  private readonly items=[
    this.repeats(8,b=>coin(b)),this.repeats(8,b=>gem(b,0x43ffdb,0x1bdb98)),
    this.repeats(8,b=>gem(b,0xff639a,0xdb165b)),this.repeats(8,b=>jewelBox(b,0xcc4721))
  ]
  private readonly masks=set4(i=>({
    head:this.actors[i].hero.root.getObjectByName('Head')!,
    mask:this.part(b=>subMask(b,paint[i]))
  }))
  private readonly divisions=this.repeats(8,b=>{
    b.rod(v(0,-2.784,0),v(0,1.66,0),.011,0xffe4a1,Skin.Rope)
    for(let k=0;k<7;k++)b.ball(v(0,-2.48+k*.67,0),.037,.068,.037,k%2?cream:0xff8314)
  },false)
  constructor(ctx:MiniContext){
    super(ctx,10,'reef');this.part(relief)
    this.root.add(this.rear)
    this.sea.crossSection(-1.137)
    this.sun.color.setHex(0xe2fdff)
    this.hemi.groundColor.setHex(0x68b3d3)
  }
  protected renderGame(s:Dive){
    this.frameView(11.076,.071,-.113,.106,0,37.577)
    this.rear.material.uniforms.t.value=s.time
    this.sea.flow(s.time,0,.476)
    this.divisions.clear()
    for(const pool of [...this.items,...this.shoal])pool.clear()
    for(let k=0;k<20;k++){
      const dir=k%2===1?-1:1,x=dir*((s.time*(.581+.126*(k%4))+k*9.91)%24-12)
      const y=-1.41+(k%5)*.608+Math.sin(s.time*1.831+k*2.62)*.15
      this.shoal[k%2].add(x,y,-4.117-.366*(k%9),.421+.149*Math.cos(k*7.241),dir===1?.11:3.03,.099*Math.cos(k+2*s.time))
    }
    for(let k=0;k<(this.hi?113:62);k++){
      const t=(s.time*.13+k*.717)%1,r=.034+.065*Math.sin(t*3.14)
      this.spray.add(Math.cos(k*2.741)*8+.19*Math.sin(t*18+k),-2.632+t*4.281,-1.293-.062*(k%23),r,r,0xabeeff,.582,2)
    }
    for(const i of seats){
      const p=s.crew[i],mask=this.masks[i]
      mask.mask.visible=s.enabled[i]
      if(!s.enabled[i])continue
      const lane=s.spots[i]*3.067
      this.divisions.add(lane-1.533,0,-.132)
      if(s.players.at(-1)===i)this.divisions.add(lane+1.533,0,-.132)
      for(const r of s.seabed[i]){
        if(r.ready>s.frame)continue
        const q=r.depth*2.951+s.time*2.381
        const x=lane+r.x,y=1.591-.893*r.depth+.045*Math.cos(q)
        this.items[r.kind].add(x,y,.096,.893,.409*Math.sin(q),.064*Math.cos(q))
        if(r.kind>=2)this.glitter(x,y-.109,.223,s.time+.41*r.depth,.542)
      }
      const x=lane+p.x,y=1.61-.893*p.depth+.067*Math.cos(s.time*3.141+i)
      const rescue=s.recovery(i),deposited=s.frame-p.bank<49
      const surface=Math.max(0,1-p.depth*1.78)
      const a=this.actor(s,i,x,y-.638-.357*surface,-.281,.719,rescue?'tired':deposited?'happy':'swim','-',p.vx*.201)
      a.model.rotation.x=p.vy*.122
      a.model.rotation.z=-p.vx*.106
      a.shadow.visible=false
      mask.head.updateWorldMatrix(true,false)
      mask.mask.matrixAutoUpdate=false
      mask.mask.matrix.copy(mask.head.matrixWorld)
      mask.mask.matrixWorldNeedsUpdate=true
      a.label(this.labels,1.834,rescue?'空気切れ':deposited?'+'+p.profits:p.value?p.value+'点':'')
      if(surface>.17){
        const wave=.528+.052*Math.sin(s.time*6+i)
        this.spray.add(x,1.43,.262,wave*1.91,wave*.32,0xc7f8ff,.619*surface,2)
        this.spray.add(x,1.431,.261,wave*1.84,wave*.296,0x11e6f2,.297*surface)
      }
      if(p.depth>.12)for(let j=0;j<10;j++){
        const t=(s.time*1.448+.718*j)%1,size=.061+.103*t
        this.spray.add(x+.31+.053*Math.cos(j*4.73+t*8),Math.min(1.591,y+.24+t*.729),.236,size,size,0xbafcff,.787-t*.738,2)
      }
      if(s.frame-p.take<25)this.glitter(x,y,.452,s.time,.591)
    }
    const p=s.crew[this.focusSeat]
    this.hud.note(this.hud.shared?(s.time<1.443?'お宝を海面まで運ぼう！':''):s.recovery(this.focusSeat)?'空気切れ！':p.air<.34?'急いで浮上！':p.bag.length===3?'満タン！ 海面へ':s.time<1.443?'お宝を海面まで運ぼう！':'',p.air<.34?'warn':'gold',s.players.some(i=>s.crew[i].depth<.31))
    this.hud.meter('酸素',p.air,Math.ceil(p.air*100)+'%',p.air<.34?'#ff5717':'#19cfea')
  }
  protected override gauge(s:Dive,i:number){return '酸素 '+Math.ceil(s.crew[i].air*100)+'%　'+s.crew[i].bag.length+'/3'}
}
