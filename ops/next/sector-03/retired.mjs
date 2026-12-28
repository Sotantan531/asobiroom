// Exact paths in the standalone DEV map. Also embedded in integrate.js.
export function retired03(name){
  return [
    'broadcast.html','game.js','hud.js','input.js','journal.js','room-guide.js',
    'dawn.js','lighting.js','mannequin.js','rules.js','scene.js','store.js','fixtures.js',
    'covers/landscape.svg','covers/portrait.svg','covers/play.webp','covers/share.webp','covers/tile.webp',
  ].includes(name);
}

// Only this older DEV video bundle contains the department store. Keep
// the other clips, their authentication and the upstream binding intact.
export function retireStoreClip(worker){
  const url='/dev/platform/dev-clips/sector-03.webm?v=0c09efb818';
  if(!worker.includes(url))return worker;
  const entry=JSON.stringify('"sector-03":"'+url+'",').slice(1,-1);
  const route="const file=p.slice('/dev/platform/dev-clips'.length);";
  const start=worker.indexOf(route),guard=worker.indexOf('if(!ok)return page');
  if(guard<0||start<=guard||worker.split(entry).length!==2||worker.split(route).length!==2||
     !worker.slice(start,start+500).includes("get('X-Preview-Build')!=='0c09efb8182f79119878b105ca37fae878a13d2f'"))
    throw Error('Review Sector 03 DEV video');
  return worker.replace(entry,'').replace(route,route+
    "\n      if(file==='/sector-03.webm')return new Response(null,{status:404,headers});");
}
