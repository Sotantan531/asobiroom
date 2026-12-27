import {chances} from './backgammon.js';
self.onmessage=({data})=>{
  try{self.postMessage(chances(data));}
  catch{self.postMessage(null);}
};
