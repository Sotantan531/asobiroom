import {Batch,Skin,v,brass,ink,cream,tau,axisX,axisY} from './base'
export function melon(b:Batch){
  // Irregular longitudinal dark stripes run from stem to blossom.
  const point=(u:number,w:number,n=0)=>{
    const a=tau*u+.029*Math.sin(w*21+u*24)
    const r=(.353+n)*Math.sin(w*Math.PI)
    return v(Math.sin(a)*r,-Math.cos(w*Math.PI)*.347,Math.cos(a)*r)
  }
  b.grid(34,19,0x80cc20,Skin.Plain,(u,w)=>point(u,w),(_u,w)=>.72+.592*w)
  for(let i=0;i<11;i++)b.grid(5,24,i%2?0x126238:0x158039,Skin.Leaf,(u,w)=>{
    const width=.03*(.97+.18*Math.sin(w*37+i*7)+.14*Math.sin(w*48))
    return point(i/11+(u-.5)*width+.007*Math.cos(w*8+i),w,.007)
  })
  b.sweep([v(0,.318,0),v(.02,.393,.01),v(.071,.421,.018),v(.097,.4,.027)],[.035,.021,.02,.012],0x44491c,Skin.Bark)
  b.sweep([v(.026,.379,.009),v(-.064,.407,.018),v(-.136,.378,.059)],[.016,.052,.003],0x359c22,Skin.Leaf)
}
export function half(b:Batch){
  for(let k=0;k<11;k++)b.grid(4,11,k%2?0x7fbc20:0x13813b,Skin.Leaf,(u,w)=>{
    const a=tau*(k+u)/11,r=.351*Math.sin(w*Math.PI/2)
    return v(Math.cos(a)*r,Math.sin(a)*r,-.35*Math.cos(w*Math.PI/2))
  })
  b.rod(v(0,0,-.026),v(0,0,.007),.334,0xfff8cd,Skin.Plain,26)
  b.rod(v(0,0,.007),v(0,0,.012),.294,0xff2621,Skin.Plain,26)
  for(let k=0;k<12;k++){
    const a=tau*k/12,r=.163+.054*Math.cos(3*a+.42)
    b.sweep([v(Math.cos(a)*r,Math.sin(a)*r,.013),v(Math.cos(a)*(r+.043),Math.sin(a)*(r+.043),.013)],[.02,.005],0x451919,Skin.Plain,7)
  }
}
function sprig(b:Batch,h:number){
  b.sweep([v(0,h-.056,0),v(-.023,h+.026,0),v(.027,h+.1,0)],[.031,.021,.019],0x674017,Skin.Wood)
  b.grid(5,7,0x3aa312,Skin.Leaf,(u,w)=>v(-w*.227,h+.041+.047*Math.sin(w*2.86)+.036*Math.cos(u*Math.PI),Math.sin(w*Math.PI)*(u-.5)*.13))
}
export function fruit(b:Batch,kind:number) {
  if(kind===2){melon(b);b.deform(p=>p.multiplyScalar(.691));return}
  if(kind===4){
    b.ball(v(),.231,.222,.236,0x5c257e,Skin.Steel,14,7)
    for(let k=0;k<15;k++){
      const y=(k-7)/7,r=Math.sqrt(1-y*y)
      const a=2.399*k,dir=v(Math.cos(a)*r,y,Math.sin(a)*r)
      if(dir.z>.6&&Math.abs(y)<.65)continue
      b.rod(dir.clone().multiplyScalar(.178),dir.clone().multiplyScalar(.352),.082,0x27384f,Skin.Steel,7,.004)
    }
    for(const s of [-1,1]){
      b.ball(v(s*.078,.032,.217),.042,.048,.024,cream)
      b.ball(v(s*.066,.028,.238),.022,.037,.012,0xd51210,Skin.Melt)
      b.rod(v(s*.032,.061,.24),v(s*.126,.102,.217),.021,ink,Skin.Plain)
    }
    b.sweep([v(-.097,-.067,.205),v(-.024,-.039,.245),v(.042,-.076,.236),v(.093,-.045,.22)],.021,cream)
    return
  }
  if(kind===1){
    b.ball(v(),.185,.235,.185,0xff9a07,Skin.Plain,13,9)
    for(let k=0;k<8;k++){
      const a=tau*k/8
      b.grid(4,5,k%2?0x267926:0x67b917,Skin.Leaf,(u,w)=>{
        const r=.03+w*w*.152,q=a+(u-.5)*.79
        return v(Math.sin(q)*r,.159+w*(k%2?.204:.134)+.039*Math.sin(w*Math.PI),Math.cos(q)*r)
      })
      for(const sign of [-1,1]){
        b.sweep(Array.from({length:7},(_,j)=>{
          const y=-.202+j*.067,r=.187*Math.sqrt(1-(y/.236)**2),q=a+sign*j*.337
          return v(Math.sin(q)*r,y,Math.cos(q)*r)
        }),.011,0xffc64d,Skin.Plain,4)
      }
    }
    return
  }
  const gold=kind===3
  const skin=gold?Skin.Steel:Skin.Plain
  b.grid(23,13,gold?0xffbe19:0xff471a,skin,(u,w)=>{
    const a=tau*u,h=w*Math.PI,r=(gold?.237:.201)*Math.sin(h)**.77*(.989-.115*Math.cos(h))
    return v(Math.sin(a)*r,-.203*Math.cos(h)+.023*Math.cos(3*h)+.008*Math.cos(5*a),Math.cos(a)*r)
  },(u,w)=>.72+.63*w+.08*Math.cos(5*u*tau))
  sprig(b,.176)
  if(gold)b.seal(v(0,0,.237),.149,5,axisX,axisY,0xfff295)
}
export function crate(b:Batch,tint:number){
  const radius=.471
  for(let k=0;k<5;k++)b.rod(v(0,-.271+k*.076,0),v(0,-.208+k*.076,0),radius-.114+k*.021,k===3?tint:0xd77826,Skin.Rope,24,radius-.083+k*.021)
  for(let k=0;k<16;k++){
    const a=tau*k/16,x=Math.sin(a),z=Math.cos(a)
    b.rod(v(x*.356,-.252,z*.356),v(x*.459,.108,z*.459),.027,0xf8b957,Skin.Rope,5)
  }
  b.ring(v(0,.112,0),radius,.052,tint,Skin.Cloth,24)
  b.ring(v(0,.157,0),radius-.004,.027,0xffd469,Skin.Rope,24)
  b.rod(v(0,.107,0),v(0,.116,0),radius-.047,0x894117,Skin.Wood,23)
  b.seal(v(0,-.01,.487),.122,5)
}
export function blindfold(b:Batch,tint:number) {
  const point=(u:number,w:number)=>{
    const a=(u-.5)*3.02
    return v(.372*Math.sin(a),.272+(w-.5)*.189+.018*Math.sin(2.1*a),.024+.362*Math.cos(a))
  }
  b.grid(34,5,ink,Skin.Cloth,point)
  for(const h of [0,1])b.sweep(Array.from({length:34},(_,k)=>point(k/33,h)),.014,tint,Skin.Cloth,5)
  b.seal(v(0,.257,.394),.071,5,axisX,axisY,brass)
  b.ball(v(-.353,.262,.07),.092,.061,.087,tint,Skin.Cloth)
  b.sweep([v(-.358,.26,.07),v(-.452,.32,.132),v(-.534,.237,.251)],[.058,.049,.012],tint,Skin.Cloth)
  b.sweep([v(-.368,.26,.06),v(-.441,.226,.067),v(-.459,.115,.178)],[.049,.042,.012],tint,Skin.Cloth)
}
export function staff(b:Batch,tint:number) {
  b.rod(v(0,-.156,0),v(0,.946,0),.038,0xca7b31,Skin.Wood,10,.049)
  b.rod(v(0,.77,0),v(0,.953,0),.064,tint,Skin.Cloth,10)
  b.ball(v(0,.962,0),.062,.042,.062,brass,Skin.Steel)
  b.rod(v(0,-.156,0),v(0,.092,0),.047,0xa04b19,Skin.Rope,9)
}
