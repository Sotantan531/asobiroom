// Accessible, scalable diagrams. Positions come from the day's actual
// court, rack and board. Balls and highlights are enlarged for small screens.
const ink='#071c31',paper='#fff8df',gold='#ffda77',mint='#58e7ca',rose='#ff716f';
const ns='http://www.w3.org/2000/svg';
function pen(root){
  function draw(tag,attrs){
    const part=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))part.setAttribute(k,v);
    root.append(part);
    return part;
  }
  const paint=(fill,stroke,w)=>({fill,stroke,'stroke-width':w});
  const dot=(cx,cy,r,fill,stroke='none',w=1)=>draw('circle',{cx,cy,r,...paint(fill,stroke,w)});
  const box=(x,y,width,height,fill,rx=0,stroke='none',w=1)=>draw('rect',{x,y,width,height,rx,...paint(fill,stroke,w)});
  const path=(d,fill='none',stroke='none',w=1)=>draw('path',{d,...paint(fill,stroke,w),'stroke-linecap':'round','stroke-linejoin':'round'});
  function label(x,y,value,size=14,fill=paper,anchor='middle'){
    const t=draw('text',{x,y,'font-size':size,'font-weight':800,'text-anchor':anchor,fill});
    t.textContent=value;
  }
  return {dot,box,path,label};
}
function pins(p,{spots,pins}){
  const {dot,box,label,path}=p;
  path('M15 163H305L263 12H57Z','#704b32','#ac7440',2);
  for(let i=0;i<10;i++){
    const x=18+28.4*i,z=60+20*i;
    path('M'+x+' 161h28L'+(z+20)+' 14h-20z',i%2?'#8b6749':'#805d42');
  }
  for(const pin of spots){
    const current=pins.includes(pin.id),x=160+pin.x*191,y=139+(pin.z+18.288)*130;
    dot(x,y,18,current?gold:'#433729',current?paper:'#ae906e',2);
    label(x,y+6,pin.id,16,current?ink:'#d2bda1');
    if(current){
      box(x-3,y+23,6,19,paper,3);
      path('M'+(x-4)+' '+(y+28)+'h8M'+(x-4)+' '+(y+32)+'h8','none',rose,2);
    }
  }
  label(40,153,'左');label(280,153,'右');
}
function target({dot,path,box,label},{wind,speed}){
  box(12,10,296,160,'#113948',16);
  for(let i=0;i<10;i++)path('M'+(10+i*32)+' 170l12-38 9 38z','#102836');
  for(let i=0;i<6;i++)dot(160,106,[57,47,43,35,25,12][i],i%2?ink:paper);
  const right=wind>0,x=right?267:53,tail=320-x;
  path('M'+tail+' 30H'+x+'l'+(right?-11:11)+' -9M'+x+' 30l'+(right?-11:11)+' 9','none',mint,4);
  box(115,16,90,26,'#113948',8);
  label(160,35,speed,16,mint);
  label(53,110,'左',16);label(267,110,'右',16);
}
function pool({dot,path,box,label},{pockets,pocket,positions}){
  const x=v=>160+v.x*39,y=v=>116+v.z*39;
  box(102,9,116,214,'#804e2d',12);
  box(111,17,98,198,'#127c6b',7,'#a57949',3);
  for(const hole of pockets){
    const active=hole.index===pocket.index;
    dot(x(hole),y(hole),7,ink,active?gold:'#cc9760',active?4:1.3);
  }
  for(const v of positions){
    dot(x(v),y(v)+1.6,6,'#07564e');
    dot(x(v),y(v),5.5,v.id?gold:'#fffef8');
    if(v.id)label(x(v),y(v)+3.5,v.id,9,ink);
  }
  label(53,107,'左中央',16);path('M31 117h60','none',mint,1.4);
  label(267,107,'右中央',16);path('M229 117h60','none',mint,1.4);
  label(266,179,'手球',14);dot(236,174,5,paper);
  label(266,201,'1番',14);dot(236,196,5,gold);
}
function wheel({dot,path,label},{wheel,value}){
  const x=103,y=108,unit=Math.PI/10;
  const point=(i,r)=>[x+Math.sin(i*unit)*r,y-Math.cos(i*unit)*r];
  dot(x,y,99,'#112f43');
  wheel.forEach((n,i)=>{
    const ring=(a,b,fill)=>{
      const start=point(i-.5,a),end=point(i+.5,a);
      path('M'+start+'A'+a+','+a+' 0 0 1 '+end+'L'+point(i+.5,b)+'A'+b+','+b+' 0 0 0 '+point(i-.5,b)+'Z',fill);
    };
    ring(79,8,i%2?paper:ink);
    ring(80,72,i%2?'#128f67':'#d54449');
    ring(50,42,i%2?'#128f67':'#d54449');
    const [a,b]=point(i,91);
    label(a,b+4,n,11,n===value?gold:paper);
    if(n===value){
      const [cx,cy]=point(i,46);
      dot(cx,cy,6,'none',gold,3);
    }
  });
  dot(x,y,9,rose,'#103543',2);dot(x,y,4,'#159975');
  dot(229,87,6,rose);label(244,92,'BULL',15,paper,'start');
  dot(229,121,5,'none',gold,3);label(244,126,'T'+value,15,gold,'start');
}
function board({box,dot,label,path},{board,pairs}){
  const tone=['#ff558b','#51c8ff','#a6eb57','#ffbf51','#bb8cff'];
  const xy=i=>[64+32*(i%7),41+32*Math.floor(i/7)];
  box(47,24,226,226,'#103452',7);
  for(let i=0;i<7;i++){
    label(64+i*32,17,'ABCDEFG'[i],14,mint);
    label(31,46+i*32,i+1,14,mint);
  }
  board.forEach((v,i)=>{
    const [x,y]=xy(i);
    box(x-14,y-14,28,28,'#082741',4);
    if(v<0){
      box(x-11,y-8,22,16,'#c58131',3,gold,1.3);
      box(x-11,y-2,22,5,'#683519');box(x-2,y-2,4,6,gold,1);
      return;
    }
    const n=[4,6,5,8,8][v],list=[];
    for(let j=0;j<n;j++){
      const a=j*Math.PI*2/n+(v===3?Math.PI/8:0),r=v===4&&j%2?6:11;
      list.push([x+Math.sin(a)*r,y-Math.cos(a)*r]);
    }
    path('M'+list.join('L')+'Z',tone[v]);
    dot(x-2,y-4,2.2,paper);
  });
  pairs.forEach(([a,b],i)=>{
    const [x,y]=xy(a),[u,v]=xy(b);
    const colour=i?gold:mint;
    box(x-14.5,y-14.5,u-x+29,v-y+29,'none',5,colour,3);
    dot(x-11,y-11,7.6,colour,ink,1);label(x-11,y-7,'AB'[i],11,ink);
  });
}
function jump({path,dot,label,box},{stage,air}){
  dot(265,40,23,paper);
  for(const [x,y] of [[59,20],[185,44],[43,62],[222,24],[127,39]])dot(x,y,1.6,gold);
  for(let i=0;i<12;i++){
    const h=24+21*Math.sin(i*3.5);
    box(1+i*28,156-h,27,h,'#173e5c');
    box(4+i*28,159-h,4,4,gold,1);
  }
  path('M33 132Q160 -26 287 132','none',mint,3);
  dot(33,132,7,mint);dot(287,132,7,mint);dot(160,53,7,gold);
  label(160,28,stage,15,paper);
  label(160,84,'0:00',20,gold);
  label(160,157,air+' 秒',16);
}
function fire({box,label,path,dot}){
  dot(160,88,63,'#e9934b');
  path('M0 99L53 47l24 34 22-14 38 36 42 16 36-52 30 21 24-37 51 55V180H0Z','#643f39');
  path('M0 122l70-20 90 34 101-40 59 34v50H0Z','#432e35');
  box(63,45,194,78,ink,12,gold,3);
  label(160,100,'FIRE!',48,gold);
  label(160,154,'1 ROUND',15,paper);
}
function gift({box,label,path,dot},{envelope}){
  for(let i=0;i<3;i++){
    const x=20+98*i,a=x+42;
    box(x,24,84,130,i===envelope?'#ffecb6':'#f5efe5',7,i===envelope?gold:ink,3);
    box(x+6,30,72,118,'none',4,'#dba45d',1.4);
    dot(a,69,24,'#af3246');
    label(a,78,'梅竹松'[i],23,paper);
    path('M'+x+' 113h84M'+x+' 118h84M'+a+' 115q-22-21-22-6 0 6 22 6t22-6q0-15-22 6','none','#af3246',2);
    dot(a,115,5,gold,'#af3246',2);
  }
}
const pages={kyudo:target,billiards:pool,bowling:pins,darts:wheel,
  'new-year-jump':jump,'crystal-pop':board,gunman:fire,'otoshidama-gacha':gift};
export function picture(q){
  const svg=document.createElementNS(ns,'svg');
  const height={billiards:232,darts:216,'crystal-pop':260}[q.id]||180;
  svg.setAttribute('viewBox','0 0 320 '+height);
  svg.setAttribute('role','img');
  const data=q.art,id=q.id;
  let alt=q.title+'の大会ルールの図';
  if(id==='billiards')alt='金色の指定ポケットは'+data.pocket.name;
  if(id==='kyudo')alt=(data.wind>0?'右':'左')+'向きの風 '+data.speed;
  if(id==='bowling')alt=data.pins[0]+'番が残った配置';
  if(id==='crystal-pop'){
    const names=['ピンク','水色','黄緑','黄色','紫'];
    alt='左からA～G列。'+Array.from({length:7},(_,i)=>i+1+'段目、'+data.board.slice(i*7,i*7+7).map(n=>names[n]||'宝箱').join('、')).join('。');
  }
  svg.setAttribute('aria-label',alt);
  pen(svg).box(0,0,320,height,ink,12);
  pages[id](pen(svg),data);
  return svg;
}
