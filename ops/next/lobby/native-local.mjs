// Bind a loopback, allowlisted fixture for browsers without route intercepts.
// No request body, cookie or auth header reaches the static service.
import {local} from './local.mjs';
const origin=process.argv[3];
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw Error('Expected a loopback fixture');
const mf=await local(process.argv[2],script=>{
  const anchor='  async fetch(req, env) {';
  if(script.split(anchor).length!==2)throw Error('Review GP worker entry');
  return script.replace(anchor,()=>anchor+
    '\n    if(req.method==="GET"&&!req.headers.has("Upgrade"))return env.STATIC.fetch(req);');
},req=>{
  const {pathname,search}=new URL(req.url);
  return fetch(origin+pathname+search,{redirect:'error'});
});
console.log((await mf.ready).origin);
const close=()=>mf.dispose().then(()=>process.exit(0));
process.once('SIGTERM',close);process.once('SIGINT',close);
