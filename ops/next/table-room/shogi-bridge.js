import {mount as mountTable} from '../next/table-room/mount.js';
import {decode as onlineDecode,sfen,usi} from '../next/shogi/record.js';
import {format as showTime} from '../next/shogi/clock.js';

let roomTimer=0;
function onlineTime(c){
  clearTimeout(roomTimer);
  if(mode!=='online'||!playing)return;
  const r=c.match;
  let delay=1000;
  for(const i of [0,1]){
    const rack=$((i===0?1:-1)===near?'near':'far');
    const node=rack.querySelector('time');
    node.hidden=!r?.clock;
    if(!r?.clock)continue;
    const ticking=r.turn===i+1;
    const spent=ticking?Math.max(0,c.now()-r.started):0;
    const reading=spent>=r.clock[i];
    const ms=Math.max(0,r.clock[i]+(reading?30000:0)-spent);
    node.textContent=(reading?'秒読 ':'')+showTime(ms);
    node.dataset.urgent=String(reading&&ticking&&ms<=10000);
    node.title='持ち時間3分・秒読み30秒。対局室の時計は常に進みます。';
    node.setAttribute('aria-label',(reading?'秒読み ':'持ち時間 ')+showTime(ms));
    if(ticking)delay=Math.max(25,Math.floor(ms%1000)+5);
  }
  if(c.active&&r?.clock&&!document.hidden)roomTimer=setTimeout(()=>onlineTime(c),delay);
}
function closeChoice(){
  pending=[];
  for(const id of ['log','giveUp','promotion'])if($(id).open)$(id).close();
}
const table=mountTable('shogi',{
  available:()=>!playing&&!study.visible(),
  notice(message){$('tableInfo').hidden=false;$('tableInfo').textContent=message;},
  sync(c,{moves},fresh){
    const line=onlineDecode({origin:sfen(initial()),moves});
    if(study.visible())$('salonExit').click();
    closeChoice();cancelThink();release();audio.stop();gameClock.stop();
    mode='online';level=+$('level').value;
    near=c.seat===2?-1:1;positions=line;st=current().st;
    playing=true;paused=busy=false;
    selected=target=-1;drop=null;options=legal(st);
    panel('play');
    $('menu').textContent='対局室';
    $('back').textContent='退室する';
    $('retry').textContent='対局室へ';
    viewer.reset(st.b);
    viewer.view(near,top?'top':'play');
    viewer.update({last:current().m,check:king(current())});
    host.focus({preventScroll:true});
    if(fresh&&c.seat&&!moves.length){
      audio.unlock();audio.phrase('start');
      window.asobiActivity?.play('shogi');
    }
    state();selection();onlineTime(c);
  },
  play(c,{q}){
    const m=legal(st).find(v=>usi(v)===q);
    if(!m)throw Error('Illegal Shogi action');
    onlineTime(c);
    return new Promise(resolve=>play(m,resolve));
  },
  finish(c,save){
    clearTimeout(roomTimer);closeChoice();
    const r=c.match;
    const why={resign:'投了',clock:'時間切れ',draw:'合意の引き分け',abandoned:'無効局',
      limit:'手数上限',offline:'接続切れ',left:'退室'};
    finish(r.win===1?1:r.win===2?-1:0,why[r.reason]||repetition(positions)?.reason||
      (current().check?'詰み':'合法手なし'),save);
  },
  update(c){
    if(mode!=='online'||!playing||busy||study.visible())return;
    state();onlineTime(c);
    if(c.message)note(c.message);
    else selection();
  },
  exit(){
    if(mode!=='online')return;
    clearTimeout(roomTimer);
    if(study.visible())$('salonExit').click();
    closeChoice();cancelThink();release();audio.stop();gameClock.stop();
    playing=paused=busy=false;mode='cpu';
    selected=target=-1;drop=null;
    $('menu').textContent='設定';
    $('back').textContent='設定に戻る';
    $('retry').textContent='もう一局';
    $('undo').hidden=$('resign').hidden=false;
    $('far').querySelector('time').hidden=$('near').querySelector('time').hidden=true;
    settings();refreshMode();
  }
});
