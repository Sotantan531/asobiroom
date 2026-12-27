// Compare original and batched decor against the same old course generator.
// Only the isolated Three.js module and the factory functions are evaluated.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {endless} from './wrap.mjs';
import {prepare} from '../standalone/preview.mjs';

const files={};
const template=files[prepare(files,'gymkhana')].split('<script type="module">')[1].split('</script>')[0];
const modern=endless(template);
const source=JSON.parse(readFileSync(process.argv[2],'utf8'))['next/gymkhana/three.js'];
const THREE=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function make(s){
  const range=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
  const body=range('const M={','// Car:')+range(s.includes('const decor=')?'const decor=':'const pools=new Map()','function ensureSections()');
  return Function('THREE','const scene=new THREE.Scene();'+body+
    ';return {scene,createSection,recycle};')(THREE);
}
const before=make(template),after=make(modern);
const report=o=>[o.position.toArray(),o.rotation.toArray(),o.scale.toArray(),o.material?.color.getHex(),o.children.map(report)];
let start=0,count=0,proxies=0;
const previous=[];
const kinds=new Set();
for(let i=0;i<100;i++){
  const a=before.createSection(i,start);
  const b=after.createSection(i,start);
  assert.equal(a.length,b.length);
  assert.equal(a.kind,b.kind);kinds.add(b.kind);
  assert.deepEqual(a.parts.map(p=>[p.key,report(p.o)]),b.parts.map(p=>[p.key,report(p.o)]));
  // The packed transforms include the same pivot origin and local scale.
  const targets=b.parts.filter(p=>!p.o.visible).map(p=>p.o);
  for(const {batch} of b.batches){
    assert(batch.boundingSphere.radius>0);
    for(let j=0;j<batch.count;j++){
      const matrix=batch.matrix.clone();
      batch.getMatrixAt(j,matrix);
      const idx=targets.findIndex(obj=>batch.material===obj.material&&batch.geometry===obj.geometry&&
        obj.matrix.elements.every((value,k)=>Math.abs(value-matrix.elements[k])<1e-4));
      assert.notEqual(idx,-1);targets.splice(idx,1);proxies++;
    }
  }
  assert.equal(targets.length,0);
  count+=b.batches.length;
  start+=b.length;
  previous.push([a,b]);
  if(previous.length>4){
    const [x,y]=previous.shift();
    before.recycle(x);after.recycle(y);
    assert.equal(y.group.children.length,0);
  }
}
assert.equal(kinds.size,5);assert(proxies>2000);
console.log('100 recycled sections, all five types,',proxies,'matched original transforms in',count,'batches');
