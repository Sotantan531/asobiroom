// DEV refresh only. Insert into the verified source map without copying
// original game files or relying on a private local fixture at build time.
import { patch } from '../table-core/patch.mjs';
import { core } from '../table-core/assets.mjs';

export function apply(files) {
  const edits = patch(files, import.meta.url);
  const { read, add } = edits;
  const edit = (name, from, to) => edits.edit('reversi/' + name, from, to);
  const js = (from,to) => edit('game.js',from,to);
  const html = (from,to) => edit('index.html',from,to);
  const view = (from,to) => edit('viewer.js',from,to);
  const frame = (from,to) => edit('surface.js',from,to);
  const shader = (from,to) => edit('wood-board.js',from,to);
  const sound = (from,to) => edit('sound.js',from,to);
  core(edits);
  for (const name of ['engine.js','puzzles.js','book.js','study.js','analysis-worker.js',
    'camera.js','finish.js','resonance.js','study.css'])
    add('next/reversi/' + name,name);
  html('</head>', `<link rel="stylesheet" href="/dev/refresh/next/table-core/chart.css">
<link rel="stylesheet" href="/dev/refresh/next/reversi/study.css">
</head>`);
  html('<p class="rules">', `<div class="desk-row" id="studyLinks">
          <button id="dailyOpen"><span>今日の詰め</span></button>
          <button id="studyOpen">棋譜・研究</button>
          <button id="cameraOpen">盤と視点</button>
        </div>
        <p class="rules">`);
  html('<button id="hints"', '<button id="viewOptions">視点</button>\n            <button id="hints"');
  html('<p id="review"></p>', `<p id="review"></p>
          <button id="studyResult">形勢グラフ・棋譜を検討</button>
          <p id="studySaved"></p>`);
  html('<section class="panel" id="netPanel"', read('study.html') + read('camera.html') +
    '<section class="panel" id="netPanel"');

  js("const viewer = createViewer(board);", `import { createStudy } from '../next/reversi/study.js';
import { createCamera } from '../next/reversi/camera.js';
const viewer = createViewer(board);
const study = createStudy({
  viewer, audio, page,
  restore(id) {
    page(id);
    viewer.reset(board);
    viewer.marks({ last:last?.i ?? -1, target:-1, captured:[], hints, side:turn, legal:[] });
    viewer.view(id==='settings'?'title':top?'top':'play');
  },
});
const camera = createCamera({
  viewer, study,
  onClose(){ if (active()) update(); },
  onView(isTop) {
    top = isTop;
    $('view').textContent = top ? '斜め' : '真上';
    $('view').setAttribute('aria-pressed',String(top));
  },
});`);
  js("const canPlay = () => active() &&", "const canPlay = () => active() && !camera.active() &&");
  js("function page(id) {", "function page(id) {\n  camera.close();");
  js("['play', 'settings', 'netPanel', 'result']", "['play', 'settings', 'netPanel', 'result', 'study']");
  js("host.tabIndex = id === 'play' ? 0 : -1;", "host.tabIndex = id === 'play' || id === 'study' ? 0 : -1;");
  js("function keyboard(e) {", "function keyboard(e) {\n  if (study.active() || camera.active() || e.defaultPrevented) return;");
  js("  top = !top;", "  viewer.resetLens();\n  top = !top;");
  js('active: () => running || replaying,', 'active: () => running || replaying || study.active(),');
  js("  audio.place(side);","  audio.place(side, seq.i);");
  js("  $('finalBlack').textContent = b;", `  study.record({
    kind:mode, player, level, final:board, complete:allMoves,
    moves:[...history.map(h=>h.last),last].filter(Boolean).map(m=>m.i),
  });
  $('finalBlack').textContent = b;`);
  js("  if (match) animateMove(record.i, record.side, f, previous, settled);", `  if (match) {
    history.push({ last });
    animateMove(record.i, record.side, f, previous, settled);
  }`);
  edit('opponent.js', "import { choose } from './rules.js?v=20261220';", `import { choose, profile } from './rules.js?v=20261220';
import { strongest } from '../next/reversi/engine.js';`);
  edit('opponent.js','i: choose(board, turn, level)?.i',
    'i: level>=17 ? strongest(board,turn,level,profile(level).budget) : choose(board, turn, level)?.i');

  edit('motion.js', 'yaw, kick = 0) {', 'yaw, kick = 0, zoom = 1, panX = 0, panY = 0) {');
  edit('motion.js', '(1 + kick * 0.013);', '(1 + kick * 0.013) * zoom;');
  edit('motion.js','  function hit(X, Y) {', '  cx += w * panX;\n  cy += h * panY;\n  function hit(X, Y) {');
  view('  let three = null,', `  let zoom=1, x=0, y=0, savedLens=null;
  function lens(parameters) {
    angle = null;
    savedLens = {...parameters};
    ({ pitch, yaw, zoom, x, y } = parameters);
    invalidate();
  }
  function readLens() {
    return { pitch:angle?.pitch ?? pitch, yaw:angle?.yaw ?? yaw, zoom, x, y };
  }
  function wood(kind) {
    for (const [layer,paint] of [[art.wood,makeFrame],[art.felt,makeFelt]]) {
      const ctx=layer.getContext('2d');
      ctx.save();
      ctx.resetTransform();
      ctx.clearRect(0,0,layer.width,layer.height);
      paint(ctx,layer.width,kind);
      ctx.restore();
    }
    three?.refresh();
    backup.release();
    invalidate();
  }
  let three = null,`);
  view('projection(w, h, pitch, yaw, kick);','projection(w, h, pitch, yaw, kick, zoom, x, y);');
  view('  function view(style, immediate = false) {', `  function view(style, immediate = false) {
    if (style!=='title' && savedLens) return lens(savedLens);
    zoom = 1;
    x = y = 0;`);
  view('return { view, hit, marks, reset, play, finale, dispose };',
    'return { view, hit, marks, reset, play, finale, dispose, lens, readLens, wood, resetLens(){savedLens=null;} };');
  frame('export function makeFelt(a, n) {',`import { rosette, rails } from '../next/reversi/finish.js';
export function makeFelt(a, n, theme = 'walnut') {`);
  frame(`  g.addColorStop(0, '#29976f');
  g.addColorStop(0.55, '#1d805e');
  g.addColorStop(0.95, '#156447');
  g.addColorStop(1, '#114b3a');`,`  const colours = theme==='ebony' ? ['#3b7894','#2d5d7c','#243c60','#162a47','#08182b']
    : theme==='rose' ? ['#a05a75','#844562','#65324c','#4e263c','#2b1220']
    : ['#29976f','#1d805e','#156447','#114b3a','#062e24'];
  [0,.55,.95,1].forEach((stop,i)=>g.addColorStop(stop,colours[i]));`);
  frame("a.strokeStyle = '#062e24';","a.strokeStyle = colours[4];");
  frame("export function makeFrame(a, n) {","export function makeFrame(a, n, theme = 'walnut') {");
  frame("  const rand = random(8168);",`  const rand = random(8168);
  const [red,green,blue] = theme==='ebony'?[.38,.33,.32]:theme==='rose'?[.88,.34,.27]:[.92,.475,.244];`);
  frame(`pixels[i] = v;
        pixels[i + 1] = v * 0.515;
        pixels[i + 2] = v * 0.278;`,`pixels[i] = v * red;
        pixels[i + 1] = v * green;
        pixels[i + 2] = v * blue;`);
  frame("  a.font = 'bold '","  rails(a,n,unit);\n  a.font = 'bold '");
  frame(`      a.fillStyle = '#ffcc73';
      a.fillRect(-9, -9, 18, 18);
      a.fillStyle = '#51301c';
      a.fillRect(-5, -5, 10, 10);`,"      rosette(a);");
  shader("      attribute float pearl;","      attribute float pearl; varying vec3 local;");
  shader("        side=pearl; n=mat3(world)*normal;","        local=position; side=pearl; n=mat3(world)*normal;");
  shader('    fragmentShader: `','    fragmentShader: `\n      varying vec3 local;');
  shader("        gl_FragColor=vec4(body*fill+specular,1.);",read('lacquer.glsl'));
  shader("  return { draw, dispose };","  return { draw, dispose, refresh() { wood.needsUpdate = felt.needsUpdate = true; } };");
  sound("export function createSound(button) {",`import { strike } from '../next/reversi/resonance.js';
export function createSound(button) {`);
  sound('  function place(side) {',`  function place(side, index=27) {
    if (ac && master && !muted && !document.hidden)
      strike(ac, globalThis.AsobiRoom?.output(ac,'effects',master) ?? master, voices, index, side);`);
  edits.commit();
}
