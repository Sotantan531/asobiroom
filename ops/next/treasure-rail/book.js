import { line, clamp, smooth, gems } from './ride.mjs'
import { valley, landmark } from './valley.js'
import { pen, figures } from './sketch.js'
import { face } from './emblems.js'

const {sin,cos,min,max,PI}=Math
const sky='#77f9ff',scarlet='#ff724d',brass='#ffd86b'
export function bookView(canvas){
  const c=canvas.getContext('2d',{alpha:false})
  const paint=pen(c)
  const {oval,path,poly,star}=paint
  const {cart,chest,prize}=figures(c)
  const scene=document.createElement('canvas')
  let W,H,scale,zone=-1,shade=null,draws=0,active=true,latest=null
  const friends=new Map()
  function resize(){
    const w=max(1,canvas.clientWidth),h=max(1,canvas.clientHeight)
    if(w===W&&h===H)return
    W=w;H=h
    scale=min(1.6,devicePixelRatio,Math.sqrt(1600000/(W*H)))
    canvas.width=Math.floor(w*scale)
    canvas.height=Math.floor(h*scale)
    shade=null
  }
  function prepare(id){
    if(friends.has(id))return friends.get(id)
    const img=new Image()
    img.width=img.height=260
    const svg=face(id).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" ')
      .replace('<g stroke=', '<g stroke-linejoin="round" stroke-linecap="round" stroke=')
    img.onload=()=>{if(active&&latest?.night?.escort===id)draw(latest)}
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
    friends.set(id,img)
    return img
  }
  function companion(id,x,y,unit,t,show){
    const image=prepare(id)
    c.save();c.translate(x,y);c.rotate(.08*sin(t*2.9));c.scale(unit,unit)
    if(show){
      oval(0,0,.65,.65,'#0d1c405e','#ffdd75',.009)
      for(let i=0;i<25;i++){
        const theta=t*.6+i*PI*2/25
        star(cos(theta)*.65,sin(theta)*.65,i%5?.024:.062,i%2?brass:sky)
      }
    }
    oval(0,.225,.194,.185,gems[id],'#0e2946',.017)
    for(const s of [-1,1])oval(.185*s,.22,.063,.123,gems[id],'#0e2946',.016,s*(.8+.37*sin(7*t)))
    if(image.complete&&image.naturalWidth)c.drawImage(image,-.5,-.615,1,1)
    star(0,.29,.086,'#ffe28a')
    c.restore()
  }
  function draw(f){
    if(!active||zone<0)return
    latest=f
    resize()
    draws++
    const {d,t,side,turn,home=0,fall=0,crack=0,finish=0,celebrate=0,boost=0,success=false,reduced}=f
    const dark=!!f.night
    const time=reduced?0:t
    if(shade!==dark){shade=dark;valley(scene,W,H,scale,zone,dark)}
    const p=line(d,turn,zone)
    const wide=W>=1.15*H
    c.setTransform(scale,0,0,scale,0,0)
    c.lineCap=c.lineJoin='round'
    c.drawImage(scene,-W*.08-W*.038*Math.tanh(p.x/3),0,1.16*W,H)
    const front=f.lens===1
    const near=f.lens===3?1:0,high=f.lens===2?1:0
    const top=H*(.312-.088*high+.044*home+.017*near)
    const center=W*(.5+(wide?.205:0)*home)
    const roll=reduced?0:sin(time*51)*min(.9,f.speed*.027)
    const reach=H*(.93-.079*boost-.08*high)
    const offset=7.5+1.1*high-1.22*home-.81*near
    const eyeY=3.5+2.2*high-.64*near-1.65*home
    const steer=(d>54&&d<77)?turn*.035:0
    const project=(x,y,z)=>{
      const gap=z-d
      const q=reach/max(.25,gap+offset)
      return {x:center+(x-p.x-steer*gap)*q,y:top+(eyeY+p.y-y)*q+roll,r:q}
    }
    const at=(z,branch)=>{
      const rail=line(z,branch,zone)
      const skids=branch&&branch===turn&&crack>0&&z>=73
      const lower=skids?min(14,crack*crack*17):0
      return project(rail.x,rail.y-lower,z)
    }
    function beam(a,b,l,r,fill,stroke=null){
      poly([a.x+l*a.r,a.y,a.x+r*a.r,a.y,b.x+r*b.r,b.y,b.x+l*b.r,b.y],fill,stroke)
    }
    const from=max(-10,d-offset+1.95)
    const end=min(123,d+74)
    const drawPath=(z,branch)=>{
      const a=at(z,branch),b=at(z+.68,branch)
      if(a.y>H*1.68&&b.y>H*1.36)return
      if(a.x+2*a.r<0||a.x-2*a.r>W)return
      if(z>=72.75&&z<73.43&&crack>0&&turn===branch)return
      if(Math.abs(Math.round(z/.68))%8===0){
        const half=a.r*.96
        poly([a.x-half,a.y,a.x-half,a.y+16*a.r,a.x+half,a.y+16*a.r,a.x+half,a.y],null,'#663735',a.r*.22)
        poly([a.x-half,a.y+.8*a.r,a.x+half,a.y+4*a.r,a.x+half,a.y+.8*a.r,a.x-half,a.y+4*a.r],null,'#693538',a.r*.16)
      }
      beam(a,b,-.95,.95,'#372437')
      const flat=at(z+.52,branch)
      beam(a,flat,-1.26,1.26,Math.floor(z/.68)%2?'#af5e2e':'#c67d44')
      poly([a.x-1.25*a.r,a.y,a.x+1.25*a.r,a.y],null,'#ffbd70',min(2,.036*a.r))
      for(const s of [-1,1]){
        const x=.76*s
        beam(a,b,x-.108,x+.108,'#29384f')
        beam(a,b,x-.075,x+.065,side&&branch===side?brass:'#c8dce5')
        if(a.r>24){
          beam(a,b,x-.071,x-.034,'#fff0cb')
          oval(a.x+.945*s*a.r,a.y-.9,.029*a.r,.02*a.r,'#ead69d')
        }
      }
    }
    function signal(z,branch){
      const a=at(z,branch)
      if(a.y<-1||a.x+a.r*2<0||a.x-a.r*2>W)return
      const lamp=branch===1?scarlet:sky
      c.save();c.translate(a.x,a.y);c.scale(a.r/100,a.r/100)
      if(z>=62&&z<63){
        const active=side===branch
        const raise=smooth((d-61)/6)*335
        for(const s of [-1,1]){
          c.fillStyle='#39283a';c.fillRect(s*148-12,-365,24,378)
          c.fillStyle='#b35d29';c.fillRect(s*148-8,-355,12,352)
        }
        c.translate(0,-338-raise)
        c.scale(branch,1)
        path('M-166 -66H166V64H-166Z','#40253a','#ffcf80',9)
        c.fillStyle=branch>0?'#e94c4e':'#196fd6';c.fillRect(-145,-46,290,92)
        if(active)poly([-145,-46,145,-46,145,46,-145,46,-145,-46],null,'#ffff9a',9)
        path('M-60 -29L-23 0L-60 29 M7 -29L44 0L7 29',null,'#fffbd1',16)
      }else{
        const s=branch||Math.sign(sin(z))
        c.translate(127*s,0)
        c.fillStyle='#61332a';c.fillRect(-9,-105,18,118)
        c.fillStyle='#20304d';c.fillRect(-17,-131,34,42)
        c.fillStyle=lamp;c.fillRect(-12,-125,24,31)
        c.fillStyle=brass;c.fillRect(-19,-139,38,9)
        if(dark){oval(0,-109,39,47,lamp+'36');star(0,-110,18,'#fffde0')}
      }
      c.restore()
    }
    for(let i=Math.floor(end/.68);i*.68>=from;i--){
      const z=i*.68
      if(i%9===0&&z>=d-1.8)for(const s of [-1,1]){
        const pos=project(s*(z>53?10.6:4.25)+s*sin(i)*.42,-.84,z)
        if(pos.x+pos.r*4>0&&pos.x-pos.r*4<W)
          landmark(c,paint,zone,pos.x,pos.y,pos.r*.068,s,time)
      }
      if(z>=54){
        drawPath(z,-1);drawPath(z,1)
        if((z>=62&&z<62.68)||i%11===0&&z>=d+1.8){
          signal(z,-1);signal(z,1)
        }
      }else{
        drawPath(z,0)
        if(i%9===0&&z>=d+1.9)signal(z,0)
      }
    }
    const show=f.night?.show
    if(show){
      const aside=W>H||W>900
      companion(f.night.escort,W*(aside?.252:.5),H*.5-(aside?0:min(.23*H,125)),min(W*(aside?.34:.66),H*(aside?.69:.35)),time,true)
      return
    }
    const force=clamp(fall*.88)
    const feet=H*(.758+high*.064+near*.04-(wide?.044:.073)*home-.041*front-(f.replay?.11:0))
    const width=min(W*(wide?.34:.605),H*(.251+home*(wide?.168:.048)+near*.060-high*.064+.078*front))
    const x=center+roll+side*width*.017
    const hero=()=>{
      if(!fall)oval(x,feet+1,width*.62,width*.08,'#25132875')
      cart(x,feet+force*force*H*.49,width/142,f)
    }
    if(finish>0){
      chest(center,H*(.706+.018*near-.064*high),min(W*.59,H*(.344+.046*near-.087*high+.035*front)),finish)
    }else{
      if(success&&d<81.7){
        const gem=at(81.7,turn)
        prize(gem.x,gem.y-2.43*gem.r,.83*gem.r,zone,time)
      }
      hero()
      if(f.night?.escort>=0)companion(f.night.escort,x-width*.652,feet-width*.986,width*.43,time,false)
    }
    if(!reduced){
      for(let i=0;i<37;i++){
        const px=(((i*.12715+.03*sin(.32*t+i))%1)+1)%1*W
        const py=(1-((i*.67219+t*.044)%1))*H
        if(dark||i%3===0)star(px,py,1.85+.78*cos(i+t*3),dark?'#fff3ad':'#ffffe1c9',.3*t)
      }
      if(fall||celebrate)for(let i=0;i<53;i++){
        const u=fall||celebrate
        const radius=(.16+.096*sin(3*i))*H
        const px=center+radius*sin(7*i)*u
        const py=H*(.52-u*(.78+.17*cos(21*i))+u*u*.61)
        c.save();c.translate(px,py);c.rotate(i+6*t)
        c.fillStyle=fall?(i%2?'#7f3521':'#e39a51'):[goldTint,sky,scarlet][i%3]
        c.fillRect(-3,-5,6,11);c.restore()
      }
    }
  }
  const goldTint='#ffd86b'
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  return {
    load(i){if(zone!==i){zone=i;shade=null}},
    draw,still:draw,quality:resize,
    stats(){return {draws,ratio:scale}},
    dispose(){
      active=false;latest=null
      observer.disconnect()
      for(const img of friends.values())img.onload=null
      friends.clear()
      canvas.width=canvas.height=scene.width=scene.height=1
    }
  }
}
