import {day,rule,validScore} from './rules.mjs';

// One SQLite Durable Object per game, discipline and JST month. The score
// ordering key is ascending even for high-score games. A single row per
// anonymous participant enforces idempotence for a lost response or retry.
export function board(sql,input) {
  const {game,mode,hash,action,score,period,now}=input;
  const r=rule(game,mode);
  sql.exec('CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, value INTEGER NOT NULL, ord INTEGER NOT NULL, first_at INTEGER NOT NULL, changed INTEGER NOT NULL, best_rank INTEGER, best_day TEXT)');
  sql.exec('CREATE INDEX IF NOT EXISTS podium ON entries(ord,changed,id)');
  const find=()=>sql.exec('SELECT id, value, ord, changed, best_rank FROM entries WHERE token=?',hash).toArray()[0];
  if(action==='withdraw') sql.exec('DELETE FROM entries WHERE token=?',hash);
  let me=find(),improved=false;
  if(action==='submit'&&validScore(r,score)){
    const ord=r.low?score:-score;
    if(!me||ord<me.ord){
      sql.exec('INSERT INTO entries(token,value,ord,first_at,changed) VALUES(?,?,?,?,?) ON CONFLICT(token) DO UPDATE SET value=excluded.value,ord=excluded.ord,changed=excluded.changed WHERE excluded.ord<entries.ord',hash,score,ord,now,now);
      me=find();
      improved=true;
    }
  }
  const total=sql.exec('SELECT COUNT(*) AS n FROM entries').one().n;
  const visible=sql.exec('SELECT id,value,ord,changed FROM entries ORDER BY ord,changed,id LIMIT 15').toArray();
  let rank;
  const top=visible.map((x,i)=>{
    if(i===0||visible[i-1].ord!==x.ord)rank=i+1;
    return {id:x.id,score:x.value,rank};
  });
  const result={period,total,improved,top};
  if(me) {
    const place=sql.exec('SELECT COUNT(*)+1 AS pos FROM entries WHERE ord<?',me.ord).one().pos;
    const best=Math.min(place,me.best_rank||place);
    if(best!==me.best_rank)sql.exec('UPDATE entries SET best_rank=?,best_day=? WHERE id=?',best,day(now),me.id);
    const rows=sql.exec('SELECT id,value,ord FROM entries WHERE ord<? ORDER BY ord DESC,changed DESC,id DESC LIMIT 2',me.ord).toArray().reverse();
    const peers=sql.exec('SELECT id,value,ord FROM entries WHERE ord>=? AND id<>? ORDER BY ord,changed,id LIMIT 2',me.ord,me.id).toArray();
    const seen=new Map([[me.ord,place]]);
    function neighbour(row) {
      if(!seen.has(row.ord))seen.set(row.ord,sql.exec('SELECT COUNT(*)+1 AS pos FROM entries WHERE ord<?',row.ord).one().pos);
      return {id:row.id,score:row.value,rank:seen.get(row.ord)};
    }
    const goal=rows.length?me.ord-rows.at(-1).ord+1:null;
    result.mine={...neighbour(me),best,goal,nearby:[...rows.map(neighbour),neighbour(me),...peers.map(neighbour)]};
    if(goal!=null&&((r.low&&me.value-goal<r.min)||(!r.low&&me.value+goal>r.max)))result.mine.tieOnly=true;
  }
  return result;
}
