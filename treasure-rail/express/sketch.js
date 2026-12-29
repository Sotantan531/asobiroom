// Inked illustrations for the selectable low-power edition. All paths are
// original. Cache vector outlines, not user screenshots or scene bitmaps.
import {gems,clamp,smooth} from './ride.mjs'
const {PI,sin,cos}=Math
const ink='#291d34', cream='#ffe5ae', gold='#ffc447'
const outlines=new Map()
export function pen(c){
  function path(p,fill,stroke=ink,width=2){
    let obj=outlines.get(p)
    if(!obj){obj=new Path2D(p);outlines.set(p,obj)}
    if(fill){c.fillStyle=fill;c.fill(obj)}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(obj)}
  }
  function oval(x,y,w,h,color,stroke=null,thickness=2,tilt=0){
    c.beginPath()
    c.ellipse(x,y,w,h,tilt,0,PI*2)
    if(color){c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=thickness;c.stroke()}
  }
  function poly(points,color,stroke=null,line=2){
    c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    if(color){c.closePath();c.fillStyle=color;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
  }
  function star(x,y,r,color,angle=0){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r)
    path('M0 -1L.23 -.23L1 0L.23 .23L0 1L-.23 .23L-1 0L-.23 -.23Z',color,null)
    c.restore()
  }
  return {path,oval,poly,star}
}
export function figures(c){
  const {path,oval,poly,star}=pen(c)
  function both(draw){
    for(const side of [-1,1]){c.save();c.scale(side,1);draw(side);c.restore()}
  }
  function wheel(x,roll){
    c.save();c.translate(x,-9)
    oval(0,0,9.6,10.4,'#47516a','#17273e',3)
    c.rotate(roll)
    oval(0,0,7.4,7.4,'#192637','#7ba4b0')
    for(let i=0;i<4;i++){c.rotate(PI/2);poly([1,-1,7,-1,7,1,1,1],'#86b4bc')}
    oval(0,0,3.2,3.2,gold)
    c.restore()
  }
  function body(roll){
    wheel(-48,roll);wheel(48,roll)
    path('M-67 -67H67L58 -13L51 -9H-50L-58 -13Z','#753116',ink,4)
    path('M-64 -58H64L61 -39H-61Z','#cf6631')
    path('M-62 -39H62L58 -20H-58Z','#b84922')
    path('M-55 -53H54 M-54 -34H55',null,'#ffb452',2.4)
    path('M-71 -63H71V-72H-71Z','#ffc849',ink,3)
    path('M-68 -69H68',null,'#ffffc1',2)
    path('M-65 -20H65V-11H-65Z','#2a556b',ink,3)
    path('M-63 -18H63',null,'#a9c2ba',2)
    both(()=>{
      path('M26 -63H36L34 -20H24Z','#174252')
      path('M27 -62H30L28 -22H25Z','#478e99',null)
      path('M44 -58H62L59 -27H42Z','#203146')
      path('M46 -55H60L57 -35H45Z','#ffad23')
      path('M47 -52H58L57 -42H46Z','#fff287',null)
      for(const yy of [-59,-25])oval(30,yy,2.3,2.3,gold)
    })
    path('M0 -65L25 -40L0 -16L-25 -40Z','#107277',ink,3)
    star(0,-40,20,gold)
    star(0,-40,11,'#fff8cd')
    oval(0,-40,5,5,'#56ead2',ink,1.5)
  }
  function tail(t){
    c.save();c.translate(-30,-87);c.rotate(.065*sin(t*4))
    const ribbon='M2 12Q-34 12 -74 -8Q-117 -30 -96 -45Q-88 -54 -70 -39Q-44 -19 -5 -22Q13 -17 2 12Z'
    path(ribbon,'#d9601d',ink,3)
    c.save();c.clip(outlines.get(ribbon))
    path('M-41 -34Q-18 -25 -35 18L-50 18Q-34 -21 -53 -32Z M-77 -52Q-51 -29 -67 4L-81 -6Q-66 -28 -90 -51Z','#742721',null)
    path('M-106 -56H-80Q-79 -29 -106 -19Z','#ffd08a',null)
    path('M-95 -42Q-84 -55 -68 -36Q-51 -23 -20 -26',null,'#ffbb4b',4)
    c.restore();c.restore()
  }
  function panda(t,front,mood,lean,speed,reduced){
    const wave=reduced?0:sin(t*5)
    const moving=mood==='ride'
    const raised=mood==='fall'||mood==='cheer'
    c.save();c.translate(lean*5,-91+(moving?0:wave*1.5));c.rotate(lean*.085)
    path('M-25 29Q-32 1 -20 -8L19 -9Q31 4 25 29Z','#176678',ink,3)
    both(s=>{
      c.save()
      c.translate(20,3)
      c.rotate(raised?-1.2-.18*wave*s:.25)
      path('M-4 8Q4 -8 14 -4L33 1L28 15L9 16Z','#be531c',ink,3)
      oval(29,8,12,8,'#492526',ink,3,.15)
      c.restore()
    })
    path('M-28 -3L18 -4L31 6Q-5 13 -27 8Z','#cf2039',ink,2.5)
    c.save();c.translate(15,4);c.rotate(.05*wave-speed*.0015)
    path('M0 -2Q20 15 48 -1L66 -3L56 8L68 12Q34 8 29 15Q8 20 0 5Z','#f83b4b',ink,2)
    path('M45 5L49 12',null,'#ffd377',3)
    c.restore()
    c.translate(0,-29);c.rotate(.02*wave+lean*.065)
    both(()=>{
      path('M17 -14Q24 -39 39 -30Q48 -22 36 -4Z','#ffe4b1',ink,2.4)
      path('M24 -15Q35 -35 37 -21L32 -11Z','#63303a',null)
    })
    path('M0 -22Q31 -23 36 -5L44 8L37 8L42 15L29 17Q21 29 0 25Q-21 29 -29 17L-42 15L-37 8L-44 8L-36 -5Q-31 -23 0 -22Z','#cf4516',ink,3)
    if(front){
      both(()=>{
        path('M36 -2L43 8L35 8L39 14Q28 23 17 20Q8 21 7 13Q22 12 25 4Z','#ffdfac',null)
        path('M10 1Q21 -8 25 6L22 20L11 16Z','#6c2624',null)
        path('M10 -3Q16 -12 25 -6L24 -3L12 1Z','#fff4cc',null)
        if(!reduced&&t%3.43<.12)path('M10 8Q16 4 22 8',null,ink,3)
        else{
          oval(16,6,5,7,'#21172e')
          oval(14,3,2.2,2.1,'#fffbec')
          oval(18,9,1.2,1.1,'#cc834c')
        }
      })
      oval(0,16,12.9,8.6,'#fff1c8')
      oval(0,11,4.7,3.1,ink)
      if(mood==='fall')oval(0,18,3.2,3.5,ink)
      else path('M-6 16Q-2 21 0 16Q3 21 6 16',null,ink,1.5)
    }
    path('M-34 -11Q-32 -33 0 -34Q32 -33 34 -11L36 -4H-36Z','#824227',ink,3)
    path('M0 -33Q-7 -26 -6 -10M-28 -12H29',null,'#e8a45c',1.9)
    if(front){
      both(()=>{
        oval(15,-18,14,12,'#713724',ink,2.7)
        oval(15,-20,12,11,'#163343','#ffa847',2.4)
        oval(15,-20,10,9,'#176880','#ffe5a1',1)
        oval(16,-17,9,5.8,'#0b3348')
        oval(11,-24,3,2.4,'#f5ffef')
      })
    }else{
      path('M-36 -13Q0 -7 36 -13L34 -6H-34Z','#352439',ink,1.4)
      path('M-7 -13H7V-4H-7Z','#6f4133',gold,2)
    }
    c.restore()
  }
  function cart(x,y,unit,f){
    c.save();c.translate(x,y);c.scale(unit,unit)
    c.lineJoin=c.lineCap='round'
    const t=f.reduced?1:f.t
    const lean=f.side-(f.turn||0)*.45
    c.rotate((f.fall||0)*.79+.037*lean)
    tail(t)
    body(-f.d/.234)
    const front=f.home>.6||f.lens===1||f.mood!=='ride'
    panda(t,front,f.mood,lean,f.speed,f.reduced)
    c.restore()
  }
  function prize(x,y,size,id,angle){
    c.save();c.translate(x,y);c.scale(size,size);c.rotate(.12*sin(angle))
    oval(0,0,1.5,.83,null,'#ffd872',.07,-.62)
    path('M-1 -.28L-.58 -.73H.58L1 -.28L0 1Z',gems[id],'#fff2cb',.076)
    path('M-.58 -.73L-.3 -.28L0 1L.3 -.28L.58 -.73M-1 -.28H1',null,'#fffbdf',.047)
    path('M1 -.28L0 1L.3 -.28Z','#19173867',null)
    star(-.45,-.31,.28,'white')
    c.restore()
  }
  function chest(x,y,width,age){
    c.save();c.translate(x,y);c.scale(width/130,width/130)
    const up=smooth(age/.84)
    c.save();c.translate(-64,-52)
    c.rotate(-.084*up);c.translate(0,-31*up)
    path('M0 0V-27Q0 -49 27 -49H101Q128 -49 128 -27V0Z','#a44329',ink,4)
    path('M17 0V-48H31V0Z M98 0V-48H112V0Z',gold,ink,2.5)
    path('M0 -5H128V1H0Z',cream,ink,2)
    c.restore()
    path('M-64 -57H64V0H-64Z','#a5391e',ink,5)
    path('M-64 -54H64V-43H-64Z M-64 -9H64V0H-64Z M-54 -54H-43V0H-54Z M43 -54H54V0H43Z',gold,ink,2)
    path('M0 -61L17 -43L0 -25L-17 -43Z',gold,ink,3)
    oval(0,-43,5,7,'#144a65')
    const lift=smooth((age-.38)/.84)
    if(lift){
      c.translate(0,-55-lift*70);c.scale(lift,lift)
      star(0,0,48,'#ffe388',age*.43)
      path('M0 -34L9 -11L33 -10L15 6L21 29L0 15L-21 29L-15 6L-33 -10L-9 -11Z','#ffbd18','#fffcd6',3)
      oval(0,0,10,10,'#37ddc8','#fff2b9',2)
    }
    c.restore()
  }
  return {cart,prize,chest}
}
