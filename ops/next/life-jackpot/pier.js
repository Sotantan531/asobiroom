import {fresh,changes,amount,marks,districts,names,snapshot,current,credit} from './chronicle.js';
import {paths} from './finale.js';

const $=id=>document.getElementById(id);
const el=(root,tag,label='',cls='')=>{
  const item=document.createElement(tag);
  if(label)item.textContent=label;
  if(cls)item.className=cls;
  root.append(item);
  return item;
};
function button(root,text,id,fn,cls=''){
  const b=el(root,'button',text,cls);
  if(id)b.id=id;
  b.onclick=fn;
  return b;
}
const sky=['sun','sunset','night'];
const weather=['昼へ','夕方へ','夜へ'];
const date=at=>new Date(at).toLocaleDateString('ja-JP',{month:'numeric',day:'numeric'});
const yen=n=>n.toLocaleString('ja-JP')+'万円';
const glow=arr=>arr.map((v,i)=>v?marks[i]+amount(v):'').filter(Boolean).join('　');
const details=[
  c=>(names[c.estate]||'故郷の家')+(c.cat?'。港の猫が窓辺でうたた寝。':'。坂の上から港が見える。'),
  c=>(c.studio||'波止場の店')+(c.income?'。物件の収入は年'+c.income+'万円。':'。赤い屋根が目印。'),
  c=>c.light[2]>=4?'灯台に光が戻った。夕方や夜の景色も見てみよう。':'街の灯りが4つで灯台が点灯。'
];

export function pier({clock,settings,audio,save,saveSettings,store,scene,chosen,start,resume}){
  const dlg=$('harbor'),answers=$('portActions'),foot=$('portFoot'),heading=$('portHeading');
  const lights=$('portLights'),sceneEl=$('portScene'),tip=$('portTip'),slot=$('portSlot');
  sceneEl.style.setProperty('--port-stars',Array.from({length:56},(_,i)=>
    'radial-gradient(circle at '+(Math.abs(Math.sin(i*139.73))*100).toFixed(2)+'% '+
    (Math.abs(Math.cos(i*26.87))*83).toFixed(2)+'%,#fff6ccad '+(i%3*.41+.25)+'px,transparent 1.64px)').join(','));
  let map=null,loading=null,world=null,exit=null;
  let token=0,hour=0,selected=null,mode='',tipEnd=0,url=null,stage=null;
  const info=text=>{tip.textContent=text;tip.hidden=!text;};
  function caption(text){
    clearTimeout(tipEnd);info(text);
    tipEnd=setTimeout(()=>info(''),3850);
  }
  function explain(i){if(world)caption(districts[i]+'　'+details[i](world));}
  function muteLabel(){$('portMute').textContent=settings.mute?'消音中':'音あり';}
  function release(){
    clearTimeout(tipEnd);
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  function close(){
    token++;release();map?.hide();dlg.close();
    world=stage=exit=null;
  }
  function dismiss(){
    const landing=exit;
    close();
    landing?.();
  }
  function layout(label,topic,text,tag){
    token++;release();selected=null;
    $('portClose').textContent=mode==='pick'?'あとで':'閉じる';
    $('portAge').textContent=label;
    $('portLead').textContent=tag;
    heading.textContent=topic;
    $('portStory').textContent=text;
    answers.replaceChildren();foot.replaceChildren();info('');
    $('portScroll').scrollTop=0;
    if(!dlg.open)dlg.showModal();
    heading.focus({preventScroll:true});
    muteLabel();
  }
  function onward(text,fn){
    const b=button(foot,text,'portNext',fn,'portPrimary');
    return b;
  }
  function trail(c,preview=false){
    const guide=el(answers,'div','','portTrail');
    el(guide,'strong',preview?'街の完成例　・　場所を選んでみよう':'灯りを集めて街を育てる');
    const targets=[
      [[4,'広場の前に店が建つ'],[6,'庭先に花が咲く'],[12,'家族の坂がにぎわう']],
      [[4,'工房の隣が開店'],[7,'工房に2階ができる'],[12,'駅前に店が増築']],
      [[4,'灯台に明かりが戻る'],[8,'時計台が建つ'],[9,'観覧車が回る']]
    ];
    for(const [i,levels] of targets.entries()){
      const target=levels.find(([n])=>n>c.light[i]);
      const b=button(guide,'','',()=>{if(map)map.spot(i);else explain(i);});
      el(b,'b',marks[i].slice(0,1));
      el(b,'span',preview?districts[i]:target?.[1]||districts[i]+' 完成');
      el(b,'small',preview?levels[0][1]:target?'あと'+(target[0]-c.light[i]):'達成');
    }
  }
  function weatherLabel(){
    sceneEl.dataset.time=sky[hour];
    $('portHour').textContent=weather[(hour+1)%3];
  }
  async function display(c,phase='sun',ceremony=false,keepCamera=false){
    world=c;
    const request=token;
    hour=Math.max(0,sky.indexOf(phase));
    weatherLabel();
    for(const [i,name] of marks.entries()){
      const item=lights.children[i];
      item.querySelector('b').textContent=c.light[i];
      item.setAttribute('aria-label',name+c.light[i]+'。'+districts[i]+'を見る');
      item.querySelector('i').style.setProperty('--level',Math.min(c.light[i],14)/14);
    }
    try{
      loading??=import('./viewer.js');
      const {viewer}=await loading;
      if(request!==token||!dlg.open)return;
      map??=viewer(slot,clock,settings,explain);
      if(!keepCamera)map.reset();
      $('portViewButtons').hidden=false;
      map.open(c,sky[hour],ceremony);
      const snapshot=$('portPhoto');
      if(snapshot)snapshot.disabled=false;
    }catch{
      loading=null;
      if(request!==token||!dlg.open)return;
      map?.dispose();map=null;
      $('portViewButtons').hidden=true;
      slot.replaceChildren();
      const guide=el(slot,'div','','portFallback');
      for(const [i,name] of districts.entries())el(guide,'p',name+'　'+details[i](c));
    }
  }
  function intro(challenge){
    mode='index';exit=null;stage=null;
    const data=store.data;
    const run=data.run;
    const accepted=run?null:challenge;
    layout('35年の物語',run?'灯台通りに戻る':'海辺で暮らす、もう一つの人生',
      'いつもの20回転に、街の未来を変える12の選択。絆・仕事・街の灯りを集めて、35歳の点灯式へ。',
      '特別編　 /　 結末 '+Object.keys(data.seen).length+' / '+paths.length);
    if(store.warning)el(answers,'p',store.warning,'portNotice');
    if(run){
      el(answers,'h3',(current(run)||0)+'歳　'+(run.job||run.dream||'はじまりの朝'));
      el(answers,'p','第'+run.history.length+'章まで進行。選んだ道は'+run.coast.log.length+'件。');
    }else if(accepted){
      el(answers,'h3','招待された人生に挑戦');
      el(answers,'p','目標は'+accepted.score+' pt。同じ出発条件でも、進路と街での決断で未来が変わります。');
    }else{
      el(answers,'p','5歳で埋めるタイムカプセル、職場体験、家の購入。選んだことが何年も先の場面に戻ってきます。');
    }
    const shown=run?.coast||data.album[0]?.coast||{...fresh(),preview:true};
    trail(shown,shown.preview);
    el(answers,'p','通常編の進行や人生図鑑はそのまま。灯台通り編はこのブラウザに別に保存します。','portSmall');
    button(foot,'街の図鑑','portAlbum',()=>album(()=>intro(challenge)));
    onward(run?'つづきから':accepted?'同じ条件で始める':'港の人生をはじめる',()=>{
      close();
      if(run)resume(run);
      else start(accepted?.seed);
    });
    display(shown,run?'sunset':'sun',!run);
    audio.harbor('wake');
  }
  function offer(s,callbacks){
    const event=scene(s);
    if(!event)return;
    stage=callbacks;
    mode='pick';exit=callbacks.stay;
    layout(event.age+'歳',event.title,event.lead,
      '選択 '+(event.number+1)+' / 12　　資産 '+yen(s.stats.資産));
    const notice=credit(s);
    if(notice)el(answers,'p',notice,'portSmall');
    const decide=onward('行き先を選ぶ',()=>{
      if(!selected)return;
      const state=chosen(s,selected);
      if(!state)return;
      if(!save(state)){close();return;}
      receipt(state);
    });
    decide.disabled=true;
    const items=event.rows.map((item,i)=>{
      const option=button(answers,'','',()=>{
        if(option.disabled)return;
        selected=item.id;
        for(const b of items)b.setAttribute('aria-pressed',String(option===b));
        decide.disabled=false;decide.textContent='この道に決める';
        option.scrollIntoView({block:'nearest'});
        audio.harbor('glass');
      },'portOption');
      option.disabled=!!item.disabled;
      option.dataset.pick=item.id;
      option.setAttribute('aria-pressed','false');
      const row=el(option,'div','','portLabel');
      el(row,'span',String(i+1),'portNo');
      el(row,'b',item.label);
      el(row,'small',glow(item.light));
      const gain=changes(item.diff).join('　');
      if(gain||item.disabled)el(option,'div',item.disabled?gain+'　・　'+item.disabled:gain,'portGain');
      el(option,'span',item.note,'portNote');
      return option;
    });
    display(s.coast,event.day);
  }
  function receipt(s){
    const last=s.coast.log.at(-1);
    mode='receipt';exit=stage.next;
    layout(last.age+'歳',last.title,last.note,'灯台通り　 /　 '+s.coast.log.length+'件目の思い出');
    el(answers,'h3',glow(last.light));
    el(answers,'p',changes(last.edit).join('　')||'すでに上限の能力はそのままです。');
    if(last.income)el(answers,'p',names[last.estate]+'　年'+yen(last.income)+'の物件収入');
    if(last.age!==34)trail(s.coast);
    el(answers,'p',last.age===34?'町の明かりが夜空を照らした。35歳の自分に会いに行こう。':
      '下の数字を押すと、その場所を近くで見られます。ドラッグで街を回転できます。','portSmall');
    display(s.coast,last.age===34?'night':last.day,last.age===34);
    audio.harbor(last.age===34?'sky':'stamp');
    onward(last.age===34?'35歳の結末へ':'次の章へ',dismiss);
  }
  function album(previous){
    mode='album';exit=null;
    const data=store.data;
    layout('街の図鑑','灯台通りの結末',data.count?'最近の12回まで、歩んだ街を振り返れます。':'灯台通り編を完走すると、選んだ道と完成した街が残ります。',
      '出会った結末 '+Object.keys(data.seen).length+' / '+paths.length);
    for(const row of data.album){
      button(answers,date(row.at)+'　'+row.ending.title+'　'+row.score+' pt','',()=>remember(row,()=>album(previous)),'portMemory');
    }
    for(const [id,title,hint] of paths){
      const when=data.seen[id];
      const d=el(answers,'details','','portPath');
      el(d,'summary',when?title+'　'+date(when)+' 獲得':'未発見　・　手がかりを見る');
      el(d,'p',hint);
    }
    onward('戻る',previous);
    display(data.album[0]?.coast||data.run?.coast||fresh(),'sunset',!!data.count);
  }
  function remember(row,previous){
    mode='card';exit=null;
    const c=row.coast;
    let index=c.log.length;
    layout('35歳',row.ending.title,row.ending.text,row.city+'　 /　 '+row.job+'　 /　 '+row.score+' pt');
    el(answers,'p',row.family+'　・　'+row.home+'　・　資産 '+yen(row.assets),'portSmall');
    const label=el(answers,'h3');
    const motion=el(answers,'input');
    motion.type='range';motion.min=1;motion.max=c.log.length;motion.step=1;motion.value=index;
    motion.id='portYear';motion.setAttribute('aria-label','あの年の灯台通りへ');
    const note=el(answers,'p');
    function update(){
      const p=c.log[index-1];
      const end=index===c.log.length;
      label.textContent=p.age+'歳　'+p.title;
      note.textContent=p.note;
      motion.setAttribute('aria-valuetext',label.textContent);
      display(end?c:snapshot(c,index),end?'night':p.day,end);
    }
    motion.oninput=()=>{index=Number(motion.value);update();};
    const camera=button(foot,'写真を保存','portPhoto',async()=>{
      camera.disabled=true;
      const request=token;
      try{
        const {photo}=await import('./souvenir.js');
        if(token!==request||!map)return;
        const blob=await photo(map,row,hour===2);
        if(token!==request)return;
        if(url)URL.revokeObjectURL(url);
        url=URL.createObjectURL(blob);
        const link=document.createElement('a');
        link.href=url;link.download='asobiroom-lighthouse.png';
        document.body.append(link);link.click();link.remove();
        caption('画像を保存できない場合は、画像を長押ししてください。');
        let image=$('portPrint');
        if(!image){image=el(answers,'img');image.id='portPrint';image.alt='灯台通りの記念写真';}
        image.src=url;
        image.scrollIntoView({block:'nearest'});
      }catch{caption('写真を作れませんでした。');}
      finally{camera.disabled=false;}
    });
    camera.disabled=true;
    onward('戻る',previous);
    update();
  }

  $('portClose').onclick=dismiss;
  $('portMute').onclick=()=>{
    settings.mute=!settings.mute;audio.set(settings);muteLabel();saveSettings();
  };
  $('portReset').onclick=()=>{map?.reset();info('');};
  $('portHour').onclick=()=>{hour=(hour+1)%3;weatherLabel();map?.change(sky[hour]);};
  $('portPlus').onclick=()=>map?.zoom(.3);
  $('portMinus').onclick=()=>map?.zoom(-.3);
  dlg.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  dlg.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(mode==='pick'&&/^[123]$/.test(e.key)){
      const el=answers.querySelectorAll('.portOption')[Number(e.key)-1];
      if(el&&!el.disabled){e.preventDefault();el.click();el.focus({preventScroll:true});}
    }else if(e.key==='Enter'&&['receipt','pick'].includes(mode)&&!e.target.closest('button:not(.portOption)')){
      e.preventDefault();$('portNext')?.click();
    }
  });
  for(const [i,label] of marks.entries()){
    const b=button(lights,'','',()=>map?map.spot(i):explain(i));
    el(b,'i');el(b,'span',label);el(b,'b');
  }
  return {intro,offer,remember,album,close,dispose(){
    release();map?.dispose();map=null;
  }};
}
