// Offline regression check. Run with "node ops/test-choice-content.mjs".
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Load both archived scripts, including the actual answer serializer. Only
// the menu is mounted, with no real clock, storage, audio or network.
const noop=()=>{};
const element=()=>({
  style:{setProperty:noop},dataset:{},classList:{remove:noop},
  addEventListener:noop,setAttribute:noop,append:noop
});
const elements=new Map();
const sent=[];
const context=vm.createContext({
  document:{
    documentElement:element(),body:element(),createElement:element,querySelector:element,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id,element());
      return elements.get(id);
    },
    addEventListener:noop
  },
  innerHeight:720,requestAnimationFrame:noop,addEventListener:noop,
  clearInterval:noop,clearTimeout:noop,createRushFeedback:()=>({reset:noop}),
  async fetch(url,init) {
    if (init.method==='POST') sent.push(JSON.parse(init.body));
    return {ok:false};
  }
});
context.window=context;
for (const file of ['questions.js','game.js']) {
  const source=readFileSync(new URL('./retired/choice-ten/'+file,import.meta.url),'utf8');
  vm.runInContext(source,context,{filename:file});
}
const sets=context.choiceTenSets;
const ids=new Map(),prompts=new Set();
const {statsAnswer,recordAnswer}=context;
const identity=sets.map(({theme,qs})=>[theme,qs.map(q=>{
  const {uid,format,key,difficulty}=q;
  assert(!ids.has(uid),uid);
  ids.set(uid,q);
  assert([0,1].includes(key),uid);
  const prompt=JSON.stringify([format,q.q,[q.a,q.b].sort()]);
  assert(!prompts.has(prompt),prompt);
  prompts.add(prompt);
  assert(q.q&&q.note,uid);
  assert.doesNotMatch(prompt+q.note,/undefined|NaN|約0\.0万|組み合わせるは？|に関係が深いのは/);
  if (q.sourceUrl) assert.equal(new URL(q.sourceUrl).protocol,'https:');
  if (format==='same') assert.equal(Number(q.readA!==q.readB),key,uid);
  if (format==='meaning'&&key===1) {
    assert(q.note.includes(q.a)&&q.note.includes(q.b),'Unlabelled definitions '+uid);
  }
  const tokens=[statsAnswer(q,0),statsAnswer(q,1)];
  if (format==='ab') {
    const reversed={...q,a:q.b,b:q.a,key:1-key};
    assert.deepEqual([statsAnswer(reversed,1),statsAnswer(reversed,0)],tokens,uid);
    assert.notEqual(q.a,q.b,uid);
  }
  return [uid,difficulty,format,key,tokens];
})]);
assert.equal(sets.length,23);
assert.equal(ids.size,5393);
// Snapshot of release 79f0ac4. Verify order, IDs, ranks, answer keys and
// both values sent to the existing statistics service, independently of text.
assert.equal(createHash('sha256').update(JSON.stringify(identity)).digest('hex'),
  '037576fafc6599f872685dfa4e2c472a650d80fead0a6b073147fd4ba10c965c');

const soy=ids.get('27da13cc07424a70');
assert.equal(soy.a,'しょうゆ');
assert.doesNotMatch(soy.note,/しょうゆう/);
await recordAnswer({...soy,a:soy.b,b:soy.a,key:1},1,'test');
await recordAnswer(soy,1,'test');
assert.deepEqual(sent,[
  {id:soy.uid,round:'test',answer:'しょうゆう'},
  {id:soy.uid,round:'test',answer:'しょうよう'}
]);
for (const q of ids.values()) {
  for (const [word,reading] of [['議題','ぎだい'],['醤油','しょうゆ']]) {
    if (q.format!=='same'||![q.a,q.b].includes(word)) continue;
    assert.equal(q.a===word?q.readA:q.readB,reading,q.uid);
    assert(q.note.includes(word+'（'+reading+'）'),q.uid);
  }
}
assert.match(ids.get('95cd1b323f6e7032').note,/モルディブ 約300km²/);
assert.match(ids.get('fcb2839ea8900bb6').q,/より南/);
assert.match(ids.get('371989723f56e832').q,/赤道からより遠い/);
assert.match(ids.get('371989723f56e832').note,/チュニスは北緯約36\.8度/);
assert.match(ids.get('9e37ac235a9e9f2f').q,/スヴァールバル/);
assert.equal(ids.get('00afb6c6241b9d32').b,'豪ドル');
assert.doesNotMatch(ids.get('eba737024373d9ce').q,/バドミントン/);
assert.match(ids.get('618a1e5336891f6f').note,/増加は「増えること」、減少は「減ること」/);
console.log('2択ラッシュ',sets.length+'テーマ',ids.size+'問の出題・解説・集計互換を確認');
