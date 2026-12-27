// Offline, synthetic catalogue and minimal authenticated route. No Worker access.
import {readFileSync as read} from 'node:fs';
import {strict as assert} from 'node:assert';
import {Script} from 'node:vm';
import {buildQuiz} from './dev-quiz.mjs';
import {costPanel} from './dev-cost.mjs';
import {portalMedia,upgradePortal} from './dev-portal-media.mjs';
import {updateLibraryClips} from './dev-media.mjs';

const quiz=buildQuiz(read);
new Script(quiz);
assert.equal((quiz.match(/class=\\"daily-case/g)||[]).length,18);
assert.doesNotMatch(quiz,/https?:\/\/asobiroom.net|localStorage|sessionStorage/);
assert.throws(()=>buildQuiz(()=>'<div>'));
const prev='a'.repeat(40), next='b'.repeat(40);
const html='startLibrary(module.exports, [{"id":"one","dev":true},{"id":"two","dev":true}], {});'+
  'const clips = new Set(["one", "public"]);'+
  "'/dev/platform/dev-clips/'+g.id+'.webm?v=aaaaaaaaaa'";
const changed=updateLibraryClips(html,['one','two'],prev,next);
assert.ok(changed.includes('"two","one", "public"')&&changed.includes('?v=bbbbbbbbbb'));
for(const list of [['two'],['one','two','two'],[]])assert.throws(()=>updateLibraryClips(html,list,prev,next));
assert.throws(()=>updateLibraryClips(changed,['one'],prev,next));
const cost=costPanel(),media=portalMedia({one:'/dev/platform/dev-clips/one.webm?v=bbbbbbbbbb'});
assert.throws(()=>portalMedia({one:'/dev/platform/dev-clips/two.webm?v=bbbbbbbbbb'}));
assert.throws(()=>portalMedia({one:'/outside/one.webm?v=bbbbbbbbbb'}));
const src=`function grid(sections){return '</p>'+sections.join('')+'<script>('+"function qa(){}"+')()</script>';}
// if(!ok)return page env.DEV_CLIPS.fetch res.headers.get('X-Preview-Build')!=='${prev}'`;
const updated=upgradePortal(src,cost,media,prev,next);
new Script(updated);
assert.ok(updated.includes('function qa(){}')&&updated.includes('dev-cost')&&updated.includes('portalVideos'));
assert.throws(()=>upgradePortal(src.replace('if(!ok)',''),cost,media,prev,next));
assert.throws(()=>upgradePortal(updated,cost,media,prev,next));
console.log('PASS quiz bundle, clip revisions, authenticated portal anchors, fail-closed edits');
