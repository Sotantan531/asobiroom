// Small, deterministic overhead cameras. All coordinates below are in a
// 760 × 428 broadcast frame. Only a local viewer owns a canvas.
export const sky='#142b46',ice='#e8f4ff',gold='#ffe08a',mint='#65ead2',muted='#afc8dd';
export const trim=(n,min,max)=>Math.max(min,Math.min(n,max));
export function pen(c){
  function box(x,y,w,h,color,round=0){
    c.fillStyle=color;
    if(round&&c.roundRect){
      c.beginPath();c.roundRect(x,y,w,h,round);c.fill();
    }else c.fillRect(x,y,w,h);
  }
  function dot(x,y,r,color,ring=0){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(ring){c.strokeStyle=color;c.lineWidth=ring;c.stroke();}
    else{c.fillStyle=color;c.fill();}
  }
  function orb(x,y,r,color){
    dot(x+2,y+3,r,'#00102166');
    const glow=c.createRadialGradient(x-r*.34,y-r*.41,r*.07,x,y,r);
    glow.addColorStop(0,'#fff');glow.addColorStop(.34,color);
    glow.addColorStop(.8,color);glow.addColorStop(1,'#172034');
    dot(x,y,r,glow);
  }
  function line(path,color,w=3){
    c.lineCap='round';
    c.lineJoin='round';
    c.beginPath();
    for(const [x,y] of path)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function face(path,color){
    c.beginPath();
    for(const [x,y] of path)c.lineTo(x,y);
    c.closePath();
    c.fillStyle=color;c.fill();
  }
  function text(value,x,y,size,color=ice,align='center',bound=700){
    c.fillStyle=color;c.textBaseline='middle';c.textAlign=align;
    c.font='800 '+size+'px system-ui,sans-serif';
    c.fillText(String(value),x,y,bound);
  }
  function plate(color=sky){
    box(0,0,760,428,color);
    for(let i=0;i<6;i++){
      for(let j=0;j<2;j++){
        if((j+i)%2)box(610+i*25,j*25,25,25,'#ffffff10');
      }
    }
  }
  function footer(left,right){
    box(0,357,760,71,'#061b30');
    text(left,25,391,28,ice,'left',390);
    text(right,735,391,30,gold,'right',303);
  }
  return {c,box,dot,orb,line,face,text,plate,footer};
}
