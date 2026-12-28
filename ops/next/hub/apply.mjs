// Extract only the existing controls and artwork from the reviewed library.
// Patching the encoded module avoids even reading the login or player state.
import {readFileSync} from 'node:fs';
import {library,first,anchor,strips} from './covers.mjs';
import {games} from './games.mjs';
import {linked} from './linked.mjs';
import {extend} from './catalog.js';
import {progress} from './progress.js';
import {evidence} from './evidence.js';
import {genreViewport} from './genres.js';
import {thumbnails} from './thumbnails.js';
import {sha} from '../assets.mjs';
import {updates} from '../discovery/pack.mjs';
const safe=input=>JSON.stringify(input).replaceAll('<','\\u003c');
const encode=input=>JSON.stringify(input).slice(1,-1);
export function plan(input,art,overrides={}) {
  const d=library(input);
  const {files,screens}=strips(d,{...Object.fromEntries(linked.map(g=>[g.id,g.id+'.webp'])),...overrides},art);
  const bootstrap=[
    'const seenInGame=('+progress.toString()+')('+evidence.toString()+');',
    'const paintShelf=('+thumbnails.toString()+')();',
    'sharedCatalog=('+extend.toString()+')(sharedCatalog,games,'+safe(games)+','+safe(linked)+',screens,seenInGame);'
  ].join('\n  ');
  const start='function startLibrary(sharedCatalog, games, screens) {';
  const changes=[
    ...updates(d.html),
    ['  render();\n  load();\n}',`  render();
  // A session cache hit can resolve in the same task and rebuild all
  // 48 cards a second time. Keep the first screen interactive during it.
  if(tab==='home'&&!document.hidden){
    requestAnimationFrame(()=>setTimeout(()=>{if(!seq)load();},0));
  }else load();
}`],
    ['  </style><script>',readFileSync(new URL('./shelf.css',import.meta.url),'utf8')+'  </style><script>'],
    [start,start+'\n  '+bootstrap],
    ["    const news = $('.ap-news');",`    const news = $('.ap-news');
    const lowView=matchMedia('(max-height:410px) and (orientation:landscape)');
    const placeNews=()=>lowView.matches?deck.append(news):deck.prepend(news);
    lowView.addEventListener?.('change',placeNews);
    placeNews();`],
    ["    chips[0].after(historyChip);","    chips[0].after(historyChip); ("+genreViewport.toString()+")($('.ap-filters'),svg);"],
    ['</svg>ASOBI GRAND PRIX</a>','</svg><span class="wide-prix">ASOBI GRAND PRIX</span><span class="small-prix">グランプリ</span></a>'],
    ['今日の一問</button><small>','今日の一問</button><a href="/dev/refresh/next/world/index.html" aria-label="ASOBI WORLD　遊園地を歩く"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12H21"/></svg>ワールド</a><small>'],
    ['    catalog:sharedCatalog,','    catalog:sharedCatalog,\n    paintShelf,'],
    ['      if (screenshot) img.src = screenshot;','      if (screenshot) host.paintShelf(g.id,img,screenshot,priority);'],
    ['      [\'スロット\', \'reel\'],',"      ['スロット', 'reel'],\n      ['パーティー', 'trophy'],"],
    ['        g.timeLabel,','        g.timeLabel,\n        g.party,'],
    ['const clips = new Set(["gymkhana"','const clips = new Set(["sector-03","grand-prix","kanji-travelers","gymkhana"'],
    ['弓道の遠的60mでオンライン対戦ができます','弓道の遠的60mに通信対戦を追加'],
    ['開発中の作品にはDEVの映像を使用しています','開発中はDEV映像、公開中は公開版の映像です']
  ];
  const edits=changes.map(([a,b])=>{
    if(a===b||d.html.split(a).length!==2||b.includes('</script'))throw Error('Home library anchor '+a.slice(0,43));
    return [encode(a),encode(b)];
  });
  const join=d.call.indexOf('], {');
  if(join<0)throw Error('Missing thumbnail set');
  const table=encode(d.call.slice(join+3));
  const small=encode(JSON.stringify(screens));
  let output=d.source;
  for(const [before,after] of edits.concat([[table,small]])){
    if(output.split(before).length!==2)throw Error('Home module anchor '+before.slice(0,50));
    output=output.replace(before,()=>after);
  }
  const patch={edits,first,last:sha(output),start:encode(anchor),size:table.length,small};
  return {files,patch,output};
}

// Roll an already verified shelf forward without restoring the large inline
// screenshot array. Only the immediately previous patch is kept.
export function reconcile(plan,previous) {
  if(!previous||previous.last===plan.last)return plan;
  if(previous.first!==plan.first||previous.start!==plan.start||!Array.isArray(previous.edits))
    throw Error('Review previous DEV library');
  return {...plan,prior:{last:previous.last,edits:previous.edits,small:previous.small}};
}

// This function is serialized without imports and executed only by the
// deployment client. The site Worker does not parse or modify these strings.
export async function applyLibrary(source,plan,digest) {
  const hash=await digest(source);
  if(hash===plan.last)return source;
  const prior=plan.prior;
  if(!/^[a-f0-9]{64}$/.test(plan.last)||hash!==(prior?.last||plan.first))
    throw Error('Reconcile changed DEV shelf');
  let next=source;
  if(prior){
    for(const [a,b] of [...prior.edits].reverse()){
      if(next.split(b).length!==2)throw Error('Review previous DEV changes');
      next=next.replace(b,()=>a);
    }
  }
  const pos=next.indexOf(plan.start);
  const end=next.indexOf('], {',pos);
  if(pos<0||end<=pos||prior&&!next.startsWith(prior.small,end+3))throw Error('Review current catalog');
  const size=prior?prior.small.length:plan.size;
  next=next.slice(0,end+3)+plan.small+next.slice(end+3+size);
  for(const [before,after] of plan.edits) {
    if(next.split(before).length!==2)throw Error('DEV shelf changed');
    next=next.replace(before,()=>after);
  }
  if(await digest(next)!==plan.last)throw Error('Review shelf output');
  return next;
}
