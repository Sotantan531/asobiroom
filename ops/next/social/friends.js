import {tag,button,check,select,connection,warning,scopes} from './view.js';
import {records,label} from './records.js';
import {showHistory} from './history.js';

export function sharing(player,root,refresh){
  const panel=tag('details','lr-share lr-options');
  const box=tag('div');
  const status=tag('p');
  status.setAttribute('role','status');
  panel.append(tag('summary','','名札とフレンド比較の設定'),status,box);
  const send=connection(player,panel);
  let busy=false;
  async function load(values){
    if(busy)return;
    busy=true;
    box.inert=true;
    status.textContent='確認中…';
    try{
      const data=await send('friends',values?{action:'optionsSet',...values}:{action:'options'});
      if(data.private){
        status.textContent='非公開プロフィールです。名札と比較の共有はオフです。';
        box.replaceChildren();
        return;
      }
      const o=data.options;
      status.textContent=values?'設定を保存しました。':'初期設定では、どの項目も共有しません。';
      const outfit=select('名札を表示する範囲',scopes,o.badge);
      const row=tag('label','lr-badge','装備中の名札');
      row.append(outfit);
      const compare=check('同期済みの自己ベストを全48作品で比較する',o.compare);
      const matches=check('招待した仲間と対戦の履歴を端末に残す',o.matches);
      const save=button('共有設定を保存',()=>load({
        badge:outfit.value,compare:compare.box.checked,matches:matches.box.checked
      }));
      box.replaceChildren(row,
        tag('p','','名札はアイコン・称号・背景など装備中の見た目です。フレンド一覧と参加中のランキングに反映されます。'),
        compare.row,tag('p','','承認済みのフレンドで、両方が比較を許可した場合だけ表示します。以前のボウリング単独の設定とは別です。'),
        ...(LOBBY_HISTORY?[matches.row,tag('p','','双方が同意して招待した部屋でのみ、座席番号と部屋を区別するIDを最大3時間共有できます。PINや名前は履歴に残しません。')]:[]),
        save);
      if(values&&refresh)refresh();
    }catch(error){
      box.replaceChildren();
      status.textContent=warning(error);
      box.append(button('再読み込み',()=>load()));
    }finally{busy=false;box.inert=false;}
  }
  panel.addEventListener('toggle',()=>{if(panel.open)load();});
  root.append(panel);
}

export function duel(player,card,who){
  if(LOBBY_HISTORY&&who.history)showHistory(player,card,who);
  if(!who.comparable)return;
  const panel=tag('details','lr-share lr-compare');
  const content=tag('div');
  panel.append(tag('summary','','自己ベストを比べる'),content);
  card.append(panel);
  let sequence=0;
  const send=connection(player,panel);
  panel.addEventListener('toggle',async()=>{
    const turn=++sequence;
    content.replaceChildren();
    if(!panel.open)return;
    content.textContent='確認中…';
    try{
      const {pairs}=await send('friends',{action:'compare',ref:who.ref});
      if(turn!==sequence||!panel.open)return;
      const count=pairs.filter(p=>p.mine!=null&&p.friend!=null).length;
      const title=tag('p','',count?'両方に記録がある作品は'+count+'本です。':'同じ作品で記録を残すと比較できます。');
      const table=tag('table','lr-versus');
      const append=(row,cell,text,better)=>{
        const e=tag(cell,better?'lr-ahead':'',text);
        row.append(e);
        return e;
      };
      const top=table.createTHead().insertRow();
      for(const name of ['比較条件','あなた',who.name])append(top,'th',name).scope='col';
      const body=table.createTBody();
      for(const {game,mine,friend} of pairs.sort((a,b)=>Number(b.mine!=null&&b.friend!=null)-Number(a.mine!=null&&a.friend!=null))){
        if(!Object.hasOwn(records,game)||!player.GAMES[game])continue;
        const row=body.insertRow(),cell=append(row,'th',player.GAMES[game].name);
        cell.scope='row';
        cell.append(tag('small','',records[game].metric));
        const both=mine!=null&&friend!=null;
        append(row,'td',label(game,mine),both&&mine>friend);
        append(row,'td',label(game,friend),both&&friend>mine);
      }
      content.replaceChildren(title);
      if(pairs.length)content.append(table);
      content.append(tag('p','','同期済みの端末申告記録。対戦結果や参加者の順位には影響しません。'));
    }catch(error){if(turn===sequence)content.textContent=warning(error);}
  });
}
