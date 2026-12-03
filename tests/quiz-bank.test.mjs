import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const norm=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ');
const choice=vm.createContext({window:{}});
vm.runInContext(read('choice-ten/questions.js'),choice);
const sets=choice.window.choiceTenSets;
const dobon=vm.createContext({});
for(const p of ['questions.js','extra.js','collection.js','bonus-questions.js','trivia-expansion.js'])vm.runInContext(read('dobon-quiz/'+p),dobon);
const {bank,notes,priors,sources}=vm.runInContext('({bank,notes,priors:[.38,.74,.86,.43,.92,.45,.62,.34,.7,.56,.82,.9,.39,.65,.46,.78,...extraQuestions.map(q=>q[2]),...addedRatings],sources:dobonSources})',dobon);
const html=read('zero-dive/index.html');
function array(name){const start=html.indexOf('const '+name+' = [');assert.ok(start>=0);return JSON.parse(html.slice(html.indexOf('[',start),html.indexOf('];',start)+1));}
const main=array('questionPool'),trivia=array('triviaPool'),historical=array('broadcastPool');
const zero=vm.createContext({window:{}});vm.runInContext(read('zero-dive/trivia-expansion.js'),zero);
const numerical=[...main,...trivia,...historical,...zero.window.ZERO_DIVE_EXTRA_TRIVIA];
test('choice-ten: all 23 themes and 5393+ questions have stable distinct IDs, valid grading and explanations',()=>{
 const all=sets.flatMap(s=>s.qs);assert.ok(sets.length>=23);assert.ok(all.length>=5393);
 const ids=new Set();for(const s of sets){assert.ok(s.qs.length>=10,s.theme);for(const q of s.qs){assert.ok(q.uid&&!ids.has(q.uid),q.uid);ids.add(q.uid);assert.ok(norm(q.q),q.uid);assert.ok([0,1].includes(q.key),q.uid);assert.ok(Number.isInteger(q.difficulty)&&q.difficulty>=1&&q.difficulty<=10,q.uid);assert.ok(['ab','tf','same','meaning'].includes(q.format),q.uid);if(q.format!=='tf')assert.ok(norm(q.a)&&norm(q.b)&&norm(q.a)!==norm(q.b),q.uid);assert.ok(norm(q.note)||(q.readA&&q.readB),q.uid);if(q.format==='same'&&q.readA&&q.readB)assert.equal(norm(q.readA)===norm(q.readB),q.key===0,q.uid);if(q.sourceUrl)assert.equal(new URL(q.sourceUrl).protocol,'https:',q.uid);}}
});
test('dobon: every published index has eleven distinct choices, one keyed trap, aligned notes and finite difficulty',()=>{
 assert.ok(bank.length>=246);assert.equal(notes.length,bank.length);assert.equal(priors.length,bank.length);
 const signatures=new Set();
 bank.forEach((q,i)=>{const w=q[2].split(' ');assert.equal(w.length,11,'question '+i);assert.equal(new Set(w.map(norm)).size,11,'question '+i);assert.equal(w.filter(x=>x===q[3]).length,1,'question '+i);assert.equal(notes[i].length,11,'question '+i);assert.ok(notes[i].every(n=>norm(n)),String(i));assert.ok(Number.isFinite(priors[i])&&priors[i]>=0&&priors[i]<=1,String(i));const k=JSON.stringify([norm(q[1]),...w.map(norm).sort()]);assert.ok(!signatures.has(k),'duplicate '+i);signatures.add(k);});
});
test('dobon: source-reviewed questions retain indices and individual explanatory notes',()=>{assert.equal(bank[219][3],'Pb＝白金');assert.equal(bank[221][3],'インチ');for(const i of [219,221]){assert.ok(notes[i].every(n=>n!=='正解'));assert.equal(new URL(sources[i]).protocol,'https:');}});
test('dobon: a tiny sample cannot move a question into a different difficulty tier',()=>{
 const code=read('dobon-quiz/game.js');const a=code.indexOf('function groups(){'),b=code.indexOf('function updateLevels()',a);const ctx=vm.createContext({bank:[[],[],[]],priors:[.8,.55,.35],stats:[{question:0,total:1,wins:0},{question:1,total:1,wins:1},{question:2,total:20,wins:25}]});vm.runInContext(code.slice(a,b),ctx);assert.equal(JSON.stringify(ctx.groups()),'[[0],[1],[2]]');ctx.stats=[{question:0,total:100,wins:10}];assert.equal(JSON.stringify(ctx.groups()),'[[],[1],[0,2]]');
});
test('zero-dive: all 572+ questions have unique IDs, unique wording, playable zero count and digit base',()=>{
 assert.ok(numerical.length>=572);const ids=new Set(),wording=new Set();for(const q of numerical){assert.ok(Number.isInteger(q.id)&&q.id>0&&!ids.has(q.id),String(q.id));ids.add(q.id);assert.ok(norm(q.q)&&!wording.has(norm(q.q)),String(q.id));wording.add(norm(q.q));assert.match(q.base,/^[1-9][0-9]*$/);assert.ok(Number.isInteger(q.zeros)&&q.zeros>=0&&q.zeros<=12,String(q.id));assert.ok(norm(q.unit)&&norm(q.category),String(q.id));if(q.source)assert.equal(new URL(q.source).protocol,'https:',String(q.id));}
});
test('zero-dive: real bank selection produces ten distinct questions; no newly reserved but unplayed IDs',()=>{
 const pool=[...trivia,...zero.window.ZERO_DIVE_EXTRA_TRIVIA],groups=[...new Set(pool.map(q=>q.category))].map(c=>pool.filter(q=>q.category===c));const practice=main.filter(q=>q.id>=371||/面積|km²|平方キロ/.test(q.q)),general=main.filter(q=>!practice.includes(q));
 let used=[];let seed=9182;function shuffle(a){const arr=[...a];for(let i=arr.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
 const ctx=vm.createContext({TOTAL_ROUNDS:10,triviaGroups:groups,triviaPool:pool,broadcastPool:historical,practicePool:practice,generalPool:general,questionPool:numerical,shuffle,getUsedIds:()=>used,setUsedIds:a=>{used=a}});const a=html.indexOf('function buildQuestionSet(){'),b=html.indexOf('function answerString(',a);vm.runInContext(html.slice(a,b),ctx);const poolIds=new Set(pool.map(q=>q.id));for(let i=0;i<100;i++){const previous=new Set(used),set=ctx.buildQuestionSet(),ids=new Set(set.map(q=>q.id));assert.equal(set.length,10);assert.equal(ids.size,10);assert.equal(set.filter(q=>poolIds.has(q.id)).length,6);assert.equal(set.filter(q=>historical.some(x=>x.id===q.id)).length,1);for(const id of used)if(!previous.has(id))assert.ok(ids.has(id),'unpresented ID '+id);}
});
