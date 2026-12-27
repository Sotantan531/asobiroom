import {NORMAL_BASE,TOP} from '../../gravity-crash/assembly.js?v=20261220';
import {Rig} from './rig.js';
import {Workshop,$} from './workshop.js';
import {Strip} from './strip.js';
import {Chips,Scan,reading,footprint} from './telemetry.js';
import {Director} from './director.js';
import {machinery} from './metal.js';
import {centroid,cm,victims,margin,hull} from './statics.js';
import {label,duel,crew,event,dt,labels,clamp} from './catalog.js';
import {Relay} from './relay.js';
import {results,sheet,dismissPoster} from './results.js';

export class Station{
  constructor(T,C,host){
    this.T=T;this.C=C;
    this.api=window.AsobiNext;
    this.host=host;
    this.card=host.card;
    this.work=new Workshop(this);
    this.director=new Director(this);
    this.scan=new Scan(T,$('gcAir'));
    this.workshopStyle();
    $('gcLegacy').onclick=()=>this.director.open();
    $('gcPulseField').hidden=!navigator.vibrate;
    $('gcPulse').checked=this.card.v.taps;
    $('gcPulse').onchange=e=>{
      this.card.change(v=>{v.taps=e.target.checked});this.vibrate(19);
    };
    addEventListener('keydown',e=>{
      if(e.key==='Escape'&&this.director.active&&!document.querySelector('dialog[open]')){
        e.preventDefault();this.director.close();
      }
    });
  }
  get active(){return !!this.rig}
  get online(){return !!this.relay&&this.api?.roomActive?.()}
  get viewing(){return !!this.director?.active}
  get analysis(){return this.card.v.analysis}
  get can(){return this.active&&this.rig.ready&&this.status==='choose'}
  get accelerating(){return !!this.relay&&this.relay.history.length>this.rig.rows.length+1}
  get rate(){
    if(this.accelerating)return 12;
    if(this.rig?.state==='fall'&&this.rig.tick-this.rig.current.crashAt<58&&!this.host.gentle)return .55;
    return 1;
  }
  ready(){
    $('gcOpen').disabled=$('gcSpeedMode').disabled=false;
    $('gcSpeedMode').textContent=this.host.gpu?'描画設定':this.card.v.light?'軽量描画':'互換描画';
    $('gcSpeedMode').onclick=()=>{this.work.locked=null;this.work.open(4)};
    if(this.work.locked||this.work.tab===3)this.work.open();
  }
  workshopStyle(){
    document.body.dataset.paint=String(this.card.v.style);
  }
  redress(){this.workshopStyle();this.host.redress()}
  load(stage){
    this.stage=stage;
    this.strip=null;this.chips=null;
    this.dropCapture();
    this.machine=this.active?machinery(this.T,stage,this.rig.spec):null;
    this.lastPost=null;
    this.capturing=false;
    this.scan.clear();
    this.director.dirty=true;
  }
  reset(){
    this.director.close(true);
    this.dropCapture();
    this.rig=null;this.relay=null;
    this.status=null;this.finished=false;this.capturing=false;
    this.scan.clear();
    dismissPoster();
    $('gcGradeSheet').hidden=true;$('gcCut').hidden=true;
    $('gcLegacy').hidden=true;$('gcCause').hidden=true;
    $('gcLabState').hidden=true;
    $('gcHalt').hidden=true;$('change').removeAttribute('aria-pressed');
    $('change').textContent='CHANGE';$('legend').textContent='白い線は接地面';
    $('clock').querySelector('small').textContent='TIME';
    for(const b of $('blocks').children){
      delete b.dataset.charge;delete b.dataset.price;
      const p=this.stage?.posts?.[+b.dataset.i];
      if(p)b.setAttribute("aria-label",label(p));
    }
    delete document.body.dataset.trial;
    this.work.status();
  }
  menu(tab){
    this.host.back();
    this.work.open(tab);
  }
  room(mode){
    this.api.room({mode,label:mode===duel?'サバイバル対戦':'みんなで支える',unit:'点',maxPlayers:4,cooperative:mode===crew,
      mount:()=>$('gcBeacon'),
      onStart:seat=>{
        this.joined=mode;
        this.host.clearRoom();
        this.work.match=mode;this.work.tab=3;
        this.start(event(mode,seat.seed,seat.count),seat);
      },
      onState:m=>{
        if(m.status==='wait'){
          this.joined=mode;
          if(this.active)this.host.back();
          if(this.work.dialog.open&&this.work.tabs.hidden===false)this.work.refresh();
        }
        if(this.relay&&!this.finished&&m.players?.some(p=>p.out)){
          this.relay.stopped=true;
          this.progress();
        }
      },
      onMove:p=>this.relay?.receive(p),
      onLeave:()=>{
        this.joined=null;
        if(this.active)this.host.back();
        if(this.work.dialog.open)this.work.refresh();
      },
    });
  }
  start(s,seat=null){
    this.work.close();
    this.reset();
    const rig=this.rig=new Rig(this.T,this.C,s,(e,d)=>this.signal(e,d));
    if(seat)this.relay=new Relay(this.api,seat,rig,()=>this.progress());
    document.body.dataset.trial=s.kind;
    $('gcLabState').hidden=false;
    this.host.load(NORMAL_BASE[s.pose],s.pose,{stage:rig.stage,checks:rig.checks,seed:s.seed});
    $('poseLabel').textContent=s.name;
    if(!seat)this.status='choose';
    this.progress();
  }
  progress(){
    if(!this.active||this.finished)return;
    const r=this.rig,d=this.relay;
    if(d?.stopped){
      this.status='invalid';this.host.phase('settle',true);return;
    }
    if(r.active)return;
    const status=this.status=d?d.progress():r.done?'final':'choose';
    if(status==='final'){this.finish();return}
    if(status==='play'){
      if(!r.begin(d.history[r.rows.length].i)){
        d.stopped=true;this.progress();
      }
      return;
    }
    this.host.phase(status==='choose'||status==='watch'?'turn':'settle',true);
  }
  select(i){
    if(!this.can)return;
    if(this.relay){
      if(this.relay.choose(i))this.progress();
    }else this.rig.begin(i);
  }
  toggle(){
    this.card.change(v=>{v.analysis=!v.analysis});
    this.host.refresh();
  }
  vibrate(n){if(this.card.v.taps&&!document.hidden)navigator.vibrate?.(n)}
  dropCapture(){
    this.captureAt=null;
    if(this.picture){
      this.picture.remove();
      this.picture.width=this.picture.height=1;
      this.picture=null;
    }
  }
  // Keep just one *rendered* frame. It contains the playfield only. WebGL
  // buffers are copied in the render callback before the compositor clears.
  capture(source){
    if(!this.strip||this.strip.tick<this.captureAt)return;
    this.captureAt=null;
    try{
      const c=document.createElement('canvas');
      const scale=Math.min(1,1350/source.width,1280/source.height,Math.sqrt(940000/source.width/source.height));
      c.width=Math.round(source.width*scale);c.height=Math.round(source.height*scale);
      if(c.width<32||c.height<32)return;
      const g=c.getContext('2d',{willReadFrequently:true});
      g.drawImage(source,0,0,c.width,c.height);
      const tones=new Set();
      for(let i=1;i<5;i++)for(let j=1;j<4;j++){
        const [red,green,blue,opacity]=g.getImageData(c.width*i/5,c.height*j/4,1,1).data;
        if(opacity>200)tones.add((red<<16)+(green<<8)+blue);
      }
      if(tones.size<2)return;
      this.dropCapture();
      c.hidden=true;c.dataset.asobiNextPicture='gravity-crash';
      c.setAttribute('aria-hidden','true');
      this.picture=c;
      document.body.append(c);
    }catch{/* The shared picture editor still has the title artwork. */}
  }
  mark(p){
    this.strip??=new Strip(this.stage);
    this.chips??=new Chips(this.T,this.stage);
    this.dropCapture();
    if(this.rig&&this.rig.safe+1===this.rig.spec.goal)this.captureAt=60;
    this.lastPost=p;this.strip.clear();this.chips.flush();this.capturing=true;
    this.strip.mark('sink');
    if(!this.accelerating)this.vibrate(12);
  }
  legacy(p){
    this.mark(p);
    const center=centroid(this.stage.robot);
    const points=[];
    for(const q of this.stage.posts)if(q!==p&&!q.gone){
      for(const x of [-.305,.305])for(const z of [-.305,.305])points.push({x:q.x+x,z:q.z+z});
    }
    this.legacyMargin=points.length?margin(hull(points),center):null;
  }
  legacyEvent(k,d){
    if(!this.capturing)return;
    this.strip.mark(k);
    if(k==='crash')this.captureAt=this.strip.tick+23;
    if(k==='impact'){
      this.chips.launch('hit',d,this.strip.tick*dt,9.82);this.vibrate([20,46,27]);
    }
  }
  legacyFrame(angle,phase){
    if(!this.capturing)return;
    this.strip.push(angle,phase);
    if(['safe','turn','change','ended'].includes(phase))this.capturing=false;
  }
  legacyEnd(){
    if(!this.lastPost||this.strip.duration===0)return;
    const s=this.strip.sample(150);
    const span=Math.hypot(s[0].com.x-s.at(-1).com.x,s[0].com.z-s.at(-1).com.z);
    const m=this.legacyMargin;
    this.reason=label(this.lastPost)+'を沈めた後、'+
      (m==null?'支柱がなくなりました。':m<0?'重心は残りの支柱の外側でした。':'重心から残り支柱の外縁まで約'+cm(m)+'。')+
      '重心移動 '+cm(span)+'、最大傾き '+Math.round(Math.max(...s.map(x=>x.angle))*180/Math.PI)+'°。';
    $('gcCause').textContent=this.reason;
    $('gcLegacy').hidden=$('gcCause').hidden=false;
  }
  signal(event,row){
    const h=this.host,r=this.rig,quick=this.accelerating;
    const mark=(k,d)=>{
      this.strip.mark(k);
      this.chips.launch(k,d,this.strip.tick*dt,r.frame.gravity);
    };
    if(event==='begin'){
      this.status='run';this.mark(row.p);
      h.action(row.p,quick);
      h.phase('sink',false);
      if(!quick)h.noise('motor',row.p.x/3,r.spec);
    }else if(event==='down'){
      h.stop();
      if(!quick)h.noise('stop',row.p.x/3,r.spec);
      if(r.state==='run')h.phase('settle',false);
    }else if(event==='blast'){
      mark('blast',{x:row.p.x,y:TOP-.06,z:row.p.z});
      if(!quick){this.vibrate([28,23,23]);h.impact('blast',row.p)}
    }else if(event==='crash'){
      this.strip.mark('crash');
      this.captureAt=this.strip.tick+23;
      h.phase('crash',false);
      if(!quick)h.impact('crash');
    }else if(event==='hit'){
      mark('hit',row);
      if(!quick){this.vibrate([27,47,36]);h.impact('hit',row)}
    }else if(event==='end'){
      this.capturing=false;
      h.stop();
      if(row.passed&&!quick)h.impact('safe',row.p);
    }
  }
  step(){
    if(!this.rig.active||this.relay?.stopped)return;
    this.rig.step();
    this.strip.push(this.host.tilt(),this.rig.frame.split?'crash':'run',this.rig.floor);
    if(!this.rig.active)this.progress();
  }
  finish(){
    if(this.finished)return;
    this.finished=true;
    const r=this.rig,data=sheet(r,this.relay?.seat);
    if(!this.picture)this.captureAt=0;
    this.host.showResult();
    this.card.finish(r.spec,data.score,r.state==='pass');
    if(r.spec.kind!=='custom')this.api?.finish(data);
    this.work.status();
    results(this,data);
    if(this.relay)this.api.post(data.score);
  }
  decorate(selected){
    const r=this.rig,s=r.spec,d=this.relay;
    const me=d?.seat.index;
    const p=this.can&&selected>=0?r.stage.posts[selected]:null;
    const left=s.goal-r.safe;
    const sub=s.wind?'風 '+s.wind+' m/s　'+labels[s.dir]:s.quake?'地震 '+s.quake:s.slide?'往復 '+s.slide:s.tower?'架台 '+2*s.tower+'層':s.blast?'爆発に注意':'テストベイ';
    $('team').dataset.side=String(d?.next||0);
    $('who').textContent=d?d.next+1+'P の番':s.name;
    $('quota').textContent='あと '+left+' 手'+(d?'　あなた '+(me+1)+'P':'');
    $('pips').hidden=true;
    const view=footprint(r,p,this.analysis);
    $('selection').textContent=reading(r,p,this.analysis,view);
    const held=view.support.length>=3;
    const what=held?(view.margin<0?'外側 '+cm(-view.margin):'余裕 '+cm(view.margin)):'接地なし';
    $('legend').textContent=this.analysis?what:'白い線は接地面';
    $('gcLabState').textContent=sub;
    const q=$('change');
    q.textContent=this.analysis?'重心 ON':'重心 OFF';
    q.disabled=!r.ready;q.setAttribute('aria-pressed',String(this.analysis));
    $('clock').querySelector('small').textContent='POINTS';
    $('time').textContent=s.mode===duel?r.score.reduce((total,v,i)=>total+(i%d.seat.count===me?v:0),0):r.score.reduce((a,b)=>a+b,0);
    const extra=p?.charge?victims(r.live,p).slice(1):[];
    const warning=p?.charge?(extra.length>2?'爆発！ 隣の'+extra.length+'本も沈下':extra.length?'爆発！ '+extra.map(label).join('・')+'も沈下':'爆発の衝撃に注意'):'';
    const guide=p?warning||(!held||view.margin<0?'支えを失う危険':'選んだ支柱を DOWN'):'支柱を選び DOWN';
    const task={choose:guide,watch:'相手が支柱を選択中',sending:'送信中',confirm:'判定を照合中',
      invalid:'対戦中止。ルームから退出してください。',run:r.state==='fall'?'クラッシュ！':'バランスを測定中'};
    $('hint').textContent=task[this.status]||'準備中';
    for(const post of r.live){
      const node=$('blocks').children[post.i];
      node.dataset.price=String(post.price);
      node.dataset.charge=String(!!post.charge);
      node.setAttribute('aria-label',label(post)+' ・ '+post.price+'点'+(post.charge?' 爆発':''));
    }
  }
  draw(camera,fp,time,angle,quiet,view){
    const r=this.rig;
    const clock=view?this.director.time:(this.strip?.tick||0)*dt;
    const status=view||r?.floor||{x:0,z:0};
    if(r&&view)status.speed=r.spec.wind*Math.sin(Math.PI*clamp((clock-.06)/1.58,0,1));
    if(r&&!view)status.com=centroid(r.stage.robot.concat(r.stage.rack));
    this.machine?.(camera,fp,status,quiet?0:clock);
    this.chips?.draw(clock,quiet);
    if(fp)this.scan.clear();
    else this.scan.draw(camera,r,view?.angle??angle,status,clock,this.analysis,quiet);
  }
}
