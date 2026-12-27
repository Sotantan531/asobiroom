import {crew,duel,step,target,depart,record,make} from './rail.js';
import {id,remember,resume,unfold} from './book.js';
import {part,group,button,label,para,lineTitle} from './station.js';
import {ticket,crossing} from './tickets.js';

const duration=40000;
const occupied=s=>s.history.slice(s.n-s.n%5).map(a=>a.k<=1);
export class Trip{
  constructor(app,spec,seat){
    this.app=app;
    const live=spec.mode===duel||spec.mode===crew;
    const rush=spec.mode===duel;
    this.live=live;
    this.coop=spec.mode===crew;
    this.rush=rush;
    this.seat=seat;
    this.proofId=id();
    this.clock=app.clock;
    this.play=depart(spec);
    this.deadline=0;
    this.waiting=false;
    this.sending=false;
    this.received=seat.backlog||0;
    this.tips=new Set();
    this.hints=new Set();
    this.timer=0;
    this.pausedAt=0;
    if(rush){
      const old=resume(spec.seed,seat.index,seat.turn);
      if(old){
        this.play=unfold(old.entry);
        this.deadline=old.finishBy;
        this.proofId=old.entry.code;
      }
    }
  }
  get mode(){return this.play.spec.mode;}
  get active(){return this.app.trip===this;}
  get actor(){return this.play.n%this.seat.count;}
  get mine(){return !this.coop||this.actor===this.seat.index;}
  get wall(){return this.rush?Date.now():this.clock.performance.now();}
  get field(){return this.play.spec.ids[Math.floor(this.play.n/5)];}
  get open(){return this.active&&!this.waiting&&!this.play.done&&!this.sending&&!this.received;}
  stop(){
    this.clock.cancelAnimationFrame(this.timer);
    this.timer=0;
  }
  checkpoint(){
    if(this.rush)remember(this.play,this.seat.index,this.seat.turn,this.proofId,this.deadline);
  }
  start(){
    if(this.play.done){this.end();return;}
    if(!this.deadline)this.deadline=Math.round(this.wall+duration);
    this.station();
    this.checkpoint();
  }
  station(){
    this.stop();
    this.waiting=false;
    const {app}=this;
    const index=this.field,q=app.questions[index];
    const {body,overlay}=app.page('play',Math.floor(index/10),occupied(this.play));
    const row=group(overlay,'r-stage-title');
    part(row,'strong',lineTitle(index));
    part(row,'span',label(this.mode));
    this.score=part(row,'strong',this.play.points+' 点');
    const box=group(body,'r-quiz');
    const info=group(box,'r-between');
    this.who=part(info,'strong');
    this.counter=part(info,'b','', 'r-timer');
    const prompt=part(box,'h2',q.q,'r-question');
    prompt.id='railQuestion';
    const helper=part(box,'p',q.h,'r-hint');
    helper.id='railClue';
    this.picked=group(body,'r-picked');
    this.actions=group(body,'r-compose');
    this.controls();
    if(this.play.spec.timed){
      const tick=()=>{
        if(!this.active||this.play.done||this.waiting)return;
        const t=Math.max(0,this.deadline-this.wall);
        if(!t){this.expire();return;}
        const left=Math.ceil(t/1000);
        if(left!==this.t){
          this.t=left;
          this.counter.textContent=left+' 秒';
          this.counter.classList.toggle('r-warn',left<7);
          if(left<=5)this.app.tone(510,.046,'sine',.025);
        }
        this.timer=this.clock.requestAnimationFrame(tick);
      };
      this.t=-1;tick();
    }else this.counter.textContent='時間制限なし';
  }
  expire(){
    if(!this.active||!this.play.spec.timed||this.play.done)return;
    const missed=this.play.n;
    do{this.play=step(this.play,{n:this.play.n,k:3,a:-1});}while(this.play.n%5);
    this.advance(missed,'時間切れ。残りの車両は0点です。');
  }
  controls(){
    const {play,app,actions,picked,seat}=this;
    const {n,used}=play;
    const q=app.questions[this.field];
    const i=this.actor,who=this.mine&&this.coop?'あなた':(i+1)+'P';
    const current=this.coop||this.mode==='rail-local';
    this.who.textContent=(current?who+'の番　':'')+(Math.floor(n/5)+1)+' / '+play.spec.ids.length+' 駅　'+q.cat;
    this.score.textContent=play.points+' 点';
    picked.replaceChildren();
    const answers=play.history.slice(n-n%5);
    for(let j=0;j<5;j++){
      const row=answers[j];
      const cell=part(picked,'span',row?(row.a<0?'―':q.answers[row.a].term):String(j+1),row?row.k===2?'r-skipped':'r-lit':j===used.length?'r-now':'');
      if(row)cell.title=row.k===2?'お手本':row.k===1?'切符で正解':'直接入力';
    }
    actions.replaceChildren();
    app.message('');
    if(!this.open||!this.mine){
      para(actions,this.received?'運行記録を読み込み中…':this.sending?'車両を連結中…':who+'が答えています。次は'+((i+1)%seat.count+1)+'P。','r-wait');
      return;
    }
    const form=part(actions,'form',null,'r-word');
    const input=part(form,'input');
    input.id='railWord';
    Object.assign(input,{maxLength:48,autocomplete:'off',spellcheck:false,placeholder:'答えを1つ入力',enterKeyHint:'send'});
    input.setAttribute('aria-label','答え');
    input.setAttribute('aria-describedby','railQuestion railClue');
    input.setAttribute('autocorrect','off');
    if(['square','divisors','primes','two','dice','fibonacci','bowling','dartboard'].includes(q.id))input.inputMode='numeric';
    let composing=false,justComposed=-100;
    input.addEventListener('compositionstart',()=>{composing=true;});
    input.addEventListener('compositionend',()=>{composing=false;justComposed=performance.now();});
    input.onkeydown=e=>{if(e.key==='Enter'&&(composing||e.isComposing||e.keyCode===229))e.preventDefault();};
    const submit=part(form,'button','連結','r-primary');submit.id='railAnswer';
    // Replace the field only when the answer is accepted. An IME typo can
    // be corrected in place without retyping the whole answer.
    form.onsubmit=e=>{
      e.preventDefault();
      if(composing||performance.now()-justComposed<38||!this.open||this.play.n!==n)return;
      const a=app.lookup(q,input.value);
      if(a<0||used.includes(a)){
        app.message(a<0?(input.value.trim()?'別の答えか、ひらがなで試してください。':'答えを入力してください。'):'その言葉はもうつながっています。');
        app.tone(172,.095,'triangle',.032,0,132);
        input.focus();
        if(a>=0)input.select();
        return;
      }
      this.send(a,this.tips.has(n)&&a===target(this.play)?1:0);
    };
    const tools=group(actions,'r-helpers');
    button(tools,'文字の切符',()=>this.tiles(),'r-ticket','並べて60点','railTicket');
    if(!this.live)button(tools,'一休み',()=>app.break(),'','中断・やり直し','railPause');
    if(matchMedia('(pointer:fine)').matches||app.keyboard){
      try{input.focus({preventScroll:true});}catch{}
    }
    input.addEventListener('focus',()=>{app.keyboard=true;});
    if(app.keyboard&&matchMedia('(pointer:coarse)').matches)
      input.scrollIntoView({block:'nearest'});
  }
  tiles(){
    if(!this.open||!this.mine)return;
    const {play,actions,app}=this,{n}=play;
    const a=target(play),answer=app.questions[this.field].answers[a];
    const puzzle=ticket(answer,play.spec.seed,n),picked=[];
    this.tips.add(n);
    actions.replaceChildren();app.message('');
    const head=group(actions,'r-between r-puzzle');
    button(head,'入力に戻る',()=>this.controls());
    const caption=part(head,'strong',puzzle.tip);
    const row=group(actions,'r-tiles');
    function paint(){
      caption.textContent=picked.length?picked.map(i=>puzzle.choices[i]).join('')+'　'+picked.length+' / '+puzzle.parts.length:puzzle.tip;
      [...row.children].forEach((b,i)=>b.disabled=picked.includes(i));
    }
    const pick=i=>{
      if(!this.open||n!==this.play.n||picked.includes(i))return;
      picked.push(i);
      if(picked.length===puzzle.parts.length){
        if(crossing(puzzle,picked)){this.send(a,1);return;}
        picked.length=0;
        app.message('言葉の順番を変えてみよう。'+puzzle.tip);
        app.tone(225,.11,'triangle',.03,0,140);
      }else app.tone(485,.052,'sine',.015);
      paint();
    };
    for(const [i,letter] of puzzle.choices.entries())button(row,letter,()=>pick(i),'r-tile');
    const keys=group(actions,'r-helpers');
    button(keys,'1枚戻す',()=>{picked.pop();paint();});
    const hint=button(keys,'1枚だけ教えて',()=>{
      if(this.hints.has(n))return;
      this.hints.add(n);
      hint.disabled=true;
      const j=picked.findIndex((v,i)=>puzzle.parts[i]!==puzzle.choices[v]);
      if(j>=0)picked.splice(j);
      pick(puzzle.choices.findIndex((v,i)=>!picked.includes(i)&&puzzle.parts[picked.length]===v));
    },'','', 'railHelp');
    hint.disabled=this.hints.has(n)||puzzle.parts.length===1;
    if(puzzle.parts.length===1)hint.hidden=true;
    button(keys,'答えを見る',()=>{
      keys.replaceChildren();
      button(keys,'0点でこの車両を送る',()=>this.send(a,2),'r-alert','','railSkip');
      button(keys,'戻る',()=>this.tiles());
    },'','0点','railReveal');
  }
  send(a,k){
    if(!this.open||!this.mine||this.clock.paused)return;
    if(this.play.spec.timed&&this.wall>=this.deadline){this.expire();return;}
    const move={a,k,n:this.play.n};
    if(this.coop){
      this.sending=true;
      const sent=this.app.api.move(move);
      this.controls();
      if(!sent)this.app.message('再接続時にこの答えを送信します。');
    }else this.accept(move);
  }
  receive({move,index}){
    if(!this.active||this.play.done||!this.coop||move.n!==this.play.n||index!==this.actor)return;
    if(this.received)this.received--;
    this.accept(move);
  }
  accept(move){
    const s=step(this.play,move);
    if(!s)return;
    const term=this.app.questions[this.field].answers[move.a].term;
    const note=move.k===2?'お手本　'+term:term+'　+'+(move.k===1?60:100)+'点';
    this.play=s;
    this.sending=false;
    this.advance(move.n,note);
  }
  advance(n,note){
    const {app,play}=this;
    const finished=play.n%5===0;
    if(!this.received&&play.history.at(-1).k<=1)app.tone(finished?802:612,.177,'sine',.057,0,finished?1220:853);
    if(finished){
      this.stop();
      if(play.done){this.checkpoint();this.end();return;}
      if(!this.live&&!play.spec.timed){
        this.waiting=true;
        app.brief(this);return;
      }
      // Unused seconds do not carry over. If an express race is
      // restored late, expired stations stay on the original wall clock.
      this.deadline=Math.round(Math.min(this.wall,this.deadline)+duration);
      this.station();
      if(this.active&&!this.play.done&&!this.received)app.message('前の駅　'+note);
    }else{
      app.animation.flash(occupied(play),n%5);
      this.controls();
      if(!this.received)app.message(note);
    }
    this.checkpoint();
  }
  end(){
    this.stop();
    if(this.live){
      this.app.api.post(this.play.points,this.coop?undefined:record(this.play));
      const {body,overlay}=this.app.page('brief',7,[true,true,true,true,true]);
      part(overlay,'h2',this.play.points+'点');
      para(body,'到着しました。全員の結果を待っています。','r-sheet');
    }else this.app.finish(this);
  }
}
export function room(app,mode){
  const cooperative=mode===crew;
  app.api.room({
    mode,label:label(mode),unit:'点',maxPlayers:5,cooperative,
    mount:()=>app.slot,
    onStart(seat){app.begin(make(mode,seat.seed),seat);},
    onMove(move){app.trip?.receive(move);},
    onRetry(){
      const t=app.trip;if(!t?.coop)return;
      t.sending=false;t.controls();
      app.message('順番を確認してもう一度答えてください。');
    },
    onResults(){
      const t=app.trip;
      if(t?.play.done)app.finish(t);
    },
    onLeave(){
      if(app.trip?.live)app.home();
      else if(app.kind==='lobby')app.lobby();
    }
  });
}
