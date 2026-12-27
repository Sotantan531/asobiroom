import {make,stops,dateSeed,daily,league,crew,duel} from './rail.js';
import {total,paints,read,save,unfold} from './book.js';
import {lines} from './landscape.js';

export function part(parent,tag,label,cls=''){
  const node=document.createElement(tag);
  if(label!==undefined&&label!==null)node.textContent=label;
  if(cls)node.className=cls;
  parent.append(node);
  return node;
}
export const group=(parent,cls='')=>part(parent,'div',null,cls);
export const para=(parent,label,cls='')=>part(parent,'p',label,cls);
export function button(parent,label,handler,cls='',note='',id=''){
  const b=part(parent,'button',null,cls);
  b.type='button';
  if(id)b.id=id;
  b.onclick=handler;
  part(b,'span',label);
  if(note)part(b,'small',note);
  return b;
}
export function label(mode){
  return ({
    [crew]:'通信リレー',[duel]:'通信急行戦',[daily]:'今日の急行',[league]:'星空杯',
    'rail-stop':'各駅停車','rail-school':'乗務練習','rail-local':'おとなりリレー','rail-link':'招待列車'
  })[mode]||'星継ぎ鉄道';
}
export const stars=v=>'★'.repeat(v)+'☆'.repeat(3-v);
export const num=(i,n=2)=>String(i).padStart(n,'0');
export const stamp=t=>new Date(t+32400000).toISOString().slice(5,16).replaceAll('-','/').replace('T',' ');
export const lineTitle=i=>lines[stops[i].line][0]+' '+(stops[i].platform+1)+'番';
export function sign(overlay,title,caption){
  part(overlay,'small',caption,'r-kicker');
  part(overlay,'h2',title);
}
const grade=['','初級','中級','上級'];
export function home(app){
  const {book}=app;
  const incomplete=book.stars.findIndex(s=>s===0);
  const next=app.next??(incomplete===-1?0:incomplete);
  const {body,overlay}=app.page('home',stops[next].line);
  const name=group(overlay,'r-nameplate');
  part(name,'span','FIVE BOMBER!','r-brand');
  part(name,'h1','星継ぎ鉄道');
  part(name,'small','THE STARLIGHT EXPRESS');
  const start=group(body,'r-start');
  const welcome=group(start,'r-welcome');
  part(welcome,'small','STATION　'+num(next+1,3)+' / 100');
  part(welcome,'h2',lineTitle(next));
  para(welcome,'答えを5つつないで出発。文字の切符で助けを借りられます。');
  button(start,book.arrivals?'続きを走る　→':'出発する　→',()=>app.begin(make('rail-stop',next+1,[next])),
    'r-primary r-depart','ひとり・時間制限なし','railStart');
  const grid=group(body,'r-home-grid');
  button(grid,'路線図',()=>app.map(stops[next].line),'r-mapLink',
    book.stars.filter(x=>x).length+' / 100駅　★ '+total(book),'railMap');
  button(grid,'今日の急行',()=>app.schedule(daily),'r-express','日替わりの3駅','railDaily');
  button(grid,'みんなで遊ぶ',()=>app.lobby(),'r-party','1台・通信　2〜5人','railFriends');
  button(grid,'星空杯',()=>app.schedule(league),'r-cup','月間ランキング','railCup');
  const foot=group(body,'r-tools');
  button(foot,'遊び方・練習',()=>app.info(),'','','railGuide');
  button(foot,'苦手を復習',()=>app.map(-2),'','','railWeak');
  button(foot,'従来の3ラウンドへ',()=>app.leaveClassic(),'r-original','NORMAL ／ HYPER','railOriginal');
}
export function schedule(app,mode,invitation){
  const {body,overlay}=app.page('brief',mode===daily?3:9);
  const data=invitation||make(mode,dateSeed(mode));
  sign(overlay,label(mode),invitation?'CHALLENGE':mode===daily?'DAILY EXPRESS':'MONTHLY CUP');
  const box=group(body,'r-sheet');
  part(box,'h3',invitation?'受け取った挑戦状　'+app.target+'点':mode===daily?'毎日0時に出題が変わります':'日本時間の月初に次のコースへ');
  for(const [n,i] of data.ids.entries()){
    const row=group(box,'r-between');
    part(row,'strong',num(n+1)+'　'+app.questions[i].cat);
    part(row,'small',grade[stops[i].tier]+'　'+(data.timed?'40秒':'制限なし'));
  }
  para(box,'各駅で異なる答えを5つ。直接入力で100点、切符を組み立てて60点。5つすべて直接入力すると100点のボーナス。');
  if(data.timed)para(box,'40秒を過ぎた駅の空きは得点になりません。到着したら次の駅の時計が動きます。');
  if(mode===league)para(box,'結果を見た後で今月の自己申告リーグに登録できます。得点の照合には答えの番号を使います。入力した文章は送りません。');
  const act=group(body,'r-actions');
  button(act,'出発する',()=>{
    if(!invitation&&data.seed!==dateSeed(mode)){
      app.schedule(mode);
      app.message('日付が変わったので、出題を更新しました。');
      return;
    }
    app.begin(data);
  },'r-primary','','railGo');
  if(mode===league)button(act,'順位を見る',()=>app.leaderboard());
  if(!invitation)button(act,'この3駅を練習',()=>app.begin(make('rail-school',data.seed,data.ids)));
}
export function lobby(app){
  const {body,overlay}=app.page('brief',2);
  sign(overlay,'みんなで遊ぶ','GROUP TICKET');
  const box=group(body,'r-sheet');
  part(box,'h3','1台で交代　／　おとなりリレー');
  para(box,'1人ずつ順番に答えて、力を合わせて3駅をつなぎます。時間制限はありません。');
  const rows=group(box,'r-actions');
  for(let n=2;n<=5;n++)button(rows,n+'人',()=>{
    const seed=app.randomSeed();
    app.begin(make('rail-local',seed,make(crew,seed).ids),{count:n});
  },'','', 'railLocal'+n);
  const link=group(body,'r-sheet');
  part(link,'h3','離れた場所から　／　2〜5人');
  para(link,'通信リレーは同じ列車で交代。急行戦は同じ3駅を各自40秒ずつで走ります。入力文字や名前は共有されません。');
  const actions=group(link,'r-actions');
  button(actions,'通信リレー',()=>app.join(crew),'r-primary','1答ずつ交代','railCrew');
  button(actions,'急行戦',()=>app.join(duel),'','得点を競う','railRace');
}
export function map(app,selected){
  const {book}=app;
  const {body,overlay}=app.page('map',Math.max(0,selected));
  sign(overlay,selected===-2?'苦手を復習':selected===-1?'お気に入り':lines[selected][0], '路線図　／　'+total(book)+' ★');
  const tabs=group(body,'r-lines');
  for(let n=0;n<10;n++)button(tabs,num(n+1)+' '+lines[n][0],()=>app.map(n),
    n===selected?'selected':'',lines[n][1],'railLine'+n);
  button(tabs,'お気に入り',()=>app.map(-1),selected===-1?'selected':'');
  button(tabs,'苦手を復習',()=>app.map(-2),selected===-2?'selected':'');
  const deck=group(body,'r-sheet');
  const rows=selected===-1?book.favorite:selected===-2?
    book.plays.map((p,i)=>p&&book.stars[i]<3?i:null).filter(i=>i!==null).sort((a,b)=>book.stars[a]-book.stars[b]||book.plays[b]-book.plays[a]):
    Array.from({length:10},(_,i)=>selected*10+i);
  if(!rows.length){
    para(deck,selected===-2?'復習する駅はありません。星が3つに届かなかった駅がここに並びます。':'各駅の右端にある「お気に入り」を押すと、もう一度挑戦したい問題を集められます。');
    button(deck,'最初の路線を見る',()=>app.map(0),'r-primary');
  }else{
    const actions=group(deck,'r-between');
    part(actions,'strong',rows.length+'駅');
    button(actions,'選んだ路線を練習',()=>app.begin(make('rail-school',app.randomSeed(),rows.slice(0,3))),'','先頭から最大3駅');
    for(const i of rows){
      const row=group(deck,'r-stop-row');
      const q=app.questions[i];
      part(row,'small',num(i+1,3)+'\n'+grade[q.tier]);
      const b=button(row,q.q,()=>app.begin(make('rail-stop',i+1,[i])),'r-stop-pick',stars(book.stars[i])+'　'+q.cat,'railStation'+i);
      b.title=lineTitle(i);
      app.fav(row,i,selected===-1?()=>app.map(selected):null);
    }
  }
}
export function info(app){
  const {body,overlay}=app.page('brief',4);
  sign(overlay,'車掌の手引き','FIRST JOURNEY');
  const sheet=group(body,'r-sheet');
  for(const [a,b] of [
    ['1　5つのことば','1問に5つの答えが必要です。例えば曜日なら「月」と「げつようび」は同じ1答。間違えてももう一度答えられます。'],
    ['2　文字の切符','入力が難しいときは切符を開いて、手がかりから活字を順に選んでください。迷ったら「1枚だけ教えて」。答えを見るとその車両は0点です。'],
    ['3　駅に星を灯す','5両とも正解で星1つ。直接3答で星2つ、全問を自力で答えると星3つと100点のボーナス。練習や複数人の結果は星に加わりません。'],
    ['4　おかわり','手帳の記録から同じ駅にもう一度挑戦。星を集めると列車を塗り替えられます。今日の急行と星空杯は各駅40秒です。']
  ]){part(sheet,'h3',a);para(sheet,b);}
  button(body,'曜日の問題で練習する',()=>app.begin(make('rail-school',3,[0])),'r-primary','','railLearner');
}
export function notebook(app){
  const {book}=app;
  const {body,overlay}=app.page('brief',1);
  sign(overlay,'乗車手帳',book.arrivals+' 便　／　'+book.stars.filter(x=>x>0).length+' 駅制覇');
  const count=total(book);
  const desk=group(body,'r-sheet');
  part(desk,'h3','車体の色　★ '+count+' / 300');
  const swatches=group(desk,'r-swatches');
  for(const [i,[name,need,ink,light]] of paints.entries()){
    const b=button(swatches,name,async()=>{
      const d=await save(a=>{a.paint=i;});
      if(d)app.notebook();else app.blocked();
    },'',need>count?'★ '+need+' で解放':i===book.paint?'運行中':'選ぶ','railPaint'+i);
    b.disabled=need>count;b.setAttribute('aria-pressed',String(i===book.paint));
    b.style.setProperty('--chassis',ink);b.style.setProperty('--trim',light);
  }
  const archive=group(body,'r-sheet');
  part(archive,'h3','最近の旅　／　直近24便');
  if(!book.recent.length)para(archive,'終点に着くと、答えた順に旅を振り返れます。');
  for(const trip of book.recent){
    const run=unfold(trip);
    if(!run)continue;
    button(archive,stamp(trip.at)+'　'+label(run.spec.mode)+'　'+trip.points+'点',
      ()=>app.recap(run,true,{}, {count:trip.seats}),'r-file',run.spec.ids.map(i=>app.questions[i].cat).join('・'));
  }
  const other=group(body,'r-sheet');
  const orig=app.currentBest();
  part(other,'h3','従来の3ラウンド　／　最高 '+(orig===null?'記録を保護中':orig+'点'));
  para(other,'以前の別サイトの記録は元の場所に残ります。ここには自分で確認した最高点だけをメモできます。順位、星、自己ベストには加算しません。');
  if(book.otherBest!==null)para(other,'以前の記録　'+book.otherBest+'点');
  const form=part(other,'form',null,'r-actions');
  const input=part(form,'input');
  Object.assign(input,{type:'number',min:'0',max:'300',step:'10',required:true,placeholder:'0〜300点',inputMode:'numeric'});
  input.setAttribute('aria-label','以前の最高点メモ');
  form.onsubmit=async e=>{
    e.preventDefault();
    const n=input.valueAsNumber;
    if(n%10!==0||n<0||n>300)return;
    const data=await save(d=>{d.otherBest=Math.max(d.otherBest||0,n);});
    if(data)app.notebook();else app.blocked();
  };
  part(form,'button','最高点をメモ');
  if(!read())app.blocked();
}
