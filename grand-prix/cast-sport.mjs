import { pen, trim, gold, ice, mint, muted } from './cast-pen.mjs';

// The referee and the active court use the same independent constructors.
// Interpolate neither collisions nor endpoints. Advance only the missing
// fixed ticks of this particular camera. The room's receipt is authoritative.
export async function sportFilm(canvas,film,index){
  const brush=pen(canvas.getContext('2d'));
  const row=film.accepted?.[index];
  const points=row?'＋'+row.points+' 点':'準備中';
  switch(film.id){
    case 'bowling':return lane(brush,film.seed,index,row,points);
    case 'billiards':return table(brush,film.seed,index,row,points);
    case 'kyudo':return paper(brush,film.seed,index,row,points);
  }
}
async function lane({c,box,dot,orb,line,text,plate,footer},seed,index,row,points){
  const [{layout,unpack},{LanePhysics,SPEC,pinSpots}]=await Promise.all([
    import('./bowling-round.mjs'),import('../bowling/physics.js?v=20261220')
  ]);
  const {pins}=layout(seed,index);
  const court=new LanePhysics();
  court.rack(pins);
  if(row)court.throw(unpack(row.move));
  const trail=[];
  const spots=pinSpots();
  let tick=0;
  function deck(){
    plate();
    box(35,19,224,320,'#604030',8);
    box(45,20,204,318,'#33374d',7);
    box(70,20,154,318,'#e0b173');
    for(let i=0;i<19;i++)box(70+8*i,20,2,318,i%2?'#eaca8e':'#ce9557');
    box(70,309,154,4,'#995629');
    for(let i=-3;i<=3;i++){
      const x=147+i*18,y=244+Math.abs(i)*6;
      line([[x-3,y+5],[x,y],[x+3,y+5]],'#955735',2);
    }
    box(312,16,415,326,'#74432c',12);
    box(318,22,403,314,'#9d6e46',10);
    box(343,24,353,310,'#e8c085',8);
    const X=x=>519+x*315,Y=z=>215+(z+SPEC.headPin)*148;
    for(let i=0;i<16;i++)box(347+i*22,27,2,303,'#dba96f');
    for(const p of spots)dot(X(p.x),Y(p.z),14,'#aa805b',2);
    c.save();c.beginPath();c.rect(322,24,394,310);c.clip();
    for(const p of court.pins){
      if(p.removed)continue;
      const {position:v,quaternion:q}=p.body;
      // Local +Y is the pin axis, as in the native CANNON bodies.
      const ax=2*(q.x*q.y-q.z*q.w),ay=1-2*(q.x*q.x+q.z*q.z),az=2*(q.y*q.z+q.x*q.w);
      const pos=along=>[X(v.x+ax*along),Y(v.z+az*along)-(v.y+ay*along)*94];
      const foot=pos(-SPEC.pinCOM+.047),belly=pos(-.05),neck=pos(.087),head=pos(.19);
      dot(X(v.x)+4,Y(v.z)+6,19,'#60401e55');
      line([foot,belly,neck,head],'#695442',37);
      line([foot,belly,neck,head],'#f5f5ed',32);
      line([neck,pos(.119)],'#d43346',31);
      orb(...head,14,'#fff8ef');
      text(p.id,head[0],head[1]+1,16,'#152133');
    }
    if(court.ball){
      const v=court.ball.position;
      orb(X(v.x),Y(v.z)-11,33,'#3360ca');
    }
    c.restore();
    const sx=x=>147+x*134,sy=z=>318+z*14.8;
    for(const p of court.pins)if(!p.removed&&p.body.position.z>-20){
      const v=p.body.position;
      dot(sx(v.x),sy(v.z),6,'#fff7e4');dot(sx(v.x),sy(v.z),3,'#a43240');
    }
    if(court.ball){
      const v=court.ball.position;
      const head=[sx(v.x),sy(v.z)];
      if(trail.length>1)line(trail,'#1247a7',5);
      if(v.z>=-20)orb(...head,15,'#3560df');
    }
    footer('残り '+pins.join('・')+' 番',court.active?'投球中':points);
  }
  return seconds=>{
    const until=Math.min(1022,Math.round(seconds*120*1.25));
    while(court.active&&tick<until){
      court.step(1/120);tick++;
      const v=court.ball?.position;
      if(v&&v.z>=-20&&tick%3===0)trail.push([147+v.x*134,318+v.z*14.8]);
    }
    deck();
    return !!row&&court.active&&tick<1022;
  };
}

async function table({c,box,dot,orb,line,face,text,plate,footer},seed,index,row,points){
  const [{layout,unpack,createTable},{POCKETS}]=await Promise.all([
    import('./billiards-round.mjs'),import('../billiards/physics.js?v=20261220')
  ]);
  const spec=layout(seed,index);
  const sim=createTable(spec);
  const stroke=row&&unpack(row.move);
  const baize=c.createRadialGradient(370,147,0,380,178,362);
  baize.addColorStop(0,'#208c78');baize.addColorStop(.65,'#107861');baize.addColorStop(1,'#0a584a');
  if(stroke)sim.shoot(...stroke);
  const X=z=>380-121*z,Y=x=>178+121*x;
  const pos=ball=>[X(ball.z),Y(ball.x)];
  const trails=new Map(sim.balls.map(b=>[b.id,[pos(b)]]));
  let tick=0;
  return seconds=>{
    // Full speed through first contact, abbreviate the long roll-out.
    const elapsed=Math.max(0,seconds-.36);
    const until=Math.min(3962,Math.round(180*(elapsed+Math.max(0,elapsed-1)*1.8)));
    while(sim.inShot&&tick<until){
      sim.update(1/180);tick++;
      if(tick%5)continue;
      for(const b of sim.balls){
        if(b.pocketed)continue;
        const path=trails.get(b.id),[x,y]=pos(b);
        if(Math.hypot(path.at(-1)[0]-x,path.at(-1)[1]-y)>1)path.push([x,y]);
      }
    }
    plate();
    box(49,3,662,351,'#573425',20);
    box(52,5,656,346,'#a5693f',18);
    box(54,7,652,342,'#74412f',17);
    box(61,14,638,328,'#0d3d34',14);
    box(63,16,634,323,'#1d604e',13);
    box(69,21,622,314,'#09362d',10);
    box(72,24,616,308,baize,8);
    for(const y of [10.5,345.5])for(const x of [149,226,303,457,534,611]){
      face([[x-4,y],[x,y-2.2],[x+4,y],[x,y+2.2]],'#f0e3c4');
    }
    for(const y of [101,178,255])for(const x of [57.5,702.5]){
      face([[x-2.2,y],[x,y-4],[x+2.2,y],[x,y+4]],'#f0e3c4');
    }
    c.save();
    c.setLineDash([5,6]);line([[227,26],[227,331]],'#ffffff56',1.6);
    c.restore();
    dot(534,178,4,'#04282490');dot(534,178,1.5,'#e9f8e7');
    for(const p of POCKETS){
      dot(...pos(p),17,'#bf955c');
      dot(...pos(p),15,'#03101c');
      if(p.index===spec.pocket.index)dot(...pos(p),20,gold,5);
    }
    for(const [id,track] of trails)if(track.length>1)line(track,id?gold:'#b7f9ff',3);
    for(const b of sim.balls){
      if(b.pocketed)continue;
      const [x,y]=pos(b);
      if(b.id===spec.target)dot(x,y,15,gold,3);
      orb(x,y,9,({0:'#fff',1:'#ffca39',2:'#3089e7',3:'#e34544',9:'#ffcd53'})[b.id]);
      if(b.id){
        dot(x,y,6,'#fff8d4');text(b.id,x,y,11,'#0d2442');
      }
    }
    if(stroke&&seconds<.36){
      const [angle,power]=stroke,[x,y]=pos(sim.cue);
      // Align the tip with the same impulse vector as the physics engine.
      const t=seconds/.36,pull=t<.62?.25+t*1.2:((1-t)/.38)**2;
      const back=12+power*54*pull;
      c.save();c.translate(x,y);c.rotate(-angle);
      line([[-back-163,2],[-back,2]],'#01191c66',9);
      line([[-back-163,0],[-back-92,0]],'#562a25',9);
      line([[-back-92,0],[-back,0]],'#e9c98e',5);
      line([[-back-6,0],[-back,0]],'#fffae6',5);
      line([[-back,0],[-back+1,0]],'#75c5ff',5);
      c.restore();
    }
    footer((spec.combo?'3 → 9':'狙い '+spec.target+' 番')+' ・ '+spec.pocket.name,
      !sim.inShot?points:elapsed?'転がり中':'ストローク');
    return !!row&&sim.inShot&&tick<3962;
  };
}

async function paper({c,box,dot,line,text,plate,footer},seed,index,row,points){
  const [{layout,resolve},{flightAt}]=await Promise.all([
    import('./kyudo-round.mjs'),import('../kyudo-range/flight.js?v=kyudo20261227')
  ]);
  const spec=layout(seed,index);
  const r=row&&resolve(seed,index,row.move);
  const shot=r?.shot;
  const title=(spec.wind<0?'← ':'→ ')+Math.abs(spec.wind).toFixed(1)+' m/s';
  const plane=p=>[24+trim(-p.z/28,0,1)*385,297-p.y*105];
  return seconds=>{
    const t=shot?Math.min(seconds*.54,shot.contactTime):0;
    const flying=!!shot&&t<shot.contactTime;
    plate('#1a363c');
    box(0,310,760,47,'#395944');
    for(let i=0;i<15;i++){
      const y=304+i%3*6;
      line([[i*30,y],[i*30+9,y+3]],'#648067',2);
    }
    text(title,33,41,33,mint,'left');
    text('飛翔の軌道',33,88,24,muted,'left');
    text('28 m',388,323,21,ice);
    line([[410,247],[414,299]],'#f6ebca',6);
    const center=[582,175];
    dot(...center,156,'#4e3729');
    for(const [i,d] of [144,118,98,79,58,33].entries())dot(...center,d,i%2?'#192635':'#f8f2de');
    dot(...center,3,'#e7b14b');
    if(shot){
      const path=Array.from({length:43},(_,n)=>plane(flightAt(shot,t*n/42)));
      line(path,mint,4);
      const tip=path.at(-1);
      dot(...tip,7,gold);
      if(!flying&&!shot.ground){
        const {x,y,distance}=shot.offset;
        const scale=Math.min(800,149/Math.max(.00001,distance));
        const px=center[0]+x*scale,py=center[1]-y*scale;
        dot(px,py,13,ice,4);dot(px,py,9,r.hit?'#ef4839':'#143d5b');
        line([[px,py],[px+21,py+32]],'#f0ba59',5);
        if(distance>.188)text('的外',585,329,24,gold);
      }
    }
    const result=r?.fault?'筈こぼれ':shot?.ground?'落下':shot?'中心から '+r.mm+' mm':'近的四射';
    footer(flying?'飛翔中':result,flying?'第'+(index+1)+'射':points);
    return flying;
  };
}
