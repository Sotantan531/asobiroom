import {runnerAt,bags} from './running.js?v=stadium1228a';
import {resolve} from './diamond-field.js?v=stadium1228a';
import {Innings,mode,Rival} from './innings.js?v=stadium1228a';
import {mountPitch} from './pitch-control.js?v=stadium1228a';
import {$,press,put,select} from './dugout.js?v=stadium1228a';

const bases=['自動','一塁','二塁','三塁','本塁'];
const info=r=>r.caption+'　'+r.runs.join(' − ')+'　'+(r.order[r.side]+1)+'番打者';
// The mound, field and online waiting panel use the same inning state.
function countLights(slot,{balls,strikes,outs}){
  const label=balls+'ボール、'+strikes+'ストライク、'+outs+'アウト';
  if(slot.firstElementChild?.getAttribute('aria-label')===label)return;
  slot.replaceChildren();
  if(outs>=3){slot.textContent='3アウト';return}
  const strip=put(slot,'span',null,'dmCount');
  strip.setAttribute('role','img');
  strip.setAttribute('aria-label',label);
  for(const [key,total,value] of [['B',3,balls],['S',2,strikes],['O',2,outs]]){
    const group=put(strip,'span',key);
    group.dataset.count=key;
    group.setAttribute('aria-hidden','true');
    for(let i=0;i<total;i++)put(group,'i',null,i<value?'lit':'');
  }
}
const traffic=u=>['一','二','三'].filter((_,i)=>u.runners&(1<<i)).join('・');
export class Match{
  constructor(owner){
    this.owner=owner;
    this.picks={kind:0,speed:152,x:0,y:1.025,shift:0,target:0};
    this.length=3;this.side=0;
  }
  hide(){
    const box=$('dmThrowTo');
    box.hidden=true;box.replaceChildren();
  }
  // Finish a ground ball from across the line. Keep the bag and the
  // approaching batter in frame after the ball stops in the glove.
  firstBase(camera,flight){
    const play=flight.livePlay,last=play.throws.at(-1);
    if(!play.runs[0].through||last?.bag!==1)return;
    const t=flight.age,begin=Math.max(play.t,last.release-.09);
    if(t<=begin)return;
    const raw=Math.min(1,(t-begin)/Math.max(.49,last.at-begin));
    const blend=raw*raw*(3-2*raw),b=bags[1],runner=runnerAt(play.runs[0],t);
    const gap=Math.max(-8.4,Math.min(4,runner.x-b.x)),portrait=camera.aspect<1;
    const x=b.x+gap*.49,z=b.z-gap*.49;
    const offset=Math.min(11.55,(portrait?8.15:6.6)+(portrait?.46:.3)*Math.abs(gap));
    const eye=camera.position,p=flight.pos;
    eye.x+=blend*(x+offset-eye.x);
    eye.y+=blend*(4.4+.22*Math.abs(gap)-eye.y);
    eye.z+=blend*(z+offset-eye.z);
    camera.lookAt(p.x+(x-p.x)*blend,(1-blend)*(p.y+.4)+blend*1.12,p.z+(z-p.z)*blend);
    const wide=portrait?53+Math.abs(gap)*2.6:39;
    camera.fov+=blend*(wide-camera.fov);
    camera.updateProjectionMatrix();
  }
  splitText(play){
    const {defense,batter}=play.split;
    return '二塁予測　打者 '+batter.toFixed(2)+'秒 / 守備 '+defense.toFixed(2)+'秒';
  }
  // A separate runner display stays in view while the main camera
  // follows the ball deep into the outfield. First base is on the right.
  track(play,t){
    if(!this.map)return;
    if(this.drawn===play&&(this.drawTime>=play.showUntil||t-this.drawTime<1/30&&t<play.showUntil))return;
    this.drawn=play;this.drawTime=t;
    for(const r of play.runs){
      const dot=this.dots[r.n],pos=runnerAt(r,t);
      if(!pos||t>=r.out&&(!r.forcedOut||t>=r.start+r.duration)){
        dot.setAttribute('visibility','hidden');
        continue;
      }
      const scale=37/bags[1].x;
      dot.setAttribute('cx',(50+pos.x*scale).toFixed(1));
      dot.setAttribute('cy',(87+pos.z*scale).toFixed(1));
    }
  }
  field(f){
    const l=this.owner,r=l.session,play=f.livePlay;
    const map=$('dmBases');
    this.map=l.diamond&&play&&!play.automatic?map:null;
    map.hidden=!this.map;
    if(this.map){
      this.dots=map.querySelectorAll('circle');
      for(let n=0;n<4;n++)this.dots[n].setAttribute('visibility',play.runs.some(r=>r.n===n)?'visible':'hidden');
      this.track(play,0);
    }
    if(!this.map||r.duel||r.attack||play.catchFly||!r.inning.runners)return;
    const choices=play.split?new Set(play.runs.filter(r=>r.end>r.n&&r.end>=2).map(r=>r.end)):null;
    if(choices ? choices.size<2 : !(r.inning.runners&1))return;
    const box=$('dmThrowTo');
    box.hidden=false;
    put(box,'span','送球');
    const describe=()=>{
      for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',+b.value===(f.livePlay.split?f.livePlay.throws.at(-1):f.livePlay.throws[0]).bag);
    };
    for(let target=1;target<=4;target++){
      const mask=(1<<(target-1))-1;
      if(choices ? !choices.has(target) : (r.inning.runners&mask)!==mask)continue;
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
    put(box,'small','先攻は打撃、後攻は投球から。投球はドラッグで狙い、離したら輪が重なる瞬間にタップ。3アウトで交代。');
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
    this.call=null;this.release='';this.showPitch=false;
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
  stop(){
    this.pad?.stop();
    this.pad=null;
  }
  panelCount(box,r){
    const line=put(box,'small',null,'dmStatus');
    put(line,'span',r.attack?'攻撃':'守備');
    countLights(put(line,'span'),r.inning);
    const occupied=traffic(r.inning);
    put(line,'span',occupied?occupied+'塁':'走者なし','dmTraffic');
  }
  choose(){
    const l=this.owner,r=l.session;
    this.showPitch=false;
    const box=this.panel(info(r));
    this.panelCount(box,r);
    this.pad=mountPitch(this,box,r,({packet,grade,cm})=>{
      this.call={x:packet.px/1000,y:packet.py/1000};
      this.release=grade+'　'+(cm?cm+'cmずれ　':'')+packet.speed+' km/h';
      this.showPitch=true;
      this.stop();
      if(r.duel){
        if(!r.duel.serve(packet))this.panel('投球を送信できませんでした。部屋に入り直してください');
      }else{
        r.offer=packet;this.queue(r.computerBat(),.24);
      }
    });
    l.host.schedule();
  }
  viewpoint(camera,w,h,state){
    // The selection reticle is projected on the actual home plate plane.
    // Reframe a little wider for the stride and throw.
    const l=this.owner,location=$('dmLocation');
    const active=l.diamond&&['waiting','windup','pitch'].includes(state)&&(this.pad||l.watch);
    const show=!!(active&&l.watch&&this.showPitch&&state!=='waiting');
    if(location.hidden===show)location.hidden=!show;
    if(!active)return false;
    const frame=this.pad?.frame()??{x:w*.55,y:h*.46,scale:Math.min(h/4.1,w/3.45)};
    if(show){
      const {x,y,scale}=frame;
      const ax=x-this.picks.x*scale,ay=y+(1.025-this.picks.y)*scale;
      const bx=x-this.call.x*scale,by=y+(1.025-this.call.y)*scale;
      const key=[ax,ay,bx,by].join(',');
      if(this.marker!==key){
        this.marker=key;
        const [line,origin,actual]=location.firstElementChild.children;
        const attrs=(el,obj)=>{for(const [k,v] of Object.entries(obj))el.setAttribute(k,v)};
        attrs(line,{x1:ax,y1:ay,x2:bx,y2:by});
        attrs(origin,{cx:ax,cy:ay});attrs(actual,{cx:bx,cy:by});
      }
    }
    const d=32;
    camera.position.set(-.78,2.5,-d);
    camera.lookAt(0,1.025,0);
    camera.fov=360*Math.atan(h/(2*d*frame.scale))/Math.PI;
    camera.setViewOffset(w,h,w/2-frame.x,h/2-frame.y,w,h);
    camera.updateProjectionMatrix();
    return true;
  }
  queue(echo,wait){
    const l=this.owner;
    l.echo=echo;
    $('nightPanel').hidden=true;
    $('nightPanel').replaceChildren();
    l.host.refresh();l.host.restart(wait);
    l.host.write('hint',echo?this.release||'投球を再現中':'水色の輪が重なったら離す。ボール球は見送ろう');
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
    if(status==='pitch')this.panelCount(this.panel(info(r)+'　相手の投球待ち'),r);
    else if(status==='pick')this.choose();
    else if(status==='watch')this.panelCount(this.panel((this.release||'投球を送りました')+'　相手の打撃待ち'),r);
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
    countLights($('nightStat'),u);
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
