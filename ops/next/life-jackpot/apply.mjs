import {patch} from '../table-core/patch.mjs';

const filesToAdd=['opening.js','harbor.js','harbor-save.js','harbor-effects.js','protect.js','chronicle.js','encounters.js','finale.js',
  'pier.js','viewer.js','model-kit.js','island.js','buildings.js','night.js','souvenir.js','harbor.css'];
export function apply(files){
  const job=patch(files,import.meta.url);
  const root='labs/life-jackpot/';
  const path='/dev/refresh/next/life-jackpot/';
  for(const file of filesToAdd)job.add('next/life-jackpot/'+file,file);
  const html=(old,text)=>job.edit(root+'index.html',old,text);
  const main=(old,text)=>job.edit(root+'forty/main.js',old,text);
  const journal=(old,text)=>job.edit(root+'forty/journal.js',old,text);
  const sound=(old,text)=>job.edit(root+'forty/audio/index.js',old,text);
  html('</head>','  <link rel="stylesheet" href="'+path+'harbor.css">\n  </head>');
  html('        <div class="opening">',job.read('dock.html')+'        <div class="opening">');
  html('    </main>',job.read('pier.html')+'    </main>');
  html("            '進行と図鑑は",`            '灯台通り編は別セーブの特別編です。5歳から始まる12の選択が、暮らし、街、仕事と最後の灯りに影響します。番号キーとEnterでも選べます。',
            '進行と図鑑は`);
  journal("const root = 'asobiroom.life-jackpot.forty.v1.';",`import {known} from '${path}protect.js';
const root = 'asobiroom.life-jackpot.forty.v1.';`);
  journal("  let raw = read('run'),",`  let protectedWarning=false;
  const compatible=(key,fallback)=>{
    const source=read(key);
    return known(key,source,valid)?decode(source,fallback):fallback;
  };
  let raw = read('run'),`);
  journal("    book = decode(read('book'), empty()),","    book = compatible('book',empty()),");
  journal("    decode(read('settings'), {}),","    compatible('settings',{}),");
  journal("      localStorage.setItem(root + k, JSON.stringify(s));",`      if(!known(k,read(k),valid)){
        if(!protectedWarning)warn('読み取れない保存データを保護しました。新しい記録は保存できません。');
        protectedWarning=true;
        return;
      }
      localStorage.setItem(root + k, JSON.stringify(s));`);
  journal("    book = decode(read('book'), book);\n    if (book.last", "    book = compatible('book',book);\n    if (book.last");
  journal("      book = decode(read('book'), book);\n      const s = decode(raw, null);",
    "      book = compatible('book',book);\n      const s = known('run',raw,valid)?decode(raw,null):null;");
  sound("const clamp = (v) =>",`import {harborEffect} from '${path}harbor-effects.js';
const clamp = (v) =>`);
  sound('  return { unlock, music, se, set, pause, resume, silence, reels, scene, close };',`
  function harbor(type) {
    if(audible('se'))harborEffect(desk.fx.output(ac.currentTime+.002),type);
  }
  return { unlock, music, se, set, pause, resume, silence, reels, scene, close, harbor };`);
  main("import { journal } from './journal.js';",`import { journal } from './journal.js';
import * as portRules from './engine/index.js';
import {harbor} from '${path}opening.js';`);
  main('function top() {',`const port=harbor({clock,settings,audio,engine:portRules,notice:toast,test,
  saveSettings:()=>store.saveSettings(),begin:fresh,resume,record:nextState=>{state=nextState;return save();}});
function top() {
  port.top();`);
  main('function fresh() {',`function fresh(portSeed) {
  if(!test)window.AsobiNext?.activity?.('start');`);
  main("  state = { ...create(seed), runId: Date.now() + '-' + seed };",
       "  state = Number.isSafeInteger(portSeed)&&!test?port.nextRun(portSeed):{ ...create(seed), runId: Date.now() + '-' + seed };");
  main('  if (store.checkpoint(state)) return true;',`  if (state.coast?port.save(state,outcome):store.checkpoint(state)) return true;`);
  main('function resume() {\n  const s = store.restore();',`function resume(saved) {
  const s = saved?.coast?saved:store.restore();
  if(s&&!test)window.AsobiNext?.activity?.('start');`);
  main("    if (viewing) return top();\n    ready();",`    if (viewing) return top();
    if(port.pending(state)){
      phaseTo('harbor');
      port.open(state,{
        stay(){auto=false;settle();},
        next(){ready();}
      });
      return;
    }
    ready();`);
  main('  state = draw(state, choice, timed, force);','  state = port.advance(state, draw(state, choice, timed, force));');
  main("  setCue(n ? '次は ' + n.age + '歳　' + n.title : '35歳の結末へ');",`  const townCue=port.cue(state);
  setCue(townCue||(n?'次は '+n.age+'歳　'+n.title:'35歳の結末へ'));
  if(port.pending(state))actionText.textContent='街へ';`);
  main('    store.record(state);',`    if(!state.coast)store.record(state);
    port.finished(state,outcome);`);
  main("  $('retry').onclick = fresh;",`  $('retry').onclick = fresh;
  port.result(state,outcome);`);
  main("  if (id === 'status') el.innerHTML = state ? timeline(beforeDraw || state) : '';",`  if (id === 'status') {
    el.innerHTML = state ? timeline(beforeDraw || state) : '';
    port.status(el,beforeDraw||state);
  }`);
  job.commit();
}
