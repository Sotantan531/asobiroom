// node ops/next/hub/check.mjs LIBRARY_MJS DEV_TRACKER_JS COVER_DIR OUT
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {Script} from 'node:vm';
import {sha,pack} from '../assets.mjs';
import {homeEntries} from './focus.mjs';
import {plan,applyLibrary,reconcile} from './apply.mjs';
import {library} from './covers.mjs';
import {games} from './games.mjs';
import {linked} from './linked.mjs';
import {extend} from './catalog.js';
import {moments} from '../cinema/posters.mjs';

const [input,tracker,art,dir]=process.argv.slice(2);
const read=path=>readFileSync(path,'utf8');
const d=library(input);
const {files,output,patch}=plan(input,art);
assert.equal(await applyLibrary(d.source,patch,sha),output);
assert.equal(await applyLibrary(output,patch,sha),output);
await assert.rejects(()=>applyLibrary(d.source+'!',patch,sha),/Reconcile/);
await assert.rejects(()=>applyLibrary(d.source,{...patch,small:'{}'},sha),/output/);
const mock=['__shelf_test_before__','__shelf_test_after__'];
const oldText=output+' '+mock[0],newText=output+' '+mock[1];
// Exercise every real source anchor in the reverse direction as well.
const old={...patch,last:sha(oldText),edits:[...patch.edits]};
const revised={...patch,last:sha(newText),edits:[...patch.edits,mock]};
const step=reconcile(revised,old);
assert.equal(await applyLibrary(oldText,step,sha),newText);
await assert.rejects(()=>applyLibrary(oldText+'!',step,sha),/Reconcile/);
assert.equal(reconcile(patch,patch),patch);
const script=read(tracker).trim();
assert.equal(sha(script),'4d4199f55ca74dee0a30bd426e2039429fd19e9a015e33398496b192db5038ec');
const decode=s=>JSON.parse(s.slice(s.indexOf('"'),s.lastIndexOf('"')+1)
  .replace('"+devTracker+"',()=>JSON.stringify(script).slice(1,-1)));
const after=decode(output),before=decode(d.source);
for(const [,body] of after.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(body);
assert(after.includes('<script>'+script+'</script>'));
// Changing the build-time switch must work in both directions against
// the actual review fixture, including its quiz and dynamic catalog.
for(const entry of ['world','grandPrix','daily']){
  const next={...homeEntries,[entry]:!homeEntries[entry]};
  const trial=plan(input,art,next);
  const copy=await applyLibrary(output,reconcile(trial.patch,patch),sha);
  assert.equal(copy,trial.output);
  assert.equal(await applyLibrary(copy,reconcile(patch,trial.patch),sha),output);
  const page=decode(copy);
  assert.equal(page.includes('href="/dev/refresh/next/world/index.html"'),next.world);
  assert.equal(page.includes('href="/dev/platform/grand-prix/"'),next.grandPrix);
  assert.equal(page.includes('href="/dev/platform/grand-prix/#daily"'),next.daily);
  assert.equal(page.includes('games=games.filter(g=>g.id!=="grand-prix");'),!next.grandPrix);
  assert(page.includes('data-dev-quiz aria-haspopup'));
}
const gamesIn=s=>JSON.parse(/startLibrary\(module.exports, (\[.*?\]), \{/.exec(s)[1]);
assert.deepEqual(gamesIn(before),gamesIn(after));
assert.equal(Object.keys(files).length,12);
assert.equal(after.split(d.covers.kyudo).length,2);
assert(!Object.values(files).some(row=>Object.hasOwn(JSON.parse(row),'kyudo')));
for(const [name,data] of Object.entries(files)) {
  assert(name.endsWith('/row-'+sha(data).slice(0,20)+'.json'));
  for(const [id,webp] of Object.entries(JSON.parse(data))) {
    if(Object.hasOwn(moments,id)||linked.some(g=>g.id===id)){
      const expected=readFileSync(resolve(art,id+'.webp'));
      assert.equal(sha(Buffer.from(webp.split(',')[1],'base64')),sha(expected),id);
    }else assert.equal(sha(webp),sha(d.covers[id]),id);
  }
}
// Reuse the reviewed, existing kana/genre/sort implementation.
const picker=d.html.split('/* asobiroom game catalog.')[1].split("if (typeof module !== 'undefined' && module.exports)")[0];
const base=new Script(picker.slice(picker.indexOf('const GENRES'))+'\napi;').runInNewContext({});
const items=gamesIn(before),data={};
const c=extend(base,items,games,linked,Object.fromEntries(linked.map(g=>[g.id,true])),id=>data[id]||{});
assert.equal(items.length,48);assert.equal(new Set(items.map(g=>g.id)).size,48);
let state={favorites:['darts'],plays:{'sector-09':2},recent:{},clears:['bowling']};
data.gymkhana={played:true,cleared:true};
const result=(q='',keys=[])=>items.filter(g=>c.matchesSearch(g,q)&&c.accepts(g,new Set(keys),state)).map(g=>g.id);
const exact=(q,keys,list)=>assert.deepEqual(result(q,keys).sort(),list.slice().sort(),q);
for(const g of items){
  assert(g.timeLabel&&g.party&&g.minutes>0,g.id);
  assert([0,1,2].includes(g.weight),g.id);
  assert(result(g.title).includes(g.id)&&result(g.id).includes(g.id),g.id);
  const modes=c.modes(g),x=games[g.id];
  assert(modes.includes('solo'),g.id);
  assert.equal(modes.includes('coop'),!!x.coop,g.id);
  assert.equal(modes.includes('online'),!!(x.online||x.board),g.id);
  assert.equal(modes.includes('local'),!!(x.local||x.board),g.id);
  for(const m of [1,3,5])assert.equal(result('',[String(m)]).includes(g.id),g.minutes<=m,g.id);
  assert.equal(result('', ['long']).includes(g.id),g.minutes>5,g.id);
}
exact('１台で５人 協力',[],['kanji-travelers','five-bomber']);
exact('クイズ',['local','5'],['choice-ten','dobon-quiz']);
exact('ホラー',['coop'],['sector-01','sector-11']);
exact('ホラー',['coop','unplayed'],['sector-11']);
exact('',['cleared'],['gymkhana','bowling']);
exact('４人 ﾀﾞｰﾂ',['favorite','online'],['darts']);
exact('ぼーりんぐ',['ranked','3d'],['bowling']);
exact('1台で2人協力 ホラー',[],['sector-01','sector-11']);
exact('車 港湾',[],['gymkhana']);
exact('6人対戦',[],['choice-ten','dobon-quiz']);
exact('9人',[],[]);
exact('',['seats:8','local'],['choice-ten','dobon-quiz']);
exact('',['seats:5','coop'],['choice-ten','dobon-quiz','five-bomber','kanji-travelers']);
exact('',['seats:6','online'],['choice-ten','dobon-quiz']);
exact('',['seats:3','online','local','3'],['choice-ten','dobon-quiz','new-year-jump','steel-ball']);
assert(!c.accepts(items.find(g=>g.id==='chess'),new Set(['seats:3']),state));
assert.equal(c.corrections(items,'じむかーね')[0]?.id,'gymkhana');
assert.equal(c.selectGames(items,{query:'漢字とらべらーず',sort:'quick'})[0].id,'kanji-travelers');
const p=pack(files,'2'.repeat(40));
console.log('48 titles and reading aliases, seats, constraints, book, corrections, exact old hooks and artwork PASS');
console.log('HTML gzip',gzipSync(before).length,gzipSync(after).length,'cover groups',p.files,p.bytes);
mkdirSync(dir,{recursive:true});
for(const [name,s] of Object.entries({'before.html':before,'after.html':after,'images.json':JSON.stringify(files)}))
  writeFileSync(resolve(dir,name),s);
