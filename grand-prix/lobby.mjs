import {el,button} from './venue.mjs';
import {journal} from './lobby-records.mjs';
import {choice,version,optionName,series} from './lobby-games.mjs';
import {selector,historyPanel,groups,myself,portrait,roomScore} from './lobby-view.mjs';
import {air} from './lobby-stage.mjs';

const leader=data=>data.host===data.you;
export function installLobby(net,controls){
  let screen,dialog,past,data;
  const book=journal();
  const send=controls.send;
  function ensureStyle(){
    if(document.getElementById('lobbyStyle'))return;
    const sheet=el('link');
    sheet.id='lobbyStyle';
    Object.assign(sheet,{rel:'stylesheet',href:'./lobby.css'});
    document.head.append(sheet);
  }
  function history(){
    if(!past?.modal.open)past=historyPanel(book);
  }
  function select(spec){
    dialog?.close();
    dialog=selector(data,send,spec);
  }
  function nominations(host,packet){
    const offered=Object.entries(packet.hall.nominations).sort(([,a],[,b])=>b-a);
    if(!offered.length)return;
    const panel=el('div','','gs-votes');
    panel.append(el('b','みんなの提案'));
    for(const [key,n] of offered){
      const spec=choice(key);
      const chosen=button(spec.title+' ・ '+groups[spec.kind]+'　'+n+'票',()=>select(spec));
      chosen.setAttribute('aria-pressed',packet.nomination===key);
      panel.append(chosen);
    }
    host.append(panel);
  }
  function receive(packet,fresh){
    if(packet.hall?.protocol!==version){exit();return false;}
    ensureStyle();
    data=packet;
    book.update(data,fresh);
    if(dialog?.modal.open)dialog.update(data);
    const active=data.hall.table||data.hall.arena;
    if(screen?.id!==active?.id){
      screen?.dismiss();
      screen=null;
    }
    if(!active)return false;
    screen??=air(data,net,{...controls,nominations,select,history});
    screen.update(data,fresh);
    return true;
  }
  function card(container,info){
    if(!data?.hall||data.game&&!info?.decided)return;
    const {hall}=data;
    const spec=choice(hall.selection.key);
    const {kind}=spec;
    const settings=kind==='table'?optionName(spec.key,hall.selection.options):spec.note;
    const group=el('div','','gs-card');
    const title=el('div');
    title.append(el('small',info?'試合終了 ・ 同じメンバーで':'今回のゲーム ・ '+groups[kind]),
      el('h3',spec.title),el('small',settings));
    if(kind==='table')title.append(el('small','2人ずつ対戦。待機中は観戦できます。'));
    if(!hall.compatible)title.append(el('small','更新前の画面を使っている方がいます。全員が再読み込みすると他のゲームも選べます。'));
    const controls=el('div','','gs-options');
    const label=leader(data)?info?'次のゲームを選ぶ':'ゲームを変更':myself(data).watch?'ゲーム一覧':
      data.nomination?'提案を変更':'ゲームを提案';
    const pick=button(label,()=>select());
    pick.id='gsPick';
    controls.append(pick);
    if(leader(data)&&kind==='table'&&!info)controls.append(button('対局者・ルール',()=>select(spec)));
    if(leader(data)&&kind==='single'&&info)controls.append(button('もう一度',()=>{
      send({type:'select',rev:hall.revision,key:spec.key});
    }));
    const logs=button('自分の履歴',history,'subtle');
    logs.dataset.hall='history';
    controls.append(logs);
    if(kind!==series)group.append(portrait(spec));
    group.append(title,controls);
    nominations(group,data);
    roomScore(group,data);
    container.prepend(group);
  }
  function exit(){
    dialog?.close();
    past?.close();
    screen?.dismiss();
    screen=dialog=past=data=null;
    book.exit();
  }
  function entry(menu){
    ensureStyle();
    const b=button('この端末の対戦履歴',history);
    b.id='gsHistory';
    menu.querySelector('.net-note')?.append(b);
  }
  return {
    receive,exit,entry,card,
    note:text=>screen?.note(text),
    declined:m=>screen?.declined(m),
    lost:()=>screen?.lost(),
    get active(){return !!screen;}
  };
}
