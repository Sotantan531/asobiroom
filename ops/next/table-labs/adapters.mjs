// Keep the existing stage, selection gestures, highlights, captures, effects
// and rule-specific dialogs. Journal only accepted semantic actions.
export function alignments(edit) {
  const patch=(a,b)=>edit('labs/table/lines.js',a,b);
  patch('  const b = Array.from({ length: levels }, () => arr(h, w));',
    '  const b = Array.from({ length: levels }, () => arr(h, w));\n  const {journal}=kit;\n  const {flat,point:decode}=journal.game.geometry;');
  patch('    b[z][r][c] = p;',`    const next=journal.move(flat(q));
    if(!next)return;
    b[z][r][c] = p;`);
  patch('    const path = run(q, p);','    const path = next.restricted&&next.win ? journal.game.path(next) : run(q, p);');
  patch('    if (path.length >= n) {','    if (next.win === p) {');
  patch('    if (!moves().length) {',"    if (next.win === 0) {");
  patch('  return {\n    click([r, c]) {',`  return {
    restore(p) {
      for(let k=0;k<p.b.length;k++){
        const [z,r,c]=decode(k);
        b[z][r][c]=p.b[k];
      }
      last=p.last===null?null:decode(p.last);
      fresh=false;
      winning=journal.game.path(p);
      if(levels>1){
        layer=last?.[0]||0;
        $('#layer').value=String(layer);
      }
      if(winning.length)trace(winning.map(point),0,0);
    },
    execute(q){place(decode(q));},
    click([r, c]) {`);
  patch('      if (!state.over) $(\'#detail\').textContent = layout.info({ b, layer, last });',
    "      if (!state.over) $('#detail').textContent = (journal.current().restricted?'黒禁あり　':'')+layout.info({ b, layer, last });");
}

export function chess(edit){
  const patch=(a,b)=>edit('labs/chess/rules.js',a,b);
  patch('  const { Chess } = await import(\'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm\');',
    `  const { Chess } = await import('/dev/refresh/next/table-labs/chess-v1.js');
  const { coordinates,token } = await import('/dev/refresh/next/table-labs/chess.js');`);
  patch('  chessPiece,','  chessPiece,\n  journal,');
  patch('  function move(m) {',`  function move(m) {
    const accepted=journal.move(token(m));
    if(!accepted)return;`);
  patch('    else if (ch.isDraw())','    else if (ch.isDraw() || accepted.win===0)');
  patch('          : ch.isThreefoldRepetition()', "          : ch.isThreefoldRepetition() || accepted.draw==='同一局面3回'");
  patch('    click,\n    ai,',`    click,
    ai,
    execute(id){move(coordinates(id));},
    restore(p){
      ch.load(p.fen);
      travel=[];
      last=p.last?coordinates(p.last):null;
      log=p.san||'指す駒を選ぼう';
    },`);
}

export function go(edit){
  const patch=(a,b)=>edit('labs/go/rules.js',a,b);
  patch('  inside,','  inside,\n  journal,');
  patch('      drop = last = [r, c];','      if(!journal.move(r*size+c))return;\n      drop = last = [r, c];');
  patch('    function pass() {\n      if (!canAct()) return;',`    function pass(force=false) {
      if (force!==true&&!canAct()||!journal.move(-1)) return;`);
  patch('        if (!a.length || (passes && a.every((x) => x[2] < 1))) {',
    '        if (!a.length || (passes && a.every((x) => x[2] < 1))) {\n          if(!journal.move(-1))return;');
  patch('      click: (q) => play(...q),',`      click: (q) => play(...q),
      restore(p){
        const grid=flat=>arr(size,size).map((_,r)=>flat.slice(r*size,(r+1)*size));
        b=grid(p.b);prison=p.prison.slice();passes=p.passes;
        last=p.last!==null&&p.last>=0?[Math.floor(p.last/size),p.last%size]:null;
        drop=null;territory=[];
        if(p.win!==null)journal.game.count(p).owner.forEach((owner,i)=>{
          if(owner)territory.push([Math.floor(i/size),i%size,owner]);
        });
        seen=new Set(p.seen.map(s=>JSON.stringify(grid([...s].map(Number)))));
      },
      execute(q){if(q===-1)pass(true);else play(Math.floor(q/size),q%size);},`);
  patch('        for (const [r, c, p] of territory) {',`        const count=journal.counted();
        if(count){
          count.score.owner.forEach((owner,i)=>{
            if(!owner||count.dead.has(i))return;
            const [x,z]=coord(Math.floor(i/size),i%size,size,size);
            box(x,0.078,z,.24,.03,.24,owner===1?mat.two:mat.one);
          });
          for(const i of count.dead){
            const [x,z]=coord(Math.floor(i/size),i%size,size,size);
            for(const tilt of [-1,1])box(x,.36,z,.61,.043,.087,mat.select).rotation.y=tilt*Math.PI/4;
          }
        }
        for (const [r, c, p] of count?[]:territory) {`);
}
