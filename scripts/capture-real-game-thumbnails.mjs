// Capture real game scenes without modifying the production game or its telemetry.
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const games = {
  shogi: { title: '3D将棋', anchor: 'renderBoard();resize();requestAnimationFrame(animate);', pose: p=>`camera.position.set(${p?0:2.6},${p?16.4:18},${p?9.5:10.5});camera.lookAt(0,${p?-.9:-.5},0);` },
  reversi: { title: '3Dリバーシ', anchor: 'board=initial();resetVisual();resize();requestAnimationFrame(animate);', pose: p=>`camera.position.set(${p?0:2.4},${p?15.6:17},${p?9.3:10.4});camera.lookAt(0,${p?-.8:-.5},0);` },
  'gravity-crash': { title: 'GRAVITY CRASH', anchor: "gcInitUpgrade();rebuild(0);$('#loading').hidden=true;$('#start').disabled=false;requestAnimationFrame(render);", pose: p=>`camera.position.set(${p?10:12},${p?11:12},${p?15:19});camera.lookAt(0,4.2,0);` },
};
const browser = await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(games)){
 const g=games[id]; if(!g)throw Error('Unsupported game: '+id);
 const original=await readFile(resolve(id,'index.html'),'utf8');
 for(const [o,w,h] of [['portrait',600,800],['landscape',1280,720]]){
 const p=o==='portrait';
 let html=original.replace(/<script\b[^>]*\bsrc=["'][^"']+["'][^>]*><\/script>/g,'');
 if(html.split(g.anchor).length!==2)throw Error('Game initialization changed: '+id);
 html=html.replace(g.anchor,g.anchor+g.pose(p)+'renderer.render(scene,camera);document.documentElement.dataset.thumbReady="1";');
 html=html.replace('</head>',`<style>html,body{margin:0!important;width:100%!important;height:100%!important;overflow:hidden!important}#stage{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;overflow:hidden!important}#scene{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}#stage>*:not(#scene){visibility:hidden!important}body>*:not(#stage):not(#thumbTitle){visibility:hidden!important}#thumbTitle{position:fixed;inset:0;z-index:99999;pointer-events:none;background:linear-gradient(180deg,#15120fd9,#15120f65 15%,transparent 29%,transparent 85%,#15120f66);text-align:center;color:#fff3d9;font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;text-shadow:0 3px 5px #0008}#thumbTitle small{display:block;margin-top:${p?43:38}px;font:bold 18px Arial,sans-serif;letter-spacing:1px;color:#e4c795}#thumbTitle h1{margin:14px 0 0;font-size:${id==='gravity-crash'?(p?54:82):(p?76:88)}px;font-weight:900;line-height:1.05;-webkit-text-stroke:1px #fff3d9}</style></head>`);
 html=html.replace('</body>',`<div id="thumbTitle"><small>ASOBIROOM ORIGINAL</small><h1>${g.title}</h1></div></body>`);
 const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
 try{
  await page.route('**/*',route=>route.request().url().startsWith('https://cdn.jsdelivr.net/')?route.continue():route.abort());
  await page.setContent(html,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('html[data-thumb-ready="1"]',{timeout:30000,state:'attached'});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(250);
  const b=(await page.screenshot({type:'jpeg',quality:92})).toString('base64');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>${g.title}</title><image width="${w}" height="${h}" href="data:image/jpeg;base64,${b}" xlink:href="data:image/jpeg;base64,${b}"/></svg>`;
  await writeFile(resolve('thumbs',id+'-'+o+'.svg'),svg);
  console.log(id,o,w,h);
 }finally{await page.close()}
 }
}
}finally{await browser.close()}
