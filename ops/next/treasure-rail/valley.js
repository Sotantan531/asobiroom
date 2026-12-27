import { roll } from './seeds.mjs'
import { pen } from './sketch.js'
const palettes=[
  ['#089add','#8ceef5','#a7f7ea','#472f35','#a55331','#dd8652','#169778','#72d141'],
  ['#6647ad','#f68086','#ffe889','#4e2550','#933e44','#dc7543','#31554f','#d6bd37'],
  ['#091439','#1552b2','#19c0cb','#1a1548','#292d86','#4262bd','#338cf1','#7ce8ff'],
  ['#2b122a','#d54421','#ffb322','#241a37','#5b2436','#ab3731','#fb6013','#ffca37'],
  ['#2860d9','#8deaff','#e9f9ff','#3f4580','#6976b3','#ad9eca','#7467c4','#f4ae46'],
]
const {PI,sin,cos}=Math
export function valley(canvas,W,H,ratio,id,night){
  const w=W*1.16,h=H
  canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio)
  const c=canvas.getContext('2d',{alpha:false})
  c.scale(ratio,ratio)
  c.lineJoin='round'
  const {path,poly,star,oval}=pen(c)
  const [top,sky,sun,shade,cliff,rim,leaf,glow]=palettes[id]
  const random=roll(3600+id)
  const grad=c.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,night?'#07163e':top)
  grad.addColorStop(.28,night?'#395592':sky)
  grad.addColorStop(.35,night?'#5583ad':sun)
  grad.addColorStop(.58,night?'#452855':sky)
  grad.addColorStop(1,shade)
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  const sx=w*.59,sy=h*.18
  const corona=c.createRadialGradient(sx,sy,1,sx,sy,h*.34)
  corona.addColorStop(0,night?'#92c9ff9c':sun+'e6')
  corona.addColorStop(1,sun+'00')
  c.fillStyle=corona;c.fillRect(0,0,w,h*.49)
  if(id!==2){
    oval(sx,sy,h*.061,h*.061,night?'#fffdcb':sun,'#fff8bb55',h*.012)
    if(night)oval(sx+.024*h,sy-.023*h,h*.057,h*.057,'#3a5a90')
  }
  if(night){
    for(let i=0;i<180;i++)star(random(w),random(h*.36),.4+random(180)*.008,i%3?'#eaeaff':'#fbc47c')
    for(let j=0;j<12;j++){
      const points=[]
      for(let i=0;i<59;i++)points.push(w*i/58,h*(.14+.003*j+.025*sin(i*.21+j*.11)))
      poly(points,null,'#96ffe725',h*.004)
    }
  }
  function cloud(x,y,r){
    oval(x,y,r*1.28,r*.2,'#fff8')
    oval(x-.44*r,y-.14*r,.43*r,.35*r,'#fffeee88')
    oval(x+.24*r,y-.086*r,.49*r,.25*r,'#fff9')
  }
  function shrine(x,y,scale){
    c.save();c.translate(x,y);c.scale(scale,scale)
    for(let k=0;k<5;k++){
      const a=58-k*8
      c.fillStyle=k%2?rim:cliff;c.fillRect(-a,-13-k*10,a*2,11)
      c.fillStyle='#fee29b';c.fillRect(-a-2,-15-k*10,a*2+4,3)
    }
    c.fillStyle=cliff;c.fillRect(-17,-81,34,29)
    c.fillStyle=shade;c.fillRect(-8,-74,16,21)
    c.fillStyle='#fde28a';c.fillRect(-22,-84,44,9)
    path('M-9 0L-5 -55H5L9 0Z','#9b5d45')
    for(let i=0;i<12;i++)poly([-6,-i*4,6,-i*4],null,cream,1.2)
    c.restore()
  }
  function shard(x,y,w,h,tilt){
    c.save();c.translate(x,y);c.rotate(tilt)
    poly([-w,0,-w,-h*.75,0,-h,w,-h*.75,w,0],leaf,glow,1.2)
    poly([-w,-h*.75,0,-h,.36*w,-h*.69,0,-h*.14],'#def3ffd9')
    poly([.36*w,-h*.69,w,-h*.75,w,0,0,0],shade+'99')
    c.restore()
  }
  const cream='#ffebba'
  if([0,1,4].includes(id))for(let i=0;i<9;i++)cloud(random(w),h*(.05+random(250)*.001),h*(.05+random(50)*.001))
  for(let i=0;i<18;i++){
    const x=w*i/16,r=(random(75)*.001+.07)*h,y=(random(88)*.001+.24)*h
    if(id===2)shard(x,h*.48,r*.37,r*1.9,.6*sin(i*14))
    else if(id!==4){
      poly([x-r,h*.55,x-r*.23,y,x+r*.22,y-r*.34,x+r,h*.55],cliff+'ad')
      poly([x-r*.23,y,x+r*.22,y-r*.34,x+.44*r,h*.55],rim+'93')
    }
  }
  if(id===1)shrine(w*.47,h*.39,h*.0024)
  if(id===3){
    const x=w*.52,y=h*.19
    poly([x-.39*h,h*.48,x-.059*h,y,x+.059*h,y,x+.32*h,h*.48],shade)
    for(let i=0;i<4;i++)poly([x+(.035*i-.05)*h,y,x+(.065*i-.092)*h,y+.071*h,x+(.07*i-.125)*h,y+.10*h,x+(.09*i-.17)*h,h*.48],null,i%2?leaf:glow,4)
    oval(x,y,.065*h,.009*h,glow)
    for(let i=0;i<18;i++)oval(x+.021*h*sin(i*3),y-i*.012*h,.018*h+.001*h*i,.025*h,'#44233d9c')
  }
  if(id===4){
    for(let i=0;i<16;i++){
      const x=random(w),y=(.14+random(290)*.001)*h,r=h*(.016+random(62)*.001)
      poly([x-r,y,x+r,y,x+.35*r,y+1.1*r,x-.12*r,y+r*1.5],cliff,shade,1.5)
      oval(x,y,r,.21*r,'#6ad8a9')
      if(i%2===0)shrine(x,y,r*.012)
    }
    for(let i=0;i<34;i++)cloud(random(w),(.48+random(510)*.001)*h,h*(.04+random(110)*.001))
  }
  for(const side of [-1,1]){
    c.save()
    c.translate((side<0?0:w),0)
    c.scale(-side,1)
    for(let i=0;i<8;i++){
      const base=w*(.44-.049*i)
      const t=h*(.32-.044*i-.075*sin(i*1.71+side))
      const width=.17*w
      if(id===2){
        shard(base-w*.074,h*.58,width*.51,h*.51+random(h*.21),-.36)
        shard(base-w*.014,-h*.08,width*.41,h*.32+random(h*.1),PI-.2)
      }
      if(id===4){
        cloud(base*h/(h+w),h*(.22+.112*i),w*.103)
        continue
      }
      poly([0,t,base-.06*w,t-.07*h,base,t,base-.02*w,h*.75,0,h*.92],i%2?shade:cliff)
      poly([base-.042*w,t-.06*h,base,t,base-.02*w,h*.75,base-.065*w,h*.67],i%2?cliff:rim)
      for(let n=1;n<9;n++){
        const y=t+n*h*.08
        poly([base-.098*w,y,base-.01*w,y+.012*h],null,shade+'8a',2)
      }
      if(i%3===1&&(id===0||id===3)){
        const color=id===0?'#77ddf5':'#ff7b19'
        poly([base-width*.54,t,base-width*.143,t-.011*h,base,h*.78,base-width*.56,h*.78],color)
        for(let k=0;k<8;k++){
          const xx=base-width*(.46-.036*k)
          poly([xx,t+.01*h,xx+width*.1,h*.78],null,id===0?'#fff7':'#fff2399c',.003*h)
        }
      }
      if(id<2){
        for(let n=0;n<8;n++){
          c.save();c.translate(base-.055*w,t)
          c.rotate(.43*n-1.7)
          c.scale(.004*w,.0016*h)
          path('M0 0Q7 -26 26 -27L19 -24L30 -22Q10 -18 0 0Z',n%2?leaf:glow,'#194844',.5)
          c.restore()
        }
      }
    }
    c.restore()
  }
  if(id===0||id===3){
    const water=id===0?'#9aeafb':'#fc9320'
    const pool=c.createLinearGradient(0,h*.55,0,h)
    pool.addColorStop(0,water+'aa');pool.addColorStop(.75,water+'12');pool.addColorStop(1,water+'31')
    c.fillStyle=pool;c.fillRect(0,h*.55,w,h*.45)
    for(let i=0;i<94;i++){
      const k=random(410)/1000,x=random(w),y=(.55+k)*h,r=h*(.006+.098*k)
      poly([x-r,y,x+r,y,x+r*1.24,y+h*.003],i%2?water+'55':'#ffffeb52')
    }
  }
  if(night){c.fillStyle='#15164549';c.fillRect(0,0,w,h)}
  const haze=c.createLinearGradient(0,h*.16,0,h*.55)
  haze.addColorStop(0,sky+'00')
  haze.addColorStop(.48,(night?'#688bde':sun)+'88')
  haze.addColorStop(1,sky+'00')
  c.fillStyle=haze;c.fillRect(0,0,w,h)
}
export function landmark(c,pen,id,x,y,scale,s,t){
  const {path,oval,star}=pen
  const colors=palettes[id]
  c.save();c.translate(x,y);c.scale(s*scale,scale)
  // Each landmark has its own cliff or flying island under the roots.
  if(id===4) {
    path('M-25 2L-18 26L-7 35L-3 29L3 49L17 34L25 3Z',colors[4],colors[3],1.7)
    path('M-25 3H25L17 14L3 16L-4 9L-14 12Z',colors[5],null)
    oval(0,4,27,4,'#66d7ad',colors[3],1)
  }else{
    path('M-23 1L-20 28L-15 32L-13 58L-18 71L-10 232H29L32 1Z',colors[3],null)
    path('M-13 2L-12 23L-5 34L-9 67L-2 131L4 42L10 28L29 26L33 5Z',colors[4],null)
    path('M-25 2L-22 13L-10 10L-9 17L4 13L8 17L30 7L27 0Z',id===0?'#168060':colors[5],null)
    oval(0,1,28,5,id===0?'#67ae48':colors[4],colors[3],1)
  }
  if(id===0){
    path('M-8 5Q-3 -31 -21 -71L-14 -72Q8 -45 6 6Z','#9b4e2f')
    for(let i=0;i<7;i++){
      c.save();c.translate(-21,-70);c.rotate(-1.22+i*.48+.041*sin(t*1.9+i))
      path('M0 0Q4 -34 35 -32Q25 -31 21 -25L30 -23Q13 -21 0 0Z',i%2?'#319766':'#93ca43','#146553',1.4)
      c.restore()
    }
    path('M-6 -15L3 -13M-10 -32L0 -33M-12 -50L-3 -48',null,'#642739',1.45)
    oval(-14,-63,6,6,'#b3641e','#753425',1.2)
    oval(-15,-65,2.2,1.75,'#ffd092')
    for(let i=0;i<4;i++){
      c.save();c.rotate(-1.01+i*.69)
      path('M0 3Q-5 -4 -2 -12Q5 -7 0 3Z',i%2?'#96e657':'#23b780','#206547',.75)
      c.restore()
    }
  }else if(id===1||id===4){
    path('M-18 6V-8H-13V-61H-18V-76H18V-61H13V-8H18V6Z',colors[5],'#3b2541',2.5)
    path('M-9 -59L-3 -58V-10H-10Z',colors[4],null)
    path('M-16 -72H16V-66H-16ZM-17 -9H17V-4H-17Z','#ffd663',null)
    star(3,-41,9,'#ffce69')
    oval(3,-41,3,3,'#1fc1b9')
  }else if(id===2){
    path('M-17 0L-27 -32L-23 -48L-13 -38L-8 -22L-8 -68L4 -86L15 -69L14 -8L22 -41L32 -46L30 -24L20 0Z','#21acdf','#9afafa',1.5)
    path('M-8 -67L4 -86L8 -65L1 -10Z','#c4fdff',null)
    path('M9 -65L15 -69L14 -8L7 -4Z','#5f66d9',null)
  }else{
    path('M-26 2L-14 -64L8 -80L23 -36L30 4Z','#592b3c','#281a3d',2.4)
    path('M8 -80L1 -51L6 -46L-8 -19L-4 2M-11 -45L7 -48L23 -36',null,'#ef4e18',5)
    path('M8 -80L1 -51L6 -46L-8 -19L-4 2',null,'#ffce43',2)
  }
  c.restore()
}
