// Only local, aggregate competition history persists. Names, locations of
// individual arrows and online opponent information stay out of the archive.
import { TARGETS, bowFor } from './flight.js?v=kyudo20261227';
import { printTarget } from './mato.js?v=kyudo20261227';

const STORE = 'asobiroom-kyudo-athletes-v1';
const create = (tag,text) => {
  const item=document.createElement(tag);
  if(text!=null)item.textContent=text;
  return item;
};
const rate = m => m?.shots ? Math.round(100*m.hits/m.shots)+'%' : '—';
const detail = m => m?.shots ? m.hits+' / '+m.shots+'　'+rate(m) : '未射';
function fold(parent,label,open=false) {
  const box=create('details');
  box.open=open;
  box.className='fold';
  box.append(create('summary',label));
  parent.append(box);
  return box;
}
function table(parent,headers,rows) {
  const scroll=create('div');
  scroll.className='meet-table';
  scroll.tabIndex=0;
  const table=create('table');
  const header=table.createTHead().insertRow();
  for(const label of headers)header.append(create('th',label));
  const body=table.createTBody();
  for(const {cells,self} of rows){
    const row=body.insertRow();
    if(self)row.className='mine';
    for(const cell of cells)row.insertCell().textContent=cell;
  }
  scroll.append(table);
  parent.append(scroll);
}
function results(parent,session,final) {
  const l=session.league;
  if(l) {
    const ranked=session.controller.table();
    const league=fold(parent,'決勝リーグ　順位表',true);
    let rank=0;
    table(league,['順位','出場','勝','敗','勝ち点','的中'],ranked.map((p,i)=>{
      if(!i || p.score!==ranked[i-1].score || p.hits!==ranked[i-1].hits) rank=i+1;
      return {self:p.id===0,cells:[p.rank||rank,p.name,p.wins,p.losses,p.score,p.hits]};
    }));
    const log=fold(parent,'対戦表　'+l.logs.length+' / 28試合');
    const names=new Map(l.teams.map(p=>[p.id,p.name]));
    table(log,['節','対戦','的中','競射','勝者'],l.pairs.flatMap((pairs,i)=>pairs.map(([a,b])=>{
      const m=l.logs.find(r=>r.round===i+1 && [r.a,r.b].includes(a));
      return {self:a===0||b===0,cells:[i+1,names.get(m?.a??a)+' 対 '+names.get(m?.b??b),
        m?m.sa+'–'+m.sb:'未実施',m?.ties.map(t=>t.join('–')).join(' / ')||'—',names.get(m?.winner)||'—']};
    })));
    league.append(create('small','勝ち点は1勝2点。競射の的中は総的中数に含めません。'));
  }
  if(session.qualifying && (final || l)){
    const qualified=new Set(session.qualified.map(t=>t.id));
    const q=fold(parent,'予選　'+session.qualifying.length+'組の成績');
    let rank=0;
    table(q,['順位','出場','的中','通過'],session.qualifying.map((p,i)=>{
      if(!i || p.score!==session.qualifying[i-1].score)rank=i+1;
      return {self:p.id===0,cells:[rank,p.name,p.score,qualified.has(p.id)?'通過':'—']};
    }));
  }
}
export function archiveMeet(session) {
  if(session.archive)return;
  const archive=readArchive();
  for(const m of session.model.states.values()){
    if(!m.shots)continue;
    const id=m.person.key;
    const prev=archive[id];
    archive[id]={
      hits:(prev?.hits||0)+m.hits, shots:(prev?.shots||0)+m.shots,
      perfect:(prev?.perfect||0)+m.perfect, longest:Math.max(prev?.longest||0,m.longest),
      trend:[...(Array.isArray(prev?.trend)?prev.trend.slice(-7):[]),Math.round(100*m.hits/m.shots)],
      at:Date.now(),
    };
  }
  session.archive=archive;
  try {
    const entries=Object.entries(archive).sort((a,b)=>b[1].at-a[1].at);
    localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(entries.slice(0,1600))));
  }catch { session.storageFailed=true; }
}
function readArchive() {
  try{
    const saved=JSON.parse(localStorage.getItem(STORE));
    if(saved && typeof saved==='object' && !Array.isArray(saved))return saved;
  } catch {}
  return {};
}
function plot(canvas,type,points) {
  const c=canvas.getContext('2d');
  if(!c)return;
  const arrows=points.filter(p=>!p.ground && !p.fault && p.type===type);
  const scale=110/Math.max(.26,TARGETS[type].radius*1.3,...arrows.map(p=>Math.hypot(p.x,p.y)));
  c.fillStyle='#e8e3d4';
  c.fillRect(0,0,256,256);
  c.save();
  c.translate(128,128);
  printTarget(c,type,TARGETS[type].radius*scale);
  for(const p of arrows) {
    c.fillStyle=p.hit?'#20735e':'#a73d2e';
    c.strokeStyle='#fffaed';
    c.lineWidth=1.7;
    c.beginPath();
    c.arc(scale*p.x,-scale*p.y,arrows.length>40?4:6,0,Math.PI*2);
    c.fill(); c.stroke();
  }
  c.restore();
  canvas.setAttribute('aria-label',TARGETS[type].name+'の矢所 '+arrows.length+'本、的中'+arrows.filter(p=>p.hit).length+'本');
}
export function meetBook(parent,session,cfg,final=false) {
  parent.replaceChildren();
  results(parent,session,final);
  const all=[...session.model.states.values()].filter(m=>m.shots);
  if(!all.length)return;
  const mine=m=>m.person.human?0:m.person.college===cfg.college?1:2;
  all.sort((a,b)=>mine(a)-mine(b)||a.person.college.localeCompare(b.person.college)||a.person.uid-b.person.uid);
  const box=fold(parent,'選手別成績・矢所',final && !session.league);
  const select=create('select');
  select.setAttribute('aria-label','成績を見る選手');
  for(const [i,m] of all.entries())select.append(new Option(m.person.name+'　'+detail(m),i));
  const body=create('div');
  box.append(select,body);
  const archive=session.archive||readArchive();
  function show() {
    const m=all[Number(select.value)], p=m.person, career=archive[p.key];
    body.replaceChildren();
    body.append(create('p',[p.human?'自分で操作':p.trait,p.gender==='female'?'女子':'男子',
      p.style==='shamen'?'斜面':'正面',bowFor(p).name,p.kg+' kg'].join(' ／ ')));
    const stats=create('div');
    stats.className='meet-stats';
    const canvas=create('canvas');
    canvas.width=canvas.height=256;
    const side=create('div');
    const types=[...new Set(m.impacts.map(r=>r.type))];
    const papers=create('select');
    papers.setAttribute('aria-label','矢所を表示する的');
    for(const type of types)papers.append(new Option(TARGETS[type].name,type));
    papers.onchange=()=>plot(canvas,papers.value,m.impacts);
    papers.onchange();
    side.append(canvas,papers);
    const dl=create('dl');
    const line=(label,val)=>dl.append(create('dt',label),create('dd',val));
    line('今回',detail(m));
    for(const [k,label] of Object.entries({qualifier:'予選',final:'決勝',tie:'競射'}))
      if(m.splits[k])line(label,detail(m.splits[k]));
    line('皆中',m.perfect+'立');
    line('最高連中',m.longest+'本');
    line('手前落ち',m.impacts.filter(r=>r.ground).length+'本');
    const faults=m.impacts.filter(r=>r.fault).length;
    if(faults)line('失・筈こぼれ',faults+'本');
    if(career)line(final?'通算':'前回まで',detail(career));
    stats.append(side,dl);
    body.append(stats,create('p','直近　'+m.history.slice(-16).map(x=>x?'○':'×').join('')));
    if(Array.isArray(career?.trend))body.append(create('small','直近の大会・記録会　'+career.trend.join('% → ')+'%'));
    if(session.storageFailed)body.append(create('p','端末に通算記録を保存できませんでした。'));
  }
  select.onchange=show;
  show();
}
