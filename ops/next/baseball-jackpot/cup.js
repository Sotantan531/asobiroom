import {$,el,row,button,style,note,option,section,tags} from './widgets.js';
import {teams,alumnus} from './clubs.js';
import {act,begin,handle,invite,restore} from './season.js';
import {archive} from './archive.js';
import {lineupPage} from './lineup.js';
import {matchPage} from './match.js';
import {rewards,cameras} from './review.js';
import {medals} from './medals.js';
import {lesson} from './lessons.js';
import {view} from './view.js';

const prefs='asobiroom.dev.baseball-jackpot.options.v1';
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%2147483647+1;
function options(){
  const data={v:1,quality:0,cam:0,fast:0,manual:false,calm:matchMedia('(prefers-reduced-motion: reduce)').matches};
  const valid=d=>d?.v===1&&Object.keys(data).length===Object.keys(d).length&&
    [d.quality,d.cam,d.fast].every((n,i)=>Number.isInteger(n)&&n>=0&&n<=[4,3,2][i])&&
    typeof d.manual==='boolean'&&typeof d.calm==='boolean';
  let raw,locked=false;
  try{
    raw=localStorage.getItem(prefs);
    if(raw!==null){
      const old=JSON.parse(raw);
      if(valid(old))Object.assign(data,old);else locked=true;
    }
  }catch{locked=true;}
  return {settings:data,save(){
    if(locked)return false;
    try{
      if(localStorage.getItem(prefs)!==raw)return false;
      const next=JSON.stringify(data);
      localStorage.setItem(prefs,next);raw=next;return true;
    }catch{return false;}
  }};
}
export function cup(api,link,title){
  const {audio,clock,room,past}=api;
  const challenge=invite(link);
  const store=archive(),prefs=options(),settings=prefs.settings;
  const dlg=$('diamondRoom'),panel=$('waveContent'),footBox=$('waveFoot'),hud=$('waveScore'),tip=$('waveNotice');
  const stage=$('waveView'),banner=$('waveCaption'),meterNode=$('waveTiming');
  const table=$('waveShell'),gear=$('waveSetup');
  let s=null,viewer=null,tick=0,started=0,flashId=0,lastHUD='';
  const now=()=>clock.performance.now();
  const audioText=()=>{$('waveAudio').textContent=room?.levels.muted?'消音中':'音あり';};
  function notice(text,permanent=false){
    clearTimeout(flashId);
    tip.textContent=text||'';tip.hidden=!text;
    if(!permanent)flashId=setTimeout(()=>{tip.hidden=true;},4100);
  }
  function saveSettings(){
    if(!prefs.save())notice('端末の設定は残し、このタブだけに適用しました。');
  }
  function stop(){
    if(tick)clock.cancelAnimationFrame(tick);
    tick=0;
  }
  let swingClock=()=>0;
  function animate(duration,paint,finish,precision=false){
    stop();started=now();
    let painted=-100,previous=started,progress=0;
    // Do not let a dropped WebGL frame skip the entire timing band. The
    // swing and the marker use the same paused, frame-limited clock.
    swingClock=()=>progress+Math.min(16,Math.max(0,now()-previous));
    const frame=()=>{
      if(!dlg.open)return;
      const at=now(),step=at-previous;
      previous=at;
      progress=precision?progress+Math.min(step,31):at-started;
      if(progress>=duration){tick=0;paint(1);finish();return;}
      if(precision||progress-painted>=1000/[60,30,60,60,120][settings.quality]-1){
        painted=progress;paint(Math.min(1,progress/duration),step);
      }
      tick=clock.requestAnimationFrame(frame);
    };
    frame();
  }
  function meter(q){
    meterNode.hidden=q===null;
    if(q!==null){
      const progress=Math.max(0,Math.min(100,50+(q-1)*187));
      meterNode.style.setProperty('--bat',progress+'%');
    }
  }
  function screen(mode,lead,label,description){
    stop();meter(null);
    table.dataset.screen=mode;
    $('waveLead').textContent=lead;$('waveTitle').textContent=label;$('waveIntro').textContent=description;
    $('waveTopic').textContent=s?'第'+(s.round+1)+'試合':'球団モード';
    $('waveClose').textContent=s&&s.stage!=='podium'?'中断':'閉じる';
    notice(store.warning,true);
    panel.replaceChildren();footBox.replaceChildren();$('waveScroll').scrollTop=0;
    $('waveTitle').focus({preventScroll:true});
    return panel;
  }
  function foot(label,id,fn,primary=false){
    return button(footBox,label,id,fn,primary?'wvPrimary':'');
  }
  function show(data,caption,bug='',live=false){
    const stamp=data.inning?[data.ids,data.half,data.score,data.inning,data.bases].join('/'):'';
    if(stamp!==lastHUD){
      hud.replaceChildren();hud.hidden=!stamp;
      if(stamp){
        const tally=el(hud,'div');
        for(const i of [0,1]){
          const item=el(tally,'div');
          el(item,'span',teams[data.ids[i]][1]);el(item,'b',data.score[i]);
          item.style.setProperty('--club',teams[data.ids[i]][3]);
        }
        const base=el(hud,'span','','wvDiamond');
        const on=[];
        for(let i=0;i<3;i++){
          const marker=el(base,'i');
          if(data.bases?.[i]){marker.className='on';on.push(i+1);}
        }
        base.setAttribute('aria-label',on.length?on.join('、')+'塁に走者':'走者なし');
        el(hud,'small',data.inning);
      }
      lastHUD=stamp;
    }
    if(banner.textContent!==caption)banner.textContent=caption;
    const tag=$('waveBug');
    if(tag.textContent!==bug)tag.textContent=bug;
    viewer.render(data,live);
  }
  function cheer(){
    audio.chord('fever',.08);
    audio.tone(600,.113,.071,.031,'noise',1470);
    audio.tone(1180,.23,.047,.044,'triangle',1843);
  }
  function put(action){
    const result=act(s,action);
    if(!result){notice('この場面では選べません。');return false;}
    if(!store.save(s)){
      home();
      notice('別のタブの記録を保護しました。最新の大会から再開できます。');
      return false;
    }
    if(s.stage==='podium')window.AsobiNext?.finish(handle(s));
    return result;
  }
  function navigate(){
    if(s.stage==='camp'){audio.scene('play',!!s.hot);lineupPage(ui,s);}
    else if(s.stage==='play'){audio.scene('duel',s.live.half>=4);matchPage(ui,s);}
    else{
      audio.scene('ending');
      if(s.stage==='podium'&&s.ladder[0]===0)cheer();
      ui.conclusion(s,home);
    }
  }
  function rules(back){
    const box=screen('rules','遊び方','青波カップ','8球団が順位を競います。上位を目指して、毎試合2回の練習とメンバー編成から始めよう。');
    show({kind:'play',cam:1,ids:[0,1]},'青波球場の全景','遊び方');
    const chapters=[
      ['練習とオーダー','元の6リールを使います。FEVERは5文字が各45%で揃ったら発動、継続75%。全リールが10以上になるフリーズは0.5%。練習メニューで指定の2能力が伸びやすく、前戦勝利でミートとパワーも強化。'],
      ['一球野球','青波は先攻。1打席につき1球、3アウトまたは6打席で交代。3回同点なら1死二塁から延長1回。まだ同点なら1球ずつの飛距離決戦です。0.1 m単位で同じなら打撃のずれの小ささ、安打数、先攻の順に比較。'],
      ['攻撃','ミート、強振、流し打ちを使い分けます。直球には強振、スライダーには流し打ち、フォークにはミートが有利。打球と守備の追いつく時間で進塁が決まります。長い飛球なら犠牲フライ、速い内野送球なら併殺も。'],
      ['手動打撃','自動打撃のボタンを切り替え、作戦を決めた後に金色の帯で反応。遅れや早さで方向と飛距離が変わります。打撃を自動に戻せばタイミングは能力と配球から計算。'],
      ['守備','投手の球種を選びます。同じ作戦を繰り返すと相手が読みやすくなります。肩力と守備力、投手の得意球も有効。疲労は投球ごとに4増え、試合間に21回復。交代で降板した投手は次戦から復帰できます。'],
      ['試合の記録','試合の打席を個別に再生し、カメラ・速度・位置を選べます。大会の点数は順位点に得点・安打・本塁打を加えます。攻撃や守備を任せた場合も大会の打席として記録。リプレイでは何度見ても増えません。'],
      ['操作','1〜3で作戦、Spaceで打つ、Escで中断。球場は試合ごとに昼、夕、夜に変わります。選手生活とは別にこのブラウザに自動保存し、直近8大会を残します。']
    ];
    for(const [label,text] of chapters){
      const item=section(box);el(item,'h3',label);note(item,text);
    }
    foot('戻る','waveBack',back,true);
  }
  function records(){
    const box=screen('archive','大会記録','青波カップの歴史','このブラウザの直近8大会を再生できます。');
    show({kind:'poster',light:2,ids:[0,1]},'青波フローツ','記録室');
    el(box,'h3','大会メダル　'+Object.keys(store.data.medals).length+' / '+medals.length);
    for(const [id,label,task] of medals){
      const at=store.data.medals[id];
      const item=section(box);
      el(item,'b',label+'　'+(at?new Date(at).toLocaleDateString('ja-JP'):'未獲得'));
      note(item,task);
    }
    el(box,'h3','最近の大会');
    for(const [i,data] of store.data.archive.entries()){
      const game=button(box,'','waveHistory'+i,()=>{
        try{ui.podium(restore(data.game),records);}
        catch{notice('記録を開けませんでした。元の記録は保持します。');}
      },'wvChoice');
      el(game,'b',new Date(data.date).toLocaleDateString('ja-JP')+'　'+data.rank+'位');
      el(game,'small',data.points+' pt');
    }
    foot('大会受付へ','waveBack',home,true);
  }
  function home(){
    s=null;store.read();
    const current=store.data.active,mentor=alumnus(past()),target=current?null:challenge;
    const box=screen('welcome','球団モード　/　全3試合',current?'大会を再開':target?'挑戦状が届きました':'8球団の頂点へ',
      current?'最後に記録した場面から再開します。':target?'同じ球場、練習メニュー、対戦表で '+target.score+' pt に挑戦。':'12人の選手を育てて打線を組もう。打撃と配球を選び、3イニングの一球野球に挑む。');
    show({kind:'poster',ids:[0,1]},'青波フローツ　・　青波球場','3 INNINGS');
    audio.scene('intro');
    if(store.data.best)tags(box,[['大会参加',store.data.played],['最高記録',store.data.best.points+' pt']]);
    else tags(box,[['球団',8],['選手',12],['対戦',3]]);
    let alum=null;
    if(current)note(box,'中断中の大会を終えると次の大会に参加できます。');
    else if(target?.alum)note(box,'相手と同じ能力の先輩選手が参加します。');
    else if(!target&&mentor){
      const pick=button(box,'引退した選手を控え野手に招待','waveInvite',()=>{
        alum=alum?null:mentor;
        style(pick,!!alum);pick.textContent=alum?'先輩が参加　・　取り消す':'引退した選手を控え野手に招待';
      });
      style(pick,false);
      note(box,'前回の選手生活の6能力を換算し、星乃に代わり背番号24で参加。');
    }
    const more=row(box);
    button(more,'打撃練習','waveLesson',()=>lesson(ui,home));
    button(more,'大会記録とメダル','waveArchive',records);
    note(box,'通常の選手生活と別に自動保存。ゲーム内の成長と記録のみです。');
    foot('遊び方','waveRules',()=>rules(home));
    foot(current?'つづきから':target?'同じ大会に挑戦':'監督になる','waveStart',()=>{
      store.read();
      s=store.data.active?restore(store.data.active):begin(target?.seed||seed(),target?.alum||alum);
      if(!store.data.active&&!store.save(s)){home();notice('最新の大会を確認してください。');return;}
      window.AsobiNext?.activity?.('start');
      audio.chord('rank');navigate();
    },true);
  }
  function setup(){
    if(gear.open)return;
    const options=$('waveControls');options.replaceChildren();
    const controls=[
      ['quality','画質',['自動','省電力','標準','高画質','最高画質']],
      ['fast','球場の演出',['標準','高速','すぐ結果へ']],
      ['cam','試合カメラ',cameras],
      ['calm','動き',['通常','控えめ']]
    ];
    for(const [key,name,items] of controls)option(options,name,items,Number(settings[key]),index=>{
      settings[key]=key==='calm'?!!index:index;
      table.classList.toggle('wvCalm',settings.calm);
      saveSettings();
      viewer.redraw();
    },'waveSetting'+key);
    note(options,'打席中の設定は次の打席から反映されます。');
    room?.pause();gear.showModal();
  }
  function release(){
    stop();clearTimeout(flashId);viewer?.dispose();viewer=null;
    meter(null);audio.silence();audio.scene('intro');
    s=null;
  }
  function close(){
    gear.close();dlg.close();release();title();
  }
  function open(){
    if(dlg.open)return;
    dlg.showModal();
    table.classList.toggle('wvCalm',settings.calm);
    viewer=view(stage,settings);
    audioText();home();
  }
  const ui={screen,foot,show,put,notice,rules,settings,audio,navigate,saveSettings,animate,stop,meter,cheer,challenge,
    elapsed:()=>swingClock(),headline:t=>{$('waveTitle').textContent=t;},copy:(...args)=>viewer.copy(...args)};
  Object.assign(ui,rewards(ui));
  $('waveGear').onclick=setup;
  $('waveResume').onclick=()=>gear.close();
  $('waveClose').onclick=close;
  $('waveAudio').hidden=!room?.setVolume;
  $('waveAudio').onclick=()=>{room.setVolume('muted',!room.levels.muted);audioText();};
  gear.addEventListener('close',()=>{if(!document.hidden)room?.resume();});
  dlg.addEventListener('cancel',event=>{event.preventDefault();close();});
  dlg.addEventListener('keydown',event=>{
    if(gear.open||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
    if(event.target.closest('input,select'))return;
    const q=table.dataset.screen;
    if(event.code==='Space'&&q==='timing'){event.preventDefault();$('waveSwing')?.click();}
    if(/^[123]$/.test(event.key)&&q==='play'){event.preventDefault();$('waveCall'+(Number(event.key)-1))?.click();}
  });
  return {open,release,playing:()=>s&&s.stage!=='podium',warning:()=>store.warning};
}
