// Node only. Reuse the repository's transient SQLite / D1 adapter.
import {readFileSync} from 'node:fs';
import {fixture} from './friends-fixture.mjs';
import {leaderboardQuery} from './stats-rollup-queries.mjs';
import {devXPReader} from './dev-xp-reader.mjs';

export const DAY=86400000;
export const at=Date.parse('2026-12-27T23:59:59+09:00');
export const week=Date.parse('2026-12-21T00:00:00+09:00');
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function isolated() {
  const {sql,DB}=fixture();
  sql.exec(read('stats-check-fixture.sql').split('-- statement')[0]);
  const rebuild=()=>sql.exec(read('stats-rollups-v1.sql'));
  rebuild();
  const bytes=()=>sql.prepare('PRAGMA page_count').get().page_count*sql.prepare('PRAGMA page_size').get().page_size;
  const changes=()=>sql.prepare('SELECT total_changes() n').get().n;
  const startBytes=bytes();
  sql.exec(read('dev-xp-index.sql'));
  const overhead=bytes()-startBytes;
  const plans=new Map();
  let paramsBytes=0;
  const db={
    batch:DB.batch,
    prepare(text){
      const statement=DB.prepare(text);
      const original=statement.bind;
      const kind=text.startsWith('WITH RECURSIVE')?'incremental':
        text.startsWith('WITH leaders')?'cold':text.includes('dev_xp_generation')?'probe':'existing';
      const plan=(params)=>{
        if (!plans.has(kind)) plans.set(kind,sql.prepare('EXPLAIN QUERY PLAN '+text)
          .all(...params).map(x=>x.detail).join('\n'));
      };
      if (kind==='probe') plan([]);
      statement.bind=(...params)=>{
        paramsBytes+=Buffer.byteLength(JSON.stringify(params));
        plan(params);
        return original.apply(statement,params);
      };
      return statement;
    }
  };
  const event=sql.prepare(`INSERT OR IGNORE INTO community_events
    (id,player_id,name,avatar,game,action,xp,created) VALUES(?,?,?,'🐣|classic','kyudo',?,?,?)`);
  const profile=sql.prepare('INSERT INTO player_profiles(player_id,name,name_key,created,updated) VALUES(?,?,?,0,0)');
  const add=(id,user,xp,stamp,name=user)=>event.run(id,user,name,xp===25?'clear':'start',xp,stamp);
  const player=(user,name)=>profile.run(user,name,name);
  const current=start=>leaderboardQuery(db,start).all().results;
  return {sql,rebuild,add,player,current,changes,overhead,plans,bytes,params:()=>paramsBytes,fresh:()=>devXPReader(db),read:devXPReader(db)};
}
