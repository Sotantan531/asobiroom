// Offline only. --plan prints the statements AND expected rows for a new, empty
// asobiroom-stats-rollups-dev fixture. Never use a shared or public database.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { checkStats, statsCheckPage } from './dev-stats-check.mjs';
const read = file => readFileSync(new URL(file,import.meta.url),'utf8');
const split = file => read(file).split(/^-- statement\r?$/m).map(s=>s.replace(/^--.*$/gm,'').trim()).filter(Boolean);
const [events,marker,...seed] = split('stats-check-fixture.sql');
const ddl = ['community-schema.sql','identity-schema.sql','dev-usage-schema.sql']
  .flatMap(file=>read(file).replace(/^--.*$/gm,'').split(';')).map(s=>s.trim()).filter(Boolean);
const insert = "INSERT OR IGNORE INTO zero_events VALUES('probe','{\"plays\":1}',1797994800000)";
const xp = "INSERT OR IGNORE INTO community_events VALUES('probe','bot-1','TEST1','🐣','kyudo','start',10,1797994800000)";
const setup = [events,marker,...ddl,...seed];
const migration = [...split('stats-rollups-v1.sql'),...split('stats-records-v1.sql')];
const verifyWrites = [insert,insert,xp,xp,"INSERT INTO dev_stats_fixture VALUES('synthetic-v1')"];
const sql = new DatabaseSync(':memory:');
const checks=[];
const DB = {
  prepare(text) {
    const stmt=sql.prepare(text);
    let args=[];
    return {
      bind(...values){args=values;return this;},
      all(){
        const results=stmt.all(...args);
        checks.push({sql:text,params:args,expected:results});
        // Fake counters are only for exercising the view. Do not report them.
        return {success:true,results,meta:{rows_read:0,rows_written:0}};
      },
    };
  },
  batch(statements){return statements.map(q=>q.all());},
};
try {
  const unavailable=await statsCheckPage({DB:{prepare(){assert.fail('shared DB');}}});
  assert.match(unavailable,/未測定/);
  sql.exec('BEGIN');
  for(const q of [...setup,...migration,...verifyWrites]) sql.prepare(q).run();
  sql.exec('COMMIT');
  const rows=await checkStats(DB);
  assert.equal(rows.length,6);
  assert.ok(rows.every(r=>r.match));
  const assertions=checks.splice(0);
  assert.equal(assertions.length,1+rows.reduce((n,r)=>n+r.oldQueries+r.newQueries,0));
  const html=await statsCheckPage({STATS_TEST_DB:DB});
  assert.equal(html.match(/一致/g)?.length,6);
  assert.doesNotMatch(html,/bot-|TEST1|session-/);
  if (process.argv.includes('--plan')) {
    const groups=rows.map(({label,oldQueries,newQueries})=>({label,oldQueries,newQueries}));
    console.log(JSON.stringify({setup,migration,verifyWrites,assertions,groups}));
  } else console.log('PASS isolated DEV page, six equivalent reports, no production DB fallback');
} finally {sql.close();}
