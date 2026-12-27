import {cadence,tally} from './duel.js';
import {randomSeed,sequence} from '../core/vault.js';
const fmt=t=>t<0?t===-1?'おてつき':'時間切れ':t+' ms';

export function contest({api,director,screen,projection,home,$}){
  let game,online=false,ended=false;
  const readyTitle='構える';
  function info(a,b){
    const {log,index}=game;
    const rec=tally(log);
    $('progress').textContent=(online?'通信':'CPU')+'　'+Math.min(9,rec.rounds.length+1)+' 本目';
    $('score').textContent='あなた '+rec.wins[index]+' − '+rec.wins[1-index];
    director.info(a,b);
  }
  function start({index,turn,seed,backlog=0},network){
    online=network;ended=false;
    game={log:[],index,turn,seed,backlog,round:-1,roll:sequence(seed)};
    screen(0,'早撃ち・2本先取',()=>network?open():home());
    info('2本先取','FIRE! で中央をタップ / スペース');
    if(backlog)info('復帰中…','対戦の続きを確認しています');else readyButton(0);
  }
  function post(move){
    if(online)api.move(move);
    else{
      const {log,roll}=game;
      apply({index:0,move});
      const ms=move.ms===0?0:roll()<.11?-1:Math.floor(322+roll()*208);
      if(game&&game.log===log)apply({index:1,move:{round:move.round,ms}});
    }
  }
  function readyButton(round){
    director.advance(readyTitle,()=>{
      $('hintpad').textContent=online?'仲間の準備を待っています':'準備中…';
      $('hintpad').hidden=false;
      post({round,ms:0});
    });
  }
  function apply(packet){
    if(!game||ended)return;
    const {log,index,seed}=game;
    const rec=tally([...log,packet]);
    if(!rec)return;
    log.push(packet);
    if(log.length<game.backlog)return;
    const restored=log.length===game.backlog;
    const i=rec.rounds.length;
    const mine=rec.ms[index]!==null;
    if(rec.ready.every(Boolean)&&!mine){
      if(game.round===i)return;
      // The first signal was already issued in the previous page. Do not
      // give a reloading player a second attempt at the same timed shot.
      if(restored){info('計測中断','次の合図から復帰します');post({round:i,ms:-2});return;}
      game.round=i;
      const plan={...cadence(seed,i,2),station:0,mark:0,swap:0,pattern:[-1,0,-1],base:1,dir:1};
      director.aim({plan,network:online,duel:true,onShot(shot,result){
        $('hintpad').textContent='相手の記録を待っています';$('hintpad').hidden=false;
        post({round:i,ms:result.miss?shot.lane===3?-2:-1:shot.ms});
      }});
    }else if(mine){
      info(fmt(rec.ms[index]),'相手の記録を待っています');
    }else if(rec.ready[index]){
      info('準備完了','相手の準備を待っています');
    }else if(restored&&packet.move.ms===0){
      info('相手は準備完了','構えると始まります');readyButton(i);
    }else if(packet.move.ms!==0){
      const prev=rec.rounds.at(-1);
      const r=prev.w===-1?'引き分け':prev.w===index?'あなたの1本':'相手の1本';
      const b='あなた '+fmt(prev.ms[index])+' ／ 相手 '+fmt(prev.ms[1-index]);
      if(!rec.done){
        info(r,b);readyButton(i);
      }else{
        ended=true;
        const a=rec.wins[index],v=rec.wins[1-index];
        $('progress').textContent=online?'通信・決着':'CPU・決着';
        $('score').textContent='あなた '+a+' − '+v;
        director.info(a===v?'引き分け':a>v?'勝利！':'敗北',b);
        if(online){
          api.post(a);
          director.advance('対戦結果を見る',open);
        }else director.advance('CPUと再戦',bot);
      }
    }
  }
  const bot=()=>start({index:0,seed:randomSeed(),turn:1},false);
  function open(){
    api.room({mode:'quickdraw',maxPlayers:2,label:'早撃ち決闘・2本先取',unit:' 本',random:true,
      mount:$('mount'),onBot:bot,onStart:e=>start(e,true),onMove:apply,
      onState:s=>{
        if(game&&s.status==='play'&&s.players.some(p=>p.out)){
          ended=true;
          director.info('対戦終了','相手が退出しました。記録は残りません。');
          director.advance('駅に戻る',leave);
        }
      },
      onLeave:()=>{if(online){online=false;game=null;home();}},
      onResults:s=>{
        if(!s.ranks||!game||s.turn!==game.turn||s.players.some(p=>p.out))return;
        const own=s.ranks.find(p=>p.index===game.index);
        if(own)api.finish({id:'duel-'+s.seed+'-'+s.turn+'-'+s.code,mode:'quickdraw',
          label:'早撃ち決闘',unit:'本',score:own.score,won:own.score===2});
      }
    });
  }
  function leave(){api.closeRoom();game=null;online=false;home();}
  return {open,leave,online:()=>online&&api.roomActive()};
}
