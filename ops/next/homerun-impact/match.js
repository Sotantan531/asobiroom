import {resolve} from './diamond-field.js';
import {Innings,mode,Rival} from './innings.js';
import {arsenal} from './mound.js';
import {$,press,put,select} from './dugout.js';

const bases=['自動','一塁','二塁','三塁','本塁'];
const info=r=>r.caption+'　'+r.runs.join(' − ')+'　'+(r.order[r.side]+1)+'番打者';
const count=u=>'B '+u.balls+'　S '+u.strikes+'　O '+u.outs;
const traffic=u=>['一','二','三'].filter((_,i)=>u.runners&(1<<i)).join('・');
export class Match{
  constructor(owner){
    this.owner=owner;
    this.picks={kind:0,speed:152,col:2,row:2,shift:0,target:0};
    this.length=3;this.side=0;
  }
  hide(){
    const box=$('dmThrowTo');
    box.hidden=true;box.replaceChildren();
  }
  field(f){
    const l=this.owner,r=l.session,play=f.livePlay;
    if(!l.diamond||r.duel||r.attack||!play||play.catchFly||play.automatic||
       !(r.inning.runners&1)||play.throws.length===0||!Number.isFinite(play.throws[0].deadline))return;
    const box=$('dmThrowTo');
    box.hidden=false;
    put(box,'span','送球');
    const describe=()=>{
      for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',+b.value===f.livePlay.throws[0].bag);
    };
    for(let target=1;target<=4;target++){
      const mask=(1<<(target-1))-1;
      if((r.inning.runners&mask)!==mask)break;
      const b=press(box,bases[target],()=>{
        if(f.age>=play.t||l.host.state()!=='flight')return;
        f.livePlay=resolve(play,{...r.inning,target});describe();
      },'dmBag'+target);
      b.value=target;b.setAttribute('aria-keyshortcuts',String(target));
    }
    describe();
  }
  ready(){
    document.addEventListener('keydown',e=>{
      if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^[1-4]$/.test(e.key)&&!document.querySelector('dialog[open]'))
        $('dmBag'+e.key)?.click();
    });
    $('diamondOpen').disabled=false;
    $('diamondOpen').onclick=()=>this.open();
    if(this.owner.api?.roomInvite?.(mode))this.open();
  }
  panel(title){
    const panel=this.owner.gatePanel(title);
    panel.classList.add('diamondBox');
    return panel;
  }
  open(){
    const l=this.owner;
    l.host.unlock();
    $('menu').hidden=true;
    const box=this.panel('野球の試合');
    const body=put(box,'div',null,'dmChoices');
    select(body,'イニング',['1回','3回','9回'],[1,3,9].indexOf(this.length),'dmLength',v=>this.length=[1,3,9][v]);
    select(body,'あなたのチーム',['先攻','後攻'],this.side,'dmSide',v=>this.side=v);
    put(box,'small','攻撃は狙って離す。守備は配球・守備位置・送球先を選び、捕球と走塁は自動。3アウトで交代、同点は引き分け。');
    press(box,'CPUと試合開始',()=>this.cpu(),'dmStart','primary');
    if(l.api?.room)press(box,'オンライン対戦　1回勝負',()=>l.online(true),'dmOnline','dmOnline');
    press(box,'戻る',()=>l.host.title(),'dmBack');
  }
  cpu(){
    this.start(new Innings(1+Math.floor(Math.random()*2147483646),this.length,this.side));
  }
  remote(seat){
    const l=this.owner;
    const duel=l.remote=new Rival(l.api,seat,()=>l.sync());
    return ()=>this.start(new Innings(seat.seed,1,seat.index,duel));
  }
  start(r){
    const l=this.owner;
    l.begin(r,r.duel);
    if(!r.duel)this.next();
  }
  next(){
    const l=this.owner,r=l.session;
    if(r.done)return;
    if(r.attack){
      r.offer=r.computerPitch();this.queue(null,1.14);
    }else this.choose();
  }
  choose(){
    const l=this.owner,r=l.session,u=r.inning;
    const box=this.panel(info(r));
    const p={...this.picks};
    if(p.target>1&&((u.runners&((1<<(p.target-1))-1))!==((1<<(p.target-1))-1)))p.target=0;
    put(box,'small','守備　'+count(u)+'　'+(traffic(u)||'走者なし')+(traffic(u)?'塁':''));
    const grid=put(box,'div',null,'nlPitcher');
    const left=put(grid,'div');
    const zone=put(grid,'div',null,'dmZone');
    const buttons=[];
    function pick(i){
      p.col=i%5;p.row=Math.floor(i/5);
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    }
    for(let i=0;i<25;i++){
      const x=i%5,y=Math.floor(i/5),inside=x>0&&x<4&&y>0&&y<4;
      const b=press(zone,inside?String((y-1)*3+x):'·',()=>pick(i),'dmSpot'+i,inside?'strike':'');
      b.setAttribute('aria-label',['左ボール','左','中央','右','右ボール'][x]+' '+['高めボール','高め','中央','低め','低めボール'][y]);
      buttons.push(b);
    }
    pick(p.row*5+p.col);
    const speed=(i,reset)=>{
      p.kind=i;
      const [,min,max]=arsenal[i];range.min=min;range.max=max;
      range.value=reset?Math.round((min+max)/2):p.speed;
      range.oninput();
    };
    select(left,'球種',arsenal.map(a=>a[0]),p.kind,'dmKind',i=>speed(i,true));
    const text=put(left,'label');text.htmlFor='dmSpeed';
    const range=put(left,'input');range.type='range';range.id='dmSpeed';
    range.oninput=()=>{p.speed=+range.value;text.textContent=p.speed+' km/h'};
    speed(p.kind,false);
    const opts=put(box,'div',null,'dmChoices');
    select(opts,'内野守備',['定位置','前進守備'],p.shift,'dmShift',v=>p.shift=v);
    const target=select(opts,'ゴロの送球先',bases,p.target,'dmTarget',v=>p.target=v);
    for(let i=2;i<=4;i++){
      const mask=(1<<(i-1))-1;
      target.options[i].disabled=(u.runners&mask)!==mask;
    }
    put(box,'small',!r.duel&&(u.runners&1)?'外枠はボール球。ゴロは捕球までボタンか数字キーで送球先を変更できます。':'打者から見たコース。外枠はボール球。フォースがない塁は選べません。');
    press(box,'投げる',()=>{
      this.picks=p;
      if(r.duel){
        if(r.duel.serve(p))for(const b of box.querySelectorAll('input,select,button'))b.disabled=true;
      }else{
        r.offer=p;this.queue(r.computerBat(),.32);
      }
    },'dmThrow','primary');
  }
  queue(echo,wait){
    const l=this.owner;
    l.echo=echo;
    $('nightPanel').hidden=true;
    l.host.refresh();l.host.restart(wait);
    l.host.write('hint',echo?'打撃と守備を再生中':'水色の輪が重なったら離す。ボール球は見送ろう');
  }
  sync(d,r){
    const l=this.owner;
    if(r.rows.length<d.count){
      r.restore(d.count,d.latest);
      l.host.restore(d.count-1,{bases:0});
      l.host.refresh();
    }
    if(l.host.state()!=='waiting')return;
    const n=r.rows.length;
    if(d.count<n){
      d.verdict(n-1,r.rows[n-1]);
      if(l.gate!=='judge'+n){
        l.gate='judge'+n;this.panel('相手の判定を待っています');
      }
      return;
    }
    if(r.done){$('nightPanel').hidden=true;l.host.schedule();return}
    const row=d.row();
    const status=!row.pitch?(d.attack?'pitch':'pick'):!row.swing?(d.attack?'bat':'watch'):'repeat';
    if(l.gate===n+status)return;
    l.gate=n+status;l.echo=null;l.host.refresh();
    if(status==='pitch')this.panel(info(r)+'　相手の投球待ち');
    else if(status==='pick')this.choose();
    else if(status==='watch')this.panel('投球を送りました。相手の打撃待ち');
    else if(status==='bat'&&d.restorePending())this.panel('打撃を復元中');
    else{
      r.offer=row.pitch;
      this.queue(status==='repeat'?row.swing:null,status==='repeat'?.28:1.15);
    }
  }
  hud(r,write){
    const u=r.inning;
    write('modeLabel',r.caption);
    write('score',r.runs.join(' − '));
    write('chain',r.attack?'攻撃':'守備');
    write('nightStat',count(u));
    write('nightDetail',(traffic(u)?traffic(u)+'塁':'走者なし')+'　'+(r.order[r.side]+1)+'番');
    write('ballIndicator',(r.player?'後攻':'先攻')+' ・ '+(r.attack?'あなたの打席':'あなたの守備')+'　'+r.length+'回制');
    $('ballIndicator').removeAttribute('aria-label');
  }
  finish(r){
    const l=this.owner;
    const win=r.score-r.runs[1-r.player];
    const box=this.panel((win>0?'勝利！':win<0?'敗戦':'引き分け')+'　'+r.runs.join(' − '));
    const table=put(box,'table',null,'dmLines');
    const headers=table.insertRow();
    for(const h of ['',[...Array(r.length)].map((_,i)=>i+1),'計','安'].flat())headers.insertCell().textContent=h;
    for(let i=0;i<=1;i++){
      const line=table.insertRow();
      const cells=[r.player===i?'自分':r.duel?'相手':'CPU',...Array.from({length:r.length},(_,k)=>r.lines[i][k]??'×'),r.runs[i],r.hits[i]];
      for(const v of cells)line.insertCell().textContent=v;
    }
    put(box,'small',(r.rows.at(-1)?.label||'試合終了')+'　全'+r.rows.length+'球');
    if(r.duel){
      l.api.post(r.score);
      press(box,'対戦ルームへ',()=>l.online(true),'dmRoom','primary');
    }else press(box,'もう一度',()=>{l.host.title();this.cpu()},'dmAgain','primary');
    press(box,'タイトルへ',()=>r.duel?l.api.closeRoom():l.host.title(),'dmTitle');
  }
}
