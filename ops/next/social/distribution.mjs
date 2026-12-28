// Cache only counts. No session data, badges, member IDs, names, ranks
// or block/relationship decisions. The SQLite object serializes writes.
const distributions=new WeakMap();
const maxEntries=16,life=60000,cap=3000;

export function invalidate(storage,game){
  const state=distributions.get(storage);
  if(!state)return;
  if(!game){state.clear();return;}
  for(const key of state.keys())if(key.startsWith(game+'|'))state.delete(key);
}
function previous(d,p){return d.day===p.today?d.previous:d.score;}
function counts(data,p){
  const scores=new Map(),before=new Map();
  const add=(map,k,n)=>{if(k!==null)map.set(k,(map.get(k)||0)+n);};
  let size=0;
  for(const r of data){
    const n=r.n??1;
    add(scores,r.score,n);
    add(before,previous(r,p),n);
    size+=n;
  }
  return {scores,before,size};
}
function aggregate(storage,game,season,p,now){
  let cache=distributions.get(storage);
  if(!cache){cache=new Map();distributions.set(storage,cache);}
  const key=[game,season,p.today].join('|');
  const cached=cache.get(key);
  if(cached&&cached.time<=now&&cached.time+life>now)return cached;
  const rows=storage.sql.exec(`SELECT score,day,previous,count(*) n
    FROM lounge_scores_v1 INDEXED BY lounge_position_v1
    WHERE game=? AND season=? AND published=1
    GROUP BY score,day,previous`,game,season).toArray();
  const table={...counts(rows,p),time:now};
  if(table.scores.size+table.before.size<=cap){
    if(cache.size>=maxEntries)cache.delete(cache.keys().next().value);
    cache.set(key,table);
  }
  return table;
}
const ahead=(value,group)=>{
  let n=0;
  for(const [score,count] of group)if(score>value)n+=count;
  return n;
};
function ranks(stats,exclude){
  const scores=new Map(stats.scores),before=new Map(stats.before);
  for(const [key,count] of exclude.scores)scores.set(key,scores.get(key)-count);
  for(const [key,count] of exclude.before)before.set(key,before.get(key)-count);
  const ordered=[...scores.keys()].filter(n=>scores.get(n)>0).sort((a,b)=>b-a);
  const positions=new Map(),above=new Map();
  let place=1,last=null;
  for(const score of ordered){
    positions.set(score,place);
    above.set(score,last);
    place+=scores.get(score);
    last=score;
  }
  return {size:stats.size-exclude.size,add(row){
    row.place=positions.get(row.score);
    row.above=above.get(row.score);
    return row;
  },yesterday:old=>old==null?null:1+ahead(old,before)};
}

// Do not let SQLite prefer the expiry index on state across all users.
// Keep the lo primary key and hi+state paths on their respective sides.
const relations=state=>`SELECT hi owner FROM friend_pairs_v1 WHERE lo=? AND +state='${state}'
  UNION ALL SELECT lo FROM friend_pairs_v1 WHERE hi=? AND state='${state}'`;
const fields='s.owner,s.score,s.high,s.high_friends,s.day,s.previous,e.changed';
function links(sql,owner,game,season,friends){
  // Always start from the requesting player's two pair indexes. A private
  // board never needs to read the scores of unrelated people.
  const list=friends?"SELECT ? owner UNION ALL "+relations('accepted'):relations('blocked');
  const visible=friends?"e.scope!='off'":"s.published=1";
  return sql.exec(`WITH peers AS (${list})
    SELECT ${fields} FROM peers t
    CROSS JOIN lounge_scores_v1 s ON s.owner=t.owner AND s.game=? AND s.season=?
    CROSS JOIN lounge_entries_v1 e ON e.owner=s.owner AND e.game=s.game
    WHERE ${visible} ORDER BY s.score DESC,s.owner`,
    ...(friends?[owner,owner,owner]:[owner,owner]),game,season).toArray();
}
function adjacent(sql,game,season,owner,mine,blocked){
  const params=blocked?[owner,owner]:[];
  const mask=blocked?` AND NOT EXISTS (SELECT 1 FROM friend_pairs_v1 b WHERE
    b.lo=min(?,s.owner) AND b.hi=max(?,s.owner) AND b.state='blocked')`:'';
  function seek(filter,order,n,...values){
    if(n<=0)return [];
    return sql.exec(`SELECT s.owner,s.score FROM lounge_scores_v1 s INDEXED BY lounge_position_v1
      WHERE s.game=? AND s.season=? AND s.published=1 ${mask} ${filter}
      ORDER BY ${order} LIMIT ?`,game,season,...params,...values,n).toArray();
  }
  const standard='s.score DESC,s.owner',back='s.score ASC,s.owner DESC';
  const first=seek('',standard,10);
  first.forEach((v,i)=>{v.line=i+1;});
  if(!mine||mine.line<=8)return first;
  const n=Math.min(2,Math.max(0,mine.line-11));
  const above=seek('AND s.score=? AND s.owner<?',back,n,mine.score,owner);
  above.push(...seek('AND s.score>?',back,n-above.length,mine.score));
  const below=seek('AND s.score=? AND s.owner>?',standard,2,mine.score,owner);
  below.push(...seek('AND s.score<?',standard,2-below.length,mine.score));
  const near=[...above.reverse(),mine,...below];
  return first.concat(near.map((row,i)=>({...row,line:mine.line-above.length+i})).filter(row=>row.line>10));
}

export function windowed(storage,owner,game,now,p,season,friends){
  const sql=storage.sql;
  const peers=links(sql,owner,game,season,friends);
  let mine,top,order;
  if(friends){
    order=ranks(counts(peers,p),counts([],p));
    mine=peers.find(s=>s.owner===owner);
    const position=peers.indexOf(mine);
    top=peers.map((row,i)=>({...row,line:i+1})).filter((_,i)=>i<10||position>=0&&Math.abs(i-position)<=2);
  }else{
    order=ranks(aggregate(storage,game,season,p,now),counts(peers,p));
    mine=sql.exec(`SELECT ${fields} FROM lounge_scores_v1 s JOIN lounge_entries_v1 e
      ON e.owner=s.owner AND e.game=s.game
      WHERE s.owner=? AND s.game=? AND s.season=? AND s.published=1`,owner,game,season).toArray()[0];
    if(mine){
      const equal=sql.exec(`SELECT count(*) n FROM lounge_scores_v1 INDEXED BY lounge_position_v1
        WHERE game=? AND season=? AND published=1 AND score=? AND owner<?`,
        game,season,mine.score,owner).toArray()[0].n;
      mine.line=order.add(mine).place+equal-peers.filter(r=>r.score===mine.score&&r.owner<owner).length;
    }
    top=adjacent(sql,game,season,owner,mine,peers.length>0);
  }
  const own=mine?{...order.add(mine),best:friends?mine.high_friends:mine.high,
    before:previous(mine,p),yesterday:order.yesterday(previous(mine,p)),total:order.size}:null;
  if(!top.length)return {mine:null,rows:[],size:0};
  const people=sql.exec(`SELECT p.player_id,p.name,p.avatar,p.frame,p.role,o.badge,o.outfit,
      f.state='accepted' accepted
    FROM player_profiles p LEFT JOIN lounge_options_v1 o ON o.owner=p.player_id
    LEFT JOIN friend_pairs_v1 f ON f.lo=min(?,p.player_id) AND f.hi=max(?,p.player_id)
    WHERE p.player_id IN (${top.map(()=>'?').join(',')})`,owner,owner,...top.map(r=>r.owner)).toArray();
  const names=new Map(people.map(r=>[r.player_id,r]));
  const rows=top.map(r=>({...order.add(r),...names.get(r.owner),mine:r.owner===owner}));
  return {mine:own,rows,size:order.size};
}
