import {monsterFor} from '/dev/refresh/labs/dungeon-jackpot/adventure.js';
import {knight,shadow,foe,gem} from '/dev/refresh/labs/dungeon-jackpot/sprites.js';
const acts={strike:'剣撃',magic:'魔法',guard:'防御',potion:'回復薬'};
function valid(m){
  return m&&Object.hasOwn(acts,m.act)&&[m.n,m.damage,m.received,m.heal,m.hp,m.enemy].every(n=>Number.isInteger(n)&&n>=0&&n<10000);
}
// The original log includes every roll, hit, result HP and monster name.
// Never infer equipment, unseen turns or missing rooms in an older record.
export function legacy(zone,log){
  const rows=[];
  for(const row of log){
    if(!Array.isArray(row?.turns)||!row.turns.length||!row.turns.every(valid)||
      !Number.isInteger(row.floor)||row.floor<1||row.floor>12||typeof row.event!=='string'||
      !['fight','elite','boss'].includes(row.kind))continue;
    const full={index:row.floor-1,choice:{kind:row.kind}};
    const enemy=[0,999].map(n=>monsterFor(full,()=>n)).find(e=>row.event.includes(e.name));
    if(enemy)rows.push({floor:row.floor,enemy,turns:row.turns});
  }
  if(!rows.length)return false;
  const launcher=document.getElementById('spireClassicOpen');
  const host=document.createElement('section');
  host.id='spireClassic';zone.prepend(host);zone.scrollTop=0;
  const modal=document.getElementById('dialog');
  const tool=(tag,id,text)=>{
    const node=document.createElement(tag);
    node.id=id;node.textContent=text||'';host.append(node);return node;
  };
  tool('h3','spireClassicTitle','戦闘を振り返る');
  const list=tool('select','spireClassicBattle');
  list.setAttribute('aria-label','記録の階');
  for(const row of rows){
    const opt=document.createElement('option');
    opt.textContent=row.floor+'階　'+row.enemy.name+'　'+row.turns.length+'手';
    list.append(opt);
  }
  const canvas=tool('canvas','spireClassicCanvas');canvas.width=854;canvas.height=420;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','保存した手順による戦闘の再現');
  const ctx=canvas.getContext('2d');
  const message=tool('p','spireClassicMessage');
  const slider=tool('input','spireClassicSlider');slider.type='range';slider.min=1;
  slider.setAttribute('aria-label','戦闘の手順');
  const line=tool('div','spireClassicActions');
  const play=tool('button','spireClassicPlay','連続再生');
  const hit=tool('button','spireClassicHit','一撃を見る');
  const back=tool('button','spireClassicBack','記録へ');
  line.append(play,hit,back);
  let index=0,row=rows[0],tick=0,started=0,paused=false,last=0,hiddenAt=0;
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const number=(str,x,y,size,color='white')=>{
    ctx.fillStyle=color;ctx.font='bold '+size+'px sans-serif';ctx.textAlign='center';
    ctx.fillText(str,x,y,350);
  };
  const pulse=(p,a,b)=>Math.sin(Math.max(0,Math.min(1,(p-a)/(b-a)))*Math.PI);
  function draw(p=1){
    const m=row.turns[index],e=row.enemy;
    const swing=calm?0:pulse(p,.08,.58),attack=m.enemy>0&&!calm?pulse(p,.592,.943):0;
    const hpBefore=index?row.turns[index-1].hp:null;
    const before=index?row.turns[index-1].enemy:e.max;
    const total=p<.38?hpBefore:p<.74&&hpBefore!==null?hpBefore+m.heal:m.hp;
    const foeHP=p<.38?before:m.enemy;
    const gradient=ctx.createLinearGradient(0,0,0,420);
    gradient.addColorStop(0,'#10102e');gradient.addColorStop(1,['#533261','#924331','#354878'][Math.floor((row.floor-1)/4)]);
    ctx.fillStyle=gradient;ctx.fillRect(0,0,854,420);
    for(let i=0;i<7;i++){
      ctx.fillStyle='#121834';ctx.fillRect(33+i*125,0,44,309);
      gem(ctx,55+i*125,155,17);
    }
    ctx.fillStyle='#282449';ctx.beginPath();ctx.ellipse(427,335,490,76,0,0,2*Math.PI);ctx.fill();
    const x=203+(m.act==='strike'?swing*218:0),y=341;
    const u=641-attack*209;
    shadow(ctx,x,y,139);shadow(ctx,u,y,181);
    ctx.save();ctx.translate(x,y);
    knight(ctx,{arc:swing,block:m.act==='guard'?attack:0,cast:m.act==='magic'?swing:0});ctx.restore();
    ctx.save();ctx.translate(u,y);
    const scale=e.shape==='dragon'?.756:1;ctx.scale(scale,scale);
    foe(ctx,e,attack);ctx.restore();
    if(m.act==='magic'&&swing)gem(ctx,x+(u-x)*Math.min(1,p/.412),211,swing*27);
    number(total===null?'あなた':'HP '+total,184,54,35,'#a2ffeb');
    number(e.name+'　'+foeHP,639,54,31,'#ffcdc5');
    number(acts[m.act]+'　出目 '+m.n,430,392,26,'#fff2bb');
    if(p>.38&&m.damage)number('−'+m.damage,634,96,29,'#ffe292');
    if(p>.74&&m.received)number('−'+m.received,183,96,29,'#ffd3ca');
    const detail=m.act==='potion'?'回復 ＋'+m.heal:(m.crit?'会心 ':'')+m.damage+'ダメージ';
    message.textContent=(index+1)+'手目　'+acts[m.act]+'　'+detail+' ・ '+(m.enemy===0?'撃破':m.dodge?'回避':'反撃 −'+m.received);
  }
  function stop(){
    if(tick)cancelAnimationFrame(tick);
    tick=0;play.textContent='連続再生';
  }
  function set(n){
    index=n;slider.max=row.turns.length;slider.value=n+1;draw();
  }
  function run(single){
    if(tick&&!single){stop();return;}
    stop();
    if(!single&&index===row.turns.length-1)set(0);
    play.textContent='停止';started=last=performance.now();
    function step(now){
      if(!modal.open||!host.isConnected){stop();return;}
      if(document.hidden||paused)started+=now-last;
      last=now;
      const p=Math.min(1,(now-started)/(calm?810:1331));
      draw(Math.max(0,p));
      if(p===1){
        if(single||index===row.turns.length-1){stop();return;}
        set(index+1);started=now;
      }
      tick=requestAnimationFrame(step);
    }
    tick=requestAnimationFrame(step);
  }
  function visibility(){
    const t=performance.now();
    if(document.hidden)hiddenAt=t;
    if(paused&&!document.hidden&&tick)started+=Math.max(0,t-Math.max(last,hiddenAt));
    paused=document.hidden;last=t;
  }
  function leave(){
    stop();document.removeEventListener('visibilitychange',visibility);
    modal.removeEventListener('close',leave);host.remove();
    if(launcher?.isConnected){launcher.hidden=false;if(modal.open)launcher.focus();}
  }
  document.addEventListener('visibilitychange',visibility);
  modal.addEventListener('close',leave,{once:true});
  play.onclick=()=>run(false);hit.onclick=()=>run(true);
  back.onclick=leave;
  list.onchange=()=>{stop();row=rows[list.selectedIndex];set(0);};
  slider.oninput=()=>{stop();set(Number(slider.value)-1);};
  set(0);
  if(launcher)launcher.hidden=true;
  list.focus({preventScroll:true});
  return true;
}
