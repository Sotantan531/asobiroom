// Pure, fail-closed transform for the three affected, already-deployed
// DEV modules. Retain the remaining modules and every unrelated byte.
// Run at the connector, never check out a snapshot of the shared portal.
export function cathedralCatalog(installed,route,candidate){
  const {revision,updated,bytes}=candidate;
  function assert(test,meaning){
    if(!test)throw Error('DEV layout changed. Check '+meaning);
  }
  function once(text,needle,value,name){
    const n=text.indexOf(needle);
    assert(n!==-1&&n===text.lastIndexOf(needle),name);
    return text.slice(0,n)+value+text.slice(n+needle.length);
  }
  assert(/^[0-9a-f]{40}$/.test(revision)&&Number.isSafeInteger(bytes)&&bytes>0&&
     new Date(updated).toISOString()===updated,'build receipt');
  assert(route.includes('export async function cathedralPreview('),'route source');
  const short=revision.slice(0,10);
  const dest='/dev/sector-11/';
  const tile=dest+'covers/tile.webp?v='+short,clip=dest+'covers/clip.webm?v='+short;
  const record={
    id:'sector-11',title:'隔離区画11｜沈黙の聖堂',href:dest,
    genre:'ホラー',stage:'開発中',devStatus:'dev',dev:true,tracked:true,weight:2,oneHand:false,
    minutes:20,timeLabel:'初見の目安 15〜30分',publishedAt:null,recommended:42,
    description:'庭園を抜けた先に広がっていたのは、月明かりに照らされた巨大な聖堂。目を離すと動き出す3体の石像。柱の陰、扉の向こう、そして背後。5つの封印を集め、静寂に包まれた聖堂から脱出せよ。',
    how:'石像を視界に収めながら5つの欠片を集め、祭壇の封印を解こう。横画面推奨。PCはWASD、マウス、Shift、E、Esc。',
    tip:'石像は鉄格子越しでも視線を感じ取る。鐘楼の鐘を使えば一時的に遠ざけられる。',
    tags:['ホラー','3D','脱出','探索','一人用']
  };
  const profile={
    alias:'かくりくかく11 ちんもくのせいどう 石像 大聖堂 月光 3D 探索 脱出 一人用 SECTOR 11 THE SILENT CATHEDRAL',
    mode:'1回の探索',ranked:true,rich:true
  };
  const notes={updated,bytes,changes:'沈黙の聖堂。庭園の石像3体が迫る3層の聖堂。五つの欠片、回転石盤、鐘楼、難易度別の脱出記録。',revision};
  let w=installed['worker.js'],lib=installed['home-library.mjs'],t=installed['dev-progress.mjs'];
  const mod='cathedral-preview.mjs';
  const anchor="if(u.hostname===RENEWAL_HOST&&(p==='/dev/yacht'||p.startsWith('/dev/yacht/')))return yachtPreview(req,env,u,devTracker);";
  const gate="if(u.hostname===RENEWAL_HOST&&(p==='/dev/sector-11'||p.startsWith('/dev/sector-11/')))return cathedralPreview(req,env,u,devTracker);";
  const imp="import {cathedralPreview} from './cathedral-preview.mjs';\n";
  const first=!w.includes(imp);
  const login=w.indexOf("if(!ok)return page(");
  assert(login>=0&&w.indexOf(anchor)>login&&w.indexOf(anchor)-login<3200,'authenticated route');
  const card=`if(id==='sector-11')return '<a class="tile" data-id="sector-11" href="/dev/sector-11/"><img width="96" height="54" alt="" src="${tile}" style="border-radius:6px;max-width:32%;object-fit:cover"><span><b>'+escape(title)+'</b><small>ホラー・3D探索脱出・1人　${short}</small></span><span class="tail">試遊 ↗</span></a>';`;
  if(first){
    assert(!installed[mod]&&!w.includes('cathedralPreview('),'route name');
    w=imp+once(w,anchor,gate+anchor,'route insertion');
    w=once(w,"const label = id==='sector-11' ? 'TEST LAB・要ログイン' : genre || 'DEV';",
      "const label = genre || 'DEV';\n    "+card,'DEV tile');
    lib=once(lib,"external:id==='sector-11'","external:false",'shared progress');
    t=once(t,"const ids=['yacht','sector-01'","const ids=['yacht','sector-11','sector-01'",'tracker id');
    t=once(t,"const specific={'sector-01':",
      "const specific={'sector-11':['聖堂の生還者','沈黙の巡礼者','NORMAL で10分以内に脱出','聖堂の全難易度を制覇'],'sector-01':",'tracker honours');
    t=once(t,"sector02:s.filter(",
      "sector11:['easy','normal','hard','nightmare'].map(x=>num('asobiroom.sector11.bestSeconds.'+x)),sector02:s.filter(",'best times');
    const old="if(g==='sector-02'&&i>=2){";
    t=once(t,old,"if(g==='sector-11'&&i>=2){available=true;condition=i===2?b.sector11[1]>0&&b.sector11[1]<=600:b.sector11.every(x=>x>0)}"+old,'tracker unlocks');
  }else{
    assert(!!installed[mod]&&w.includes(gate+anchor)&&w.indexOf(gate)>login&&t.includes("if(g==='sector-11'&&i>=2)"),'installed preview');
    const prior=w.split('\n').map(s=>s.trim()).filter(s=>s.startsWith("if(id==='sector-11')return '<a class="));
    assert(prior.length===1,'single tile');
    w=once(w,prior[0],card,'refreshed DEV tile');
  }
  // These objects live in quoted script literals. Re-encode just one
  // field, preserving library escaping and adjacent game data verbatim.
  const q=s=>JSON.stringify(s).slice(1,-1);
  // Do not count a completion of the separate multiplayer laboratory
  // as a clear of this single-player game. Leave its record intact.
  const history="if(/^sector-(01|02|03|04|11)$/.test(id)){";
  const exclude="if(/^sector-(01|02|03|04)$/.test(id)){";
  const stat="(b.sector02.length ? Math.min(...b.sector02).toFixed(1) + '秒' : '未記録') +";
  const clock=" '</p><p>隔離区画11 NORMAL：' + "+
    "(Number.isFinite(b.sector11?.[1]) && b.sector11[1]>0 ? "+
    "Math.floor(b.sector11[1]/60)+'分'+(Math.floor(b.sector11[1]*10+1e-7)%600/10).toFixed(1)+'秒' : '未記録') +";
  // The portal also has a second, compact keyword/mode filter.
  const ranked="const ranked = new Set(['bowling','darts','gunman','hanger-toss','homerun-impact','zero-dive']);";
  const withRanked=ranked.replace("['bowling'", "['sector-11','bowling'");
  if(first){
    lib=once(lib,q(history),q(exclude),'separate TEST LAB history');
    lib=once(lib,q(stat),q(stat+clock),'normal best time');
    lib=once(lib,q(ranked),q(withRanked),'ranking filter');
  }else{
    assert(lib.includes(q(exclude))&&lib.includes(q(clock))&&lib.includes(q(withRanked)),
      'catalog history, difficulty and ranked filter');
  }
  function object(s,start,props,expected,name){
    const pos=s.indexOf(q(start));
    assert(pos>=0,name);
    const end=s.indexOf('}',pos);
    assert(end-pos>0&&end-pos<1900,name+' length');
    const old=s.slice(pos,end+1);
    const decoded=JSON.parse('"'+old+'"');
    const parsed=JSON.parse(start[0]==='{'?decoded:'{'+decoded+'}') ;
    assert(expected(parsed),name+' content');
    const next=start[0]==='{'?JSON.stringify(props):'"sector-11":'+JSON.stringify(props);
    return once(s,old,q(next),name);
  }
  function art(s,valid,value,name){
    const prefix=q('"sector-11":"'),idx=s.indexOf(prefix);
    const end=s.indexOf(q('"'),idx+prefix.length);
    assert(idx>0&&end-idx<256&&end>idx&&idx===s.lastIndexOf(prefix),name);
    const old=s.slice(idx+prefix.length,end);
    assert(valid.test(old),name+' target');
    return once(s,prefix+old,prefix+value,name);
  }
  lib=object(lib,'{"id":"sector-11",',record,r=>r.id==='sector-11'&&
    r.href===(first?'https://asobiroom-test.aza106302.workers.dev/sector-11/':dest),'existing catalog game');
  lib=object(lib,'"sector-11":{"alias"',profile,r=>r['sector-11'].rich===true,'search and tags');
  lib=art(lib,/^(?:\/dev\/refresh\/next\/hub\/covers\/row-[a-f0-9]+\.json|\/dev\/sector-11\/covers\/tile\.webp\?v=[a-f0-9]+)$/,tile,'thumbnail');
  w=art(w,/^\/dev\/(?:platform\/dev-clips\/sector-11|sector-11\/covers\/clip)\.webm\?v=[a-f0-9]+$/,clip,'clip');
  w=object(w,'"sector-11":{"updated"',notes,r=>typeof r['sector-11'].revision==='string','revision');
  assert(!lib.includes('asobiroom-test.aza106302.workers.dev/sector-11/')&&
    w.indexOf(gate)===w.lastIndexOf(gate)&&w.indexOf(gate)>w.indexOf('if(!ok)return page('),'unique in-place update');
  return {'worker.js':w,'home-library.mjs':lib,'dev-progress.mjs':t,[mod]:route};
}
