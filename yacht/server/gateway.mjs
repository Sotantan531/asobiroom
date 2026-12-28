// This function is inserted into the authenticated asobiroom-dev module.
// Forward only to its private service binding. In particular no portal cookie,
// login body, general URL, or production API endpoint reaches the game.
export async function yachtPreview(req,env,u,devTracker) {
 const base='/dev/yacht',path=u.pathname.slice(base.length)
 const headers={
   'X-Robots-Tag':'noindex, nofollow', 'Cache-Control':'private, no-store',
   'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',
   'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' wss://asobiroom-dev.aza106302.workers.dev blob:; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
 }
 const deny=status=>new Response(null,{status,headers})
 if(!path)return new Response(null,{status:303,headers:{...headers,Location:base+'/'+u.search}})
 if(!/^\/[A-Za-z0-9._/-]*$/.test(path)||path.includes('..')||path.includes('//'))return deny(404)
 const socket=/^\/room\/[A-Z0-9]{8}$/.test(path)
 const post=req.method==='POST'&&path==='/standings'
 if(!['GET','HEAD'].includes(req.method)&&!post)return deny(405)
 if((post||socket)&&req.headers.get('Origin')!==u.origin)return deny(403)
 if(socket&&req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return deny(400)
 if(post&&(!req.headers.get('Content-Type')?.startsWith('application/json')||Number(req.headers.get('Content-Length'))>1800))return deny(400)
 if(path==='/progress.js')return new Response(req.method==='HEAD'?null:devTracker,{headers:{...headers,'Content-Type':'text/javascript; charset=utf-8'}})
 const res=await env.YACHT_DEV.fetch('https://yacht.internal'+path,{
   method:req.method, headers:socket?{Upgrade:'websocket'}:post?{'Content-Type':'application/json'}:{},
   body:post?req.body:undefined,redirect:'manual'
 })
 if(socket&&res.status===101)return res
 if(!res.ok)return deny(res.status>=400?res.status:404)
 return new Response(req.method==='HEAD'?null:res.body,{status:res.status,headers:{...headers,'Content-Type':res.headers.get('Content-Type')||'application/octet-stream'}})
}

// Pure, additive changes over the current active modules. Refuse an ambiguous
// insertion point and retain all other modules byte-for-byte.
export function registerYacht(files,revision,gateway) {
 const change=(name,at,replace)=>{
  const src=files[name]
  if(src.split(at).length!==2)throw Error('Check DEV layout: '+name+' / '+at)
  files[name]=src.replace(at,()=>replace)
 }
 const name='worker.js',library='home-library.mjs'
 const marker="if(u.hostname===RENEWAL_HOST&&(p==='/dev/asobi-island'"
 const match=files[name].indexOf(marker)
 if(match<files[name].indexOf('if(!ok)return page(')||!files[name].includes('if(!ok)return page('))throw Error('DEV auth order')
 change(name,marker,"if(u.hostname===RENEWAL_HOST&&(p==='/dev/yacht'||p.startsWith('/dev/yacht/')))return yachtPreview(req,env,u,devTracker);"+marker)
 files[name]+='\n'+gateway+'\n'
 const tile="if(id==='kanji-travelers')return"
 change(name,tile,`if(id==='yacht')return '<a class="tile" data-id="yacht" href="/dev/yacht/"><img width="96" height="54" alt="" src="/dev/yacht/covers/tile.webp?v=${revision}" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>ヨット</b><small>ボードゲーム・1〜4人・戦略と運　${revision}</small></span><span class="tail">試遊 ↗</span></a>';\n    `+tile)
 const row={id:'yacht',title:'ヨット',href:'/dev/yacht/',genre:'ボード',stage:'開発中',devStatus:'dev',dev:true,tracked:true,weight:2,oneHand:true,minutes:6,timeLabel:'約6分',publishedAt:null,recommended:1,description:'5つのサイコロを振って、最高の組み合わせを狙え！残すか、振り直すか。運と戦略が勝負を決める、本格3Dダイスゲーム。',how:'残したいサイコロをタップでキープ。最大3投で12役を埋めよう。',tip:'上段63点で35点のボーナス。各数字3個分が目安です。'}
 const info={alias:'YACHT よっと サイコロ ダイス ボードゲーム 戦略 運 対戦',time:6,mode:'12ターン',local:4,online:4,ranked:true,rich:true}
 // home-library.mjs embeds JavaScript in an HTML string literal.
 const encode=v=>JSON.stringify(v).slice(1,-1)
 const start='startLibrary(module.exports, ['
 change(library,start,start+encode(JSON.stringify(row))+',')
 const key=encode('"treasure-rail":{"alias"')
 change(library,key,encode('"yacht":'+JSON.stringify(info)+',')+key)
 const cover=encode('"asobi-island":"/dev/asobi-island/thumbs/asobi-island-tile.webp"')
 change(library,cover,encode('"yacht":"/dev/yacht/covers/tile.webp",')+cover)
 change('dev-progress.mjs',"const ids=['sector-01',","const ids=['yacht','sector-01',")
 change('dev-progress.mjs',"'trick-shot':['初成功'","'yacht':['初めての航海','五度の航海'],'trick-shot':['初成功'")
 return files
}
