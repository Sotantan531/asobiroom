import {tag,button,select,check,decorate,connection,warning,scopes} from './view.js';
import {records,lifetime,label,rule} from './records.js';

const periods={week:'今週',month:'今月',last:'先月',season:'今シーズン',past:'前シーズン',all:'累計'};
const number=x=>x.toLocaleString('ja-JP');
function row(data,id){
  const n=tag('li','sb-row'+(data.mine?' sb-self':''));
  const [emoji,frame]=data.avatar.split('|'),a=tag('span','sb-avatar',emoji);
  a.dataset.frame=frame;
  a.setAttribute('aria-hidden','true');
  const who=tag('span','sb-name',data.name);
  if(data.mine)who.append(tag('small','',' あなた'));
  decorate(a,who,data);
  n.append(tag('b','',number(data.rank)+'位'),a,who,tag('strong','',label(id,data.score)));
  return n;
}
function result(main,id,data){
  main.replaceChildren();
  const {me,rows,size}=data;
  if(me){
    const box=tag('section','sb-summary');
    box.setAttribute('aria-label','作品別の自分の順位');
    const diff=me.change==null?'—':me.change===0?'変動なし':(me.change>0?'↑ ':'↓ ')+Math.abs(me.change)+'位';
    const target=me.rank===1?(me.tiedTop?'同率トップ':'現在トップです'):
      me.target===null?'次の記録は最高値です。最高値で同率1位に。':
      '次の記録を抜く目標　'+label(id,me.target);
    box.append(tag('strong','',me.rank+'位　'+label(id,me.score)),
      tag('p','','上位 '+me.top+'%　前日比 '+diff+'　自己最高 '+number(me.best)+'位'),
      tag('p','sb-needed',target));
    main.append(box);
  }
  if(!size){
    main.append(tag('p','sb-empty','この条件の記録はまだありません。'));
    return;
  }
  const list=tag('ol','sb-list');
  list.setAttribute('aria-label','上位10人とあなたの前後2人');
  for(const [index,item] of rows.entries()){
    if(index===10&&item.line>11)list.append(tag('li','sb-divider','あなたの周辺'));
    list.append(row(item,id));
  }
  main.append(list);
}
function scopePicker(data,share,withdraw){
  const id=data.game,{daily,value}=data.pending;
  const wrap=tag('details','lr-share');
  wrap.append(tag('summary','',scopes[data.scope]+'　·　記録の公開設定'));
  const note=tag('p','','同期済みの累計ベスト　'+label(id,value));
  if(!lifetime(id))note.append(tag('span','lr-today','本日　'+label(id,daily)));
  wrap.append(note);
  if(data.private)wrap.append(tag('p','','非公開のプロフィールでは記録を登録できません。'));
  else if(value!=null){
    const choices=tag('div','lr-choices');
    const scope=select('作品別の公開範囲',{friends:scopes.friends,dev:scopes.dev},
      data.scope==='dev'?'dev':'friends');
    const save=button('この作品の記録を登録',()=>share(scope.value));
    wrap.append(tag('p','','この作品のニックネーム、アイコン、記録だけを選んだ範囲に表示します。'+
      (lifetime(id)?'':(daily==null?'今日は累計だけに反映されます。':'本日の最高値は今週・今月・今季にも反映されます。'))+
      '更新するときは再同期して登録してください。'));
    choices.append(scope,save);
    wrap.append(choices);
  }else wrap.append(tag('p','','対象モードで記録を残し、ラウンジ上部から再同期してください。'));
  if(data.scope!=='off')wrap.append(button('この作品の公開を停止',withdraw),
    tag('p','','非公開中の順位は表示されません。再登録すると同じ期間の登録済み記録を引き継ぎます。'));
  return wrap;
}
function gameView(player,panel){
  const send=connection(player,panel);
  const titles=Object.entries(player.GAMES).filter(([id])=>Object.hasOwn(records,id));
  const all=Object.fromEntries(titles.map(([id,g])=>[id,g.name]));
  let current='bowling',period='all',busy=false;
  const game=select('ランキングの作品',all,current);
  const when=select('作品別の集計期間',periods,period);
  const recordName=tag('h3','lr-game-name');
  const pick=tag('div','lr-pick');
  const status=tag('p','sb-state');
  status.setAttribute('role','status');
  const limits=tag('p','lr-terms'),controls=tag('div','sb-controls');
  const friends=check('フレンド限定',false);
  const area=tag('div','lr-visibility'),main=tag('div','sb-body');
  const help=tag('details','sb-help');
  help.append(tag('summary','','記録と集計について'),
    tag('p','','同期した記録を自分で選んで登録するカジュアル順位です。端末からの申告値に作品別の範囲や条件を適用します。大会の検算済み記録とは別です。'),
    tag('p','','記録値1以上が対象。年越しジャンプは成功時の誤差1秒未満。週は月曜、月は1日、シーズンは1・4・7・10月の初日から各3か月。日本時間の登録日を使います。過去の端末記録は累計だけに入ります。'),
    tag('p','','上位割合は順位÷人数の切り上げ。前日比は現在の表示対象者の昨日終了時点と比較します。自己最高は期間と絞り込みごとの表示時点の記録です。'),
    tag('p','','フレンド限定では自分と承認済みのフレンドの登録記録だけを表示します。自分の公開範囲は変わりません。'));
  const update=button('更新',()=>load());
  controls.append(friends.row,update);
  pick.append(game,when);
  panel.append(pick,controls,recordName,limits,status,area,main,help);

  async function load(scope){
    if(busy)return;
    current=game.value;
    game.title=all[current];
    recordName.textContent=all[current];
    const permanent=lifetime(current);
    if(permanent)when.value='all';
    period=when.value;
    const personal=scope==='friends'||(scope!=='dev'&&friends.box.checked);
    busy=true;
    for(const item of [game,when,update,friends.box])item.disabled=true;
    area.inert=true;
    panel.setAttribute('aria-busy','true');
    main.replaceChildren();
    area.replaceChildren();
    limits.textContent=rule(current)+' 同点は同順位。'+(permanent?'図鑑・収集・引き継ぎは累計で比較します。':'');
    status.textContent='確認中…';
    try{
      const p={game:current,period,friends:personal};
      const data=await send('leaderboard',scope?{...p,action:'gameSet',scope}:{...p,action:'gameRead'});
      if(!Array.isArray(data.rows)||current!==data.game)throw Error();
      friends.box.checked=data.friends;
      const stamp=period==='all'?'累計':period==='week'?data.season.slice(1)+' から':data.season;
      status.textContent=(scope?(scope==='off'?'公開を停止しました。':'登録しました。'):'')+
        stamp+'　·　'+number(data.size)+'人　·　端末申告';
      area.append(scopePicker(data,s=>load(s),()=>load('off')));
      for(const option of game.options){
        const scope=data.active[option.value];
        option.textContent=all[option.value]+(scope&&option.value!==current?' · '+scopes[scope]:'');
      }
      result(main,current,data);
      if(scope&&main.querySelector('.sb-summary'))main.querySelector('.sb-summary').scrollIntoView({block:'nearest'});
    }catch(e){status.textContent=warning(e);}
    finally{
      panel.removeAttribute('aria-busy');
      for(const item of [game,update,friends.box])item.disabled=false;
      when.disabled=permanent;
      area.inert=false;
      busy=false;
    }
  }
  for(const input of [game,when,friends.box])input.addEventListener('change',()=>load());
  return load;
}

export function mountRecords(player,root,xp){
  const bar=tag('div','lr-tabs');
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','ランキングの種類');
  const panel=tag('section','social-board lr-records');
  panel.hidden=true;
  const xpButton=button('総合XP',()=>toggle(false)),scoreButton=button('作品別ベスト',()=>toggle(true));
  bar.append(xpButton,scoreButton);
  root.prepend(bar);
  root.append(panel);
  const load=gameView(player,panel);
  function toggle(showRecords){
    xp.hidden=showRecords;
    panel.hidden=!showRecords;
    xpButton.setAttribute('aria-pressed',String(!showRecords));
    scoreButton.setAttribute('aria-pressed',String(showRecords));
    if(showRecords)load();
  }
  toggle(false);
}
