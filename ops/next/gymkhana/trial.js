import {drive,ready,tally,proof} from './physics.js';
import {career,format} from './port.js';
import {identifier,comparison,record} from './logbook.js';
import {frame,demo,at,film,lesson,checkpoint,recover,seconds} from './recording.js';

const el=id=>document.getElementById(id);
const put=(id,value)=>{const node=el(id);if(node.textContent!==value)node.textContent=value;};
const diff=value=>(value>0?'+':value<0?'−':'±')+format(Math.abs(value));
const cam=['追尾','上空','車載'];

export function marker(row){
  return !row.inside?'門外':!row.clean?'接触':row.precise?'中心':row.drift?'ドリフト':'通過';
}
export function badge(s){
  const t=tally(s);
  return !s.finish?'時間切れ':t.stars===3?'ゴールド':t.stars===2?'シルバー':t.stars?'ブロンズ':'完走';
}

export class Trial{
  constructor(app,spec,options={}){
    const {seat,goal,school,gate=0,visitor}=options;
    this.app=app;this.spec=spec;this.options=options;this.seat=seat;
    this.goal=goal;this.school=school;this.visitor=visitor;
    const restored=recover(spec,seat);
    this.id=restored?.id||identifier();
    this.state=restored?.state||(school?lesson(spec,gate):ready(spec));
    this.gate=gate;this.restored=!!restored;
    this.pb=comparison(app.book,spec);
    this.prior=this.pb&&film(spec,this.pb.controls);
    if(school)this.example=demo(spec);
    this.ghost=school?this.example:this.prior;
    this.frames=film(spec,this.state.controls)||[frame(this.state)];
    this.finishing=false;this.lastWord=0;
    this.steer=app.input;this.camera=app.book.camera;this.speech=0;
    this.aim=app.book.hint;
  }
  reset(){
    const {app,spec,state,seat}=this;
    app.view.open(spec);app.view.resize();
    app.view.base?.trialSound(true);
    this.steer.clear();
    this.time=null;this.elapsed=0;this.start=state.controls.length;
    el('telemetry').hidden=false;
    el('abort').hidden=!!seat;
    el('abort').textContent=this.school?'教習を出る':'中断';
    el('cameraRoll').textContent=app.view.flat?['標準','広域','拡大'][this.camera]:cam[this.camera];
    el('cameraRoll').onclick=()=>this.changeCamera();
    el('abort').onclick=()=>this.stop();
    el('signs').replaceChildren(...spec.gates.map(()=>document.createElement('i')));
    put('raceTitle',this.school?'教習 ／ 記録なし':seat?(seat.index+1)+'P ／ 通信':this.visitor?'練習 ／ 記録なし':spec.name);
    put('message',this.restored?'前回の門から復帰':'');
    put('actionHint','ドラッグ ・ A / D');
    el('telemetry').classList.toggle('sprint',!!seat);
    el('message').className='';
    this.stamp=0;this.fired=false;
    this.photo=state.controls.length;
    this.render(this.frames.at(-1));
    if(seat?.confirmed!=null){
      this.finishing=true;app.waiting(this,seat.confirmed);return;
    }
    if(state.done){this.end();return;}
    if(!this.school&&!this.visitor)app.api?.activity?.('start');
    app.animate((now)=>this.update(now),true);
  }
  changeCamera(){
    const {view}=this.app;
    this.camera=(this.camera+1)%3;
    put('cameraRoll',view.flat?['標準','広域','拡大'][this.camera]:cam[this.camera]);
    el('cameraRoll').blur();
  }
  stop(){
    if(this.seat||this.finishing)return;
    this.steer.clear();
    if(this.school){this.app.depart(this);return;}
    this.app.pit(this);
  }
  announce(text,color,t=1200){
    this.lastWord=this.elapsed+t;
    put('message',text);el('message').className=color;
  }
  event(row){
    const i=this.state.rows.length-1;
    const prev=this.pb?.rows[i];
    const shift=Math.abs(row.delta);
    const delta=prev?'　'+diff(row.total-prev.total):'';
    const status=!row.inside?'門外 ＋3秒':!row.clean?'接触 ＋0.8秒':
      row.precise?'中心':(row.delta>0?'右':'左')+' '+shift.toFixed(1)+'m';
    this.announce(status+delta,row.clean?'good':'bad');
    if(row.clean)this.app.view.base?.beep(row.precise?'gate':'close');
  }
  step(){
    const {state:s,seat,app}=this;
    const hits=s.hits,walls=s.walls,n=s.rows.length;
    const key=this.steer.read();
    drive(s,key);
    if(s.hits>hits||s.walls>walls){
      app.view.base?.beep(s.walls>walls?'wall':'hit');
      if(s.walls>walls)this.announce('外壁 ＋1.2秒','bad');
      else this.announce('パイロン ＋0.8秒','bad');
    }
    if(s.rows.length>n)this.event(s.rows.at(-1));
    this.frames.push(frame(s));
    if(seat&&(s.controls.length%30===0||s.done))checkpoint(this);
  }
  update(now){
    if(this.finishing)return false;
    this.time??=now;
    const dt=Math.max(now-this.time,0);this.time=now;
    this.elapsed+=dt;
    if(this.elapsed<1540){
      const k=this.elapsed<530?0:this.elapsed<1060?1:2;
      if(this.count!==k){
        this.count=k;
        this.announce(['3','2','1'][k],'lights',660);
        this.app.view.base?.beep('close');
      }
      return true;
    }
    if(!this.fired){
      this.fired=true;this.announce('GO','good',660);this.app.view.base?.beep('gate');
    }
    // Sample controls at 30 Hz. The 120 Hz integration and replay verification
    // are identical whether the screen refreshes at 30, 60 or 120 Hz.
    const total=(this.elapsed-1540)/seconds+this.start;
    const target=Math.min(this.spec.limit*30,Math.floor(total));
    const s=this.state;
    while(!s.done&&s.controls.length<target)this.step();
    const visible=s.done?this.frames.at(-1):at(this.frames,Math.max(this.start,total-1));
    this.render(visible);
    this.app.view.base?.updateAudio(s.speed,s.drift,s.slip);
    if(s.done){this.end();return false;}
    return true;
  }
  render(pose){
    const {app,state:s,spec,ghost}=this;
    const showGhost=ghost&&(this.school||this.aim===2);
    const other=showGhost&&pose.tick<=ghost.at(-1).tick?at(ghost,pose.tick/4):null;
    app.view.paint(pose,{mode:'drive',ghost:other,hint:this.school||this.aim!==0,traces:app.book.traces,show:this.camera});
    if(this.stamp>this.elapsed&&!s.done)return;
    this.stamp=this.elapsed+45;
    const i=s.rows.length;
    const gate=spec.gates[i];
    put('elapsed',(s.ms/1000).toFixed(3));
    put('extra',s.penalty?' + '+(s.penalty/1000).toFixed(1)+'秒':'');
    put('velocity',String(Math.round(s.speed*3.6)));
    put('drifting',s.drift?'DRIFT '+Math.round(s.slip*180/Math.PI)+'°':'GRIP');
    if(gate){
      const left=gate.x-s.x;
      const dir=Math.abs(left)<gate.half*.45?'直進':left>0?'左へ':'右へ';
      put('turnName','門 '+(i+1)+' / '+spec.gates.length);
      put('turnHint',dir+' '+Math.max(0,Math.ceil(gate.z-s.z))+'m');
      const end=Math.ceil(spec.limit-s.tick/120);
      if(end<=5)put('turnName','あと '+end+' 秒');
    }else{put('turnName','FINISH');put('turnHint','');}
    if(this.elapsed>this.lastWord){put('message','');el('message').className='';}
    for(let i=0;i<spec.gates.length;i++){
      const node=el('signs').children[i],r=s.rows[i];
      const value=r?r.clean?r.precise?'tight':'pass':'wide':'';
      if(node.className!==value)node.className=value;
    }
    const marker=el('meter').firstElementChild;
    marker.style.left=(50-47*s.steer)+'%';
    if(this.school){
      const d=other?.steer||0;
      put('actionHint',Math.abs(d)<.08?'中央に戻す':(d>0?'左に':'右に')+(Math.abs(d)>.38?'深く':'少し'));
    }else if(this.goal)put('actionHint','目標 '+format(this.goal));
    else if(this.pb)put('actionHint','ベスト '+format(this.pb.score));
    else put('actionHint',s.drift?'滑走中 ・ 戻すとグリップ':'左右にドラッグ');
  }
  async end(){
    const {app,state:s,seat,spec}=this;
    if(this.finishing)return;
    this.finishing=true;
    app.view.base?.trialSound(false);this.steer.clear();
    if(seat)app.api.post(s.finish?s.score:99999,proof(s));
    if(s.finish&&!this.school&&!this.visitor){
      const result=await record(s,this.id);
      this.log=result;
      if(result?.data)app.book=result.data;
      if(!result?.repeat){
        const mode=spec.mode===career?'wharf-track-'+spec.seed:spec.mode;
        const detail={id:this.id,mode,score:s.score,unit:'ms',label:spec.name,
          better:'low',won:s.stars>=1,highlight:s.stars===3};
        // Different layouts are only compared inside the verified logbook.
        await app.api.finish({...detail,historyOnly:spec.mode!==career});
      }
    }
    if(app.run===this)app.results(this);
  }
}
