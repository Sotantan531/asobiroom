// Apply to the reviewed, authenticated room gateway. No mutation of other
// dispatchers, account settings, tracker modules or player databases.
export function dailyPatch(mods,revision) {
  if(!/^[0-9a-f]{40}$/.test(revision))throw Error('Require a full revision');
  const prior='c25e68da669e5f2f974dd7743a4520eeb207647d';
  const once=(s,a,b)=>{
    if(s.split(a).length!==2)throw Error('Review DEV source near '+a.slice(0,24));
    return s.replace(a,()=>b);
  };
  let main=mods['worker.js'];
  const route="if(u.hostname===RENEWAL_HOST && p.startsWith('/dev/platform/')){";
  const login=main.indexOf("if(!ok)return page");
  if(login<0 || main.indexOf(route)<login || main.indexOf('env.GP_ROOM_SERVICE.fetch')<login ||
    main.includes('env.GP_DAILY_SERVICE')||main.split(prior).length!==3)throw Error('Review portal');
  main=once(main,route,route+`
    if(p==='/dev/platform/grand-prix/daily'){
      if(req.method!=='POST'||u.search||u.protocol!=='https:'||req.headers.get('Origin')!==u.origin||
        req.headers.get('Content-Type')!=='application/json'||!req.body)
          return new Response(null,{status:403,headers});
      if(Number(req.headers.get('Content-Length'))>1024)return new Response(null,{status:413,headers});
      return env.GP_DAILY_SERVICE.fetch('https://daily-gp.invalid/daily',{
        method:'POST',headers:{Origin:u.origin,'Content-Type':'application/json'},body:req.body
      });
    }`).replaceAll(prior,revision);
  // Only adjust the two links, the count location and local presentation.
  // Preserve the independent build list and its per-user tracker expression.
  let library=mods['home-library.mjs'];
  const insert=(a,b)=>{library=once(library,JSON.stringify(a).slice(1,-1),JSON.stringify(b).slice(1,-1))};
  insert('</head>',`<style>
    .ap-deck .ap-prix{align-items:center;gap:0 12px;margin:-3px 0 8px;width:100%}
    .ap-deck .ap-prix[hidden]{display:none!important}
    .ap-prix a{display:inline-flex;align-items:center;min-height:42px;font-size:13px;font-weight:750;text-decoration:underline;text-underline-offset:4px}
    .ap-prix a:hover{text-decoration-thickness:2px}
    .ap-prix small{font-size:11px;color:var(--ap-faint)}
    .ap-image:has(.ap-count:not(:empty)) .ap-shot-title{padding-bottom:23px}
    .ap-image .ap-count:not(:empty){right:4px;bottom:3px;padding:1px 4px;line-height:14px;font-size:11px}
    .ap-image .ap-count:empty{display:none}
    @container(max-width:176px){.ap-image:has(.ap-count:not(:empty)) .ap-shot-title{font-size:12px;padding-bottom:20px}}
  </style></head>`);
  insert("      const clip=el.querySelector('.ap-preview');","      el.querySelector('.ap-image').append(el.querySelector('.ap-count'));\n      const clip=el.querySelector('.ap-preview');");
  return {...mods,'worker.js':main,'home-library.mjs':library};
}
