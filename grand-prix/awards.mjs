import { events, tournamentID } from './rules.mjs';
import { stream } from './sport-shared.mjs';
import { el, button } from './venue.mjs';

function chart(info){
  const rounds=info.races.filter(r=>!r.sprint);
  if(rounds.length<2)return null;
  const panel=el('details','','rally');
  panel.append(el('summary','ポイントの推移'));
  const rows=info.table.map(group=>({...group,line:[0]}));
  for(const race of rounds){
    for(const row of rows){
      const plus=race.results.filter(r=>r.player.group===row.i).reduce((s,r)=>s+r.points,0);
      row.line.push(row.line.at(-1)+plus);
    }
  }
  const height=153, width=416, across=368/rounds.length;
  const highest=Math.max(100,...info.table.map(t=>t.total));
  const ns='http://www.w3.org/2000/svg';
  const svg=(tag,attrs,text)=>{
    const node=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const field=svg('svg',{viewBox:'0 0 '+width+' '+height,'aria-hidden':true});
  const X=n=>24+n*across,Y=n=>125-n/highest*107;
  for(let i=0;i<=rounds.length;i++){
    field.append(svg('line',{x1:X(i),x2:X(i),y1:8,y2:125,stroke:'var(--line)'}),
      svg('text',{x:X(i),y:145,'text-anchor':'middle',fill:'currentColor'},i?'0'+i:'0'));
  }
  const legend=el('div','','rally-legend');
  const dashes=['none','8 4','3 3','13 3 2 3'];
  rows.forEach(row=>{
    const group=svg('g',{class:'gp-line-'+row.i});
    const points=row.line.map((y,x)=>X(x)+','+Y(y)).join(' ');
    group.append(svg('polyline',{points,fill:'none',stroke:'currentColor','stroke-width':3,
      'stroke-dasharray':dashes[row.i],'stroke-linejoin':'round'}));
    row.line.forEach((y,x)=>group.append(svg('circle',{cx:X(x),cy:Y(y),r:4,fill:'var(--paper)',stroke:'currentColor','stroke-width':2.5})));
    field.append(group);
    const item=el('div','','gp-line-'+row.i);
    item.append(el('b',row.name),el('span',row.line.slice(1).join(' → ')+' pt'));
    legend.append(item);
  });
  panel.append(field,legend);
  rounds.forEach((round,i)=>{
    const first=round.results.filter(r=>r.rank===1).map(r=>r.player.name);
    panel.append(el('small','0'+(i+1)+'　'+events[round.id].title+'　'+
      (first.length?'首位 '+first.join(' ・ '):'記録なし')));
  });
  if(info.races.at(-1).sprint)panel.append(el('small','決着戦のポイントは含みません。'));
  return panel;
}
export function appendChart(target,info){
  const panel=chart(info);
  if(panel)target.append(panel);
}

function fanfare(){
  // A brief medal strike, no media or autoplay. Respect the stadium mute.
  let sound;
  try{
    const prefs=JSON.parse(localStorage.getItem('asobiroom.grand-prix.stadium.v1'));
    if(prefs?.mute||prefs?.reduced||prefs?.volume===0||!navigator.userActivation?.isActive)return;
    const level=Math.max(0,Math.min(100,prefs?.volume??65));
    if(!Number.isFinite(level))return;
    sound=new (window.AudioContext||window.webkitAudioContext)();
    const t=sound.currentTime;
    const gain=sound.createGain();
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(level*.001,t+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.86);
    gain.connect(sound.destination);
    for(const [i,hz] of [437,887,1751,3651].entries()){
      const tone=sound.createOscillator();
      tone.type='sine';
      tone.frequency.setValueAtTime(hz,t);
      const resonance=sound.createGain();
      resonance.gain.value=1/(i+1);
      tone.connect(resonance);
      resonance.connect(gain);
      tone.start(t);tone.stop(t+.88);
    }
    const timer=setTimeout(()=>{sound?.close().catch(()=>{});},950);
    return ()=>{
      clearTimeout(timer);
      if(sound.state!=='closed')sound.close().catch(()=>{});
      sound=null;
    };
  }catch{sound?.close().catch(()=>{});}
}

let announced;
function announce(game,info,local,spectator){
  // One-off challenges issue only their own signed-in room receipt.
  if(game.single===true||!info.decided||announced===game)return;
  const id=tournamentID(game.tournament)?game.tournament:undefined;
  if(id&&announced===id)return;
  announced=id||game;
  const retired=info.players.filter(p=>p.retired).length;
  const players=game.names.length;
  const rounds=info.races.filter(r=>!r.sprint);
  const completed=rounds.length===game.course.length&&players-retired>=2;
  const recorded=rounds.filter(r=>r.results.some(row=>Number.isSafeInteger(row.score))).length;
  const detail=Object.freeze({local,players,team:game.team,course:Object.freeze(game.course.slice()),
    completed,retired,spectator,recorded,...(id?{id}:{})});
  document.dispatchEvent(new CustomEvent('asobi-grand-prix',{detail}));
}

export function celebrate(host,game,info,animate=true,{local=true,spectator=false}={}){
  const winners=info.table.filter(g=>g.rank===1);
  const entrants=info.table.filter(g=>!g.out);
  const panel=el('section','','podium');
  panel.append(el('span','ASOBI GRAND PRIX　/　FINAL','tag'),
    el('h2',winners.length?winners.map(g=>g.name).join(' ・ ')+(winners.length>1?' 同時優勝！':' 優勝！'):'全員棄権で終了'));
  if(game.team&&winners.length){
    const champs=info.players.filter(p=>winners.some(w=>w.i===p.group)&&!p.retired);
    panel.append(el('p',champs.map(p=>p.name).join(' ・ ')));
  }
  const crowns=el('div','','podium-tiers');
  const order=entrants.filter(group=>group.rank<=3);
  if(order.length>=2)[order[0],order[1]]=[order[1],order[0]];
  for(const g of order){
    const tier=el('div');
    tier.dataset.rank=g.rank;
    const coin=el('span',g.rank+'位');
    tier.append(coin,el('strong',g.name),el('div',g.total+' pt'));
    if(g.sprint!==undefined)tier.append(el('small','決着戦 '+g.sprint+'pt'));
    crowns.append(tier);
  }
  if(entrants.length)panel.append(crowns);
  host.append(panel);
  announce(game,info,local,spectator);
  let cancel;
  if(animate&&entrants.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const rng=stream(game.seed,125);
    const streamers=el('div','','streamers');
    streamers.setAttribute('aria-hidden','true');
    const animations=[];
    const skip=button('演出をスキップ',()=>stop(),'skip-award');
    panel.append(streamers,skip);
    for(let i=0;i<50;i++){
      const strip=el('i');
      const colors=['#ffdb6b','#67dfd0','#fe896e','#d9fdff','#9186ed'];
      strip.style.background=colors[i%5];
      strip.style.left=rng()*100+'%';
      const drift=Math.round((rng()-.5)*128);
      streamers.append(strip);
      const angle=rng()*390;
      if(strip.animate)animations.push(strip.animate([
        {transform:'translate(0,-10px) rotate('+angle+'deg)',opacity:.95},
        {transform:'translate('+drift+'px,360px) rotate('+(angle+660)+'deg) rotateY(700deg)',opacity:.14}
      ],{duration:1450+600*rng(),delay:rng()*490,easing:'ease-out',fill:'both'}));
    }
    const audio=fanfare();
    let timer=setTimeout(stop,2550);
    function stop(){
      if(!timer)return;
      clearTimeout(timer);timer=0;
      animations.forEach(a=>a.cancel());
      streamers.remove();skip.remove();
      audio?.();
    }
    cancel=stop;
  }
  return ()=>cancel?.();
}
