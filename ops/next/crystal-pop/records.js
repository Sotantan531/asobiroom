import {vault,plain,natural} from '../core/vault.js';

export const validStage=n=>natural(n,300)&&n>0;
const pathOK=p=>Array.isArray(p)&&p.length<=40&&p.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(i=>natural(i,63)));
const validRecord=d=>plain(d)&&natural(d.stars,3)&&natural(d.peak,81)&&natural(d.score)&&pathOK(d.path);
const validRun=d=>plain(d)&&natural(d.seed)&&d.seed&&natural(d.round)&&d.round>=1&&natural(d.score);
const validPause=d=>plain(d)&&validStage(d.id)&&pathOK(d.path);
export const logbook=vault('crystal-pop',()=>({stages:{},pause:null,run:null,recent:[]}),d=>
  plain(d.stages)&&Object.entries(d.stages).every(([key,v])=>validStage(+key)&&validRecord(v))&&
  Array.isArray(d.recent)&&d.recent.every(validStage)&&
  (!d.pause||validPause(d.pause))&&(!d.run||validRun(d.run)));
export function saveStage(game,token){
  const {id}=game.config;
  return logbook.change(d=>{
    const old=d.stages[id];
    if(!old||old.score<game.score) d.stages[id]={
      score:game.score,stars:Math.max(old?.stars||0,game.stars),
      peak:game.peak,path:game.actions.map(p=>[...p])
    };
    else old.stars=Math.max(old.stars,game.stars);
    d.recent=[id,...d.recent.filter(i=>i!==id)].slice(0,12);
    if(d.pause?.token===token)d.pause=null;
  });
}
