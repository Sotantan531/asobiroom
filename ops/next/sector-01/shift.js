import {createPlant,cell,start,gap,arc,heading,sigils,pads,line,move,fits,dirs} from './corridor.js';
import {inspector} from './inspector.js';

export const tick = 1/60;
export const outcomes = {
  caught:['監視員に捕まった','足音が近づいたら光を消し、角を曲がってからロッカーへ。追跡を振り切った後の投銭も有効。'],
  lone:['乾いた朝','門の向こうへ帰還した。保守日誌と磁気テープを探せば、別の結末を選べそうだ。'],
  broadcast:['告発','記録は屋敷へ届いた。庭師の蝋管には、水を止める方法が残っている。'],
  still:['静水','送水停止。庭から消えた職員の手掛かりは零号室へ続いている。'],
};
export function newShift({mode='field',pair=false,wax=false,seed=0,linked=false},receive=()=>{}) {
  const state = mode==='time' ? 10711 : (seed || Math.floor(Math.random()*2**32));
  let n=state;
  const random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/2**32);
  const g = {
    ...createPlant(random),mode,pair,seed:state,wax,linked,serial:0,doorAt:0,
    player:{...start,yaw:0,pitch:-.04},tick:0,time:0,light:true,hidden:null,armed:false,
    stamina:1,runLock:0,coins:mode==='red'?2:3,walk:0,chases:0,wrong:0,log:false,tape:false,
    sent:false,drained:false,pending:null,outcome:null,pulse:null,flash:null,availableAt:0,
    attention:null,moving:false,running:false,throwing:null,
  };
  const relay=g.objects.filter(o=>o.kind==='fuse');
  let foot=0,breath=1.4,lastAction=-Infinity,reported=false, nextDrop=4, nextStep=0;
  function emit(kind,value) {
    if(kind==='heavy') g.attention={...value,until:g.time+.67};
    receive(kind,value,g);
  }
  const guard=inspector(g,emit,random);
  const confirm=(kind,value,radius)=>{emit(kind,value);guard.hear(value,radius);};
  function finish() {
    if(!reported && g.outcome) {
      reported=true;
      emit('finish',g.outcome);
    }
  }
  function prompt(o) {
    if(!o) return '';
    if(g.hidden) return '隠れ場所を出る';
    switch(o.kind) {
      case 'locker':return o.visits?'もう一度隠れる':'隠れる';
      case 'door':return '防水扉を開ける';
      case 'log':return '保守日誌を読む';
      case 'tape':return '磁気テープを拾う';
      case 'fuse':return g.pending===o ? (g.linked?'送信中「'+sigils[o.code]+'」':'２Ｐに「'+sigils[o.code]+'」を伝える') : 'ヒューズ '+o.tag+(pair?' を照合':' を回収');
      case 'panel':return !g.armed ? '排水ポンプを始動' : !g.sent ? '記録を送信' : '操作済み';
      case 'valve':return '元栓を閉める';
      case 'exit':return g.armed?'西口から脱出':'西口の鍵を確認';
    }
    return '';
  }
  function nearby() {
    if(g.hidden) return g.hidden;
    let chosen=null,weight=Infinity;
    const p=g.player;
    const consider=o=>{
      const d=gap(o,p);
      if(o.done || d>2.12 || !line(g,p,o,0,o.kind==='door')) return;
      const angle=Math.abs(arc(heading(p,o),p.yaw));
      if(angle>1.84 && d>1.12) return;
      const score=d+angle*.73;
      if(score<weight){weight=score;chosen=o;}
    };
    for(const o of g.objects) consider(o);
    for(const d of g.doors) if(d.until<=g.time) consider(d);
    return chosen;
  }
  function collect(o) {
    o.done=true;
    g.pending=null;
    confirm('relay',o,8.5);
    emit('tip','ヒューズ '+o.tag+' を回収　'+relay.filter(o=>o.done).length+' / 2');
  }
  function use() {
    const o=nearby();
    if(!o) return;
    if(g.hidden) {
      g.hidden=null;
      emit('locker',o);
      return;
    }
    g.pending=null;
    switch(o.kind) {
      case 'door':
        o.until=g.time+4.5;
        confirm('door',o,8);
        break;
      case 'locker': {
        guard.sawLocker(o);
        o.visits++;
        g.hidden=o;g.light=false;
        const [x,z]=dirs[o.side];
        g.player.yaw=Math.atan2(-x,z);
        g.player.pitch=-.045;
        emit('locker',o);
        break;
      }
      case 'fuse':
        if(!pair) collect(o);
        else if(!g.linked||g.pending!==o) {
          g.pending=o;g.serial++;
          emit('tip',g.linked?'監視盤へ送信。照合中はここで待とう':'２Ｐの監視盤で同じ印を選んでください');
        }
        break;
      case 'log':
      case 'tape':
        o.done=true;g[o.kind]=true;emit('document',o.kind);
        break;
      case 'panel':
        if(!relay.every(o=>o.done)) emit('warn','東西のヒューズを２本回収しよう');
        else if(!g.armed) {
          g.armed=true;
          confirm('pump',o,32);
          emit('tip','西口の水が引いた。追加の記録があれば、ここで送信できる');
        } else if(!g.log || !g.tape) emit('tip','南西の保守日誌と北東の磁気テープが必要');
        else if(!g.sent) {
          g.sent=true;o.done=true;
          confirm('relay',o,12);
          emit('tip',wax?'記録を送信した。南東の元栓を閉められる':'記録を送信した。西口へ');
        }
        break;
      case 'valve':
        if(!g.sent || !wax) emit('tip','記録の送信と、庭師の蝋管に残された合図が必要だ');
        else {
          o.done=true;g.drained=true;
          confirm('pump',o,25);emit('tip','すべての水を止めた。西口へ急ごう');
        }
        break;
      case 'exit':
        if(!g.armed) emit('warn','水圧で開かない。ヒューズ２本を集めて北の制御盤へ');
        else g.outcome=g.drained?'still':g.sent?'broadcast':'lone';
        break;
    }
  }
  function toss() {
    if(!g.coins || g.throwing || g.hidden) return;
    const p=g.player;
    let x=p.x,z=p.z;
    for(let i=0;i<65;i++) {
      const tx=x+.14*Math.sin(p.yaw),tz=z-.14*Math.cos(p.yaw);
      if(!fits(g,tx,tz,.075)) break;
      x=tx;z=tz;
    }
    if(gap({x,z},p)<.8){emit('tip','少し壁から離れて投げよう');return;}
    g.coins--;
    g.throwing={x,z,from:{x:p.x,z:p.z},start:g.time,duration:.22+.056*gap({x,z},p)};
    emit('throw',p);
  }
  function operator(action,index) {
    if(!pair || !Number.isInteger(index) || index<0 || index>3 || g.outcome) return false;
    if(action==='stamp') {
      const o=g.pending;
      if(!o || gap(g.player,o)>2.22) return false;
      if(o.code===index) collect(o);
      else {
        g.pending=null;g.wrong++;
        confirm('alarm',o,25);emit('warn','照合失敗。１Ｐはもう一度調べて合図しよう');
      }
      return true;
    }
    if(action==='pulse' && g.time>=g.availableAt) {
      const q=pads[index];g.availableAt=g.time+12;
      g.pulse={...q,until:g.time+2};
      emit('alarm',q);
      const heard=guard.hear(q,75,true);
      emit('tip',q.name+'のベルを鳴らした'+(heard?'':'。追跡中は反応しにくい'));
      return true;
    }
    if(g.linked && action==='door' && g.time>=g.doorAt){
      const door=g.doors[index];
      if(!door||gap(g.player,door)>8||door.until>g.time)return false;
      g.doorAt=g.time+8;
      door.until=g.time+4.5;
      confirm('door',door,8);
      emit('tip','２Ｐが防水扉を開いた。通るなら今だ');
      return true;
    }
    return false;
  }
  function act(action) {
    if(g.outcome || g.time-lastAction<.14) return;
    lastAction=g.time;
    if(action==='use') use();
    if(action==='light' && !g.hidden){g.light=!g.light;emit('click',g.player);}
    if(action==='toss') toss();
    finish();
  }
  function turn(dx,dy) {
    if(g.outcome) return;
    const p=g.player;
    p.yaw+=dx;
    p.pitch=Math.max(-1.05,Math.min(1.03,p.pitch+dy));
    if(g.hidden) {
      const [x,z]=dirs[g.hidden.side],home=Math.atan2(-x,z);
      p.yaw=home+Math.max(-.75,Math.min(.75,arc(p.yaw,home)));
    }
  }
  function step(input={}) {
    if(g.outcome) return;
    const dt=tick,p=g.player;
    g.time=++g.tick*dt;
    const {side=0,forward=0,sprint=false,spin=0}=input;
    turn(spin*dt*2.23,0);
    const length=Math.hypot(forward,side);
    const run=sprint && g.time>g.runLock && g.stamina>.005 && length>.05 && !g.hidden;
    const speed=(run?4.82:2.27)*dt/Math.max(1,length);
    const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
    const delta=g.hidden?0:move(g,p,(sn*forward+cs*side)*speed,(-cs*forward+sn*side)*speed);
    g.moving=delta>1e-5;
    g.running=run && g.moving;
    g.walk+=delta;
    g.stamina=Math.max(0,Math.min(1,g.stamina+(g.running?-.208:.105)*dt));
    if(g.stamina<.005 && g.running) g.runLock=g.time+2.35;
    foot-=delta;
    if(foot<0) {
      foot=run?.91:.73;
      const noise=run?16.5:3.15;
      if(g.time>nextStep) {
        confirm(run?'run':'foot',p,noise);
        nextStep=g.time+.12;
      }
    }
    if(g.time>breath) {
      breath=g.time+.88+g.stamina*1.73;
      if(g.stamina<.8 || g.hidden) emit('breath',p);
    }
    if(g.time>nextDrop) {nextDrop=g.time+3.5+random()*3.5;emit('water',cell(6,6));}
    for (const d of g.doors) {
      const occupied=[p,g.enemy].some(c=>gap(c,d)<1.74 && Math.abs(c.z-d.z)<.64 && Math.abs(c.x-d.x)+.32<d.aperture+.01);
      d.aperture=Math.min(1.38,Math.max(.115,d.aperture+(d.until>g.time||occupied?1.56:-1.03)*dt));
    }
    const coin=g.throwing;
    if(coin && g.time-coin.start>coin.duration) {
      g.throwing=null;
      confirm('coin',coin,25);
    }
    if(g.pending && gap(g.pending,p)>2.22) g.pending=null;
    guard.update(dt);
    finish();
  }
  function goal() {
    if(g.hidden) return '息を潜めている';
    if(g.armed) return '西口から脱出　A5';
    if(relay.every(o=>o.done)) return '制御盤で排水　F3';
    return 'ヒューズ　'+relay.filter(o=>o.done).length+' / 2';
  }
  return {g,step,turn,act,operator,goal,nearby,prompt};
}
