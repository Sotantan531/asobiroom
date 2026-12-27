import {cabinet,balance,markHistory,themeNames} from './storage.js';
import {stamps} from './stamps.js';
import {parade} from './parade.js';
import {gather} from './room.js';

function add(host,name,label='',cls=''){
  const el=document.createElement(name);
  if(cls)el.className=cls;
  if(label!=='')el.textContent=label;
  host.append(el);
  return el;
}
function button(host,label,action,cls=''){
  const el=add(host,'button',label,cls);
  el.type='button';el.onclick=action;
  return el;
}
const row=(parent,cls='')=>add(parent,'div','','fy-row '+cls);
export function createFair(opts){
  const {root,items,read,clock,music,motion}=opts;
  const net=window.AsobiNext;
  const shell=add(root,'div','','fy-shell');
  const nav=add(shell,'div','','fy-nav');
  const back=button(nav,'‹ ガチャへ',exit,'fy-quiet');
  const mark=add(nav,'b','福 の 市','fy-mark');
  const status=add(nav,'span','','fy-balance');
  const sound=button(nav,'',()=>{music.toggle();counter();},'fy-quiet');
  const alert=add(shell,'div','','fy-alert');
  alert.setAttribute('role','status');
  const main=add(shell,'div','','fy-main');
  const left=add(main,'div','','fy-stage');
  const label=add(left,'div','','fy-label');
  const photoBox=add(left,'div','','fy-camera');
  const controls=add(left,'div','','fy-rotate');
  const panel=add(main,'div','','fy-panel');
  panel.tabIndex=-1;
  button(controls,'左回転',()=>art?.turn(-.25));
  button(controls,'正面',()=>art?.turn());
  button(controls,'右回転',()=>art?.turn(.25));
  const save=button(controls,'写真を保存',shot,'fy-gold');
  let art=null,view='',notice='',opening=false,initial=true,completeOpening=null;
  // Read-only sessions may open bags. They cannot use an ephemeral
  // duplicate to produce durable plates or to unlock a new finish.
  const found=()=>opts.protected()?{}:read().found;
  const prize=id=>items[id-1];
  const owned=id=>!!found()[id]?.count;
  const api={...opts,nav,button,add,row,net,panel,prize,found,owned,credit,counter,message,
    show,home,preview,drawShelf,finish:()=>art?.finish(),setActive,guide,connection,
    turn:()=>view,sub:(host,text)=>add(host,'p',text,'fy-note')};
  const gallery=stamps(api);
  const delivery=parade(api);
  const room=gather(api,delivery,gallery);
  function connection(mode){room.open(mode);}
  function credit(){return Math.max(0,balance(found(),cabinet.read()));}
  function setActive(value){opening=value;back.disabled=value;save.disabled=value;}
  function message(text=''){
    notice=text;
    alert.textContent=notice||cabinet.problem||(opts.protected()?'図鑑を保護中です。開封の記録はこの画面だけに残ります。':'');
    alert.hidden=!alert.textContent;
  }
  function counter(){
    sound.textContent=music.enabled?'音 ON':'音 OFF';
    sound.setAttribute('aria-pressed',String(music.enabled));
    status.textContent='福札 '+credit().toLocaleString('ja-JP')+'枚';
    message(notice);
  }
  function failure(){
    art=null;left.hidden=true;
    root.dataset.simple='true';
    completeOpening?.();
    message('立体表示を休止しています。品名と番号で続けられます。');
  }
  function shot(){
    const card=art?.photo();
    if(!card){message('写真を保存できませんでした。画面を戻してやり直してください。');return;}
    card.toBlob(blob=>{
      if(!blob){message('端末に十分な空き容量があるかご確認ください。');return;}
      const a=document.createElement('a'),url=URL.createObjectURL(blob);
      a.download='asobiroom-fukunoichi-'+net.jst(Date.now())+'.png';a.href=url;
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    });
  }
  function drawShelf(bags=false){
    const d=cabinet.read();
    const list=d.shelf.map(id=>owned(id)?id:0);
    // An empty case opens with the six latest owned pieces. Do not pretend
    // that a catalogue entry or a received stamp is an original prize.
    const changes=!list.some(Boolean);
    if(changes){
      Object.keys(found()).map(Number).filter(owned).sort((a,b)=>
        (found()[b].first||0)-(found()[a].first||0)).slice(0,6).forEach((n,i)=>{list[i]=n;});
    }
    label.textContent=bags?'三つの封　・　ひとつ選んで開封':themeNames[d.color]+
      (changes&&list.some(Boolean)?'　/　新着を展示中':'');
    art?.shelf(d.color,list,bags);
    return art;
  }
  function preview(id){
    label.textContent=id?'No.'+String(id).padStart(3,'0')+'　'+prize(id).name:'';
    if(id)art?.detail(id);
    else drawShelf();
  }
  function guide(host){
    const a=add(host,'a','攻略ガイドへ','fy-link');
    a.href='/dev/platform/features/guides/otoshidama-gacha/index.html';
  }
  function show(page,heading,desc='',onBack=home,stage=true,scroll=0){
    view=page;panel.replaceChildren();
    root.dataset.page=page;root.dataset.art=String(stage);
    mark.textContent=page==='street'?'福 の 市':heading;
    back.textContent=page==='street'?'‹ ガチャへ':net.roomActive()?'協力室へ':'‹ 戻る';
    back.onclick=page==='street'?exit:net.roomActive()?room.show:onBack;
    message();counter();
    if(stage)drawShelf(page==='opening');
    if(heading)add(panel,'h2',heading,'fy-heading');
    if(desc)add(panel,'p',desc,'fy-lead');
    panel.focus({preventScroll:true});panel.scrollTop=scroll;
    return panel;
  }
  function home(){
    if(opening)return;
    if(net.roomActive())return room.show();
    const n=Object.keys(found()).filter(owned).length;
    const top=show('street','お年玉の縁日','図鑑 '+n+' / 100　・　重なった品1つにつき福札1枚。');
    const grid=add(top,'div','','fy-grid');
    function stall(name,note,action,main=false){
      const b=button(grid,'',action,'fy-stall'+(main?' fy-main-action':''));
      add(b,'b',name);add(b,'small',note);return b;
    }
    stall('三つの封','一つを選んで開封',bags,true);
    stall('配達便','六軒を巡るパズル',delivery.routes,true);
    stall('飾り棚','六つの品と店構え',gallery.arrange);
    stall('福の手帳','見立て十二景・履歴',gallery.album);
    stall('年賀状','版を作って交換',gallery.post);
    stall('みんなで配達','通信協力 2〜4人',()=>connection('delivery'));
    const guideRow=row(top,'fy-edge');
    guide(guideRow);
    add(guideRow,'span','無料・換金や実物の交換なし','fy-note');
  }
  function bags(){
    show('opening','三つの封','どの封も通常と同じ抽選です。選んだ瞬間に開封し、図鑑に加えます。');
    const keys=row(panel,'fy-bags');
    for(const [i,name] of ['左の封','中央の封','右の封'].entries()){
      const b=button(keys,'',()=>choose(i),'fy-envelope');
      add(b,'span',['松','竹','梅'][i]);add(b,'b',name);
    }
    add(panel,'p','1回につき1つ。選び直しや連打で品が変わることはありません。','fy-note');
    button(panel,'市に戻る',home);
  }
  function choose(i){
    if(opening||view!=='opening')return;
    setActive(true);
    music.resume();music.windUp(true,false);
    const entry=opts.pull();
    const {item,first,award}=entry;
    const rare=opts.rarities.indexOf(item.rarity)>=4;
    panel.replaceChildren();
    add(panel,'h2',['松','竹','梅'][i]+'の封をほどいています','fy-heading');
    button(panel,'演出をスキップ',()=>art?.finish());
    function done(){
      if(!opening)return;
      completeOpening=null;setActive(false);
      if(root.hidden)return;
      view='gift';root.dataset.page=view;
      mark.textContent='お披露目';panel.replaceChildren();
      label.textContent='No.'+String(item.id).padStart(3,'0')+'　'+item.rarity;
      add(panel,'b',opts.protected()?'今回のみの品':first?'初めての品':'重なった品　福札 ＋1','fy-ink');
      add(panel,'h2',item.name,'fy-heading');
      add(panel,'p',item.quote,'fy-lead');
      if(award)add(panel,'p',award,'fy-ink');
      const cmds=row(panel);
      button(cmds,'もう一度選ぶ',bags,'fy-main-action');
      if(!opts.protected())button(cmds,'この品を飾る',()=>gallery.arrange(item.id));
      button(panel,'市に戻る',home);counter();
      music.stamp(first,rare,!!award,false);
      markHistory(found()).then(()=>{if(!root.hidden)counter();});
    }
    if(!art)return done();
    completeOpening=done;
    try{art.open(i,item.id,()=>music.untie(rare),done);}
    catch{art?.close();failure();done();}
  }
  function exit(){
    if(opening)return;
    if(net.roomActive())return room.show();
    net.closeRoom();music.stop();
    art?.close();art=null;panel.replaceChildren();view='';opts.leave();
  }
  async function open(){
    view='loading';root.dataset.page='loading';left.hidden=false;delete root.dataset.simple;
    const query=net.challenge('parcels');
    const shortcut=initial&&(query||location.hash==='#study-delivery'||net.roomInvite('delivery')||net.roomInvite('postcards'));
    initial=false;
    add(panel,'p','のれんを掛けています…');
    back.disabled=true;alert.hidden=true;
    try{
      const [lib]=await Promise.all([import('./display.js'),markHistory(found())]);
      art=lib.display(photoBox,items,clock,motion,failure);
    }catch{failure();}
    setActive(false);home();
    if(!shortcut)return;
    if(query)delivery.accept(query);
    else if(net.roomInvite('delivery'))connection('delivery');
    else if(net.roomInvite('postcards'))gallery.post(true);
    else delivery.study();
  }
  function updated(){
    counter();
    if(!opening&&view==='street')home();
  }
  addEventListener('storage',e=>{if(!root.hidden&&e.key===cabinet.key)updated();});
  addEventListener('pagehide',e=>{if(!e.persisted){art?.close();art=null;}});
  return {open,updated,active:()=>opening||view==='route'||view==='exchange'};
}
