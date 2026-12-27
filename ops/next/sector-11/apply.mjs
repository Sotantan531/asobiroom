import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {editChapter} from '../sector-common/build.mjs';

const require=createRequire(import.meta.url);
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const root='sector-11/next/sector-11/';
const document='sector-11/index.html';
function compile(name) {
  const {buildSync}=require('esbuild');
  const entry=fileURLToPath(new URL(name,import.meta.url));
  const built=buildSync({entryPoints:[entry],write:false,bundle:true,format:'esm',
    platform:'browser',charset:'utf8',minify:true,target:'es2022',legalComments:'inline'});
  if(built.outputFiles.length!==1)throw Error('Check the XI package boundary');
  return built.outputFiles[0].text;
}
const loader=`async function loadSectorEngine(){
  if(!window.WebGL2RenderingContext)return sectorOffline3D();
  const module=await import('/sector-11/next/vendor/three-0.160.1.js').catch(()=>null);
  if(!module?.WebGLRenderer)return sectorOffline3D();
  const canvas=document.getElementById('world');
  try{
    if(canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'}))return module;
  }catch{}
  return sectorOffline3D();
}`;
const boot=`
const [THREE,{charts,settings,art,watch}]=await Promise.all([
  loadSectorEngine(),import('/${root}study.js').catch(error=>{
    console.warn('残響調査の読み込みに失敗しました。',error);
    return {};
  })
]);
let xi,menuLevel;
`;
const engine=`function loadSectorEngine(){return new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);resolve(window.THREE?.WebGLRenderer?window.THREE:sectorOffline3D())};const timer=setTimeout(finish,1400);const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';sc.async=true;sc.onload=finish;sc.onerror=finish;document.head.appendChild(sc)})}`;

export function apply(files) {
  const stage={...files};
  const patch=editChapter(stage,'sector-11',import.meta.url);
  const change=(from,to)=>patch.replace(document,from,to);
  const insert=(before,content)=>change(before,content+before);
  const after=(anchor,content)=>change(anchor,anchor+content);
  function bundle(name,next){
    if(stage[root+name]!==undefined&&stage[root+name]!==next)throw Error('Sector XI asset collision '+name);
    stage[root+name]=next;
  }
  // Keep source modules independent while paying for a single authenticated
  // request for the study and one for its style sheet on the private Worker.
  bundle('study.js',compile('entry.js'));
  bundle('study.css',file('study.css'));
  bundle('chamber.js',compile('../sector-common/chamber.js'));
  bundle('zero/mesh.js',file('../../../asobi-mesh.js'));

  insert('</head>',`<meta name="robots" content="noindex,nofollow,noarchive"><link rel="stylesheet" href="/${root}study.css">`);
  change('PRIVATE TEST BUILD · 0.2','ECHO SURVEY　／　DEV');
  insert('<button class="primary" id="start"','<div class="xi-modes">');
  insert('<div class="tools">','<button id="xi-survey" disabled>残響調査</button></div>');
  after('<button id="guide">⌘ 操作ガイド</button>','<button id="xi-file">資料図鑑</button>');
  after('<section id="hud" hidden>',`
    <div id="xi-nav" hidden>
      <button id="xi-guide"><i id="xi-arrow">↑</i><b id="xi-direction"></b><span id="xi-metre"></span></button>
      <button id="xi-flash">監視照射</button>
    </div>
    <div id="xi-status" hidden><span id="xi-warning"></span></div>`);
  insert('<div id="modal" class="modal"','<dialog id="xi-desk" aria-labelledby="xi-heading"><section></section></dialog>');
  change("if(e.filename&&e.filename.includes('cdn.jsdelivr'))return;",'');
  change(engine,loader);
  // The local WebGL 1 shader sums up to six lamps. Keep the floor and
  // stone silhouette readable on phones without clipping every highlight.
  change('float lit=1.04+.23*abs(normal.y)+.09*abs(normal.x);',
    'float lit=.63+.16*abs(normal.y)+.08*abs(normal.x);');
  change('lit+=.38/(1.+l*l*.13);','lit+=.21/(1.+l*l*.13);');
  change('c*texture2D(image,t).rgb*1.75,.72','c*texture2D(image,t).rgb*1.55,.84');
  insert('if(n.isInstancedMesh)n.dispose();',
    'if(renderer.gl&&n.combined){const cached=renderer.cache.get(n.combined);if(cached)renderer.gl.deleteBuffer(cached.b);}');
  change('const THREE=await loadSectorEngine();',boot);
  change("try{Object.assign(prefs,JSON.parse(localStorage.getItem('sector11prefs')||'{}'))}catch{}",
    `if(settings)prefs=settings.load(prefs,matchMedia('(prefers-reduced-motion:reduce)').matches);
const video=charts?.presentation(prefs);`);
  change("const save=()=>{try{localStorage.setItem('sector11prefs',JSON.stringify(prefs))}catch{}};",
    `const save=()=>{
      if(settings?.save(menuLevel?{...prefs,level:menuLevel}:prefs))return;
      let note=$('#xi-save-error');
      if(!note){
        note=document.createElement('p');
        note.id='xi-save-error';
        note.setAttribute('role','status');
        $('.hero').append(note);
      }
      note.textContent='今回の設定はこの画面だけで有効です。元の設定は残しています。';
    };`);
  insert('const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const o=new THREE.Mesh(new THREE.ShapeGeometry(shape)',
    'art?.pane(g,(x-31)/4);');
  insert('const dummy=new THREE.Object3D();','const cover=charts?.visibility(grid);');
  insert('for(let i=0;i<35;i++){let x=27.15,','if(THREE.offline||!watch)');
  after('o.computeBoundingSphere();staticRoot.add(o)',';if(!THREE.offline||renderer.software)cover?.collect(o,items);');
  insert('switches.forEach((s,j)=>{let i=j;', 'if(xi?.survey())return;');
  change('if(s.on)continue;let d=dist(p,s);','if(s.on||xi&&!xi.focus(s))continue;let d=dist(p,s);');
  after('let s=getTarget();','if(xi?.use(s))return;');
  change('function start(){musicStop();','function start(order=null){musicStop();');
  change('switches=pickSwitches();','switches=xi?.lay(order)||pickSwitches();');
  after("flashNotice('全てのスイッチを起動し、正面玄関に戻れ。',4);",'xi?.activate();');
  after("$('#start').onclick=()=>{try{",'if(xi?.intercept())return;');
  after('function home(){','xi?.home();if(menuLevel){prefs.level=menuLevel;menuLevel=null;refreshMode();}');
  after("state='paused';musicStop();",'xi?.pause();');
  after("hideModal();state='play';audioInit();","xi?.resume();last=performance.now();");
  change("'もう一度挑戦',start)}","'もう一度挑戦',()=>start());xi?.finish(win)}");
  after("$('#message').classList.toggle('show',clock<noticeUntil)",';xi?.tick(bestTarget);');
  after('e.seen=false;','if(xi?.awake(e,d,dt))return;');
  change('let bob=prefs.bob*stepBlend;', 'xi?.before(moving,running);let bob=prefs.soft?0:prefs.bob*stepBlend;');
  change('if(enemySoundClock<=0){','if((!xi||!prefs.spatial)&&enemySoundClock<=0){');
  after("deathReason=reason;scanRing.visible=false;","if(prefs.soft){noise(.16,.085,274);end(false);return;}");
  after('for(let s of switches){let q=relative(s);','if(!s.on&&xi&&!xi.focus(s))continue;');
  insert("rg.fillStyle='#f8ebd5';rg.beginPath();",'xi?.radar(rg);');
  change('switches.filter(s=>!s.on),...enemies','switches.filter(s=>!s.on&&(!xi||xi.focus(s))),...enemies');
  change("o.type?'反応':'SW'","o.type?'反応':xi?.survey()?'計器':'SW'");
  change('(bestTarget||dist(p,gate)<2))use();','(bestTarget||dist(p,gate)<2)){xi?.protect(e);use();}');

  change('<option value="low">軽量</option><option value="high">高画質</option>',
    '<option value="low">省電力</option><option value="normal">標準</option><option value="high">高画質</option><option value="ultra">最高画質</option>');
  const flags=[['spatial','足音の立体音響'],['captions','足音の方向を表示'],['soft','急な接近演出・揺れを軽減']];
  insert('<label>描画品質<select id="quality">',
    flags.map(([id,label])=>`<label>${label}<input id="${id}" type="checkbox" \${prefs.${id}?'checked':''}></label>`).join(''));
  after("prefs.quality=$('#quality').value;",flags.map(([id])=>`prefs.${id}=$('#${id}').checked;`).join(''));
  insert('<label>描画品質<select id="quality">',
    '<p>${THREE.offline?"互換描画中。端末に応じて解像度と照明に制限があります。":"自動・省電力では常設灯の光を事前に計算します。高画質以上では調査中のライトで石像の影が動きます。"}</p>');
  change(`renderer.setPixelRatio(prefs.quality==='low'?1:prefs.quality==='high'?Math.min(1.65,devicePixelRatio||1):Math.min(matchMedia('(pointer:coarse)').matches?1.15:1.5,devicePixelRatio||1));`,
    "renderer.setPixelRatio(video?.ratio(w,h,devicePixelRatio||1,matchMedia('(pointer:coarse)').matches)??1);");
  change('titleStatue.visible=true;renderer.render(scene,camera);','titleStatue.visible=true;renderXi();');
  change('renderer.render(scene,camera);radarClock-=dt;',
    'radarClock-=dt;if(video&&!video.draw(t,resize))return;renderXi();');
  change('renderer.render(scene,camera);if(scareTime>.8)','renderXi();if(scareTime>.8)');
  change('position:{...p},clock,engine:THREE.offline?', 'position:{...p},clock,survey:xi?.report(),engine:THREE.offline?');
  insert('// Self-checks provide explicit test-build diagnostics',file('connection.inc')+'\n');
  patch.finish();
  Object.assign(files,stage);
}
