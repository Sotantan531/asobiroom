import {cabinet,choosePaint,engrave,themeNames,cost,families,complete,blankSlots} from './storage.js';
import {kinds,kind} from './parcel.js';
const date=at=>new Date(at).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo'});
const number=id=>'No.'+String(id).padStart(3,'0');

export function stamps(api){
  const {add,button,row,panel,prize,found,owned,credit,counter,message,sub,show,home,preview,connection}=api;
  let selected=0,tab='all',lastId=0,listPage=0;
  function catalog(){
    const saved=cabinet.read();
    return Object.keys(found()).map(Number).filter(owned).sort((a,b)=>
      Number(saved.pinned.includes(b))-Number(saved.pinned.includes(a))||
      (found()[b].first||0)-(found()[a].first||0)||a-b);
  }
  function empty(host){
    sub(host,'まずはポチ袋を開いてみましょう。手に入れた品を自由に飾れます。');
    button(host,'市に戻る',home);
  }
  function list(host,ids,select,active){
    const size=10;
    const end=Math.max(0,Math.ceil(ids.length/size)-1);
    let page=Math.min(end,listPage);
    const box=add(host,'div','','fy-picker');
    function fill(){
      box.replaceChildren();
      const grid=add(box,'div','','fy-grid fy-prizes');
      ids.slice(page*size,page*size+size).forEach(id=>{
        const p=prize(id);
        const item=button(grid,'',()=>select(id),'fy-prize');
        item.setAttribute('aria-pressed',String(active===id));
        add(item,'small',number(id)+'　'+p.rarity);
        add(item,'b',p.name);
      });
      if(end>0){
        const cmds=row(box,'fy-edge');
        function delta(n){listPage=page+=n;fill();box.scrollIntoView({block:'nearest'});}
        button(cmds,'前',()=>delta(-1)).disabled=page<=0;
        add(cmds,'span',(page+1)+' / '+(end+1));
        button(cmds,'次',()=>delta(1)).disabled=page>=end;
      }
    }
    fill();
  }
  function arrange(id){
    const known=catalog(),d=cabinet.read(),slots=d.shelf.map(n=>owned(n)?n:0);
    const direct=typeof id==='number'&&known.includes(id);
    if(direct)lastId=id;
    if(!known.includes(lastId))lastId=known[0]||0;
    const host=show('cabinet','飾り棚',known.length?'場所を選んで品を置きます。同じ品を置き直すと移動します。':'');
    const cmds=row(host);
    button(cmds,'店構えを替える',paint);
    if(!known.length)return empty(host);
    button(cmds,'新しい順に並べる',async()=>{
      await cabinet.change(v=>{
        v.shelf=blankSlots();
        known.sort((a,b)=>(found()[b].first||0)-(found()[a].first||0)).slice(0,6).forEach((n,i)=>{v.shelf[i]=n;});
      });
      arrange();
    });
    const picks=add(host,'div','','fy-slots');
    const cells=slots.map((id,i)=>{
      const cell=button(picks,'',()=>{
        selected=i;sync();
      });
      add(cell,'small',['上','下'][Math.floor(i/3)]+'・'+['左','中央','右'][i%3]);
      add(cell,'b',id?prize(id).name:'空き');
      return cell;
    });
    const details=add(host,'div','','fy-detail');
    function sync(){
      cells.forEach((cell,i)=>cell.setAttribute('aria-pressed',String(i===selected)));
      details.replaceChildren();
      const id=lastId,p=prize(id),n=selected;
      const pin=d.pinned.includes(id);
      const line=row(details,'fy-edge');
      add(line,'b',p.name+'　×'+found()[id].count);
      const star=button(line,pin?'お気に入り中':'お気に入り',async()=>{
        await cabinet.change(v=>{
          v.pinned=pin?v.pinned.filter(n=>n!==id):[id,...v.pinned.filter(n=>n!==id)];
        });
        arrange(id);
      });
      star.setAttribute('aria-pressed',String(pin));
      const cmds=row(details);
      button(cmds,'選んだ場所に飾る',async()=>{
        await cabinet.change(v=>{
          v.shelf=v.shelf.map(x=>x===id?0:x);v.shelf[n]=id;
        });
        selected=n;arrange();
      },'fy-main-action');
      button(cmds,'棚から外す',async()=>{
        await cabinet.change(v=>{v.shelf[n]=0;});arrange();
      }).disabled=!slots[n];
      button(cmds,'品を見る',()=>preview(id));
    }
    sync();
    const choices=row(host);
    for(const [key,name] of [['all','全品'],['pins','お気に入りのみ'],['duplicates','重複']]){
      const b=button(choices,name,()=>{tab=key;listPage=0;arrange();});
      b.setAttribute('aria-pressed',String(tab===key));
    }
    const filter=known.filter(id=>tab==='all'||(tab==='pins'?d.pinned.includes(id):found()[id].count>1));
    if(!filter.length)return sub(host,'まだ該当する品がありません。');
    list(host,filter,id=>{
      lastId=id;
      host.querySelectorAll('.fy-prize').forEach(n=>n.setAttribute('aria-pressed',String(n.firstChild.textContent.startsWith(number(id)))));
      sync();preview(id);
      details.scrollIntoView({block:'nearest'});
    },lastId);
  }
  function paint(){
    const d=cabinet.read();
    const host=show('paint','店構え','一度解放した店構えは何度でも使えます。図鑑の所持数は減りません。',arrange);
    const choices=add(host,'div','','fy-paint');
    themeNames.forEach((name,i)=>{
      const has=d.paint.includes(i);
      const b=button(choices,'',async()=>{
        if(!has){
          if(credit()<cost[i])return;
          b.disabled=true;
          decide(i);
          return;
        }
        await choosePaint(i,found());paint();
      });
      b.setAttribute('aria-pressed',String(i===d.color));
      const swatch=add(b,'i','','fy-swatch');
      swatch.style.backgroundColor=['#ad2631','#1f6482','#eb839a','#107069','#c27b26'][i];
      add(b,'b',name);
      add(b,'small',has?(i===d.color?'使用中':'使う'):'福札 '+cost[i]+'枚');
      b.disabled=!has&&credit()<cost[i];
    });
    function decide(i){
      const ask=row(host,'fy-confirm');
      for(const b of choices.children)b.disabled=true;
      add(ask,'b',themeNames[i]+'に福札を'+cost[i]+'枚使います。');
      button(ask,'解放する',async()=>{
        await choosePaint(i,found());paint();
      },'fy-main-action').focus();
      button(ask,'やめる',paint);
      ask.scrollIntoView({block:'nearest'});
    }
  }
  function album(){
    const d=cabinet.read(),log=found();
    const host=show('album','見立て十二景','揃った組をまとめて眺めます。日付は福の市で揃ったことを確認した日です。',home,false);
    button(host,'直近の開封を見る',recent);
    const groups=add(host,'div','','fy-grid');
    families.forEach(([name,ids],i)=>{
      const locked=!complete(log,i);
      const el=button(groups,'',()=>set(i),'fy-marked');
      el.dataset.full=String(!locked);
      add(el,'b',name);add(el,'small',locked?ids.filter(owned).length+' / '+ids.length:
        d.gifts[i]?'確認 '+date(d.gifts[i]):'完成');
    });
  }
  function set(i){
    const [name,ids]=families[i];
    const host=show('collection',name,'見つけた品の名前を押すと立体で鑑賞できます。',album);
    for(const n of ids){
      const b=button(host,number(n)+'　'+(owned(n)?prize(n).name:'未発見　/　'+kinds[kind(n)]),()=>preview(n));
      b.disabled=!owned(n);
    }
    if(ids.some(owned))preview(ids.find(owned));
    if(complete(found(),i))button(host,'この組を棚に並べる',async()=>{
      await cabinet.change(d=>{d.shelf=blankSlots().map((_,j)=>ids[j]||0);});arrange();
    },'fy-main-action');
  }
  function recent(){
    const d=cabinet.read();
    const host=show('log','開封の記録','福の市の導入後に開いた直近64個。品名を押すと鑑賞できます。',album);
    if(!d.picks.length)return sub(host,'まだ開封の記録がありません。');
    for(const p of d.picks){
      const b=button(host,'',()=>preview(p.id),'fy-line');
      add(b,'small',date(p.at));add(b,'b',owned(p.id)?prize(p.id).name:'確認できない品');
      add(b,'small',p.first?'初獲得':'重複');b.disabled=!owned(p.id);
    }
  }
  function post(invitation=false){
    const d=cabinet.read(),ids=catalog(),received=Object.keys(d.received).map(Number);
    const host=show('post','年賀状','絵柄を交換して集めます。相手の図鑑や所持数は認証しません。実物・換金・図鑑への追加はありません。');
    const cmds=row(host);
    button(cmds,'版を作る',print);
    if(!d.plates.length)sub(host,'福札1枚で見つけた品の版を作ると、何度でも交換できます。');
    else{
      button(cmds,invitation===true?'招待された交換室へ':'交換室へ',()=>connection('postcards'),'fy-main-action');
      sub(host,'持っている版　'+d.plates.length+'種');
      list(host,d.plates,id=>preview(id));
    }
    if(!ids.length)return empty(host);
    add(host,'b','受け取った絵柄　'+received.length+' / 100');
    if(received.length){
      list(host,received,id=>{
        preview(id);message('受け取り日 '+date(d.received[id])+'　/　年賀状の絵柄');
      });
    }else sub(host,'ここに交換した絵柄だけが残ります。');
  }
  function print(){
    const host=show('print','版を作る','版1枚につき福札1枚。元の図鑑と金額は変わりません。',post);
    const d=cabinet.read(),ids=catalog();
    if(!ids.length)return empty(host);
    const fresh=ids.filter(n=>!d.plates.includes(n));
    if(!fresh.length)return sub(host,'すべての品で版を作りました。');
    const ask=row(host,'fy-confirm');
    function confirm(id){
      preview(id);ask.replaceChildren();
      add(ask,'b',prize(id).name);
      if(!credit())sub(ask,'重なった品で福札を1枚集めましょう。');
      else button(ask,'福札1枚で作る',async()=>{
        const ok=await engrave(id,found());
        post();
        if(ok)message(prize(id).name+'の版が完成しました。');
      },'fy-main-action');
      ask.scrollIntoView({block:'nearest'});
    }
    list(host,fresh,confirm);confirm(fresh[0]);
  }
  return {arrange,album,post,list};
}
