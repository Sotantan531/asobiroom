// One opt-in ledger per title. These methods are only reachable by the
// private service's RPC stubs, never by a public Fetch route or socket.
const day=86400000;
export const guest=()=>({value:1200,games:0});
const floorJst=at=>Math.floor((at+32400000)/day)*day-32400000;
const first=(sql,q,...args)=>sql.exec(q,...args).toArray()[0];
export const exists=(sql,name)=>!!first(sql,'SELECT 1 AS ok FROM sqlite_master WHERE type=? AND name=?','table',name);

function create(sql){
  sql.exec('CREATE TABLE elo (tag TEXT PRIMARY KEY, value INTEGER NOT NULL, games INTEGER NOT NULL, until_ms INTEGER NOT NULL)');
  sql.exec('CREATE INDEX elo_expiry ON elo(until_ms)');
  sql.exec('CREATE TABLE awarded (id TEXT PRIMARY KEY, pair TEXT NOT NULL, at_ms INTEGER NOT NULL, result TEXT NOT NULL)');
  sql.exec('CREATE INDEX pair_daily ON awarded(pair,at_ms)');
  sql.exec('CREATE INDEX award_expiry ON awarded(at_ms)');
}

export function lookup(sql,tag,now){
  if(!exists(sql,'elo'))return guest();
  return first(sql,'SELECT value,games FROM elo WHERE tag=? AND until_ms>?',tag,now)??guest();
}

export function award(sql,input,now){
  const {id,tags,at,win}=input;
  if(!Array.isArray(tags)||tags.length!==2||tags[0]===tags[1]||
    !tags.every(t=>/^[a-f0-9]{64}$/.test(t))||![0,1,2].includes(win)||
    !Number.isSafeInteger(at)||at>now+120000||now-at>3600000)return {status:'expired'};
  if(!exists(sql,'elo'))create(sql);
  const cached=first(sql,'SELECT result FROM awarded WHERE id=?',id);
  if(cached)return JSON.parse(cached.result);

  const pair=tags.slice().sort().join('.'),start=floorJst(at);
  const count=sql.exec('SELECT at_ms FROM awarded WHERE pair=? AND at_ms>=? AND at_ms<? LIMIT 3',pair,start,start+day).toArray().length;
  if(count>=3)return {status:'daily'};
  const scores=tags.map(tag=>lookup(sql,tag,now));
  const games=scores.map(p=>p.games+1),before=scores.map(p=>p.value);
  const k=games.some(n=>n<=5)?32:20;
  const expected=1/(1+10**((before[1]-before[0])/400));
  const actual=win===0?.5:win===1?1:0;
  const delta=Math.round(k*(actual-expected));
  const after=[before[0]+delta,before[1]-delta];
  for(const [i,tag] of tags.entries()){
    sql.exec('INSERT INTO elo(tag,value,games,until_ms) VALUES(?,?,?,?) ON CONFLICT(tag) DO UPDATE SET value=excluded.value,games=excluded.games,until_ms=excluded.until_ms',
      tag,after[i],games[i],at+90*day);
  }
  const result={status:'ok',before,after,games};
  sql.exec('INSERT INTO awarded(id,pair,at_ms,result) VALUES(?,?,?,?)',id,pair,at,JSON.stringify(result));
  return result;
}

export function nextExpiry(sql){
  if(!exists(sql,'elo'))return Infinity;
  const elo=first(sql,'SELECT until_ms FROM elo ORDER BY until_ms LIMIT 1');
  const report=first(sql,'SELECT at_ms FROM awarded ORDER BY at_ms LIMIT 1');
  return Math.min(elo?.until_ms??Infinity,(report?.at_ms??Infinity)+2*day);
}

export function prune(sql,now){
  if(!exists(sql,'elo'))return Infinity;
  sql.exec('DELETE FROM awarded WHERE id IN (SELECT id FROM awarded WHERE at_ms<=? ORDER BY at_ms LIMIT 256)',now-2*day);
  sql.exec('DELETE FROM elo WHERE tag IN (SELECT tag FROM elo WHERE until_ms<=? ORDER BY until_ms LIMIT 256)',now);
  return nextExpiry(sql);
}
