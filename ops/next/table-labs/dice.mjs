import {segment} from './woodwork.mjs';

export function dice(files,edit) {
  const path='labs/backgammon/rules.js';
  const p=(a,b)=>edit(path,a,b);
  p('export default async function create({',`import {die,toss} from '../../next/table-labs/dice.js';
export default async function create({
  T,
  tween,
  journal,`);
  const legal=segment(files,path,'    function legal() {','    function finish() {',
    '57e5d1896f8e4dbe5d2763b946929c595e1e700da71206f2b6a45d0a49dfc6ee');
  p(legal,`    function legal(){
      return journal.game.legal({a,bar,off,dice,turn:state.turn,restricted:journal.current().restricted});
    }
`);
  p('    function roll() {','    function roll(force) {');
  p(segment(files,path,'      const x = 1 + Math.floor','      lastDice = [x, y];',
    '93bf82aeb4ecb05b73a5048066837797d2b4f79c8589c24b7d651f1891aee5c4'),
    `      const accepted=journal.move(force||[0,die(),die()]);
      if(!accepted)return;
      const [x,y]=accepted.lastDice;
`);
  p('    function act(m) {','    function act(m) {\n      if(!journal.move([1,m.from,m.to,m.d]))return;');
  p('      click([i]) {',`      restore(p){
        a=p.a.slice();bar=p.bar.slice();off=p.off.slice();
        dice=p.dice.slice();lastDice=p.lastDice.slice();
        moving=kicked=null;rolled=dice.length>0;spin=false;
        state.selection=rolled&&bar[state.turn]?-1:null;
      },
      execute(q){
        if(q[0]===0)roll(q);
        else act({from:q[1],to:q[2],d:q[3]});
      },
      click([i]) {`);
  p(segment(files,path,'          if (spin)\n','        }\n        spin = false;',
    '785ee673260c8a25a28a69b6fb42b1321014955d17312d123ad682b9f5628f4b'),
    `          toss({T,body:d,j,n,variation:journal.current().ply,spin,tween,impact});
`);
  p("      impact([-1.63, 0.69, 0], { kind: 'tap', amount: x, delay: 344, lock: 529 });",
    "      // Individual impact sounds are timed to the physical contacts.");
  p("      impact([1.63, 0.69, 0], { kind: x === y ? 'line' : 'tap', amount: x === y ? 4 : y, delay: 409 });",
    "      if(x===y)impact([1.63,.69,0],{kind:'line',amount:4,delay:676});");
  p("          off[2];",`          off[2]+'　ピップ '+journal.game.pips(journal.current(),1)+' / '+journal.game.pips(journal.current(),2);`);
  p('  diceMesh,','  diceMesh,\n  label,');
  p('          hit(plate, [i]);',`          hit(plate, [i]);
          const number=label(String(i+1),x,.536,Math.sign(z)*3.90,2);
          number.scale.set(.62,.62,.62);`);
}
