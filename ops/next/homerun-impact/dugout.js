import {arsenal,parks,venue,atMonth,windFor} from './mound.js';
import {games,tour,careerName,grade,points,fresh,incoming,config,windLine} from './season.js';
import {diagram,diamond,parkCard,chartPitch} from './diagrams.js';
import {battle} from './battery.js';

export const $=id=>document.getElementById(id);
export function put(parent,tag,text,cls){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  parent.append(node);
  return node;
}
export function press(parent,text,cb,id,cls){
  const el=put(parent,'button',text,cls);el.onclick=cb;
  if(id)el.id=id;
  return el;
}
export function select(parent,text,values,v,id,cb){
  const label=put(parent,'label',text,'nlField');
  const sel=put(label,'select');sel.id=id;
  for(const [i,name] of values.entries()){
    const opt=put(sel,'option',name);opt.value=i;opt.selected=i===v;
  }
  sel.onchange=()=>cb(+sel.value);
  return sel;
}
function scale(parent,label,input,key,min,max,unit,onchange){
  const line=put(parent,'label',null,'nlSlider');
  put(line,'span',label);
  const el=put(line,'input');
  el.id='night-'+key;el.type='range';el.min=min;el.max=max;el.value=input[key];
  const val=put(line,'b',el.value+unit);
  el.oninput=()=>{input[key]=Number(el.value);val.textContent=el.value+unit;onchange()};
}
const labelMap=['OPEN','200','9回','育成','練習','通信'];
const compact=['飛距離','超速球','逆転','成長','研究室','投打対戦'];
export class Dugout{
  constructor(manager){
    this.m=manager;this.card=manager.card;
    this.api=manager.api;
    this.dialog=$('nightBox');this.body=$('nightBody');this.tabs=$('nightTabs');
    this.state=fresh('yard',0,this.card.v);
    $('nightOpen').onclick=()=>this.open();
    $('nightClose').onclick=()=>this.close();
    this.dialog.oncancel=e=>{e.preventDefault();this.close()};
    this.dialog.addEventListener('keydown',e=>e.stopPropagation());
    this.dialog.addEventListener('close',()=>{if(!this.dialog.open)manager.host.resume()});
    this.dialog.addEventListener('click',e=>{if(e.target===this.dialog)this.close()});
    const a=incoming(this.api);
    if(a||this.api?.roomInvite?.(battle)){
      this.pending={...fresh(a?.name||'battle',a?.park||2,this.card.v),...a};
    }
  }
  ready(){
    $('nightOpen').disabled=false;
    if(this.pending){
      this.state=this.pending;
      this.open(true);this.pending=null;
    }
  }
  close(){
    if(this.dialog.open)this.dialog.close();
    if(this.m.session&&!this.m.session.duel)this.m.host.title();
  }
  dismissPoster(){
    const anchor=$('nightPoster');
    if(anchor)window.asobiShare?.remove?.(anchor);
  }
  init(title,caption){
    this.dismissPoster();
    $('nightHeading').textContent=title;$('nightCaption').textContent=caption;
    this.body.replaceChildren();this.body.scrollTop=0;
    this.tabs.replaceChildren();this.tabs.hidden=true;
    $('nightAction').replaceChildren();
    this.m.host.modal(this.dialog);
  }
  open(keep=false){
    const v=this.card.v;
    if(!keep){
      const i=parks.indexOf($('stadiumSelect').value);
      this.state=fresh(this.state.name,Math.max(0,i),v);
    }
    this.init('ナイトリーグ','HOME RUN  /  NIGHT LEAGUE');
    this.tabs.hidden=false;
    for(const [j,name] of Object.keys(games).entries()){
      const tab=press(this.tabs,null,()=>{
        if(this.state.name!==name||this.state.target!=null){
          this.state=fresh(name,this.state.park,this.card.v);
          this.panel();
        }
      },'night-'+name);
      tab.dataset.mode=name;
      put(tab,'i',labelMap[j]);put(tab,'span',compact[j]);
    }
    this.panel();
  }
  panel(){
    const r=this.state,v=this.card.v,b=this.body;
    const {name}=r,training=name==='rookie',lab=name==='lab',room=name==='battle';
    const [title,len,unit,desc]=games[name];
    const locked=r.target!=null;
    this.tabs.querySelectorAll('button').forEach(t=>t.setAttribute('aria-pressed',t.dataset.mode===name));
    b.replaceChildren();
    const head=put(b,'div',null,'nlHeadline');
    put(head,'h3',title);put(head,'span',len);
    if(locked){
      const bar=put(b,'div',null,'nlIncoming');put(bar,'b','挑戦状  ·  目標 '+r.target+unit);
      press(bar,'通常の条件へ',()=>{this.state=fresh(name,r.park,v);this.panel()},'nightDismiss');
    }
    put(b,'p',desc,'nlDesc');
    const body=put(b,'div',null,'nlSplit');
    const left=put(body,'div');
    const park=training?tour[r.node][2]:room?2:r.park;
    if(training||room||locked)put(left,'b',venue(park),'nlVenue');
    else select(left,'球場',parks.map((_,i)=>venue(i)),park,'nightPark',i=>{r.park=i;this.panel();$('nightPark').focus()});
    if(!lab)parkCard(left,park);
    const right=put(body,'div',null,'nlData');
    if(lab)this.clinic(left,right);
    else if(training)this.career(right);
    else if(room){
      put(right,'h4','通信ルーム');
      put(right,'p','1Pが先攻、2Pが後攻。打席と打ち方はタイトルの設定を使います。全員ミートS・パワーS。');
      put(right,'p','投手は9コースから選択。全てストライクなので、見送りは0塁打です。打撃を両端末で再現し、判定が揃ったら交代。');
    }else{
      const best=name==='yard'?v.distances[park]:v[name];
      const local=put(right,'div',null,'nlPB');
      if(name==='yard'){
        put(local,'span',locked?'この球場の自己ベスト':Math.floor(r.seed%100)+'月の自己ベスト');
        const n=locked?best:v.month===r.seed?v.marks[park]:0;
        put(local,'strong',n?n+' m':'—');
        if(!locked)put(right,'p','この球場の歴代最長 '+(best?best+' m':'—'));
        put(right,'p','スタンドに入った本塁打は、同じ回転・風で地表まで飛んだ場合の推定距離。月間順位への参加は結果画面で選べます。');
      }else{
        put(local,'span','自己ベスト');
        put(local,'strong',best?best+unit:'—');
        put(right,'p',name==='clutch'?'カウントは打者ごと。4ボールで四球、2ストライク後のファウルは継続。3点で同点、4点でサヨナラ。':'到達は約346 ms。投球前に狙いを中央へ戻し、青い輪が重なる瞬間に離そう。');
      }
    }
    if(!lab)put(left,'p',windLine(windFor(config(v,r))),'nlWind');
    if(park===2)put(left,'p','高いフライはドームの天井で跳ねます。反射した打球も守備の対象です。');
    if(this.card.locked)put(b,'p','保存を保護するため、今回の記録はこの画面内のみです。','nlError');
    if(!room){
      const prefs=put(b,'div',null,'nlPreferences');
      put(prefs,'span',($('hand').value==='-1'?'左打ち':'右打ち')+'・'+($('strong').getAttribute('aria-pressed')==='true'?'強振':'ミート打ち'));
      put(prefs,'span',lab?'研究用・記録なし':'通常スコアと別枠');
    }
    $('nightAction').replaceChildren();
    const go=press($('nightAction'),room?'通信ルームを開く':locked?'同じ条件で挑む':'打席に立つ',()=>{
      if(room){this.m.online();return}
      if(r.name==='yard'&&!locked&&r.seed!==atMonth()){
        r.seed=atMonth();this.panel();
        put(this.body,'p','月が変わりました。風とコースをご確認ください。','nlError');return;
      }
      const spec=config(this.card.v,r);
      this.m.begin(spec);
    },'nightGo','primary');
    go.disabled=training&&v.clears<r.node;
    b.scrollTop=0;
  }
  career(parent){
    const r=this.state,v=this.card.v;
    put(parent,'h4',careerName(v.clears)+'　'+v.clears+' / 11');
    select(parent,'試合',tour.slice(0,Math.min(tour.length,v.clears+1)).map(([n],i)=>(i+1)+' · '+n),
      r.node,'nightNode',i=>{r.node=i;this.panel();$('nightNode').focus()});
    put(parent,'p','条件　'+tour[r.node][1],'nlCondition');
    put(parent,'span','成長ポイント　'+points(v));
    const line=put(parent,'div',null,'nlStats');
    for(const k of ['meet','power']){
      const text=(k==='meet'?'ミート ':'パワー ')+grade(v[k])+(v[k]===5?'':' ＋');
      press(line,text,()=>{this.card.train(k);this.panel()},'nightTrain-'+k).disabled=v[k]>=5||!points(v);
    }
    if(v.clears<10)put(parent,'small','初達成で＋1。Sまで育てられます。');
  }
  clinic(left,right){
    const {test:t,seed}=this.state;
    const box=diagram(left,'指定球種の横と正面からの軌道',400,119);
    const show=()=>chartPitch(box,t.kind,t.speed,t.dx,t.dy,seed);
    select(left,'球種',arsenal.map(k=>k[0]),t.kind,'nightKind',i=>{
      t.kind=i;t.speed=Math.round((arsenal[i][1]+arsenal[i][2])/2);
      this.panel();$('nightKind').focus();
    });
    put(left,'p',arsenal[t.kind][6]);
    select(left,'練習速度',['40%','70%','100%'],[.4,.7,1].indexOf(t.rate),'nightRate',i=>t.rate=[.4,.7,1][i]);
    scale(right,'球速',t,'speed',arsenal[t.kind][1],arsenal[t.kind][2],' km/h',show);
    scale(right,'横・右が＋',t,'dx',-54,54,' cm',show);
    scale(right,'高さ',t,'dy',42,161,' cm',show);
    if(this.state.park!==2){
      scale(right,'横風・右が＋',t,'cross',-9,9,' m/s',show);
      scale(right,'追い風',t,'carry',-9,9,' m/s',show);
    }else put(right,'p','ドーム内は無風です。');
    show();
  }
  poster(parent,r){
    if(!window.asobiShare?.mount||r.name==='lab')return;
    // Results are the player's own. Do not pass room numbers, seeds,
    // opponents, anonymous player identifiers or the invitation hash.
    const mine=r.rows.filter((_,i)=>!r.duel||r.duel.index===i%2);
    const anchor=put(parent,'span');
    anchor.hidden=true;anchor.id='nightPoster';
    const v=this.card.v;
    const previous=r.name==='yard'?v.distances[r.park]:
      ['clutch','rush'].includes(r.name)?v[r.name]:this.api?.book?.()?.best?.[r.data.mode]?.score;
    const best=Math.max(r.score,previous||0);
    window.asobiShare.mount(anchor,'homerun-impact',[
      r.score+' '+r.unit, 'ナイトリーグ　'+r.label,
      venue(r.park), '安打 '+mine.filter(m=>m.bases).length+'　HR '+mine.filter(m=>m.bases===4).length,
    ],{imageOnly:true,best:r.label+' '+best+' '+r.unit});
    // The legacy score sheet is scoped to ordinary modes only.
    for(const action of parent.querySelectorAll('#nightPoster + .asobi-share-result button')){
      if(action.textContent==='成績・XP')action.remove();
    }
  }
  end(){
    const r=this.m.session;
    const mine=r.duel?.index;
    const records=r.rows.filter((_,i)=>mine==null||mine===i%2);
    let label=r.won?'目標達成！':'次の一振りへ';
    if(r.target!=null)label=r.won?'挑戦成功！':r.score===r.target?'同点':'あと'+(r.target-r.score+1)+r.unit;
    else if(r.inning)label=r.won?'逆転サヨナラ！':r.score===3?'同点で終了':'試合終了';
    else if(r.name==='lab')label='練習終了';
    else if(r.name==='yard'&&r.won)label='スタンドイン！';
    else if(r.name==='rookie')label=r.won&&r.node===10?'全試合達成！':r.won?'課題クリア！':'もう一度挑戦';
    this.init(label,venue(r.park)+'  /  '+r.label);
    const b=this.body;
    const block=put(b,'div',null,'nlSummary');
    const c=diagram(block,'打球コース。金色は本塁打、緑は安打、赤はアウト',190,125);
    diamond(c,r.park,190,125,records);
    const stats=put(block,'div');
    put(stats,'span',r.inning?'9回裏・相手3点':r.name==='lab'?'バットに当たった回数':r.name==='yard'?'最長本塁打':'合計塁打');
    put(stats,'strong',r.score+' '+r.unit);
    put(stats,'span','安打 '+records.filter(v=>!!v.bases).length+'　HR '+records.filter(v=>v.bases===4).length);
    const actions=put(b,'div',null,'nlActions');
    press(actions,'もう一度',()=>{
      if(r.monthly&&r.seed!==atMonth()){
        this.m.host.title();
        this.state.seed=atMonth();
        this.open(true);
        put(this.body,'p','月が変わりました。風とコースをご確認ください。','nlError');
        return;
      }
      this.m.begin(config(this.card.v,this.state));
    },'nightAgain','primary');
    press(actions,r.name==='rookie'?'成長・試合選択':r.name==='lab'?'練習条件':'種目を選ぶ',()=>{
      this.m.host.title();
      if(r.goal&&r.won)this.state.node=Math.min(10,r.node+1);
      this.open(true);
    },'nightBack');
    if(['yard','clutch','rush'].includes(r.name)&&this.api){
      press(actions,'挑戦状',()=>this.api.share(r.data),'nightShare');
      if(r.monthly&&r.seed===atMonth()&&r.score>0){
        press(actions,'月間順位',()=>this.api.league({...r.data,limit:300}),'nightLeague');
      }
    }
    this.poster(b,r);
    if(r.goal){
      put(b,'p',r.goal[1]+'　'+Math.min(r.progress,r.goal[4])+' / '+r.goal[4]+'　'+careerName(this.card.v.clears)+'・残り '+points(this.card.v)+' pt','nlCondition');
    }
    if(this.card.locked)put(b,'p','この端末の保存を保護しています。','nlError');
    const recap=put(b,'ol',null,'nlRows');recap.id='nightRows';
    for(const [i,row] of r.rows.entries()){
      const li=put(recap,'li',null,row.bases===4?'nlHR':'');
      const line=put(li,'div');
      put(line,'b',(i+1)+'　'+row.label+'　'+(row.distance?row.distance+' m':''));
      put(line,'span',arsenal[row.kind][0]+' '+row.pitch.speed+' km/h　'+
        (row.timing!=null?Math.round(row.timing*1000)+' ms':'見送り'));
      if(row.speed){
        const flight=(row.angle??0)+'°　'+row.speed+' km/h';
        put(line,'span',flight+(row.spin?'　'+Math.round(Math.hypot(row.spin.back,row.spin.side)*30/Math.PI)+' rpm':''));
      }
      if(row.domeHit)put(line,'span','天井に接触');
      if(row.reel)press(li,'再生',()=>this.m.host.review(row.reel),'nightReplay-'+i);
    }
    put(b,'p','判定時刻は早いと−、遅いと＋。飛距離は1 m単位。','nlDesc');
  }
}
