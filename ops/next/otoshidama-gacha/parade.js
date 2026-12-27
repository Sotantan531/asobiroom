import {market,monthSeed,daySeed,kind,kinds,tier,tiers,award,calculate,best} from './parcel.js';
import {cabinet} from './storage.js';
const townsList=[
  ['門松通り','八百屋さんの開店前に届けよう。'],
  ['白梅坂','梅の香りの先に茶屋が見えます。'],
  ['小鐘町','鐘つきの当番が待っています。'],
  ['初夢横丁','どちらの品でもいいお客さんが登場。'],
  ['松風の浜','朝の港。船が出るまでに配る品は？'],
  ['火の見坂','見晴らし台から先の注文も眺めよう。'],
  ['紙風船の渡し','前の家と同じ格か、違う格かにも注目。'],
  ['神楽通り','獅子舞の列に合わせて道を進みます。'],
  ['千代の宿','宿を出る前に送り先をよく見て。'],
  ['雪灯りの橋','明かりが消える前に六つの小包を。'],
  ['満月の社','月の下。最後の注文まで見通そう。'],
  ['日の出岬','年の初めの便を仕上げましょう。']
];
const customers=['仕立屋の千代','庭師の源','子ども会の楓','鳶の善吉','舟守の凪','菜の花茶屋','からくり師の蓮','花売りの桃','宿のつばめ','絵師の小春','旅役者の月丸','山番の柊'];
const routeData=level=>({mode:'town',seed:96438+level*21173,level,label:townsList[level][0]});
const compare=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const badge=score=>score===1000?'皆伝':score>=900?'特上':score>=700?'上々':score>=500?'一人前':'見習い';
const asList=(v,labels)=>v.map(id=>labels[id]).join(' / ');
function relay(o){
  return o.relay<0?'最初の家':('前と'+(o.same[o.relay]?'同じ':'違う')+(o.relay?'格':'種類'));
}
function orderText(o){return asList(o.kind,kinds)+'　'+asList(o.tier,tiers)+'　'+relay(o);}
const full=info=>calculate(info.board,info.plays)??0;
export function parade(api){
  const {add,row,button,net,prize,owned,show,sub,home,guide,message,music}=api;
  const day=()=>net.jst(Date.now());
  const month=()=>day().slice(0,7);
  let active=null;
  function routes(){
    active=null;
    const d=cabinet.read(),pending=resume(d);
    const host=show('routes','配達便','8つの見本から6軒にひとつずつ。一度送った品は使えません。図鑑の数は変わりません。',home,false);
    if(pending)button(host,pending.info.label+'の続き　'+pending.plays.length+'軒済み',
      ()=>play(pending.info,pending.plays),'fy-main-action');
    const grid=add(host,'div','','fy-grid');
    const daily=d.days.find(e=>e.day===day());
    function opt(label,note,action){
      const b=button(grid,'',action,'fy-stall');add(b,'b',label);add(b,'small',note);
    }
    opt('十二の街道','皆伝 '+d.best.filter(x=>x===1000).length+' / 12',towns);
    opt('今日の便',daily?'最高 '+daily.score+' pt':'毎日0時に更新',today);
    opt('月間便','任意登録・同じ8品',monthly);
    opt('みんなで配達','通信で交代 2〜4人',()=>api.connection('delivery'));
    opt('見習い稽古','考え方とヒント',study);
    opt('配達日誌',d.total+'便を完了',diary);
    sub(host,'日替わり・月替わりは日本時間。リンクからの練習と通信協力は月間登録の対象外です。');
    guide(host);
  }
  function resume(d){
    const p=d.pending;if(!p)return null;
    const info=routeData(p.level);
    return calculate(market(info.seed,info.level),p.plays)===null?null:{info,plays:p.plays};
  }
  function diary(){
    const host=show('diary','配達日誌','今日の便で配った日の最高点を直近35日分まで保存します。',routes,false);
    const d=cabinet.read();
    for(const e of d.days){
      const line=row(host,'fy-edge');
      add(line,'b',e.day);add(line,'span',badge(e.score)+'　'+e.score+' pt');
      button(line,'再現練習',()=>play({mode:'practice',seed:daySeed(e.day),level:7,label:'日誌からの練習'}));
    }
    if(!d.days.length)sub(host,'今日の便を最後まで配ると、ここから同じ並びで練習できます。');
    button(host,'今日の便へ',today);
  }
  function towns(){
    const d=cabinet.read(),p=resume(d);
    const host=show('towns','十二の街道','各街道はいつでも挑戦できます。ひとつの街道で途中から再開できます。',routes,false);
    const grid=add(host,'div','','fy-grid');
    townsList.forEach(([label,desc],level)=>{
      const b=button(grid,'',()=>{
        if(!p)return play(routeData(level));
        if(p.info.level===level)return play(p.info,p.plays);
        const c=show('restart','街道を移りますか',p.info.label+'で途中まで配った順番が置き換わります。完走の記録は残ります。',towns,false);
        button(c,p.info.label+'の続きを配る',()=>play(p.info,p.plays));
        button(c,label+'に移る',async()=>{
          const ok=await cabinet.change(v=>{
            if(!compare(v.pending,d.pending))return false;
            v.pending=null;
          });
          if(ok||cabinet.problem)play(routeData(level));else towns();
        });
      },'fy-stall');
      add(b,'b',String(level+1).padStart(2,'0')+'　'+label);
      add(b,'small',p?.info.level===level?'続きから':d.best[level]===null?desc:badge(d.best[level])+'　'+d.best[level]+' pt');
    });
  }
  function today(){
    const at=day();
    play({mode:'today',seed:daySeed(at),level:7,day:at,label:at+' の便'});
  }
  function league(proof){
    const have=proof?.month===month()&&proof.plays.length===6;
    const score=have?calculate(market(monthSeed(proof.month),10),proof.plays):null;
    net.league({mode:'errands',label:'福の市・月間便',unit:'pt',score:score??undefined,proof:score===null?undefined:proof,
      proofLabel:'対象月と6品の番号で配達順と得点を照合します。図鑑や金額は送りません。'});
  }
  function monthly(){
    const period=month();
    const host=show('month','月間便',period+'　6軒に一度ずつ。同じ月は同じ並びで何度でも挑戦できます。ヒント・取り消しはありません。',routes,false);
    const proof=cabinet.read().month;
    button(host,'最初の家へ',()=>play({month:period,mode:'errands',level:10,seed:monthSeed(period),label:period+' 月間便'}),'fy-main-action');
    button(host,period===proof?.month?'今月の最高記録と順位':'月間ランキング',()=>league(proof));
    sub(host,'送信は任意です。サーバーが注文、在庫、順番から得点を計算します。');
  }
  function study(){
    play({mode:'practice',level:1,seed:8916,label:'見習い稽古'});
  }
  function accept(data){
    if(!Number.isInteger(data.params.level)||data.params.level<0||data.params.level>11||data.score<0||data.score>1000)return routes();
    play({mode:'practice',seed:data.seed,level:data.params.level,label:'挑戦状　'+data.score+' pt が目標',goal:data.score});
  }
  function play(info,plays=[],room=null){
    if(info.mode!=='practice')api.markStart();
    const board=market(info.seed,info.level);
    active={...info,board,room,plays:[...plays],selected:0,detail:'',locked:!!room?.backlog,help:false,saved:false,stale:false};
    music.resume();render(active);
    return active;
  }
  const label=id=>owned(id)?prize(id).name:'見本 '+String(id).padStart(3,'0');
  const resident=(info,n)=>customers[(info.level+n)%customers.length];
  function render(info){
    if(active!==info)return;
    const {mode,plays,board,room,locked}=info;
    const n=plays.length;
    if(n===6)return summary(info);
    const host=show('route',info.label,'',routes,false);
    const order=board.orders[n];
    const actor=room?n%room.count:-1;
    const mine=!room||actor===room.index;
    const headline=row(host,'fy-edge fy-running');
    add(headline,'b',(n+1)+' / 6　'+resident(info,n));
    add(headline,'strong',full(info)+' pt');
    if(room)add(headline,'b',(room.index+1)+'Pです　'+(mine?'あなたの番':(actor+1)+'Pの番'));
    const needs=add(host,'div','','fy-needs');
    add(needs,'b',asList(order.kind,kinds)+'　＋90');
    add(needs,'b',asList(order.tier,tiers)+'　＋60');
    if(n)add(needs,'b',relay(order)+'　＋20');
    const all=add(host,'details','','fy-all');
    all.open=info.help;
    add(all,'summary','残りの注文と配達順');
    for(const [i,o] of board.orders.entries()){
      const l=add(all,'div','','fy-order');
      add(l,'b',(i+1)+'　'+resident(info,i));add(l,'span',orderText(o));
      if(i<n)add(l,'small',label(plays[i])+'　＋'+award(o,plays[i],plays[i-1]).score);
    }
    all.ontoggle=()=>{info.help=all.open;};
    const grid=add(host,'div','','fy-packages');
    const selectedRow=row(host,'fy-submit');
    const note=add(selectedRow,'span','','fy-note');
    const send=button(selectedRow,'配達する',()=>submit(info),'fy-main-action');
    function sync(){
      for(const b of grid.children)b.setAttribute('aria-pressed',String(+b.dataset.id===info.selected));
      send.disabled=!info.selected||!mine||info.locked;
      if(info.locked)note.textContent='確認中…';
      else if(!mine)note.textContent='仲間の配達を待っています。';
      else if(info.selected){
        const id=info.selected,gain=award(order,id,plays.at(-1));
        note.textContent=label(id)+' で ＋'+gain.score+' pt';
      }else if(n)note.textContent='前の品　'+kinds[kind(plays[n-1])]+' / '+tiers[tier(plays[n-1])];
      else note.textContent='品を一つ選ぶと得点が分かります。';
    }
    for(const id of board.stock){
      const used=plays.indexOf(id);
      const b=button(grid,'',()=>{info.selected=id;sync();});
      b.dataset.id=id;b.disabled=locked||!mine||used>=0;
      add(b,'small',used>=0?(used+1)+'軒目に配達済':label(id));
      add(b,'b',kinds[kind(id)]+'　'+tiers[tier(id)]);
      b.dataset.tier=tier(id);
    }
    sync();
    const cmds=row(host,'fy-route-commands');
    if(!room&&mode!=='errands'){
      button(cmds,'一手戻す',async()=>{
        if(active!==info||info.locked||!plays.length)return;
        info.locked=true;
        const previous=[...plays];plays.pop();info.selected=0;info.detail='';
        await remember(info,previous);info.locked=false;render(info);
      }).disabled=!n||locked;
      button(cmds,'ヒント',()=>{
        const solve=best(board,plays);
        const id=solve.sequence[0];
        info.selected=id;sync();
        help.textContent='残りの注文も考えると、次は'+label(id)+'。今の配達順から狙える最高は'+solve.score+' pt です。';
      }).disabled=locked;
    }
    const help=add(host,'p',info.detail,'fy-note');
    const rules=add(host,'details','','fy-all');
    add(rules,'summary','配達のコツと得点');
    sub(rules,'種類が合うと90点、格が合うと60点。2軒目からは前の品との条件でさらに20点。同じ品は1回だけ。6軒で合計1,000点です。見本の番号は図鑑と共通です。');
    if(mode==='practice'){sub(host,'練習のため、記録や順位は変わりません。');guide(host);}
    if(mode==='town')sub(host,'配達のたびにこの街道を保存します。');
    if(mode==='today')sub(host,'日本時間0時に替わります。続けている間は開始した日のお題です。');
    if(info.stale)message('別の画面で街道を進めたため、この配達の続きは保存しません。');
  }
  async function remember(info,previous){
    if(info.mode!=='town'||info.stale||info.plays.length>=6)return;
    const {level,plays}=info;
    const ok=await cabinet.change(d=>{
      if(d.pending&&(!compare(previous,d.pending.plays)||level!==d.pending.level)||!d.pending&&previous.length)return false;
      d.pending=plays.length?{level,plays:[...plays]}:null;
    });
    if(!ok&&!cabinet.problem)info.stale=true;
  }
  async function submit(info){
    if(info!==active||info.locked||!info.selected)return;
    const {selected:id,room,plays}=info;
    if(room&&room.index!==plays.length%room.count)return;
    info.locked=true;
    if(room){
      net.move({id,n:plays.length});return render(info);
    }
    const previous=[...plays];
    acceptMove(info,id);
    await remember(info,previous);info.locked=false;
    render(info);
  }
  function acceptMove(info,id){
    const {plays,board}=info;
    const gain=award(board.orders[plays.length],id,plays.at(-1));
    info.detail=resident(info,plays.length)+'へ '+label(id)+'　＋'+gain.score+' pt';
    plays.push(id);info.selected=0;
    music.flip(tier(id));
  }
  function remote(packet){
    const info=active;
    if(!info?.room||packet.move.n!==info.plays.length)return;
    const {plays,room,board}=info;
    if(packet.index!==plays.length%room.count||calculate(board,plays.concat(packet.move.id))===null)return;
    acceptMove(info,packet.move.id);
    info.locked=plays.length<room.backlog;
    if(!info.locked)render(info);
  }
  function retry(){
    if(active?.room){active.locked=false;render(active);}
  }
  function summary(info){
    const {board,plays,mode,room}=info;
    const score=full(info);
    const host=show('receipt',info.label,'',routes,false);
    const top=row(host,'fy-edge fy-running');
    add(top,'strong',score+' pt　'+badge(score));
    if(info.goal!=null)add(top,'b',score>=info.goal?'目標達成':'目標まで '+(info.goal-score)+' pt');
    const lines=add(host,'div','','fy-lines');
    let firstMiss=-1;
    for(const [i,id] of plays.entries()){
      const gain=award(board.orders[i],id,plays[i-1]);
      if(firstMiss<0&&gain.score!==(i?170:150))firstMiss=i;
      const l=row(lines,'fy-edge');
      add(l,'span',(i+1)+'　'+label(id));add(l,'b','＋'+gain.score);
    }
    if(firstMiss>=0){
      const i=firstMiss;
      sub(host,(i+1)+'軒目　'+orderText(board.orders[i])+'。配る前に、次の家と品を取り合わないか見てみましょう。');
    }else sub(host,'六軒すべての願いに応えました。');
    const result=add(host,'p','','fy-note');
    const cmds=row(host);
    if(room){
      button(cmds,'協力室へ',()=>api.connection('delivery'));
      net.post(score);
    }else{
      button(cmds,'同じ便に再挑戦',()=>play(info),'fy-main-action');
      if(mode==='town'&&info.level<11)button(cmds,'次の街道',()=>play(routeData(info.level+1)));
      if(mode==='errands'&&info.month===month())button(cmds,'順位・任意登録',()=>league({month:info.month,plays}));
    }
    const action={mode:'parcels',score,unit:'pt',params:{level:info.level},seed:info.seed,label:'福の市・配達便'};
    button(cmds,'挑戦状',()=>net.share(action));
    const picture=add(host,'div');
    window.asobiShare?.mount(picture,'otoshidama-gacha',['福の市・'+info.label,score+' pt',badge(score),'六軒への配達'],{imageOnly:true});
    if(mode!=='errands'&&!room){
      const solve=add(host,'details','','fy-all');
      add(solve,'summary','満点の配達順を一例見る');
      sub(solve,best(board).sequence.map(label).join(' → '));
    }
    if(mode==='practice'){guide(host);result.textContent='練習記録です。保存・登録はしません。';}
    else if(!info.saved){
      info.saved=true;
      record(info,score).then(text=>{if(result.isConnected)result.textContent=text;});
    }
    music.stamp(score>=900,score===1000,false,false);
  }
  async function record(info,score){
    const {level,mode,plays,room}=info;
    const previous=await net.finish({mode:'errands-'+mode,score,label:info.label,won:score>=700,
      highlight:score===1000,...(room?{id:'coop-'+info.seed+'-'+room.turn}:{})});
    if(!room||previous){
      await cabinet.change(d=>{
        if(mode==='town'){
          d.best[level]=Math.max(d.best[level]??0,score);
          if(!info.stale&&level===d.pending?.level&&compare(d.pending.plays,plays.slice(0,-1)))d.pending=null;
        }
        if(mode==='errands'&&info.month===month()){
          const old=d.month;
          if(old?.month!==info.month||calculate(info.board,old.plays)<score)d.month={month:info.month,plays};
        }
        if(mode==='today'){
          const last=d.days.find(e=>e.day===info.day);
          if(last)last.score=Math.max(last.score,score);
          else d.days=[{day:info.day,score},...d.days].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,35);
        }
        d.total++;
      });
    }
    if(cabinet.problem)return cabinet.problem;
    if(!previous)return room?'協力室の結果です。':'この画面だけの結果です。';
    return (previous.better?'最高記録！　':'')+(previous.prev?'同モードの最高 '+previous.prev.score+' pt':'最初の記録');
  }
  return {routes,play,accept,study,remote,retry};
}
