// No client board or random outcomes are trusted. This is the same engine
// bundled into the browser. Reconstruct from the shared seed and the bounded
// sequence of legal swaps only. The room is idle between turns.
import CrystalGame from '../../../crystal-pop/engine.js';
import {expedition,restore,stage} from '../crystal-pop/expedition.js';
const Engine=expedition(CrystalGame);

export async function checkCrystal(state,sender,msg){
  if(state.mode==='relay'){
    const prev=state.log.at(-1)?.index??-1;
    const seats=state.players.filter(p=>!p.out).map(p=>p.index);
    const spec=stage(25*(1+state.seed%12),state.seed,'relay');
    if(msg.type==='move'){
      const {a,b,ply}=msg.move;
      if(sender!==(seats.find(i=>i>prev)??seats[0])||ply!==state.log.length||
        Object.keys(msg.move).length!==3||![a,b].every(i=>Number.isInteger(i)&&i>=0&&i<spec.n**2))return false;
    }
    const game=await restore(Engine,spec,state.log.map(({move})=>[move.a,move.b]));
    if(!game)return false;
    if(msg.type==='move')return !game.dead&&game.legal(msg.move.a,msg.move.b);
    return game.dead&&game.score===msg.score;
  }
  if(state.mode==='duel'&&msg.type==='post'){
    if(!Array.isArray(msg.proof)||msg.proof.length!==15)return false;
    const game=await restore(Engine,stage(20,state.seed,'duel'),msg.proof);
    return game?.dead&&game.score===msg.score;
  }
  return false;
}
