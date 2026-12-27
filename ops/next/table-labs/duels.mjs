// Bind the existing game closures after the shared studio patch. Every
// input and CPU action must pass through the same journal.move guard before
// any change to the original scene, audio or turn order.
export function duels(edit) {
  const patch=slug=>(a,b)=>edit('labs/'+slug+'/rules.js',a,b);
  const extra=(names,entry)=>"import { "+names+" } from '../../next/table-labs/duel-art.js';\n"+entry;

  const ck=patch('checkers');
  ck('export default async function create({',extra('checkersCrown',`export default async function create({
  cyl, journal, trace,`));
  ck('    function act(m) {',`    function act(m) {
      const next=journal.move([m.from[0]*8+m.from[1],m.to[0]*8+m.to[1]]);
      if(!next)return;
      trace(m.cap?next.trail.map(q=>{
        const [u,v]=coord(...journal.game.loc(q),8,8);
        return [u,.19,v];
      }):null,0,115);`);
  ck("      if (!legal().length) end('PLAYER ' + (3 - state.turn) + ' の勝利！');",
     "      if (!legal().length) end('PLAYER ' + (3 - state.turn) + ' の勝利！',{winner:3-state.turn,note:steps>1?steps+'連続取り':''});");
  ck('    return {\n      click(q) {',`    return {
      restore(p){
        for(let i=0;i<64;i++)b[Math.floor(i/8)][i%8]=p.b[i];
        state.selection=chain=p.chain>=0?journal.game.loc(p.chain):null;
        combo=chain?p.trail.length-1:0;
        path=null;
        if(p.last&&journal.game.capture(...p.last))trace(p.trail.map(q=>{
          const [u,v]=coord(...journal.game.loc(q),8,8);return [u,.19,v];
        }),0,0);
      },
      execute(q){
        const m=legal().find(m=>m.from[0]*8+m.from[1]===q[0]&&m.to[0]*8+m.to[1]===q[1]);
        if(m)act(m);
      },
      click(q) {`);
  ck('        const targets = legal();',`        const targets = state.over?[]:legal();
        if(journal.coaching()&&state.selection)for(const m of targets){
          if(!m.cap||!same(m.from,state.selection))continue;
          const [x,z]=coord(...m.cap,8,8);
          torus(x,.134,z,.421,.029,mat.red);
          const [a,d]=coord(...m.to,8,8);
          const projected=journal.game.play(journal.current(),[m.from[0]*8+m.from[1],m.to[0]*8+m.to[1]]);
          if(projected?.chain>=0||projected?.king)torus(a,.1,d,.395,.032,mat.gold);
        }`);
  ck("              torus(0, 0.384, 0, 0.211, 0.037, mat.gold, group);",`              torus(0, 0.384, 0, 0.211, 0.037, mat.gold, group);
              checkersCrown({cyl,torus,mat},group);`);

  const kd=patch('kingdom-wars');
  kd('  advance,','  journal,\n  advance,');
  kd('    function act(q, v) {',`    function act(q, v) {
      if(!journal.move([q[0]*7+q[1],v[0]*7+v[1]]))return;`);
  kd('    return {\n      click(q) {',`    return {
      restore(p){
        for(let i=0;i<49;i++)b[Math.floor(i/7)][i%7]=journal.game.piece(p.b[i]);
        score[1]=p.won[1];score[2]=p.won[2];
        motion=null;latest=p.last?journal.game.loc(p.last[1]):null;
      },
      execute(q){act(journal.game.loc(q[0]),journal.game.loc(q[1]));},
      click(q) {`);
  kd("        board(7, 7, 'green');",`        board(7, 7, 'green');
        if(journal.coaching()&&!state.over){
          const {game}=journal, p=journal.current();
          const threat=game.forceMap(p,3-p.turn);
          for(const [q,list] of threat){
            const [x,z]=coord(...game.loc(q),7,7);
            if(!p.b[q])cyl(x+.249,.064,z+.249,.069,.026,mat.red);
            else if((p.b[q]>0?1:2)===p.turn){
              torus(x,.103,z,.41,.023,mat.red);
              if(Math.abs(p.b[q])===4)for(const foe of list){
                const [u,v]=coord(...game.loc(foe),7,7);
                torus(u,.155,v,.418,.03,mat.select);
              }
            }
          }
        }`);

  const dm=patch('diamond-game');
  dm("import { hexBoard }",extra('hexAim, hexScale',"import { hexBoard }"));
  dm('  const visited = new Set();',`  const {journal}=kit;
  const {game}=journal;
  const visited = new Set();`);
  dm('  function finish() {',`  function finish(manual=false) {
    if(manual&&chain&&!journal.move([game.cell(state.selection),game.end]))return;`);
  dm("      sound('tap');\n      finish();","      finish(true);\n      sound('tap');");
  dm('      finish();\n      return;', '      finish(true);\n      return;');
  dm('    put(from, 0);','    if(!journal.move([game.cell(from),game.cell(to)]))return;\n    put(from, 0);');
  dm('  return {\n    click,',`  return {
    restore(p){
      for(const q of cells)put(q,p.b[game.cell(q)]);
      visited.clear();motion=null;
      chain=p.chain>=0;last=p.trail.length?game.cells[p.trail.at(-1)]:null;
      state.selection=chain?game.cells[p.chain]:null;
      trail=chain?p.trail.map(i=>game.cells[i]):[];
      if(chain)for(const q of trail.slice(0,-1))visited.add(key(...q));
      if(p.jump)trace(p.trail.map(i=>pos(game.cells[i],.184)),0,0);
    },
    execute([from,to]){
      if(to===game.end){finish(true);return;}
      const source=game.cells[from];
      const next=legal(source,chain).find(m=>game.cell(m.to)===to);
      if(next){state.selection=source;move(next);}
    },
    click,`);
  dm('      motion = null;\n    },\n    info() {',`      motion = null;
      hexScale(kit,cells,pos);
      const target=journal.drillTarget();
      if(target!==undefined)hexAim(kit,pos,game.cells[target],kit.mat.gold);
      if(journal.coaching()&&state.selection){
        const from=game.cell(state.selection),seen=new Set();
        for(const {pos:dest,sequence} of game.reachable(journal.current())){
          const i=dest.trail.at(-1);
          if(sequence[0][0]!==from||sequence.length<2||seen.has(i))continue;
          seen.add(i);
          const [x,,z]=pos(game.cells[i]);
          kit.cyl(x,.08,z,.113,.026,kit.mat.select);
        }
      }
    },
    info() {`);
  dm("status(state.selection ? '水色の穴へ移動' : '');",
    "status(state.selection ? game.notation(game.cell(q))+'　水色の穴へ移動' : '');");

  const mp=patch('marble-push');
  mp("import { hexBoard }",extra('hexScale, pushAim',"import { hexBoard }"));
  mp('  const capt = [0, 0, 0];',`  const {journal}=kit;
  const {game}=journal;
  const capt = [0, 0, 0];`);
  mp('  function execute({ own, opp, d }) {',`  function execute({ own, opp, d }) {
    if(!journal.move([game.cell(own[0]),game.cell(add(own[0],d))]))return;`);
  mp('  return {\n    click,',`  return {
    restore(p){
      for(const q of cells)put(q,p.b[game.cell(q)]);
      capt[1]=p.capt[1];capt[2]=p.capt[2];
      motions=[];fall=null;last=p.last?game.cells[p.last[1]]:null;
    },
    execute([a,b]){
      const from=game.cells[a];
      const d=hexDirs.find(v=>game.cell(add(from,v))===b);
      const plan=d&&move(from,d);
      if(plan)execute(plan);
    },
    click,`);
  mp('      if (fall) {\n        const { from, to, owner }',`      hexScale(kit,cells,pos);
      pushAim(kit,journal,pos,state.selection);
      if (fall) {
        const { from, to, owner }`);
  mp("options(q).length ? '水色の方向へ動かせます'", "options(q).length ? game.notation(game.cell(q))+'　水色の方向へ動かせます'");

  const mz=patch('labyrinth-duel');
  mz('export default async function create({',extra('showRoute',`export default async function create({
  journal, cyl,`));
  mz('      const from = p[side];','      if(!journal.move(q[0]*9+q[1]))return;\n      const from = p[side];');
  mz('      const { r, c, t, edges } = plan;',`      const { r, c, t, edges } = plan;
      if(!journal.move(journal.game.wall(r,c,t)))return;`);
  mz('    return {\n      click(q) {',`    return {
      restore(a){
        p[1]=journal.game.loc(a.at[1]);p[2]=journal.game.loc(a.at[2]);
        stock=a.stock.slice();walls.clear();placed=[];
        for(const q of a.walls){
          const [r,c,t]=journal.game.detail(q);
          placed.push([r,c,t]);
          for(let i=0;i<2;i++)walls.add(t==='h'
            ?edge([r,c+i],[r+1,c+i]):edge([r+i,c],[r+i,c+1]));
        }
        ghost=motion=drop=null;tool=$('#action').value='move';
      },
      execute(q){
        if(q<81){move(journal.game.loc(q));return;}
        const proposal=checkWall(...journal.game.detail(q));
        if(proposal)wall(proposal);
      },
      click(q) {`);
  mz("        board(9, 9, 'green');",`        board(9, 9, 'green');
        if(journal.coaching()){
          const model=journal.game,now=journal.current();
          const imagined=ghost?model.play(now,model.wall(ghost.r,ghost.c,ghost.t)):null;
          for(const side of [1,2])showRoute({coord,cyl,mat},model,imagined||now,side);
        }`);
  mz("          status('同じマスか「壁を置く」で確定');",`          status((journal.coaching()?'最短 '+ghost.a+' ／ '+ghost.b+'歩　':'')+'同じマスか「壁を置く」で確定');`);

  const gv=patch('gravity-balance');
  gv('export default function create(kit) {',extra('torque',`export default function create(kit) {
  const {journal}=kit;`));
  gv("    sound('select', mass);","    sound('select', mass);\n    if(journal.coaching())kit.update();");
  gv('    b[r][c] = { p, m };','    if(!journal.move([r*7+c,m]))return;\n    b[r][c] = { p, m };');
  gv('  return {\n    click:',`  return {
    restore(p){
      for(let i=0;i<49;i++){
        const v=p.b[i];
        b[Math.floor(i/7)][i%7]=v?{p:v>0?1:2,m:Math.abs(v)}:0;
      }
      stock[1]=p.stock[1].slice();stock[2]=p.stock[2].slice();
      torque[0]=p.x;torque[1]=p.z;
      motion=null;tilt=[p.z*.024,-p.x*.024];
      mass=stock[p.turn].findIndex(Boolean);
    },
    execute([i,m]){place(...journal.game.loc(i),m);},
    click:`);
  gv("      board(7, 7, 'tile', g);",`      board(7, 7, 'tile', g);
      indicate(kit,g,journal,mass);`);
  gv('import { torque }','import { torque as indicate }');

  edit('labs/table/pieces.js',"    if (lines) {\n      addRails",`    if(!lines&&['checkers','kingdom','balance','labyrinth'].includes(id))
      addRails({T,renderer,mat,staticMaterials,mesh,cached},w,parent,y);
    if (lines) {
      addRails`);
}
