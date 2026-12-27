import {mount as mountTable} from '../next/table-room/mount.js';
import {replay as onlineLine} from '../next/reversi/book.js';

const roomLast=p=>p.i<0?null:{i:p.i,side:p.prev,count:p.f.length};
const table=mountTable('reversi',{
  available:()=>!running&&!study.active(),
  notice(message){$('onlineDesc').hidden=false;$('onlineDesc').textContent=message;},
  sync(c,{moves},fresh){
    const line=onlineLine(moves);
    if(!line)throw Error('Illegal move history');
    if(study.active())$('studyClose').click();
    network.stop();
    const side=c.seat===1?1:c.seat===2?-1:0;
    start('online',side,level,fresh&&!!side&&!moves.length);
    const p=line.at(-1);
    board=p.board.slice();turn=p.turn||p.prev||1;
    history=line.slice(0,-1).map(r=>({last:roomLast(r)}));
    last=roomLast(p);biggest=0;best=null;
    for(let n=1;n<line.length;n++){
      const x=line[n];
      if(x.f.length<=biggest)continue;
      biggest=x.f.length;
      best={i:x.i,side:x.prev,f:x.f,previous:line[n-1].board,next:x.board,n};
    }
    pass=p.pass?sideName(p.pass)+'はパス':'';
    viewer.reset(board);
    $('menu').textContent='対局室';
    $('back').textContent='退室する';
  },
  play(c,{q:i}){
    const previous=board,side=turn,f=flips(previous,i,side);
    if(!f.length)throw Error('Invalid disc move');
    history.push({last});
    board=move(previous,{i,f},side);
    return new Promise(resolve=>{
      animateMove(i,side,f,previous,()=>{
        turn=c.match.turn===1?1:-1;
        pass=c.active&&turn===side?sideName(-side)+'はパス':'';
        if(pass)audio.phrase('pass');
        resolve();
      });
    });
  },
  finish(c,save){
    const r=c.match;
    const label={resign:'投了',left:'退室',offline:'接続切れ',abandoned:'無効局',draw:'合意'};
    finish(r.win===1?1:r.win===2?-1:0,label[r.reason]||'',save);
    $('retry').textContent='対局室へ';
    $('winner').textContent=r.win?c.name(r.win)+'の勝利！':'引き分け';
  },
  update(c){
    if(!running||mode!=='online'||busy||study.active())return;
    networkStatus=c.message;
    update();
    if(!c.seat)$('note').textContent='観戦中は視点を変えて対局を見られます';
    $('matchText').textContent=c.seat?'対局室　'+c.room.code:'観戦中　'+c.room.code;
  },
  exit(){
    if(mode!=='online')return;
    if(study.active())$('studyClose').click();
    if(replaying)stopReplay();
    clearGame();
    mode='cpu';
    $('back').textContent='設定に戻る';
    $('retry').textContent='もう一局';
    page('settings');refreshMode();
  }
});
