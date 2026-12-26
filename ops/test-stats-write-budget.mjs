// Offline by default. --plan emits ONE batch for the dedicated synthetic DEV
// database. No DB connection or credentials in this program. All objects
// are created without IF NOT EXISTS and removed inside the same transaction.
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {strict as assert} from 'node:assert';
const read = file => readFileSync(new URL(file,import.meta.url),'utf8').replace(/^--.*$/gm,m=>m==='-- statement'?m:'');
const prefix='d1audit_261226_';
const scoped=sql=>sql.replace(/\b(zero_events(?:_created)?|community_(?:events|by_time|by_player_time|start_feed)|stats_\w+_v1)\b/g,prefix+'$1').replaceAll(' IF NOT EXISTS','').trim();
const schema=[read('stats-check-fixture.sql').split('-- statement')[0],
  ...read('community-schema.sql').split(';').filter(s=>s.trim()),
  ...['identity-schema.sql','dev-usage-schema.sql'].flatMap(f=>read(f).split(';').filter(s=>/community_start_feed|zero_events_created/.test(s)))];
const migrate=['stats-rollups-v1.sql','stats-records-v1.sql'].flatMap(f=>read(f).split('-- statement'));
const entries=tag=>[
  ['visit',{site_visit:1}],['play',{kyudo_play:1}],
  ['quiz',{plays:1,best:900,'q1.tries':1,'q1.right':1}],
  ['answers',{'q2.tries':1,'q2.right':1}],
].map(([key,data])=>"INSERT OR IGNORE INTO zero_events VALUES('"+tag+key+"','"+JSON.stringify(data)+"',1797994800000)")
.concat("INSERT OR IGNORE INTO community_events VALUES('"+tag+"xp','sample','TEST','🐣','kyudo','start',10,1797994800000)");
const names=['zero_events','community_events','stats_counts_v1','stats_xp_v1','stats_ready_v1','stats_records_v1','stats_records_state_v1'];
const groups={schema,baseline:entries('a'),migrate,optimized:entries('b'),duplicate:entries('b'),cleanup:names.map(name=>'DROP TABLE '+name)};
const db=new DatabaseSync(':memory:');
db.exec('BEGIN');
const plan=[];
for(const [group,queries] of Object.entries(groups)){
  for(const q of queries){
    const sql=scoped(q);
    db.prepare(sql).run();
    plan.push({group,sql});
  }
  if(group==='duplicate'){
    assert.equal(db.prepare(scoped('SELECT SUM(xp) n FROM stats_xp_v1')).get().n,20);
    assert.equal(db.prepare(scoped('SELECT SUM(total) n FROM stats_counts_v1 WHERE day=0')).get().n,6);
  }
}
assert.equal(db.prepare('SELECT COUNT(*) n FROM sqlite_schema').get().n,0);
db.exec('COMMIT');
db.close();
if(process.argv.includes('--plan'))console.log(JSON.stringify(plan));
