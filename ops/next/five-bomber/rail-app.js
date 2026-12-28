import {crew,duel,league,daily,dateSeed,make,stops,record,int} from './rail.js';
import {baseline,read,arrive,favorite,total,paints} from './book.js';
import {viewport} from './engine.js';
import {room,Trip} from './signals.js';
import {home,map,lobby,notebook,info,schedule,button,part,para,group,label,sign,stars,lineTitle} from './station.js';
const $=key=>document.getElementById(key);

class Express {
  constructor(base){
    Object.assign(this,base);
    this.api=window.AsobiNext;
    this.clock=window.AsobiRoom.clock;
    this.animation=viewport(this.station,this.clock);
    this.slot=$('railRoom');
    this.status=$('railStatus');
    this.book=baseline();
    this.overlay=$('railOverlay');
    this.body=$('railBody');
    this.card=$('railCard');
    this.questions=stops.map(q=>this.bank.find(a=>a.id===q.id));
    this.homeButton=$('railHome');
    this.bookButton=$('railBook');
    this.homeButton.onclick=()=>this.trip?this.break():this.home();
    this.bookButton.onclick=()=>this.notebook();
    this.version=0;
    this.clockId=0;
    this.first=true;
    addEventListener('storage',()=>{this.book=baseline();});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&this.trip&&!this.trip.live&&!this.clock.paused&&!this.stopping)this.break();
    });
  }
  arrive(){
    if(this.first){
      this.first=false;
      for(const m of [crew,duel]){
        if(this.api.roomInvite(m)){this.lobby();this.join(m);return;}
      }
      const c=this.api.challenge('rail-link');
      if(c&&c.params.v===1&&int(c.score,0,1800)&&typeof c.params.path==='string'&&/^\d{1,2}(?:,\d{1,2}){0,2}$/.test(c.params.path)){
        try{
          const race=make('rail-link',c.seed,c.params.path.split(',').map(Number));
          if(c.score>600*race.ids.length)throw Error();
          this.target=c.score;schedule(this,'rail-link',race);return;
        }catch{}
      }
      if(location.hash==='#map'){this.map(0);return;}
      if(location.hash==='#rail-school'){this.begin(make('rail-school',3,[0]));return;}
      if(location.hash==='#daily'){this.schedule(daily);return;}
    }
    this.home();
  }
  active(){return Boolean(this.trip);}
  randomSeed(){return 1+crypto.getRandomValues(new Uint32Array(1))[0]%2147483646;}
  message(msg){this.status.textContent=msg;}
  blocked(){this.message('保存領域を確認できません。元のデータを保護して、記録せずに続けます。');}
  page(mode,line,lit=[true,true,true,true,true]){
    this.version++;
    this.clock.clearTimeout(this.clockId);
    this.overlay.replaceChildren();this.body.replaceChildren();
    this.status.textContent='';
    this.card.dataset.mode=mode;
    const busy=this.trip?.live;
    this.homeButton.setAttribute('aria-label',this.trip?'一休み':'出発ホームへ');
    this.homeButton.hidden=!!busy||mode==='home';
    this.homeButton.querySelector('span').textContent=this.trip?'一休み':'出発ホーム';
    this.bookButton.hidden=!!this.trip||mode!=='home';
    this.station.scrollTop=0;
    this.body.inert=false;
    this.body.scrollTop=0;
    scrollTo(0,0);
    this.animation.scene(line,this.book.paint,lit,mode!=='play'||!this.trip?.play.n);
    return this;
  }
  clear(){
    this.trip?.stop();this.trip=null;
    this.keyboard=false;
    if(this.stopping){this.stopping=false;AsobiRoom.resume();}
    this.book=baseline();
  }
  home(){
    this.clear();
    this.returnToReport=null;
    this.api.closeRoom();
    home(this);
    if(!read())this.blocked();
  }
  leaveClassic(){
    this.clear();this.animation.stop();this.classic();
  }
  map(n){this.clear();map(this,n);}
  lobby(){this.clear();lobby(this);}
  notebook(){this.clear();notebook(this);}
  info(){this.clear();info(this);}
  schedule(mode){this.clear();schedule(this,mode);}
  join(mode){room(this,mode);}
  leaderboard(r){
    const canSend=r?.spec.seed===dateSeed(league)&&r.spec.mode===league;
    this.api.league({label:'星継ぎ鉄道　星空杯',mode:league,unit:'点',
      score:canSend?r.points:undefined,proof:canSend?record(r):undefined});
  }
  begin(spec,seat={count:1}){
    this.clear();
    if(spec.mode!==crew&&spec.mode!==duel)this.api.closeRoom();
    this.trip=new Trip(this,spec,seat);
    this.api?.activity?.('start');
    this.trip.start();
  }
  break(){
    const t=this.trip;
    if(!t||t.live||this.stopping)return;
    this.stopping=true;
    const focused=document.activeElement;
    AsobiRoom.pause();
    const mask=group(this.card,'r-pause');
    mask.setAttribute('role','dialog');mask.setAttribute('aria-modal','true');mask.setAttribute('aria-label','一時停止');
    const box=group(mask,'r-sheet');
    const inputs=[...this.card.children].filter(el=>el!==mask);
    inputs.forEach(el=>el.inert=true);
    const release=()=>{
      inputs.forEach(el=>el.inert=false);
      mask.remove();this.stopping=false;AsobiRoom.resume();
    };
    part(box,'h2','一時停止');
    para(box,'途中で降りると、この旅の得点は残りません。');
    const resume=()=>{
      release();
      if(focused?.isConnected)focused.focus({preventScroll:true});
    };
    const next=button(box,'運転を再開',resume,'r-primary','','railResume');
    button(box,'最初から',()=>{release();this.begin(t.play.spec,t.seat);});
    button(box,'出発ホームへ',()=>{release();this.home();},'','','railAbort');
    mask.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();resume();}});
    next.focus({preventScroll:true});
  }
  fav(parent,i,updated){
    const b=button(parent,'',async()=>{
      b.disabled=true;
      const value=await favorite(i);
      b.disabled=false;
      if(!value){this.blocked();return;}
      this.book=value;
      display();updated?.();
    },'r-favorite');
    b.setAttribute('aria-label',this.questions[i].q+'をお気に入り');
    const display=()=>{
      const on=this.book.favorite.includes(i);
      b.setAttribute('aria-pressed',String(on));
      b.textContent=on?'★':'☆';
    };
    display();
  }
  brief(t){
    const ticket=t.play.tickets.at(-1);
    const {body,overlay}=this.page('brief',stops[ticket.q].line,ticket.answers.map(v=>v.k<=1));
    sign(overlay,t.play.points+' 点',lineTitle(ticket.q));
    this.review(body,ticket,false);
    button(body,'次の駅へ　→',()=>{t.waiting=false;t.start();},'r-primary','','railNext');
  }
  review(parent,row,practice){
    const q=this.questions[row.q];
    const card=group(parent,'r-sheet');
    const head=group(card,'r-between');
    part(head,'strong',lineTitle(row.q)+'　'+stars(row.stars));
    this.fav(head,row.q);
    part(card,'h3',q.q);
    const chips=group(card,'r-chips');
    for(const {k,a} of row.answers){
      const name=a===-1?'時間切れ':q.answers[a].term;
      part(chips,'span',name+' '+[100,60,0,0][k]+'点',k>1?'r-pale':'');
    }
    if(row.bonus)para(card,'自力で5両を連結　＋100点','r-reward');
    para(card,q.why);
    const list=part(card,'details');
    part(list,'summary',q.answers.length+'通りの正解を表示');
    para(list,q.answers.map(x=>x.term).join('、'));
    if(practice)button(card,'この駅を練習する',()=>practice([row.q],row.q+1),'r-review');
  }
  async finish(t){
    if(this.trip!==t||!t.play.done)return;
    const r=t.play,training=t.mode==='rail-school';
    const before=total(this.book);
    this.trip=null;
    this.keyboard=false;
    const generation=this.version;
    const result={};
    this.body.inert=true;
    this.message('到着。乗車記録を確認中…');
    if(!training){
      const did=await arrive(r,t.proofId,t.seat.count);
      const title=label(t.mode)+(r.spec.ids.length===1?'・'+lineTitle(r.tickets[0].q):'');
      const score=await Promise.resolve().then(()=>this.api.finish({id:t.proofId,mode:t.mode,score:r.points,unit:'点',label:title,
        won:r.tickets.every(s=>s.stars>0),highlight:r.tickets.every(s=>s.stars===3)})).catch(()=>null);
      if(this.version!==generation)return;
      result.fail=!did||!score;
      if(did){
        this.book=did;
        result.unlocked=paints.filter(([,limit])=>limit>before&&limit<=total(did)).map(x=>x[0]);
      }
      result.score=score;
      if(t.mode==='rail-stop'){
        const i=r.tickets[0].q;
        this.next=r.tickets[0].stars?(i+1)%100:i;
      }
    }
    if(this.version===generation)this.recap(r,false,result,t.seat);
  }
  recap(r,past=false,result={},seat={count:1}){
    const {body,overlay}=this.page('recap',stops[r.tickets.at(-1).q].line,r.tickets.at(-1).answers.map(x=>x.k<=1));
    const mode=r.spec.mode,training=mode==='rail-school',live=[crew,duel].includes(mode)&&!past;
    const status=past?'旅の記録':training?'練習終了':r.tickets.every(x=>x.stars)?'全車両 連結成功':'終点に到着';
    sign(overlay,r.points.toLocaleString('ja')+' 点',label(mode)+'　／　'+status);
    const facts=group(body,'r-summary');
    const first=r.tickets.reduce((sum,x)=>sum+x.first,0);
    const solved=r.tickets.reduce((sum,x)=>sum+x.rights,0);
    part(facts,'strong','正解 '+solved+' / '+r.n);
    part(facts,'strong','自力 '+first+' 答');
    part(facts,'strong',stars(Math.min(...r.tickets.map(t=>t.stars))));
    if(training)para(body,'練習のため、乗車手帳・星・成績に記録しません。','r-footnote');
    if([crew,duel,'rail-local'].includes(mode))para(body,'みんなの記録です。個人の駅の星には加算されません。','r-footnote');
    if(result.score?.item){
      const {better,prev,item}=result.score;
      para(body,(better||!prev?'自己ベスト！　':'自己ベスト '+prev.score+'点　')+
        (prev?'前のベストと '+(item.score>=prev.score?'+':'')+(item.score-prev.score)+'点':'初めての記録'),'r-reward');
    }
    if(result.unlocked?.length)para(body,'列車の色を獲得　'+result.unlocked.join('・'),'r-reward');
    const actions=group(body,'r-actions');
    if(mode==='rail-link'&&!past&&Number.isFinite(this.target)){
      const delta=r.points-this.target;
      para(body,'招待者 '+this.target+'点　'+(!delta?'引き分け':Math.abs(delta)+'点'+(delta>0?'リード':'差')),'r-reward');
    }
    if(live)button(actions,'部屋の結果・再戦',()=>this.join(mode),'r-primary');
    else if(mode==='rail-stop'&&r.tickets[0].stars>0){
      const i=(r.tickets[0].q+1)%100;
      button(actions,'次の駅へ →',()=>this.begin(make('rail-stop',i+1,[i])),'r-primary','','railNext');
    }
    if(!live&&!past)button(actions,'もう一度',()=>this.begin(r.spec,seat),'','','railRetry');
    if(mode===league&&!past&&r.spec.seed===dateSeed(league))button(actions,'月間順位・登録',()=>this.leaderboard(r),'r-primary','','railPost');
    const practice=(ids,seed)=>{
      this.returnToReport=()=>{this.returnToReport=null;this.recap(r,past,result,seat);};
      this.begin(make('rail-school',seed,ids));
    };
    if(past)button(actions,'同じ問題で練習',()=>practice(r.spec.ids,r.spec.seed));
    button(actions,'旅を再生',()=>this.rewatch(r,past,result,seat),'','','railReplay');
    if(!training){
      const challenge={mode:'rail-link',label:'星継ぎ鉄道・'+r.tickets.length+'駅',seed:r.spec.seed,unit:'点',score:r.points,
        params:{v:1,path:r.spec.ids.join(',')}};
      const exportRow=group(body,'r-actions');
      button(exportRow,'同じ駅へ招待',()=>this.api.share(challenge),'','時間制限なしの挑戦状','railShare');
      button(exportRow,'記念きっぷを作る',async()=>{
        try{
          const {postcard}=await import('./postcard.js');
          postcard(this,r,challenge);
        }catch{this.message('画像の読み込みに失敗しました。再度お試しください。');}
      },'','保存・共有','railPhoto');
    }
    if(training&&this.returnToReport)button(actions,'元の結果に戻る',this.returnToReport,'','','railReturnReport');
    for(const row of r.tickets)this.review(body,row,live||training?null:practice);
    if(result.fail)this.blocked();
  }
  rewatch(r,past,result,seat){
    const {body,overlay}=this.page('replay',stops[r.spec.ids[0]].line,[]);
    const row=group(overlay,'r-stage-title');
    const stage=part(row,'strong');
    part(row,'small','REPLAY');
    const p=part(body,'h2','');
    const words=group(body,'r-picked');
    const slider=part(body,'input',null,'r-scrub');
    slider.type='range';slider.min='0';slider.max=String(r.n);slider.step='1';
    slider.setAttribute('aria-label','何両目まで再生');
    const tools=group(body,'r-actions');
    let frame=0,paused=false;
    const show=()=>{
      this.clock.clearTimeout(this.clockId);
      const ix=Math.max(0,Math.ceil(frame/5)-1),v=r.tickets[ix];
      const q=this.questions[v.q];
      stage.textContent=lineTitle(v.q)+'　'+frame+' / '+r.n;
      p.textContent=q.q;words.replaceChildren();
      const done=v.answers.slice(0,frame-ix*5);
      for(const {a} of done)part(words,'span',a===-1?'―':q.answers[a].term,'r-lit');
      this.animation.scene(stops[v.q].line,this.book.paint,done.map(x=>x.k<=1));
      slider.value=String(frame);
      if(frame===r.n)paused=true;
      pause.textContent=paused?'再生':'停止';
      if(!paused)this.clockId=this.clock.setTimeout(()=>{frame++;show();},920);
    };
    const pause=button(tools,'停止',()=>{if(frame===r.n)frame=0;paused=!paused;show();});
    slider.oninput=()=>{paused=true;frame=Number(slider.value);show();};
    button(tools,'結果に戻る',()=>this.recap(r,past,result,seat),'r-primary','','railAgain');
    show();
  }
}
export function connect(base){return new Express(base);}
