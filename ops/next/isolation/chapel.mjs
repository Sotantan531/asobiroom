// Sector 11 has an existing, independent authenticated development origin.
// Keep the standard document route and every authorization step in place.
// The original worker body and authentication settings never enter the repo.
import {readFileSync} from 'node:fs';
import {roomQR} from '../core/qr.mjs';
import {pack,sha} from '../assets.mjs';
import {localModules} from '../dependencies.mjs';
const root='sector-11/';
const input='acf2964dfa9e0875dd178b9f654c6abbeb4dae3937fc8cd1dd7f5156db4e98d6';

export function auxiliary(vendor){
  const result={};
  for(const f of ['start.js','sheet.js','sheet.css','room.js','league.js','film.js','vault.js','match.js'])
    result[root+'next/core/'+f]=readFileSync(new URL('../core/'+f,import.meta.url),'utf8');
  result[root+'next/core/qr.js']=roomQR();
  const three='next/vendor/three-0.160.1.js';
  result[root+three]=localModules(vendor)[three];
  return result;
}
export async function compose(html,vendor,revision,apply){
  if(sha(html)!==input)throw Error('Reconcile the latest Sector 11 preview first');
  const entry=root+'index.html';
  const shared=auxiliary(vendor);
  const files={[entry]:html,...shared};
  await apply(files);
  for(const [k,v] of Object.entries(shared))if(files[k]!==v)throw Error('Unexpected core change '+k);
  const start='<script data-game="sector-11" src="/sector-11/next/core/start.js"></script>';
  if(files[entry].split('</head>').length!==2||files[entry].includes('/core/start.js'))throw Error('Core hook');
  files[entry]=files[entry].replace('</head>',()=>start+'</head>');
  if(/https?:\/\/cdn\.jsdelivr\.net/.test(files[entry]))throw Error('Remote dependency');
  const payload={};
  for(const [k,v] of Object.entries(files)){
    if(k===entry)continue;
    if(!k.startsWith(root+'next/'))throw Error('Outside the new path '+k);
    payload[k.slice(root.length)]=v;
  }
  const bundle=pack(payload,revision);
  const document='export default '+JSON.stringify(files[entry])+';';
  const bridge='import assets from "./chapel-assets.js";\nexport '+route.toString()+'\n';
  return {files,update:{revision,input,document,assets:bundle.source,bridge}};
}
export function route(request,env){
  const u=new URL(request.url),p=u.pathname;
  const fail=status=>new Response(null,{status,headers:{
    'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive'
  }});
  if(u.origin!=='https://asobiroom-test.aza106302.workers.dev')return fail(403);
  if(p.startsWith('/sector-11/next/')){
    if(!['GET','HEAD'].includes(request.method))return fail(405);
    if(!/^\/sector-11\/next\/[\w.-]+(?:\/[\w.-]+)+$/.test(p)||p.includes('..'))return fail(404);
    const allows=new Headers();
    if(request.headers.has('If-None-Match'))allows.set('If-None-Match',request.headers.get('If-None-Match'));
    return assets.fetch(new Request('https://next-assets.invalid'+p.slice('/sector-11'.length),{
      method:request.method,headers:allows}));
  }
  if(!p.startsWith('/dev/platform/next/'))return null;
  if(u.search||request.headers.get('Origin')!==u.origin)return fail(403);
  if(!/^\/dev\/platform\/next\/rooms\/(?:new|\d{6})$/.test(p)||request.method!=='GET'||
      request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return fail(404);
  return env.NEXT_ARENA.fetch('https://next-arena.invalid'+p,{headers:{Origin:u.origin,Upgrade:'websocket'}});
}

export async function integrateChapel(mods,update,digest){
  if(!/^[a-f0-9]{40}$/.test(update.revision))throw Error('Revision');
  const page=JSON.parse(mods['standard.js'].slice(15).trim().replace(/;$/,''));
  if(update.previous){
    // Rebuild from the reviewed original. Only replace a completed install
    // if the deployed page, route and assets still match the previous build.
    if(!/^[a-f0-9]{40}$/.test(update.previous.revision))throw Error('Previous revision');
    for(const key of ['standard.js','chapel-bridge.js','chapel-assets.js']){
      if(!Object.hasOwn(mods,key)||await digest(mods[key])!==update.previous[key])
        throw Error('Previous XI preview differs: '+key);
    }
  }else if(await digest(page)!==update.input||mods['chapel-bridge.js'])
    throw Error('The independent preview changed');
  let main=mods['worker.js'];
  if(!mods['chapel-bridge.js']){
    if(mods['chapel-assets.js'])throw Error('Resource collision');
    const anchor='if(!["GET","HEAD"].includes(request.method))';
    if(main.split(anchor).length!==2||main.split('async fetch(request)').length!==2||
       main.indexOf(anchor)<main.indexOf('if(!ok)return')||!main.includes('if(!ok)return')||
       !main.includes('noindex'))throw Error('Confirm the authentication boundary');
    main='import {route} from "./chapel-bridge.js";\n'+main.replace('async fetch(request)','async fetch(request,env)')
      .replace(anchor,'const response=route(request,env);if(response)return response;'+anchor);
  }
  if(main.indexOf('route(request,env)')<=main.indexOf('if(!ok)return')||main.indexOf('if(!ok)return')<0)
    throw Error('Never expose unauthenticated preview assets');
  return {...mods,'worker.js':main,'standard.js':update.document,
    'chapel-bridge.js':update.bridge,'chapel-assets.js':update.assets};
}
