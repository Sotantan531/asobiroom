import {lesson} from './creatures.js';
import {expedition,log,checkpoint,commitAnswer,depth,resumable,missed} from './records.js';

const practice=m=>m==='units'||m==='review';
const label={survey:'調査航海',daily:'今日の航路',challenge:'挑戦状',units:'単位の練習',review:'復習航海'};
const rolling=m=>m==='daily'||m==='survey';

export function helm({api,info,questions,lookup,scenes,number,day,display,home,panel,explore,h,text,intro,button,page,$,warn}){
  let state=null,goal=null,zeros=0,result=null,changed=false,busy=false,showing=false;
  function clear(){state=null;goal=null;result=null;changed=false;showing=false;zeros=0;}
  const practiceMode=()=>state&&practice(state.mode);
  const score=()=>depth(state,lookup);
  const current=()=>lookup.get(state.ids[state.attempts.length]);
  const tag=()=>practiceMode()?'練習航海':(score()*100)+' 点';
  function lost(){
    if(log.problem)warn();
    else if(changed)warn('別のタブで進んだ航海を保護しています。この画面の続きは保存されません。');
  }
  function expired(){
    display('expired','保存した航海',{});
    panel.append(intro('航海の記録','別の画面で航海が更新されました。',text('最新の記録はそのまま残っています。')),
      button('menu','調査艇に戻る',home,'primary'));
  }
  async function start(mode,invitation,replace){
    if(busy)return;
    const draft=expedition(mode,questions,info.topics,day(),invitation?.seed,info.stats());
    if(!draft){
      display('empty','復習航海',{drills:true});
      panel.append(text('今は復習する問題がありません。'),button('menu','調査艇に戻る',home,'primary'));return;
    }
    if(rolling(mode)){
      const previous=log.read().pause;
      if(previous&&!replace){
        display('confirm','新しい航海',{});
        const saved=resumable(log.read(),lookup);
        panel.append(intro('前の航海　第'+(previous.attempts.length+1)+'問','新しく出発しますか？',
          text('出発すると中断中の航海が切り替わります。撮影図鑑と成績は残ります。')));
        if(saved)panel.append(button('resume','中断中の航海を続ける',()=>resume(saved),'primary'));
        panel.append(button('replace','新しい航海に切り替える',()=>start(mode,invitation,previous.uuid)),button('cancel','戻る',home));
        return;
      }
      busy=true;$('back').disabled=true;
      const ok=await checkpoint(draft,replace);
      busy=false;
      if(!ok&&!log.problem){expired();return;}
    }
    clear();goal=invitation??null;
    info.sound('sonar');
    state=draft;ask();
  }
  function resume(loaded){
    const saved=resumable(log.read(),lookup);
    if(!saved||saved.uuid!==loaded.uuid){expired();return;}
    clear();state=saved;ask();
  }
  function status(i,correct){
    const row=h('div','folio',h('b','','第'+(i+1)+'問 / '+state.ids.length),
      h('span','muted',label[state.mode]+(state.mode==='daily'?' '+state.started.slice(5).replace('-','/'):'')+'　'+correct+'問正解'));
    const steps=h('div','');
    steps.id='steps';steps.setAttribute('aria-hidden','true');
    for(let j=0;j<state.ids.length;j++){
      const cls=j>=state.attempts.length?(j===state.attempts.length?'now':''):
        state.attempts[j]===lookup.get(state.ids[j]).zeros?'yes':'no';
      steps.append(h('i',cls));
    }
    return h('div','intro',row,steps);
  }
  function digits(delta){
    if(busy||page()!=='play')return;
    const q=current();
    if(zeros+delta<0||zeros+delta>12)return;
    zeros+=delta;
    if(delta)info.sound(delta>0?'plus':'minus',zeros);
    const field=$('digits');
    const count=q.base.length+zeros;
    field.style.setProperty('--digit',(151/Math.max(1,count))+'cqi');
    field.replaceChildren(q.base,h('em','','0'.repeat(zeros)));
    $('added').textContent='追加した0　× '+zeros;
    $('minus').disabled=zeros===0;$('plus').disabled=zeros===12;
  }
  function screen(key){
    const z=practiceMode()?0:score();
    const last=state.attempts.length===state.ids.length;
    const go=last&&key==='judgment'?finish:home;
    display(key,label[state.mode],{zone:z,kind:'play',tag:tag(),go,
      returnText:last&&key==='judgment'?'結果へ':practiceMode()?'‹ 戻る':rolling(state.mode)?'‹ 中断':'‹ 終了',
      drills:practiceMode(),
      camera:practiceMode()?null:()=>explore.photo(z,()=>key==='judgment'?judgment():ask(true))});
    lost();
  }
  function ask(keep=false){
    if(!keep)zeros=state.mode==='units'?lesson[state.attempts.length][1]:0;
    const q=current();
    if(!q){finish();return;}
    showing=false;
    screen('play');
    const question=h('h2','',q.q);question.id='question';
    const field=h('div','');field.id='digits';
    const unit=h('b','',q.unit);unit.id='unit';
    const added=h('span','muted');added.id='added';
    const answer=h('div','',field,h('div','folio',added,unit));
    answer.id='answer';answer.setAttribute('aria-live','polite');
    const drive=h('div','',button('minus','−',()=>digits(-1)),button('plus','＋',()=>digits(1)),
      button('submit','GO',submit,'sun'));
    drive.id='drive';
    drive.children[0].setAttribute('aria-label','0を1つ外す');
    drive.children[1].setAttribute('aria-label','0を1つ足す');
    panel.append(status(state.attempts.length,score()),question,answer,drive,
      text(state.mode==='units'?'ガイドの間違えた例です。0を足すか引くかして直そう。':'＋と−で0を調整。GOで決定します。','muted'));
    if(practiceMode())panel.append(text('練習中の記録はランキング対象外です。','muted'));
    else if(goal)panel.append(text('挑戦状の目標　'+number(goal.score)+' 点','gold'));
    digits(0);
  }
  function details(){
    return {mode:'survey',score:score()*100,unit:'点',label:'調査航海',seed:state.seed,params:{edition:1}};
  }
  async function submit(){
    if(!state||busy||page()!=='play')return;
    const yes=current().zeros===zeros;
    busy=true;
    for(const id of ['submit','minus','plus','back','camera'])$(id).disabled=true;
    info.sound(yes?'correct':'wrong');
    state.attempts.push(zeros);
    const ok=await commitAnswer(state,lookup);
    if(!ok&&!log.problem)changed=true;
    if(!practiceMode()&&state.attempts.length===state.ids.length&&!changed){
      result=await api.finish({...details(),mode:state.mode,label:label[state.mode],id:state.uuid,won:score()===10,highlight:score()===10});
    }
    busy=false;
    if(!showing)judgment();
  }
  function judgment(){
    const i=state.attempts.length-1,q=lookup.get(state.ids[i]);
    const yes=state.attempts[i]===q.zeros;
    const last=i+1===state.ids.length;
    screen('judgment');
    const hint=text(info.digitHint(q,state.attempts[i]));hint.id='hint';
    const message=yes?(practiceMode()?'正解！':'正解！　'+scenes[score()].place+'に到着'):'惜しい！　正しい桁を確認';
    const answer=h('h2','',info.answerLabel(q));answer.id='solution';
    panel.append(status(i,score()),h('div','kicker',message),text(q.q,'muted'),answer,hint,
      text(q.note||q.explanation||'','muted'),
      button('advance',last?'結果を見る':'次の問題',()=>last?finish():ask(),'big primary'));
    if(!practiceMode()&&yes){
      panel.append(button('studyLife','この海域で撮影',()=>explore.photo(score(),judgment)));
    }
  }
  function finish(){
    if(!state||state.attempts.length!==state.ids.length)return;
    if(!showing)info.sound('end');
    showing=true;
    const n=score(),max=n===state.ids.length,z=practiceMode()?0:n;
    const total=n*100;
    display('finish',practiceMode()?'練習の結果':'航海の結果',{zone:z,tag:practiceMode()?'練習':scenes[z].place,returnText:'‹ 調査艇',
      drills:practiceMode(),camera:practiceMode()?null:()=>explore.photo(z,finish)});
    lost();
    const heading=practiceMode()?(max?'全問正解！':'練習を終えました'):max?'竜宮城に到着！':number(scenes[z].depth)+' m まで潜航';
    const tally=h('div','gold',n+' / '+state.ids.length+' 問正解');tally.id='recap';
    panel.append(intro(label[state.mode]+'　'+state.started,heading,tally));
    if(!practiceMode()){
      const record=result?.prev;
      const previous=record?'　前のベスト '+number(record.score)+' 点':'';
      const r=h('span','',number(total)+' 点'+previous);
      panel.append(h('div','folio',r,h('b','',result?.better&&record?'自己ベスト更新':'')));
      if(goal)panel.append(text(goal.score===total?'挑戦状と同点':total>goal.score?'目標を'+(total-goal.score)+'点超えました':'目標まであと'+(goal.score-total)+'点','gold'));
      if(result?.badges?.length)panel.append(text('獲得　'+result.badges.join(' ・ '),'muted'));
    }else panel.append(text('練習のため通常記録は変わりません。','muted'));
    panel.append(button('retry',state.mode==='survey'?'新たな10問に挑む':'もう一度',()=>{
      if(state.mode==='review'&&!missed(questions,info.stats()).length){home();return;}
      start(state.mode,goal);
    },'big primary'));
    if(!practiceMode())panel.append(h('div','twins',button('share','同じ問題を送る',()=>api.share(details())),
      button('photoEnd','この海域を撮影',()=>explore.photo(z,finish))));
    if(missed(questions,info.stats()).length)
      panel.append(button('review','苦手な問題を復習',()=>start('review')));
    panel.append(button('menu','調査艇に戻る',home));
  }
  function key(e){
    if(!state||busy)return false;
    if(page()==='play'){
      if(['+','=','0','ArrowRight','ArrowUp','Add'].includes(e.key)){digits(1);return true;}
      if(['-','Backspace','ArrowLeft','ArrowDown','Subtract'].includes(e.key)){digits(-1);return true;}
    }
    if(e.key!=='Enter'||e.target.matches('button,a'))return false;
    if(!['play','judgment'].includes(page()))return false;
    if(!e.repeat)$(page()==='play'?'submit':'advance').click();
    return true;
  }
  return {start,continue:resume,clear,key,active:()=>!!state&&!showing};
}
