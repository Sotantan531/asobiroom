import assert from 'node:assert/strict';
import {apply,list} from './apply.mjs';
import {apply as baseball} from '../baseball-jackpot/apply.mjs';
import {library,source} from '../baseball-jackpot/test-kit.mjs';
import {roomQR} from '../core/qr.mjs';

const slug='labs/dungeon-jackpot/',root='next/dungeon-jackpot/',room='labs/jackpot/room.js';
const files={...source};
apply(files);files['next/core/qr.js']=roomQR();
const all=library(files);
for(const file of list.filter(p=>p.endsWith('.js')))await all.check(root+file);
await all.check(slug+'game.js');
assert.match(files[slug+'index.html'],/装備は探索前に変更/);
const first={...source},second={...source};
baseball(first);apply(first);
apply(second);baseball(second);
assert.deepEqual(first,second);
assert.equal(first[room].split('game.expansion?.attach').length,2);
assert.equal(first[slug+'game.js'].split('import {expansion}').length,2);
for(const file of [slug+'game.js',slug+'index.html',room]){
  for(const x of ['',source[file]+source[file]]){
    const fault={...source,[file]:x},unchanged={...fault};
    assert.throws(()=>apply(fault));assert.deepEqual(fault,unchanged);
  }
}
const inUse={...source,[root+'keeper.js']:'other work'};
assert.throws(()=>apply(inUse));assert.equal(inUse[root+'keeper.js'],'other work');
assert.throws(()=>apply(files));
console.log('PASS',list.length+2,'new assets',all.count,'linked modules, exclusive anchors and both expansion orders');
