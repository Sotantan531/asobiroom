import {parks} from './atlas.js';
import {games} from './games.js';
import {points} from './walk.js';

function elt(name,text='',className=''){
  const el=document.createElement(name);
  if(className)el.className=className;
  if(text!=='')el.textContent=text;
  return el;
}
function svg(path,box='0 0 24 24'){
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox',box);
  icon.setAttribute('aria-hidden','true');
  icon.innerHTML=path;
  return icon;
}
const arrow=()=>svg('<path d="m10 5 7 7-7 7"/>');
function button(str,i,title){
  const el=elt('button',str);
  el.type='button';el.dataset.go=i;
  if(title)el.setAttribute('aria-label',title);
  return el;
}
const number=(p,check=false)=>{
  const el=elt('b',check?'✓':p.i===8?'A':String(p.i+1),'num');
  el.style.setProperty('--hue',p.color||'#175bea');
  return el;
};
const counter=(a,b)=>a+' / '+b;
const wide=(title,n)=>{
  const row=elt('div','','spread');
  row.append(elt('h3',title),elt('span',n));
  return row;
};

export function welcome(out,book,trip,state,mode){
  const note=book.when;
  const title=elt('h2','行きたい島を選ぼう');
  const label=elt('div',note.key.replace('-','年')+'月　'+note.title,'eyebrow');
  const view=elt('div','','zones');
  parks.forEach((p,i)=>{
    const btn=button('',i);
    const name=elt('span',p.name);
    name.append(elt('small',p.kind));
    btn.append(number(p),name);
    view.append(btn);
  });
  const mission=elt('section','','route');
  mission.append(wide('今日のスタンプ散歩',counter(trip.count,4)));
  if(trip.complete)mission.append(elt('p','4つの島をめぐりました。旅の手帳に日付入りの入園券が届いています。'));
  else{
    const goal=parks[trip.next.i],path=button('',goal.i);
    path.append(number(goal),elt('span','次は '+goal.name),arrow());
    mission.append(path,elt('p','指定の順で島を4つめぐると、記念の入園券がもらえます。'));
  }
  const trail=elt('div','','stars');
  parks.forEach((_,i)=>trail.append(elt('i','',book.regions[i].month?'on':'')));
  const visited=elt('p','今月の灯り　'+counter(book.lights,8)+'　·　散策した島　'+counter(state.visits.length,8),'mini');
  out.replaceChildren(label,title,visited,trail,mission,elt('h3','島の案内'),view);
  if(mode==='flat')out.append(elt('p','案内図で開いています。島の番号から同じ作品を選べます。'));
}

export const seal=(i,gold=false)=>{
  const x=gold?'#da8516':parks[i].color;
  const designs=[
    '<circle r="9"/><circle r="4"/><path d="M1-1 9-9M5-9h4v4"/>',
    '<circle r="8"/><path d="M-5-6 6 6M-5 6 6-6M0-8v16M-8 0H8"/>',
    '<path d="M0-9 3-3 10-2 5 3 7 9 0 6-6 9-5 3-10-2-3-3Z"/>',
    '<path d="M-8 8V0a8 8 0 1 1 16 0v8L4 6 0 8-4 6Z M-3-1v2M3-1v2"/>',
    '<path d="M-6-8H6V0a6 6 0 0 1-12 0Z M0 6v3m-4 0h8 M-6-5H-10V-1l5 3 M6-5H10V-1L5 2"/>',
    '<path d="M-7-8h3v4h3v-4h3v4h3v-4h3v7L5 1l1 5h2v3H-8V6h2l1-5-2-2Z"/>',
    '<path d="M-7 8-5-6 0-9 5-6 7 8Z M-3-2h6M0-2v6m-3 0h6"/>',
    '<path d="M-10-2-6-7H6L10-2 0 9Z M-10-2H10M0 9-4-2 0-7 4-2Z"/>'
  ];
  return svg('<g transform="translate(18 19)" fill="none" stroke="'+x+'" stroke-width="1.75"><path d="M-11-11 0-16 11-11 15 0 11 11 0 16-11 11-15 0Z"/>'+designs[i]+'</g>','0 0 36 38');
};
export function menu(out,p,book,trip){
  const top=elt('div','','zone-line');
  top.append(button('島の案内',8),button('前の島',(p.i+7)%8),button('次の島',(p.i+1)%8));
  const list=elt('div');list.id='games';
  for(const id of p.ids){
    const game=games[id],entry=book.rows[id];
    const go=elt('a');
    go.href=game.href;
    go.dataset.game=id;
    go.classList.toggle('active',entry.played);
    go.classList.toggle('win',entry.clear);
    const index=elt('div','','medal');
    const copy=elt('div');
    const stop=trip.route.find(x=>x.game===id);
    if(stop){
      go.classList.add('recommend');
      copy.append(elt('div','今日のおすすめ','minor'));
    }
    index.append(seal(p.i,entry.clear));
    const text=entry.clear?'達成':entry.played?'プレイ済み':null;
    copy.append(elt('b',game.title),elt('small',[game.time,text].filter(Boolean).join('　·　')));
    go.append(index,copy,arrow());
    list.append(go);
  }
  out.replaceChildren(top,elt('div','AREA 0'+(p.i+1)+'　·　'+p.kind,'eyebrow'),
    elt('h2',p.name),elt('p',p.description),list);
  const btn=button('島の案内へ戻る',8);
  btn.style.marginTop='18px';
  out.append(btn);
  if(p.id==='hush')out.append(elt('p','隔離区画11だけ別の認証先に移動します。持ち帰った調査記録があると手帳にも反映します。'));
}

export function journal(out,book,trip,state){
  const {when,grand,lights}=book;
  const badges=elt('div','','badges');
  for(const p of parks){
    const s=book.regions[p.i];
    const line=button('',p.i);
    const head=elt('span',p.name);
    const progress=elt('small','遊んだ作品 '+s.played+' / 6');
    head.append(progress,elt('small','達成 '+s.clear+' / 6'));
    if(s.month)head.append(elt('small','今月の灯り'));
    line.append(seal(p.i,s.clear===6),head);
    if(!s.played)line.style.filter='grayscale(1)';
    badges.append(line);
  }
  out.replaceChildren(wide(when.title,counter(lights,8)),elt('p','今月の新モードで記録を残すと、島に旗が立ち中央広場の灯りがともります。日本時間で毎月更新。'),
    elt('h3','遊んだ作品 '+grand.played+' / 48　·　達成 '+grand.clear),badges,
    elt('p','この端末の記録を作品ごとに照合します。複数の記録があっても1作品です。日付の残っていない記録は今月の灯りに数えません。'),
    elt('h3','散歩の記念券　'+state.tickets.length+'枚'));
  if(!state.tickets.length)out.append(elt('p','今日のコースで4つのスタンプを集めましょう。'));
  else for(const ticket of state.tickets.slice(-12).reverse())out.append(elt('p','ASOBI WORLD　・　'+ticket));
  const progress=elt('div','','route');
  progress.append(wide('今日のスタンプ散歩',counter(trip.count,4)));
  for(const [i,v] of trip.route.entries()){
    const p=points[v.i],btn=button('',v.i);
    btn.append(number(p,i<trip.count),elt('span',(i+1)+'　'+p.name),arrow());
    progress.append(btn);
  }
  out.append(progress);
}
