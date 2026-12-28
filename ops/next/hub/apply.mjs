// Extract only the existing controls and artwork from the reviewed library.
// Patching the encoded module avoids even reading the login or player state.
import {readFileSync} from 'node:fs';
import {homeEntries,entrances,browseOrder} from './focus.mjs';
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
import {mediaEdits} from '../cinema/shelf.mjs';
import {posterNames} from '../cinema/posters.mjs';
const safe=input=>JSON.stringify(input).replaceAll('<','\\u003c');
const encode=input=>JSON.stringify(input).slice(1,-1);
export function plan(input,art,flags=homeEntries) {
  const d=library(input);
  const {files,screens}=strips({...d,unique:browseOrder(d.unique)},posterNames(art),art);
  const bootstrap=[
    'const seenInGame=('+progress.toString()+')('+evidence.toString()+');',
    'const paintShelf=('+thumbnails.toString()+')();',
    'sharedCatalog=('+extend.toString()+')(sharedCatalog,games,'+safe(games)+','+safe(linked)+',screens,seenInGame);',
    flags.grandPrix?'':'games=games.filter(g=>g.id!=="grand-prix");'
  ].join('\n  ');
  const start='function startLibrary(sharedCatalog, games, screens) {';
  const changes=[
    ...updates(d.html),
    ...entrances(d,flags),
    ['  render();\n  load();\n}',`  render();
  // A session cache hit can resolve in the same task and rebuild all
  // registered cards a second time. Keep the first screen interactive during it.
  if(tab==='home'&&!document.hidden){
    requestAnimationFrame(()=>setTimeout(()=>{if(!seq)load();},0));
  }else load();
}`],
    ['  </style><script>',readFileSync(new URL('./shelf.css',import.meta.url),'utf8')+readFileSync(new URL('./focus.css',import.meta.url),'utf8')+'  </style><script>'],
    [start,start+'\n  '+bootstrap],
    ["    chips[0].after(historyChip);","    chips[0].after(historyChip); ("+genreViewport.toString()+")($('.ap-filters'),svg);"],
    ['    catalog:sharedCatalog,','    catalog:sharedCatalog,\n    paintShelf,'],
    ['      if (screenshot) img.src = screenshot;','      if (screenshot) host.paintShelf(g.id,img,screenshot,priority);'],
    ['        g.timeLabel,','        g.timeLabel,\n        g.party,'],
    ...mediaEdits(d.html),
    ['弓道の遠的60mでオンライン対戦ができます','弓道の遠的60mに通信対戦を追加']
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
