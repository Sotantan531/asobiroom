import {labels,partyMode} from './match.js';
import {add,btn,format} from './menu.js';

const fixed={tf:['○ 正しい','× 間違い'],same:['同じ','違う'],meaning:['意味が近い','反対の意味']};
export function text(q,pos){
  return q.words?q.words[pos]:q.format==='ab'?[q.a,q.b][pos]:fixed[q.format][pos];
}
export function reason(q){
  if(q.words)return q.why;
  if(q.format==='same'&&q.lang==='en-US')return [q.a+' /'+q.readA+'/',q.b+' /'+q.readB+'/',q.key===0?'代表的な米語の発音は同じです。':'代表的な米語の発音は異なります。'].join('　');
  return q.note;
}
function breakdown(host,questions,m){
  const rows=add(host,'details');
  add(rows,'summary','問題と解説を振り返る');
  const builder=()=>{
    if(!rows.open)return;
    rows.removeEventListener('toggle',builder);
    const used=new Set();
    for(const step of m.steps){
      if(used.has(step.round))continue;
      used.add(step.round);
      const {id,key,positions}=m.deck[step.round],q=questions[id];
      const line=add(rows,'div','','review');
      const all=m.steps.filter(s=>step.round===s.round);
      const successful=all.every(s=>s.correct)&&(!q.words||all.at(-1).cleared);
      add(line,'b',(successful?'正解　':'要復習　')+q.q);
      if(q.format==='same'||q.format==='meaning')add(line,'p',q.a+' ／ '+q.b);
      add(line,'p',(m.rush?'正解　':'外れ　')+text(q,positions[key]));
      const last=all.at(-1);
      if(!last.correct)add(line,'p',last.slot<0?'時間切れ':'選んだ答え　'+text(q,positions[last.slot]));
      add(line,'p',reason(q));
      if(q.words){
        const details=add(line,'details');
        add(details,'summary','11個すべての解説');
        q.words.forEach((word,i)=>add(details,'p',word+'　'+q.notes[i]));
      }
    }
  };
  rows.addEventListener('toggle',builder);
}
export function results(state,deps){
  const {api,root,questions,start,home,weak,online}=deps;
  const {m,invitation,day,options,remote}=state;
  const kind=m.kind,solo=m.single&&!partyMode(kind),practice=['practice','again'].includes(kind);
  const data={mode:kind,label:labels[kind],score:m.score,unit:'点',seed:m.seed,params:{edition:1},won:m.winner,highlight:m.peak>=10};
  root.replaceChildren();
  const heading=add(root,'h2',invitation?(m.score>invitation.score?'挑戦成功！':m.score===invitation.score?'同点！':'挑戦の結果'):
    !m.single?'対戦結果':m.winner?'目標達成！':practice?'練習の結果':labels[kind]+'の結果');
  heading.tabIndex=-1;
  if(m.single){
    const summary=add(root,'div');
    add(summary,'p',format(m.score)+' 点','points');
    add(summary,'p',[m.rush?m.correct+'問正解':m.cleared+'問制覇',m.peak+'連続正解',m.steps.filter(s=>s.fever).length+'回フィーバー'].join('　'));
    if(invitation)add(summary,'p','挑戦状の記録　'+format(invitation.score)+'点','muted');
    if(!practice&&!remote){
      const prior=api.book()?.best?.[kind];
      add(summary,'p',!prior?'今回が最初の記録です。':m.score>prior.score?'自己ベストを '+format(m.score-prior.score)+'点 更新！':
        '自己ベスト '+format(prior.score)+'点'+(prior.score>m.score?'　あと'+format(prior.score-m.score+1)+'点で更新':'と同点！'),'muted');
    }
  }else for(const p of m.ranks){
    const line=add(root,'div','','line');
    add(line,'b',p.rank+'位　'+(p.index+1)+'P'+(p.out?'　脱落':''));
    add(line,'span',p.correct+'正解');
    add(line,'strong',format(p.score)+'点');
  }
  const actions=add(root,'div','','row');
  if(remote){
    add(root,'p','部屋から順位を確認し、再戦できます。');
    api.post(m.score,kind==='duel'?m.steps.map(s=>s.slot):undefined);
  }else{
    if(kind==='again'){
      if(weak().length)btn(actions,'続けて復習',()=>{const ids=weak();if(ids.length)start(kind,{ids});else home('study');},'primary');
    }else btn(actions,'もう一度',()=>start(invitation?'challenge':kind,options),'primary');
  }
  btn(actions,remote?'退室する':'メニュー',()=>online()?api.closeRoom():home());
  if(solo&&!practice){
    const row=add(root,'div','','row');
    btn(row,'同じ問題で挑戦状',()=>api.share(data));
    if(!invitation&&kind==='monthly'&&api.jst(Date.now()).slice(0,7)===day.slice(0,7)){
      btn(row,'月間リーグ',()=>api.league({...data,proof:m.steps.map(s=>s.slot)}));
    }
  }
  if(solo&&kind!=='again'&&weak().length)btn(root,'間違えた問題を復習',()=>home('study'));
  if(!practice&&m.single){
    const note=add(root,'p','','muted');
    if(remote)data.id=kind+'-'+m.seed+'-'+remote.turn+'-'+remote.index;
    api.finish(invitation?{...data,mode:'challenge',label:labels.challenge}:data).then(result=>{
      if(result?.badges?.length)note.textContent='新しい記章　'+result.badges.join('・');
      else if(!result&&!remote)note.textContent='端末の記録を保存できませんでした。';
      else note.remove();
    });
  }
  breakdown(root,questions,m);
  heading.focus({preventScroll:true});
}
