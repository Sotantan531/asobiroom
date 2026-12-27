// node --experimental-vm-modules ops/next/table-room/test-build.mjs PRIVATE_REFRESH_MAP PRIVATE_LABS_MAP
import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
import {fixtures} from '../table-core/test-map.mjs';
import {apply as reversi} from '../reversi/apply.mjs';
import {apply as shogi} from '../shogi/apply.mjs';
import {apply as studios} from '../table-labs/apply.mjs';
import {apply,titles} from './apply.mjs';
import {entry} from './common.js';
import {first} from './first.js';
import {tower} from '../table-labs/tower.js';
import {decode} from '../table-labs/tower-state.js';
const files=fixtures(...process.argv.slice(2));
reversi(files);shogi(files);studios(files);
for(const [key,value] of [
  ['shogi/game.js',''],['reversi/game.js',files['reversi/game.js']+files['reversi/game.js']],
  ['next/table-room/keys.js','another feature'],['labs/chess/index.html','<body>'],
  ['labs/table/studio.js',''],['next/shogi/study.js',''],['next/table-labs/notebook.js','']
]){
  const fixture={...files,[key]:value},before={...fixture};
  assert.throws(()=>apply(fixture));
  assert.deepEqual(fixture,before);
}
const prior={...files};
apply(files);
assert.equal(titles.length,15);
for(const game of titles){
  const k=entry(game).slice('/dev/refresh/'.length)+'index.html';
  assert.ok(files[k].includes('/next/table-room/game.css'));
  const count=(files[k].match(/id="clubRoom"|name="mode" value="online"/g)||[]).length;
  assert.ok(count===1||game==='reversi'&&count===2,game);
}
const changed=Object.keys(files).filter(k=>files[k]!==prior[k]);
const seen=new Map();
function get(key){
  if(!seen.has(key)){
    assert.ok(files[key],key);
    seen.set(key,new SourceTextModule(files[key],{identifier:key}));
  }
  return seen.get(key);
}
const link=(id,parent)=>{
  const path=new URL(id,'https://qa.invalid/dev/refresh/'+parent.identifier);
  assert.equal(path.origin,'https://qa.invalid');
  assert.ok(path.pathname.startsWith('/dev/refresh/'));
  return get(path.pathname.slice('/dev/refresh/'.length));
};
for(const key of changed){
  if(!key.endsWith('.js'))continue;
  if(key.startsWith('next/table-room/')){
    assert.ok(!/fetch\(\s*['"]https?:/.test(files[key]));
    assert.ok(!/cloudflare:workers|TABLE_ROOM|\/platform\/api\//.test(files[key]));
  }
  const mod=get(key);
  if(mod.status==='unlinked')await mod.link(link);
}
assert.ok(!Object.keys(files).some(k=>/^next\/table-room\/(?:worker|state|first|ledger|arbiter|test)/.test(k)));
const copy={...files};
assert.throws(()=>apply(copy));
assert.deepEqual(copy,files);
assert.equal(first.length,51);
for(const [i,move] of first.entries()){
  assert.equal(i,move.action[0]);
  const p=tower.play(tower.initial(),move.action);
  assert.equal(decode(move.frame,p.slots).length,54);
}
console.log('PASS 15 entries / conflict-safe client-only patches / local imports / 51 first-pull checkpoints',
  {changed:changed.length,modules:seen.size});
