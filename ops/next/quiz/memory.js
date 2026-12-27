import {vault,plain,natural} from '../core/vault.js';

const books=new Map();
const keyOk=(game,id)=>game==='choice-ten'?/^[a-f0-9]{16}$/.test(id):/^\d{1,4}$/.test(id);
export function journal(game){
  if(!books.has(game)){
    const valid=d=>plain(d)&&Array.isArray(d.missed)&&d.missed.length<=80&&
      d.missed.every(id=>typeof id==='string'&&keyOk(game,id))&&
      plain(d.best)&&Object.values(d.best).every(v=>natural(v))&&
      natural(d.answered)&&natural(d.right)&&d.answered>=d.right&&natural(d.mastered);
    books.set(game,vault(game+'-quiz',()=>({missed:[],answered:0,right:0,mastered:0,best:{}}),valid));
  }
  return books.get(game);
}
export function remember(game,id,ok){
  if(typeof id!=='string'||!keyOk(game,id))return false;
  return journal(game).change(d=>{
    d.answered++;
    const unresolved=d.missed.includes(id);
    d.missed=d.missed.filter(x=>x!==id);
    if(ok){
      d.right++;
      if(unresolved)d.mastered++;
    }else d.missed=[id,...d.missed].slice(0,80);
  });
}
