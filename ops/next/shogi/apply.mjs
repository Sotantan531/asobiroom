import { patch } from '../table-core/patch.mjs';
import { core } from '../table-core/assets.mjs';
import { tuneRules } from './rules.mjs';

export function apply(files) {
  const edits=patch(files,import.meta.url);
  const { read,add,edit }=edits;
  const js=(needle,value)=>edit('shogi/game.js',needle,value);
  const html=(needle,value)=>edit('shogi/index.html',needle,value);
  const art=(needle,value)=>edit('shogi/craft.js',needle,value);
  core(edits);
  tuneRules(edit);
  for(const name of ['engine.js','openings.js','study.js','analysis-worker.js','puzzles.js','tsume.js',
    'record.js','editor.js','clock.js','hours.js','joinery.js','salon.css'])
    add('next/shogi/'+name,name);
  html('</head>',`<link rel="stylesheet" href="/dev/refresh/next/table-core/chart.css">
<link rel="stylesheet" href="/dev/refresh/next/shogi/salon.css">
</head>`);
  html('<p id="localInfo"',`<div class="salon-row" id="clockChoice">
          <label for="timeControl">持ち時間</label>
          <select id="timeControl">
            <option value="0/0">時間制限なし</option>
            <option value="0/10">一手10秒</option>
            <option value="0/30">一手30秒</option>
            <option value="180/0">3分切れ負け</option>
            <option value="180/30">3分＋秒読み30秒</option>
            <option value="300/30">5分＋秒読み30秒</option>
            <option value="600/60">10分＋秒読み60秒</option>
          </select>
        </div>
        <p id="localInfo"`);
  html('<p class="footnote">',`<div class="salon-row" id="salonLinks">
          <button id="shogiTsume">詰将棋</button>
          <button id="shogiOpening">定跡</button>
          <button id="shogiArchive">棋譜・研究</button>
        </div>
        <p class="footnote">`);
  for(const side of ['near','far']){
    const seat='<div class="rack" id="'+side+'">\n          <div class="seat"><small></small><strong></strong>';
    html(seat,seat+'<time hidden></time>');
  }
  html('<div class="actions">\n          <button class="primary" id="retry">',`<div class="salon-row" id="shogiRecord">
          <p id="shogiRecordInfo"></p>
          <button id="shogiReview">感想戦・形勢</button>
        </div>
        <div class="actions">
          <button class="primary" id="retry">`);
  html('</main>',read('study.html')+'</main>');
  js('const viewer = createViewer(st.b, single);',`import { createStudy } from '../next/shogi/study.js';
import { clocks } from '../next/shogi/hours.js';
const viewer = createViewer(st.b, single);
const study = createStudy({
  viewer,audio,panel,
  restore(id){
    panel(id);
    viewer.reset(st.b);
    if(id==='result'){
      viewer.view(near,top?'top':'play');
      review();
    }else viewer.view(playing ? near : 1,'title');
  },
});
const gameClock = clocks({
  side:()=>st.turn,near:()=>near,playing:()=>playing&&!paused&&!busy,
  finish(winner){
    pending=[];
    if($('promotion').open)$('promotion').close();
    finish(winner,'時間切れ');
  },
});`);
  js("['settings', 'play', 'result']", "['settings', 'play', 'result', 'salon']");
  js("host.tabIndex = id === 'play' ? 0 : -1;", "host.tabIndex = id === 'play' || id === 'salon' ? 0 : -1;");
  js("  selection();\n  think();", "  selection();\n  gameClock.resume();\n  think();");
  js("  positions = [{ st, check: false, mover: 0, m: null }];",
     "  positions = [{ st, check: false, mover: 0, m: null, time:gameClock.start(retry) }];");
  js("function settings() {\n  if (busy || paused) return;",
    "function settings() {\n  if (busy || paused || (playing && !gameClock.pause())) return;");
  js("  st = current().st;", "  st = current().st;\n  gameClock.restore(current().time);");
  js("function play(m) {\n  if (!active()) return;",`function play(m) {
  if (!active()) return;
  const time=gameClock.commit();
  if(!time)return;`);
  js("mover: prior.turn, gone: anim.gone", "mover: prior.turn, gone: anim.gone, time");
  js("function finish(winner, reason) {",`function finish(winner, reason) {
  gameClock.stop();
  study.saveMatch(positions,mode,near,level,winner,reason);`);
  js("if (mode === 'cpu' && winner === near) window.asobiPlayer", "if (reason!=='時間切れ' && mode === 'cpu' && winner === near) window.asobiPlayer");
  js("function log() {\n  if (!active()) return;", "function log() {\n  if (!active() || !gameClock.pause()) return;");
  js("$('resign').onclick = () => {\n  if (!active()) return;", "$('resign').onclick = () => {\n  if (!active() || !gameClock.pause()) return;");
  js("$('log').onclose = $('giveUp').onclose = think;", "$('log').onclose = $('giveUp').onclose = () => {gameClock.resume();think();};");
  js('connect({ active: () => playing });', 'connect({ active: () => playing || study.visible() });');
  edit('shogi/thinker.js',"self.onmessage = ({ data }) => {",
    "import { strongest } from '../next/shogi/engine.js';\nself.onmessage = ({ data }) => {");
  edit('shogi/thinker.js','move: cpuChoose(data.position, data.level)',
    'move: data.level>=15 ? strongest(data.position,data.level) : cpuChoose(data.position,data.level)');
  art('export const thickness = 0.119,','export const thickness = 0.135,');
  art('export function makeBoard(a, w, h) {',`import { rim, bevel, relief } from '../next/shogi/joinery.js';
export function makeBoard(a, w, h) {`);
  art("  a.strokeStyle = '#3a210e';","  rim(a);\n  a.strokeStyle = '#3a210e';");
  art("      a.drawImage(paper, 0, 0);","      a.drawImage(paper, 0, 0);\n      bevel(a,i);");
  art("          a.fillText(word[j], 0, y);","          relief(a,word[j],y);\n          a.fillText(word[j], 0, y);");
  edit('shogi/board.js','    [0.045, -0.416, 0xe9b275],',`    [0.045, -0.283, 0xe8ad70],
    [0.041, -0.295, 0x976538],
    [0.041, -0.321, 0x7c471e],
    [0.046, -0.334, 0xffe499],
    [0.045, -0.346, 0xf4c37b],
    [0.045, -0.416, 0xb9804f],`);
  edit('shogi/movement.js','    const drift = smooth(clamp(u / 0.97));',
    '    const drift = smooth(clamp((u - 0.067) / 0.847));');
  edit('shogi/movement.js','    const arc = 4 * u * (1 - u);',
    '    const arc = 4 * u * (1 - u) * (1.17 - .23*u);');
  edit('shogi/movement.js','(m.promote ? 0.95 : 0.62)', '(m.promote ? 1.04 : 0.73)');
  edits.commit();
}
