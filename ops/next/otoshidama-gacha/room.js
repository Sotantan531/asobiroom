import {cabinet} from './storage.js';
import {handshake} from './parcel.js';
export function gather(api,delivery,gallery){
  const {add,button,net,show,message,row,preview,home,prize,root}=api;
  let mode='',match=null,waiting=false,log=[],sent=false,finalized=false;
  function open(kind){
    if(!net.roomActive()&&kind==='postcards'&&!cabinet.read().plates.length)return gallery.post();
    const cards=kind==='postcards';
    const options={mode:kind,label:cards?'年賀状の交換':'福の市・配達便',unit:cards?'組':'pt',
      maxPlayers:cards?2:4,cooperative:true,mount:api.nav,
      onStart(data){
        match=data;mode=kind;log=[];waiting=!!data.backlog;sent=false;finalized=false;
        if(cards)return exchange();
        delivery.play({mode:'team',seed:data.seed,level:7,label:'みんなで配達'},[],data);
      },
      onMove(packet){
        if(!match||packet.turn!==match.turn)return;
        if(!cards)return delivery.remote(packet);
        const check=handshake(log.concat(packet));
        if(!check)return;
        log.push(packet);
        if(packet.index===match.index)sent=false;
        if(log.length>=match.backlog){waiting=false;exchange();}
      },
      onRetry(){
        if(!match)return;
        if(cards){
          sent=false;exchange();
          message('絵柄が変わりました。相手の絵柄を確認してもう一度お選びください。');
        }else delivery.retry();
      },
      onLeave(){
        if(mode!==kind)return;
        mode='';match=null;
        if(!root.hidden&&['exchange','route','receipt'].includes(api.turn()))home();
      }
    };
    return net.room(options);
  }
  function send(data){
    if(sent||waiting||!net.roomActive())return;
    sent=true;
    net.move(data);exchange();
  }
  function exchange(){
    if(!match)return;
    const mine=match.index,other=1-mine;
    const check=handshake(log);
    if(!check)return;
    const {seals,ok,revision:rev,done}=check;
    const host=show('exchange',done?'交換成立':'年賀状の交換',
      '絵柄のコピーを一枚ずつ受け取ります。両方の承認が必要です。変更すると承認は取り消されます。');
    if(waiting)return api.sub(host,'交換の続きを確認しています…');
    const board=add(host,'div','','fy-grid');
    for(const i of [mine,other]){
      const id=seals[i];
      const item=button(board,'',()=>preview(id),'fy-card');
      add(item,'small',i===mine?'あなた':'相手');
      add(item,'b',id?prize(id).name:'選択中');
      add(item,'span',ok[i]?'承認済み':'未承認');
      item.disabled=!id;
    }
    if(done){
      preview(seals[other]);
      api.sub(host,prize(seals[other]).name+' の絵柄です。図鑑や金額は変わりません。');
      button(host,'協力室へ',()=>open('postcards'));
      if(!finalized){
        finalized=true;
        const session=match;
        cabinet.change(d=>{d.received[seals[other]]??=Date.now();}).then(()=>{
          if(session!==match)return;
          message(cabinet.problem);net.post(1);
        });
      }
      return;
    }
    if(sent)return api.sub(host,'相手の画面と照合しています…');
    const cmds=row(host);
    if(seals.every(Boolean)){
      preview(seals[other]);
      const approving=!ok[mine];
      button(cmds,approving?'この組で承認':'承認を取り消す',
        ()=>send({rev,confirm:approving}),approving?'fy-main-action':'');
      api.sub(host,'相手が承認すると交換が成立します。双方の版は手元に残ります。');
    }
    if(log.length<50) {
      api.sub(host,'自分が届ける絵柄を選んでください。');
      gallery.list(host,cabinet.read().plates,id=>{
        if(id!==seals[mine])send({rev,offer:id});
      },seals[mine]);
    }else api.sub(host,'交換内容の変更回数が上限に近づきました。必要なら一度退室し、新しい部屋を作成してください。');
    button(host,'協力室で辞退・退出',()=>open('postcards'));
  }
  return {open,show:()=>mode&&open(mode)};
}
