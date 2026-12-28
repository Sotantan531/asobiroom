// Authenticated service only. No new public endpoint or binding.
import {authenticateIdentity} from '../../player-identity.mjs';
import {gameBoard} from './board.mjs';
import {readOptions,setOptions} from './privacy.mjs';
import {compare,seats} from './links.mjs';

const actions={
  friends:new Set(['options','optionsSet','compare','seats']),
  leaderboard:new Set(['gameRead','gameSet'])
};
export function handles(resource,d){
  return Object.hasOwn(actions,resource)&&actions[resource].has(d.action);
}
export async function privateEndpoint(db,storage,resource,d){
  const sql=storage.sql;
  const fail=status=>Response.json({error:status===401?'session':'input'},{status});
  if(!handles(resource,d)||typeof d.playerId!=='string'||
     !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(d.playerId)||
     typeof d.sessionToken!=='string'||!/^[a-f0-9]{64}$/.test(d.sessionToken))return fail(400);
  // Social requests are not registration. The immediate synchronous
  // queries below the authentication await use the same verified session.
  const owner=d.playerId;
  if(!sql.exec('SELECT 1 FROM player_sessions WHERE player_id=?',owner).toArray().length)return fail(401);
  const identity=await authenticateIdentity({DB:db},owner,d.sessionToken);
  const current=sql.exec('SELECT profile_json FROM player_sessions WHERE player_id=? AND session_hash=?',
    owner,identity.sessionHash).toArray()[0];
  if(!current||identity.player_id!==owner)return fail(401);
  const profile=JSON.parse(current.profile_json);
  if(resource==='leaderboard')return gameBoard(storage,owner,profile,d);
  if(d.action==='options'&&Object.keys(d).length===3)
    return Response.json({version:1,options:readOptions(sql,owner),private:profile.public===false});
  if(d.action==='optionsSet')return setOptions(storage,owner,profile,d);
  if(d.action==='compare')return compare(sql,owner,profile,d);
  if(d.action==='seats')return seats(storage,owner,d,Date.now());
  return fail(400);
}
