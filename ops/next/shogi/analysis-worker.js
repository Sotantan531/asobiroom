import { analyse } from './engine.js';
self.onmessage=({data})=>{
  const result=analyse(data.st,{depth:3,ms:225});
  self.postMessage({id:data.id,result});
};
