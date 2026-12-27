import { openRules } from './library.js';

self.onmessage=async ({data})=>{
  const {slug,position,id,ms}=data;
  try {
    const engine=await openRules(slug);
    const {rows,depth}=engine.think(position,{ms});
    self.postMessage({id,depth,rows:rows.slice(0,10)});
  } catch {self.postMessage({id,rows:[]});}
};
