// Game-specific room preferences. Never persist a temporary fixture into the equipment save.
import { POSITIONS_BY_SIZE } from './competition.js?v=kyudo20261227';
import { defaults,presets,paces,skips,splitStats,restoreRules } from './taikai.js?v=kyudo20261227';
import { presets as forms } from './shooting-profile.js?v=kyudo20261227';
import { enkinPanel,printTarget } from './mato.js?v=kyudo20261227';
import { distanceLabel } from './sen.js?v=kyudo20261227';
import { TARGETS } from './targets.js?v=kyudo20261227';

const $=id=>document.getElementById(id);
function node(tag,text,cls) {
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function button(label,act) {
  const b=node('button',label);
  b.type='button'; b.onclick=act;
  return b;
}
function fold(parent,label) {
  const d=node('details',null,'fold');
  d.append(node('summary',label));parent.append(d);
  return d;
}
function group(parent) {
  const section=node('div',null,'pair-grid');
  parent.append(section);return section;
}
const store='asobiroom-kyudo-rules-v1';
const options=values=>Object.fromEntries(values.map(k=>[k,k]));
export function localDesk(start,roster) {
  const dialog=$('localDesk'),work=$('localOptions');
  let r,custom,files=[];
  try {
    const list=JSON.parse(localStorage.getItem(store));
    if(Array.isArray(list))files=list.filter(p=>typeof p?.name==='string' && Array.isArray(p.rules?.sides)).slice(0,8);
  }catch{}
  const fresh=(name='5人立練習試合')=>{
    custom=name;
    r=structuredClone({...defaults,...presets[name]});
    r.skip=[...paces[r.pace]];
  };
  fresh();
  function render() {
    work.replaceChildren();
    function input(parent,key,label,values,refresh=false,obj=r) {
      const wrap=node('label',label);
      const el=node(values && !Array.isArray(values)?'select':'input');
      if(el.tagName==='SELECT'){
        for(const [v,name] of Object.entries(values))el.add(new Option(name,v));
      }else if(values) {
        el.type='number'; el.min=values[0];el.max=values[1];el.step=values[2]||1;
      }else if(typeof obj[key]==='boolean') el.type='checkbox';
      else el.maxLength=18;
      el.id='local-'+key+'-'+work.querySelectorAll('label').length;
      el.dataset.rule=key;
      if(el.type==='checkbox')el.checked=obj[key];else el.value=String(obj[key]);
      function update(){
        const val=el.type==='checkbox'?el.checked:el.type==='number'?Math.min(+el.max,Math.max(+el.min,Math.round(+el.value))):
          typeof obj[key]==='number'?Number(el.value):el.value;
        if(el.type==='number')el.value=val;
        obj[key]=val;
        if(key==='preset'){if(val==='カスタム')custom=val;else fresh(val)}
        else if(key==='pace')r.skip=[...paces[val]];
        else if(key==='play')r.sides.forEach(list=>list.forEach(s=>delete s.human));
        else if(key==='lanes')r.lane=Math.min(r.lane,r.lanes-1);
        if(key!=='preset'){
          custom='カスタム';
          work.querySelector('[data-rule=preset]').value=custom;
        }
        if(refresh)render();
      }
      el.onchange=update;
      wrap.append(el); parent.append(wrap);
      return el;
    }
    const far=r.target.startsWith('enteki');
    if(far && r.lanes!==1){r.lanes=3;r.lane=Math.min(r.lane,2)}
    const basic=group(work);
    input(basic,'preset','試合の型',options(Object.keys(presets)),true,{preset:custom});
    input(basic,'target','射距離と的',{standard:'近的 28m・霞的',star:'近的 28m・星的',entekiKasumi:'遠的 60m・的中制',enteki:'遠的 60m・得点制'},true);
    input(basic,'lanes','競技形式',far?{1:'個人戦',3:'団体・3人で一つの的'}:{1:'個人戦',2:'団体・2人立',3:'団体・3人立',4:'団体・4人立',5:'団体・5人立',6:'団体・6人立'},true);
    const arrows=input(basic,'arrows','一人の射数（1〜40）',[1,40]);
    arrows.setAttribute('list','commonShots');
    input(basic,'play','操作する射手',{one:'前射場の一人',all:'前射場の全員',both:'二人で交代操作',watch:'全員CPU・観戦',edit:'編成で個別に指定'},true);
    if(r.play==='one'&&r.lanes>1)input(basic,'lane','自分の位置',{...POSITIONS_BY_SIZE[r.lanes]},false);
    input(basic,'pace','進行',options(Object.keys(paces)),true);
    const slots=roster();
    const team=fold(work,'チーム編成・射順・選手ごとの射形');
    team.append(node('p','名簿を選ぶと「選手・弓具」の設定を使います。両方に操作選手がいるときは端末を交代します。','small-note'));
    for(const side of [0,1]){
      const head=group(team);
      input(head,side,side?'後射場・チーム名':'前射場・チーム名',null,false,r.names);
      input(head,side,'チームの間合い',{'0.85':'落ち着いた射','1':'一定','1.16':'速め','1.08':'やや速め','0':'選手に合わせる'},false,r.tempo);

      const rows=r.sides[side];
      for(let i=0;i<r.lanes;i++){
        const slot=rows[i]??={name:'',member:-1,rate:0,form:'auto',favorite:false};
        const heading=()=>POSITIONS_BY_SIZE[r.lanes][i]+'　'+(slot.name.trim()||slots[slot.member]?.initial||'おまかせ');
        const d=fold(team,heading());
        const row=group(d);
        input(row,'member','選手',{'-1':'自動選出',...Object.fromEntries(slots.map((p,j)=>[j,(j+1)+'　'+p.initial]))},false,slot);
        input(row,'name','表示名（任意）',null,false,slot);
        row.addEventListener('change',()=>{d.firstChild.textContent=heading()});
        if(r.play==='edit'){
          slot.human??=side===0&&i===0;
          input(row,'human','自分で操作',null,false,slot);
        }
        input(row,'rate','CPU基準的中率（0で自動）',[0,97],false,slot);
        input(row,'form','射形',{auto:'選手の射形',...options(Object.keys(forms))},false,slot);
        input(row,'favorite','注目選手',null,false,slot);
        if(i>0)row.append(button('一つ前へ',()=>{
          [rows[i-1],rows[i]]=[rows[i],rows[i-1]];render();work.querySelector('details').open=true;
        }));
      }
    }
    const tie=group(fold(work,'射順・競射・制限時間'));
    if(r.lanes>1) {
      input(tie,'order','射場の進行',{independent:'前後独立',alternate:'一射ずつ交互',free:'練習・前射場で自由に選択'});
      input(tie,'teamTie','同中競射',{pairSingle:'一手 → 一本',single:'一本を繰り返す',pair:'一手を繰り返す',draw:'引き分け'});
    }else{
      input(tie,'soloTie','個人競射',{line:'遠近競射',izume:'射詰競射',both:'射詰 → 遠近'});
      input(tie,'toLine','遠近までの射詰回数',[1,20]);
      if(!r.target.startsWith('enteki'))input(tie,'change','八寸に替える射詰の回（0で固定）',[0,20]);
    }
    if(r.target==='enteki'){
      r.scoreTie??='rings';
      input(tie,'scoreTie','同点のとき',{rings:'的中数 → 高得点の本数 → 競射',hits:'的中数を比較後に競射',direct:'直ちに競射'});
    }
    input(tie,'first','交互進行の先攻',{0:'前射場',1:'後射場',2:'抽選',3:'前回と交代'});
    input(tie,'limit','競射上限（0で無制限）',[0,30]);
    input(tie,'onLimit','上限に達したとき',{draw:'引き分け',hits:'通算的中数 → 引き分け'});
    input(tie,'time','持ち時間（超過は失）',{none:'制限なし',person:'各射ごと',archer:'射手ごと・競射で更新',field:'射場ごと・競射で更新'});
    input(tie,'seconds','制限時間（秒）',[5,3600]);
    const advanced=group(fold(work,'集中・風・自動スキップ'));
    input(advanced,'seed','乱数シード（空欄で抽選）');
    for(const [key,label] of Object.entries({wind:'風',pressure:'緊張',focus:'初動の集中力',ability:'CPUの個性',form:'射形の個人差',slow:'重要な射を等速に'}))input(advanced,key,label);
    for(const [k,v] of Object.entries(skips)){
      const el=input(advanced,k,v+'を省略',null,false,{[k]:r.skip.includes(k)});
      el.onchange=()=>{r.skip=r.skip.filter(s=>s!==k);if(el.checked)r.skip.push(k)};
    }
    const library=fold(work,'設定の保存・複製・初期化'),row=group(library);
    const title=node('input');title.placeholder='設定の名前';title.maxLength=24;title.setAttribute('aria-label','設定の名前');
    row.append(title,button('別名で保存',()=>{
      files.unshift({name:title.value.trim()||custom,rules:structuredClone(r)});
      files=files.slice(0,8);
      try{localStorage.setItem(store,JSON.stringify(files))}catch{title.value='保存できません';return}
      render();work.lastChild.open=true;
    }),button('初期化',()=>{fresh();render()}));
    for(const p of files)row.append(button(p.name+' を複製',()=>{r=restoreRules(p.rules);custom='カスタム';render()}));
  }
  $('localOpen').onclick=()=>{render();dialog.showModal();dialog.scrollTop=0};
  $('localClose').onclick=()=>dialog.close();
  $('localBegin').onclick=()=>{
    const rules=structuredClone(r);
    for(let side=0;side<2;side++){
      rules.names[side]=rules.names[side].trim()||(side?'後射場':'前射場');
      rules.sides[side]=rules.sides[side].slice(0,r.lanes).map((s,i)=>({...s,human:r.play==='edit'?!!s.human:
        r.play==='both'||(!side && (r.play==='all'||(r.play==='one'&&i===r.lane)))}));
    }
    dialog.close();start(rules);
  };
}

export function board(parent,round,final=false) {
  const n=round.fields[0].order.length;
  const tally=round.target==='enteki';
  const sheet=node('section',null,'tachi-sheet');
  sheet.append(node('h3',round.name+(round.index&&!round.line?'　競射 '+round.index+'回目':'')));
  if(round.line) {
    const rows=round.fields.flatMap(f=>f.history).map(s=>({...s,name:round.fields[s.side].team.name+'　'+s.name}));
    if(rows.length)sheet.append(enkinPanel(rows,round.target));
    if(rows.some(r=>r.offMat)&&!rows.some(r=>r.fault||r.ground))sheet.append(node('p','的受マット外のため再競射の対象です。'));
    for(const r of rows)if(r.fault||r.ground)sheet.append(node('p',r.name+'　'+(r.fault?'失':r.travel!=null&&round.target==='entekiLine'?'射位から '+r.travel.toFixed(2)+' m':r.groundDistance!=null?'接地点から的心まで '+r.groundDistance.toFixed(2)+' m':'手前落ち')));
    for(const f of round.fields)if(f.turn)sheet.append(node('p','行射中　'+f.turn.person.initial));
    parent.append(sheet);
    return;
  }
  for(const f of round.fields) {
    const total=n*round.goal;
    sheet.append(node('h4',f.team.name+'　'+f.hits+'中 / '+f.shots+'射'+(tally?'　'+f.points+'点':'')+
      (f.ended?'　終了':'　残り'+(total-f.shots)+'射　'+(Math.floor(f.shots/n/4)+1)+'立目')));
    const scroll=node('div',null,'tachi-scroll'),t=node('table');
    const head=t.createTHead().insertRow();
    const add=(row,s)=>row.append(node('th',s));
    for(const label of ['位置','選手',...Array.from({length:round.goal},(_,i)=>i+1),'的中','率',...(tally?['点']:[])])add(head,label);
    const body=t.createTBody();
    f.team.members.forEach((p,i)=>{
      const list=f.history.filter(s=>s.lane===i);
      const row=body.insertRow(),active=f.turn?.lane===i;
      if(active)row.className='pulling';
      row.insertCell().textContent=POSITIONS_BY_SIZE[n][i];
      row.insertCell().textContent=(active?'▶ ':'')+p.initial;
      for(let j=0;j<round.goal;j++){
        const cell=row.insertCell(),s=list[j];
        cell.textContent=s?(s.fault?'失':s.hit?'○':'×'):'·';
        if(s && !final && s===f.history.at(-1))cell.className='new-mark';
        if(j%4===3)cell.classList.add('end-stand');
      }
      const stats=splitStats(list);
      row.insertCell().textContent=stats.hits+(list.length===round.goal&&stats.hits===round.goal?' 皆中':'');
      row.insertCell().textContent=list.length?Math.round(stats.hits*100/list.length)+'%':'—';
      if(tally)row.insertCell().textContent=list.reduce((n,s)=>n+s.points,0);
    });
    scroll.append(t);sheet.append(scroll);
    if(final) {
      const stats=splitStats(f.history), half=Math.ceil(f.shots/2);
      sheet.append(node('p','的中率 '+Math.round(100*f.hits/f.shots)+'%　各立 '+stats.stands.join('・')+'中　前半 '+f.history.slice(0,half).filter(s=>s.hit).length+'中　後半 '+f.history.slice(half).filter(s=>s.hit).length+'中','small-note'));
      const d=fold(sheet,'個人成績と矢所');
      f.team.members.forEach((p,i)=>{
        const list=f.history.filter(s=>s.lane===i),m=splitStats(list,round.goal);
        const c=node('canvas');c.width=c.height=200;
        const ctx=c.getContext('2d');ctx.translate(100,100);
        const radius=TARGETS[round.target].radius;
        const scale=92/Math.max(radius*1.31,...list.map(s=>s.distance??0));
        printTarget(ctx,round.target,radius*scale);
        for(const s of list)if(s.distance!=null){
          ctx.fillStyle=s.hit?'#127960':'#b73b2a';
          ctx.strokeStyle='#fffbee';ctx.lineWidth=1.5;
          ctx.beginPath();ctx.arc(s.x*scale,-s.y*scale,4.5,0,Math.PI*2);ctx.fill();ctx.stroke();
        }
        c.setAttribute('aria-label',p.initial+'の矢所　'+list.filter(s=>s.distance!=null).length+'本');
        const short=list.filter(s=>s.ground).length,faults=list.filter(s=>s.fault).length;
        const ends=round.goal===1?'':round.goal===2?'　初矢・留矢 '+m.parts[0]+'・'+m.parts[2]+'中':
          '　初矢・中間・留矢 '+m.parts.join('・')+'中';
        const caption=node('p',p.initial+'　最長 '+m.longest+'連中'+ends+
          (short?'　手前落ち '+short+'本':'')+(faults?'　失 '+faults+'本':'')+
          (m.kai!=null?'　平均会 '+m.kai.toFixed(2)+'秒':'')+(m.focus!=null?'　平均集中 '+Math.round(100*m.focus)+'%':'')+
          (m.centre?'　平均矢所（右・上） '+m.centre.map(v=>v.toFixed(1)).join(' / ')+' cm':''));
        const wrap=node('div',null,'scatter');wrap.append(c,caption);d.append(wrap);
      });
    }
  }
  parent.append(sheet);
}

export function compact(match) {
  const {round}=match;
  if(round.line)return round.name+'　'+round.fields.map(f=>f.history[0]?f.history[0].name+' '+distanceLabel(f.history[0].distance):f.turn?.person.initial).filter(Boolean).join(' ／ ');
  return round.fields.map((f,i)=>(i?'後 ':'前 ')+(f.turn?.person.initial||'')+' '+f.hits+'中/'+f.shots+'射'+
    (round.target==='enteki'?' '+f.points+'点':'')+(f.ended?' 済':Number.isFinite(f.remaining)?' '+Math.ceil(f.remaining)+'秒':'')).join('　');
}
