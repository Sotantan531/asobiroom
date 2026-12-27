// Run only against the authenticated shared DEV Worker with the initial library
// patch installed. A different version or changed dashboard needs review.
export async function platformFollowup(mods,qa,analytics,revision) {
  const prior='87689c4a1ec8ed746cb91dad7f85f002b251b8b7';
  const once=(s,a,b)=>{
    if(s.split(a).length!==2)throw Error('Review changed dispatch');
    return s.replace(a,()=>b);
  };
  const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(data)))).map(n=>n.toString(16).padStart(2,'0')).join('');
  if(await digest(mods['analytics.mjs'])!=='e6dd0deb71e80d78e415752925a77874b8a57d8d2f5528c03e4af77264122aab'
    || !/^[a-f0-9]{40}$/.test(revision)||!qa.includes(revision))throw Error('Review DEV dashboard');
  let src=mods['worker.js'];
  const marker=src.indexOf("const revision = '"+prior+"'");
  const start=src.lastIndexOf('"// Embedded only in the authenticated portal.',marker);
  if(marker<0||start<0)throw Error('Review QA');
  const encoded=src.slice(start).match(/^"(?:[^"\\]|\\.)*"/)?.[0];
  if(!encoded||!JSON.parse(encoded).includes("const revision = '"+prior+"'")||
    !JSON.parse(encoded).includes('platformQA()'))throw Error('Unexpected QA source');
  src=once(src,encoded,JSON.stringify(qa));
  src=once(src,prior,revision);
  const route="const res=await env.PLATFORM_PREVIEW.fetch('https://platform-assets.invalid'+path,{method:req.method});";
  const guard=src.indexOf("if(!ok)return page");
  if(guard<0||src.indexOf(route)<guard||src.includes('env.GP_ROOM_SERVICE'))throw Error('Review login gate');
  src=once(src,route,`if(path.startsWith('/grand-prix/rooms/')){
      const room=path.slice('/grand-prix'.length);
      if(req.method!=='GET'||!/^\\/rooms\\/(new|[0-9]{6})$/.test(room)||
        req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||
        req.headers.get('Origin')!==u.origin||u.protocol!=='https:')return new Response(null,{status:403,headers});
      return env.GP_ROOM_SERVICE.fetch('https://gp-room.invalid'+room,{headers:{Upgrade:'websocket',Origin:u.origin}});
    }
    `+route);
  src=once(src,"genre:'パーティー・1台で2〜4人'","genre:'パーティー・1台 / 通信 2〜4人'");
  return {...mods,'worker.js':src,'analytics.mjs':analytics};
}
