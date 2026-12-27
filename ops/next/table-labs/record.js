import {equal} from './position.js';

const modes=['study','cpu','local','online'];
const limit=1500;
function shape(m) {
  if(Number.isInteger(m))return Math.abs(m)<100000;
  if(typeof m==='string')return /^[a-z0-9+_-]{1,16}$/.test(m);
  return Array.isArray(m)&&m.length>0&&m.length<=12&&m.every(x=>Number.isInteger(x)&&Math.abs(x)<100000);
}
export function valid(row){
  return !!row&&modes.includes(row.mode)&&[9,13,19].includes(row.size)&&typeof row.restricted==='boolean'&&
      [0,1,2].includes(row.level)&&Array.isArray(row.moves)&&row.moves.length<=limit&&row.moves.every(shape)&&
      [0,1,2,null].includes(row.winner)&&
      (row.frames===undefined||Array.isArray(row.frames)&&row.frames.length===row.moves.length&&
        row.frames.every(x=>typeof x==='string'&&x.length<=4097&&/^a[A-Za-z0-9+/]+=*$/.test(x)));
}
export function describeOptions({size,restricted,level}={}){
  return {size:[9,13,19].includes(+size)?+size:9,restricted:restricted===true,level:[0,1,2].includes(+level)?+level:1};
}
export function history(model,options,origin=model.initial(options),moves=[],frames=[]) {
  let path=[origin],i=0,source=null;
  for(const q of moves){
    const next=model.play(path.at(-1),q);
    if(!next)throw Error('Illegal replay');
    path.push(next);
  }
  model.restoreFrames?.(path,frames);
  function put(q,branch=false){
    const next=model.play(path[i],q);
    if(!next)return null;
    if(branch&&!source)source={path,i};
    path=path.slice(0,i+1);
    path.push(next);
    i++;
    return next;
  }
  function revert(){
    if(!source)return;
    ({path,i}=source);
    source=null;
  }
  function record(mode,winner=null) {
    const row={...describeOptions(options),mode,winner,moves:path.slice(1).map(p=>p.last)};
    if(model.restoreFrames)row.frames=path.slice(1).map(p=>p.frame);
    return row;
  }
  function undo(mode){
    if(i===0)return;
    let to=i-1;
    if(mode==='cpu')while(to>0&&path[to].turn===2)to--;
    path=path.slice(0,to+1);i=to;
  }
  const seek=n=>i=Math.min(Math.max(0,n|0),path.length-1);
  return {
    get path(){return path;},get at(){return i;},get max(){return path.length-1;},
    get position(){return path[i];},get branch(){return !!source;},
    put,record,revert,undo,seek,
  };
}
export function replay(model,row){
  if(!valid(row))throw Error('Invalid record');
  const doc=history(model,row,model.initial(row),row.moves,row.frames);
  const win=doc.path.at(-1).win;
  if(win!==null&&row.winner!==null&&win!==row.winner)throw Error('Wrong outcome');
  return doc;
}
export function note(game,players,p) {
  return p.last===null?'開始局面':game.label(p);
}
export function textFile(game,title,players,path) {
  return ['txt',title+'　Asobiroom DEV\n'+path.slice(1).map((p,i)=>
     (i+1)+'　'+players[path[i].turn-1][1]+'　'+note(game,players,p)
  ).join('\n')+'\n'];
}
export function accepts(model,p,q,expected,last) {
  if(equal(q,expected))return true;
  if(!last)return false;
  const next=model.play(p,q);
  return !!next&&next.win===p.turn;
}
