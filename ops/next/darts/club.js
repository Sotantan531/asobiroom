const shared=window.AsobiNext;
const guideURL='/dev/platform/features/guides/darts/index.html';
const lesson=new Map([['#study-60',60],['#study-21',21],['#study-double',40]]).get(location.hash);
const url='/dev/refresh/next/darts/';
let sceneCleanup=null, generation=0;
function releaseScene() {
  generation++;
  sceneCleanup?.();
  sceneCleanup=null;
}
const rendererInfo=()=>({
  colors:BOARD_THEMES[boardTheme],nums,bands,boardSize,drawMesh,
  score:profile.best['club-count']??'03',
  line:profile.best['club-count']!==undefined?'COUNT-UP  /  BEST':'FLIGHT CLUB',
});
function mountScene(method,canvas,...args) {
  const id=++generation;
  import(url+'cinema.js').then(async mod=>{
    if(generation!==id || !canvas.isConnected) return;
    const cleanup=await mod[method](canvas,rendererInfo(),...args);
    if(generation!==id) cleanup();
    else sceneCleanup=cleanup;
  }).catch(()=>{
    if(generation!==id||!canvas.isConnected) return;
    canvas.hidden=true;
    if(canvas.id==='flightFilm') {
      for(const key of ['flightScrub','flightToggle','flightCamera','flightSpeed'])$(key).hidden=true;
    }
    const message=document.createElement('p');
    message.textContent='3D表示を読み込めませんでした。投球結果とボード操作はそのまま使えます。';
    canvas.after(message);
  });
}
function career() {
  const i=formTier();
  const text=i===null?'未測定 · クラブのカウントアップ完走で算出':levels[i][0]+' ／ Rt.'+levels[i][1];
  return '<details class="dart-details"><summary>クラブ記録　'+profile.visits+' 試合</summary><p>目安レーティング　'+text+
    '</p><p>直近12回までの8ラウンド平均をCPUの目安と比較。成績は個人カウントアップとCPU戦のみ。この端末に保存します。</p>'+
    report(profile,true)+'</details>';
}
function preferences() {
  const check=(id,name,value,hidden=false)=>'<label '+(hidden?'hidden':'')+'><input type="checkbox" id="'+id+'" '+
    (value?'checked':'')+'>'+name+'</label>';
  return '<details class="dart-details"><summary>操作・音声・物理モデル</summary><div class="dart-prefs">'+
    check('flightGrip','投げ手を表示',profile.grip)+check('flightLeft','左手で投げる',profile.hand==='left')+
    check('flightVoice','得点コール',profile.voice,!localVoice())+
    check('flightVibrate','振動',profile.vibrate,!navigator.vibrate||!navigator.maxTouchPoints||!motionOK())+
    '</div><p>クラブでは重力・空気抵抗・姿勢変化と、刺さった矢との接触で軌道が変わります。回転や重さはゲーム内での近似です。'+
    (localVoice()?'得点コールは端末内の日本語音声を使用します。':'日本語の端末内音声がない場合は画面の得点表示を使います。')+
    '</p></details>';
}
function settingsChanged() {
  profile.grip=$('flightGrip').checked;
  profile.hand=$('flightLeft').checked?'left':'right';
  profile.voice=$('flightVoice').checked;
  profile.vibrate=$('flightVibrate').checked;
  persist();
}
function menu(preselect) {
  if(linked())return openSeat();
  if(online?.started)return;
  const selected=preselect||rules.club||'club-count';
  const incoming=invite?.mode===selected?invite:null;
  const requested=selected==='club-out' ? (incoming?.params?.goal??rules.goal??lesson):60;
  const goal=Number.isInteger(requested) && requested>=2 && requested<=170?requested:60;
  const tier=formTier()??level;
  const controls=Object.entries(entries).filter(([,e])=>!e.teams||shared?.room);
  const choices=Object.fromEntries(controls.map(([k,v])=>[k,v.name]));
  show('<div class="lounge-window"><canvas id="lounge" width="1000" height="436" aria-label="フライトラインのダーツバー"></canvas>'+
    '<div class="club-ribbon"><span>03</span><h2>FLIGHT CLUB</h2><button id="flightBack">戻る</button></div></div>'+
    '<div class="dart-setup">'+selectField('flightMode','クラブ競技',choices,selected)+
    '<div class="dart-options">'+selectField('flightTier','CPUの難易度',
      Object.fromEntries(levels.map(([name,rt],i)=>[i,name+' ／ Rt.'+rt])),String(tier))+
      '<label>残り点<input type="number" inputmode="numeric" id="flightGoal" min="2" max="170" value="'+goal+'"></label>'+
      selectField('flightOut','上がり方',{double:'ダブルアウト',master:'マスターアウト',open:'オープンアウト'},incoming?.params?.out||(active()?rules.out:'double'))+
    '</div><div id="goalQuick">'+[60,21,32,80,121,170].map(n=>'<button data-remain="'+n+'">'+n+'</button>').join('')+
    '</div><p id="flightHint"></p><p id="flightChallenge" hidden></p>'+
    '<div class="buttons"><button id="flightRoom" hidden>通信対戦</button><button id="flightPlay" class="primary">ゲーム開始</button></div>'+
    (lesson?'<a class="flight-guide" href="'+guideURL+'">攻略ガイドに戻る</a>':'')+
    career()+preferences()+
    (saveOK?'':'<p role="alert">保存状態を確認できません。元の記録を保護し、今回の設定はこの画面内で使います。</p>')+
    '<p class="dart-legal">クラブの成績は通常ランキングと別に記録します。月間リーグは任意参加の自己申告制です。</p></div>','lounge');
  const canvas=$('lounge');
  mountScene('intro',canvas,!motionOK());
  const selectedId=()=>$('flightMode').value;
  function sync() {
    const id=selectedId(),event=entries[id],checkout=id==='club-out';
    const cpu01=event.cpu && event.entry!=='cr';
    $('flightTier').parentNode.hidden=!event.cpu;
    $('flightGoal').parentNode.hidden=$('goalQuick').hidden=!checkout;
    $('flightOut').parentNode.hidden=!(checkout||cpu01);
    $('flightPlay').hidden=!!event.teams;
    $('flightRoom').hidden=!(event.room && shared?.room);
    $('flightRoom').classList.toggle('primary',!!event.teams);
    $('flightRoom').textContent=shared?.roomInvite?.(id)?'招待を確認':event.teams?'4人のルームへ':'通信対戦';
    const n=+$('flightGoal').value;
    const out=$('flightOut').value;
    const check=checkout && routeFor(n,out);
    const invalid=checkout&&!check;
    $('flightPlay').disabled=invalid;
    $('flightHint').textContent=invalid?'2〜170点で、3投以内に上がれる点数を入力してください。':
      (event.hint||'7段階のCPUと対戦。ブル25 / 50、上がり方を選べます。')+
        (checkout?'　例 '+check:'');
    const showGoal=invite?.mode===id && (!checkout || n===invite.params.goal && out===invite.params.out);
    $('flightChallenge').hidden=!showGoal;
    $('flightChallenge').textContent=showGoal?'挑戦記録　'+invite.score+event.unit:'';
  }
  function prepare() {
    const id=selectedId();
    const data={id,tier:+$('flightTier').value,goal:+$('flightGoal').value,out:$('flightOut').value};
    if($('flightChallenge').hidden) invite=null;
    settingsChanged();
    if(canvas.dataset.engine) {
      const copy=$('dartVenue');
      copy.width=canvas.width;copy.height=canvas.height;
      copy.getContext('2d').drawImage(canvas,0,0);
      copy.hidden=false;
    }
    return data;
  }
  $('flightPlay').onclick=()=>start(prepare(),false);
  $('flightRoom').onclick=()=>{
    linkRoom(prepare());
  };
  for(const id of ['flightMode','flightOut','flightGoal']) $(id).oninput=sync;
  $('flightMode').onchange=sync;
  for(const element of document.querySelectorAll('.dart-prefs input')) element.onchange=settingsChanged;
  for(const b of $('goalQuick').children) b.onclick=()=>{$('flightGoal').value=b.dataset.remain;sync();};
  $('flightBack').onclick=()=>{
    settingsChanged();
    if(over && resultPage) resultPage(); else closeModal();
  };
  sync();
}
function routeFor(n,out) {
  if(!Number.isInteger(n)||n<2||n>170) return '';
  const live=rules;
  try {
    rules={...live,out,bull:'split'};
    return route(n,3).map(h=>h.key).join(' → ');
  } finally { rules=live; }
}
function start({id,tier,goal,out},remote) {
  const e=entries[id];
  if(linked()&&!remote)return openSeat();
  if(!e || (id==='club-out'&&!routeFor(goal,out))) return;
  unlockSound();
  rules={entry:e.entry,opponent:e.local?'local':e.cpu?'cpu':'solo',club:id,goal,
    bull:e.room?'fat':'split',bonus:[0,0],out:e.local?'double':out};
  if(e.cpu) level=tier;
  closeModal();
  reset();

  arcadeCue('start');
}
function showReplay() {
  if(!clip) return;
  show('<h2>フライトリプレイ</h2><canvas id="flightFilm" width="880" height="660"></canvas>'+
    '<input id="flightScrub" type="range" min="0" max="1000" value="0" aria-label="再生位置" disabled>'+
    '<div class="buttons"><button id="flightToggle" disabled>再生</button><button id="flightCamera" disabled>的の横から</button>'+
    '<select aria-label="再生速度" id="flightSpeed" disabled><option value=".08">×0.08</option><option value=".2">×0.2</option><option value="1">×1</option></select></div>'+
    '<p>'+clip.label+'　'+clip.path.speed.toFixed(1)+' m/s　着弾 '+clip.path.angle.toFixed(1)+'°</p>'+
    '<div class="buttons"><button id="movieBack">結果に戻る</button><button class="primary" id="movieSave" hidden disabled>縦動画を保存</button></div>',
    'dartReplay');
  $('movieBack').onclick=resultPage;
  mountScene('replay',$('flightFilm'),clip,{
    back:$('movieBack'),toggle:$('flightToggle'),camera:$('flightCamera'),speed:$('flightSpeed'),slider:$('flightScrub'),save:$('movieSave'),
  });
}
function actions() {
  const host=$('rankStatus');
  if(!host)return;
  const div=document.createElement('div');
  div.id='dartExtras';
  host.before(div);
  const button=(name,fn)=>{
    const b=document.createElement('button');
    b.textContent=name;b.onclick=fn;div.append(b);
  };
  if(summary) {
    if(summary.text) {
      const p=document.createElement('p');p.textContent=summary.text;div.append(p);
    }
    if(clip) button('3Dリプレイ',showReplay);
    const data=summary.payload;
    if(summary.challenge && shared?.share) button('挑戦状を送る',()=>shared.share(data));
    if(config().room && shared?.league)
      button('月間リーグ',()=>shared.league({...data,limit:config().limit}));
    if(!linked())button('クラブ競技',()=>menu());
    if(lesson && rules.club==='club-out')button('攻略ガイドに戻る',()=>location.assign(guideURL));
  } else button('3Dクラブ',()=>menu());
  const details=document.createElement('details');
  details.className='dart-details';
  details.innerHTML='<summary>命中分布・アベレージ</summary><div id="dartStatistics"></div>';
  div.after(details);
  redrawStats(0);
}
function redrawStats(shooter) {
  const host=$('dartStatistics');
  if(host) host.innerHTML=stats(shooter);
}
function logPanel() {
  if(online?.active||!impacts.length) return '';
  return '<details class="dart-details"><summary>命中分布・アベレージ</summary>'+
    stats(0)+(solo()?'':'<h3>'+labelFor(1)+'</h3>'+stats(1))+'</details>';
}
function initialize() {
  $('clubButton').onclick=()=>menu();
  if(lesson){menu('club-out');return;}
  if(!shared)return;
  for(const [mode,event] of Object.entries(entries)) {
    if(event.room && shared.roomInvite?.(mode)) {menu(mode);return;}
    if(!event.limit||event.teams) continue;
    const data=shared.challenge?.(mode);
    if(!data||data.seed!==1||data.better!=='high'||!validCount(data.score,event.limit))continue;
    if(mode!=='club-out' && Object.keys(data.params||{}).length)continue;
    if(mode==='club-out' && (!['open','double','master'].includes(data.params?.out) ||
        !routeFor(data.params.goal,data.params.out)))continue;
    invite=data;
    menu(mode);
    return;
  }
}
return {initialize,active,limit,route,beginLegData,menu,linked,openSeat,takeTurn,shootClock,before,observe,
  quietCaller,refresh,outcome:()=>summary,conclude,actions,redrawStats,releaseScene,logPanel,
  weight,aerodynamic,keepFlight,mesh:()=>fixed()?arcadeMesh:playerMesh,
  presentGrip,followThrough,coach,pan,locate};
