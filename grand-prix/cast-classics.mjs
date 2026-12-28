import { pen, trim, gold, ice, mint, muted } from './cast-pen.mjs';
import { randomSequence } from './room-protocol.mjs';
import { dartFilms, dartPoint, wheel, scale } from './dart-round.mjs';

export function classicFilm(canvas,film,index,tag){
  const brush=pen(canvas.getContext('2d'));
  if(film.id==='darts')return darts(brush,film,index);
  if(film.id==='gunman')return duel(brush,film,tag);
  if(film.id==='new-year-jump')return midnight(brush,film,tag);
  if(film.id==='otoshidama-gacha')return packet(brush,film);
  if(film.id==='crystal-pop')return import('./cast-crystal.mjs').then(m=>m.exchange(brush,film,index));
}

function darts({c,box,dot,line,text,plate},film,index){
  const list=dartFilms(film.moves||[]);
  const item=list[index];
  const base=document.createElement('canvas');
  base.width=434;base.height=428;
  const brush=pen(base.getContext('2d'));
  const g=brush.c;
  g.translate(214,214);
  brush.dot(0,0,206,'#09131e');
  brush.dot(0,0,177,'#64788c');
  brush.dot(0,0,175,'#303641');
  const ring=(radius,angle,fill)=>{
    g.beginPath();
    g.moveTo(0,0);g.arc(0,0,radius,angle-.155,angle+.155);
    g.closePath();g.fillStyle=fill;g.fill();
  };
  for(let i=0;i<20;i++){
    const angle=(i-5)*Math.PI/10;
    const multiplier=i%2?'#17aa84':'#da4248';
    const single=i%2?'#e6d6b4':'#202633';
    ring(170,angle,multiplier);
    ring(170-19.1*scale,angle,single);
    ring(123.8*scale,angle,multiplier);
    ring(104.7*scale,angle,single);
    brush.text(wheel[i],189*Math.cos(angle),189*Math.sin(angle),21);
  }
  brush.dot(0,0,44.5*scale/2,'#13ae86');
  brush.dot(0,0,15.9*scale/2,'#df3340');
  function pin(x,y,color){
    if(Math.hypot(x,y)>206)return;
    dot(x+214,y+214,8,'#0b1936');
    dot(x+214,y+214,6,color);
    line([[x+214,y+214],[x+244,y+180]],color,5);
  }
  return seconds=>{
    plate();
    c.drawImage(base,0,0);
    const flight=!!item&&seconds<item.seconds*4;
    const stage=flight?seconds*.25:item?.seconds;
    for(const pinData of item?.pins||[])pin(pinData.x,pinData.y,'#74e1ff');
    if(item&&flight){
      const path=Array.from({length:22},(_,i)=>{
        const t=stage*(.75+i*.25/21);
        const [x,y,z]=dartPoint(item,t);
        return [214+x*2400/z,214+y*2400/z];
      });
      c.save();c.beginPath();c.rect(0,0,430,428);c.clip();
      line(path,gold,6);
      dot(...path.at(-1),7,ice);
      c.restore();
    }else if(item)pin(item.x,item.y,gold);
    text('COUNT-UP',580,81,29,mint);
    text(flight?'飛翔中':item?.label||'準備中',580,165,53,gold);
    text(item&&!flight?item.score+' 点':'第'+(index+1)+'投',580,222,32);
    for(let i=0;i<3;i++){
      box(446+i*92,293,83,75,i===index?'#285174':'#0a1d35',10);
      text(list[i]&&!(i===index&&flight)?list[i].score:'–',488+i*92,330,32);
    }
    return flight;
  };
}

function duel({box,dot,line,face,text},film,tag){
  const time=Number.isInteger(film.score)?film.score/10000:null;
  return seconds=>{
    const ready=tag==='go'||Number.isFinite(time);
    box(0,0,760,428,'#db7644');
    box(0,146,760,196,'#ffb765');
    dot(380,172,132,'#ffe594');
    for(let i=0;i<2;i++){
      const x=i?760:0,sign=i?-1:1;
      face([[x,52],[x+58*sign,52],[x+86*sign,183],[x+144*sign,183],
        [x+157*sign,227],[x+282*sign,272],[x+293*sign,335],[x,335]],'#a64533');
      box(x+sign*169,184,14,112,'#602a31',7);
      line([[x+sign*148,222],[x+sign*148,243],[x+sign*172,243]],'#602a31',9);
    }
    box(0,294,760,134,'#5e2b34');
    box(0,333,760,95,'#181d30');
    text(ready?'FIRE!':'WAIT',380,140,95,'#532530');
    text(!ready?'合図を待とう':Number.isFinite(time)?(Math.min(seconds,time)*1000).toFixed(1)+' ms':'合図！',380,223,40,'#532530');
    box(46,370,668,14,'#6a4753',7);
    if(ready)box(46,370,trim(Math.min(seconds,time??seconds)*668,1,668),14,gold,7);
    if(Number.isFinite(time)&&seconds>=time){
      dot(380,280,13,mint);
      dot(380,280,21,mint,3);
    }
    return ready&&seconds<(time??1);
  };
}

async function midnight({box,dot,line,text,plate,footer},film,tag){
  const {jumpHeight,AIR_MS,STAGES}=await import('../new-year-jump/rules.js?v=bell1');
  const done=Number.isInteger(film.score);
  const place=film.stage??(film.seed===undefined?-1:film.seed%STAGES.length);
  const stage=STAGES[place]||'年越しジャンプ';
  const active=tag==='jump'||done;
  return seconds=>{
    plate('#132044');
    dot(634,93,52,'#fff0b2');dot(616,80,42,'#132044');
    for(let i=1;i<19;i++)dot(i*97%693+26,i*11%119+35,2+(i%2),ice);
    text(stage,28,42,28,mint,'left',450);
    const progress=active?trim(seconds*1000/(AIR_MS*2),0,1):0;
    const height=t=>jumpHeight(t*AIR_MS/1000)*375;
    const path=Array.from({length:49},(_,i)=>[90+i*12,298-height(i/48)]);
    line(path,'#4c638b',5);
    const x=90+progress*576,y=298-height(progress);
    box(24,300,712,12,'#507089',6);
    if(active)line(path.slice(0,1+Math.floor(progress*48)),mint,5);
    dot(x,y-29,23,'#fff8e9');dot(x-6,y-32,3,'#10172f');dot(x+6,y-32,3,'#10172f');
    box(x-19,y-17,38,6,'#f45262',3);
    // Direction is estimated from the input clock. Keep very close
    // finishes unsigned, and always use the submitted absolute error.
    const mark=done&&film.side&&film.score>100&&film.score<=300;
    if(mark){
      const u=.5-film.side*film.score/AIR_MS;
      const tx=90+u*576;
      line([[tx,95],[tx,301]],gold,3);text('0:00',tx,77,23,gold);
    }
    footer(done?'頂点の誤差':active?'ジャンプ！':'合図待ち',done?film.score+' ms':'');
    return active&&progress<1;
  };
}

async function packet({box,dot,line,face,text,plate,footer},film){
  // The prize is never sent before the score has been checked.
  let item;
  if(Number.isInteger(film.score)){
    const {draw}=await import('../otoshidama-gacha/items.js?v=gp1');
    item=draw(randomSequence(film.seed));
  }
  return seconds=>{
    plate('#6c1d28');
    for(let i=0;i<14;i++){
      const x=i*67-80;
      for(let row=0;row<7;row++)dot(x+(row%2)*32,row*67,31,'#fea75a35',4);
    }
    const progress=item?trim(seconds/.72,0,1):0;
    const y=37+progress*149;
    if(item){
      box(108,28,544,264,'#fff6df',18);
      text(item.rarity,380,81,38,'#bd3836');
      text(item.name,380,141,43,'#4d2430','center',502);
    }
    box(238,y,284,316,'#f8eed6',13);
    face([[238,y],[522,y],[380,y+94]],'#fff9ef');
    box(238,y+107,284,8,'#bd2d37');box(238,y+120,284,6,'#deae49');
    dot(380,y+113,31,'#ac1c36');dot(380,y+113,25,'#ffd06b',3);
    text('福',380,y+113,29,gold);
    footer('ゲーム内の運試し',item?'開封':'開封待ち');
    return !!item&&progress<1;
  };
}
