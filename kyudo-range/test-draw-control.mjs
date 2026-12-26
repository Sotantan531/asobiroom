import assert from 'node:assert/strict';
import { startDraw, dragDraw, tickDraw, drawCue } from './draw-control.js?v=kyudo20261227';
const idle = new Set();
const run = (g,t,held=idle) => {
  let r;
  for (let n=0; n<Math.round(t*120); ++n) r=tickDraw(g,1/120,held);
  return r;
};
for (const [w,h] of [[320,568],[390,844],[844,390],[1440,960]]) {
  for (const side of [-1,1]) {
    for (const rate of [24,60,120]) {
      const g=startDraw(w,h,w*(.5-side*.33),h*.75,false);
      assert.equal(g.side,side);
      const parts=[[0,-g.lift,1.4],[side*.62*g.span,0,.85],[side*.49*g.span,g.lift*.69,1.75]];
      for (const [i,[x,y,t]] of parts.entries()) {
        const n=Math.round(rate*t);
        for(let j=0;j<n;j++) {
          tickDraw(g,t/n,idle);
          dragDraw(g,x/n,y/n);
        }
        assert.equal(g.part,i+1);
      }
      assert.equal(run(g,.1).state,'kai');
      assert.equal(g.penalty,0);
    }
  }
}
const g=startDraw(390,844,300,710,false);
assert.deepEqual(run(g,12),{state:'uchi',age:0});
dragDraw(g,100,50);
assert.equal(g.progress,0);
dragDraw(g,0,-g.lift);
assert.equal(run(g,2).state,'hiki');
dragDraw(g,0,85);
assert.equal(g.part,1);
dragDraw(g,-g.span,0);
dragDraw(g,-g.span,0);
assert.equal(g.part,2);
dragDraw(g,0,g.lift);
assert.equal(run(g,3).state,'kai');
assert(g.penalty>.35);
const k=startDraw(390,844,0,0,true);
assert.equal(run(k,1,new Set(['ArrowLeft'])).age,0);
assert.equal(drawCue(k),'↑ を押す');
for (const [i,key] of ['ArrowUp','ArrowLeft','ArrowDown'].entries()) {
  run(k,[1.4,.85,1.75][i],new Set([key]));
  assert.equal(k.part,i+1);
}
assert.equal(run(k,.1).state,'kai');
console.log('Draw input: 24 mirrored strokes, wrong directions, hold, keyboard and settling passed.');
