import {badge,readOptions} from './privacy.mjs';
import {points,records} from './records.js';
const paired=`WITH pairs(ref,peer) AS (
  SELECT ref,hi FROM friend_pairs_v1 WHERE lo=? AND +state='accepted'
  UNION ALL SELECT ref,lo FROM friend_pairs_v1 WHERE hi=? AND state='accepted'
)`;

export function showPeople(sql,owner,data){
  if(!data.enabled||!data.people?.length)return data;
  const me=readOptions(sql,owner);
  const rows=sql.exec(paired+` SELECT p.ref,o.badge,o.outfit,o.compare,o.matches
    FROM pairs p JOIN lounge_options_v1 o ON o.owner=p.peer`,owner,owner).toArray();
  const people=new Map(rows.map(r=>[r.ref,r]));
  for(const item of data.people){
    const row=people.get(item.ref);
    if(!row||item.status!=='accepted')continue;
    Object.assign(item,badge(row,true));
    if(me.compare&&row.compare)item.comparable=true;
    if(me.matches&&row.matches)item.history=true;
  }
  return data;
}

const ref=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[a-f\d]{12}$/.test(v);
const fail=(code=400)=>Response.json({error:code===400?'input':'unavailable'},{status:code});
export function compare(sql,owner,profile,d){
  if(Object.keys(d).length!==4||!ref(d.ref))return fail();
  if(!readOptions(sql,owner).compare||profile.public===false)return fail(409);
  // Authorize by the current pair reference, never by name, profile ID or
  // a saved list in the browser. Re-check both sides on every request.
  const row=sql.exec(`SELECT s.profile_json FROM friend_pairs_v1 p
    JOIN lounge_options_v1 o ON o.owner=CASE WHEN p.lo=? THEN p.hi ELSE p.lo END
    JOIN player_sessions s ON s.player_id=o.owner
    WHERE p.ref=? AND ? IN (p.lo,p.hi) AND p.state='accepted' AND o.compare=1`,
    owner,d.ref,owner).toArray()[0];
  if(!row)return fail(409);
  const peer=JSON.parse(row.profile_json);
  if(peer.public===false)return fail(409);
  const pairs=[];
  for(const game of Object.keys(records)){
    const mine=points(profile.journey?.best,game),friend=points(peer.journey?.best,game);
    if(mine!=null||friend!=null)pairs.push({game,mine,friend});
  }
  return Response.json({version:1,pairs});
}

// Seat matching is opt-in by both players, requires an invitation between
// the same two people and expires. The party UUID is public only inside its
// own GP room. It cannot authorize a room action. No match logs on server.
export function seats(storage,owner,d,now){
  if(Object.keys(d).length!==6||!ref(d.party)||typeof d.code!=='string'||!/^\d{6}$/.test(d.code)||
     !Number.isSafeInteger(d.slot)||d.slot<1||d.slot>10000)return fail();
  const sql=storage.sql;
  if(!readOptions(sql,owner).matches)return fail(409);
  storage.transactionSync(()=>{
    sql.exec(paired+` INSERT INTO lounge_seats_v1(pair,actor,party,slot,expires)
      SELECT DISTINCT f.ref,?,?,?,? FROM pairs f
      CROSS JOIN friend_inbox_v1 m ON m.pair=f.ref
      JOIN lounge_options_v1 o ON o.owner=f.peer
      WHERE m.kind='room' AND m.game IS NULL AND m.room=? AND m.expires>? AND o.matches=1
      ON CONFLICT(pair,actor) DO UPDATE SET party=excluded.party,slot=excluded.slot,expires=excluded.expires
      WHERE party!=excluded.party OR slot!=excluded.slot OR expires<=?`,
      owner,owner,owner,d.party,d.slot,now+3*3600000,d.code,now,now);
  });
  const rows=sql.exec(paired+` SELECT p.ref,other.slot FROM pairs p
    JOIN lounge_options_v1 o ON o.owner=p.peer AND o.matches=1
    JOIN lounge_seats_v1 me ON me.pair=p.ref AND me.actor=? AND me.party=? AND me.slot=? AND me.expires>?
    JOIN lounge_seats_v1 other ON other.pair=p.ref AND other.actor=p.peer
      AND other.party=me.party AND other.slot!=me.slot AND other.expires>?`,owner,owner,owner,d.party,d.slot,now,now).toArray();
  // If claims conflict there is no safe association for this slot.
  const people=rows.filter(x=>rows.filter(y=>x.slot===y.slot).length===1);
  return Response.json({version:1,people});
}
export function cleanupSeats(sql,now=Date.now()){
  sql.exec(`DELETE FROM lounge_seats_v1 WHERE (pair,actor) IN
    (SELECT pair,actor FROM lounge_seats_v1 WHERE expires<=? ORDER BY expires LIMIT 100)`,now);
}
