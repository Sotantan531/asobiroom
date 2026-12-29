// Shared positions and normals, distinct longitudinal UVs on both sides.
import assert from 'node:assert/strict';
import {Mason,span,TAU,circle} from '../../../sector-11/engine/mason.js';
import {foil} from '../../../sector-11/scene/tracery.js';

let checks=0,worst=0;
for(const L of [16,24,32,52]){
  const shapes=[
    foil(.9,1.24,0,.118,4,L,.315),
    foil(-.7,5.64,0,.7,3,L,.29),
    circle(0,0,0,.86,L,.71),
    span(0,TAU,L).map(t=>[Math.sin(t),Math.cos(t),.36*Math.sin(3*t+.5)]),
  ];
  for(const shape of shapes)for(const n of [5,6,7,8]){
    const m=new Mason();
    const radius=n%2?.012:span(0,TAU,L).map(t=>.009+.002*Math.cos(3*t));
    m.at(8,.5,-3,.421,()=>m.tube(shape,radius,n,true),.113,.072);
    const g=m.bake(),{position,normal,uv}=g.attributes;
    assert.equal(g.index.count,n*6*L);
    assert.equal(position.count,(n+1)*(L+1));
    for(let j=0;j<=n;j++){
      const k=j+L*(n+1);
      assert.equal(uv.getX(j),uv.getX(k));
      assert.ok(uv.getY(k)>uv.getY(j));
      for(const name of ['getX','getY','getZ']){
        worst=Math.max(worst,Math.abs(position[name](k)-position[name](j)));
        assert.equal(normal[name](k),normal[name](j));
      }
      checks++;
    }
    g.dispose();
  }
}
assert.equal(worst,0);
console.log('PASS cyclic tangents, positions, normals and UVs',checks,'pairs. Largest gap',worst,'m');
