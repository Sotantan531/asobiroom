// Only show equipped, earned artwork. Never transmit the unlock keys or
// timestamps, outfit choices for a preview, or any underlying profile data.
import {invalidate} from './distribution.mjs';
const keys={
  icon:{seed:'first',blaze:'bowling.score.200',gold:'otoshidama-gacha.found.100',
    lunar:'kanji-travelers.exact.1',engine:'treasure-rail.perfect.1',champ:'baseball-jackpot.champion.1'},
  frame:{marksman:'kyudo.perfect.4',spectrum:'all',ice:'winter',cloud:'sky-stack.perfect.1',clock:'croon.full.1',world:'world'},
  title:{welcome:'explorer',master:'darts.turn.180',captain:'asobi-island.postmarks.70',
    triad:'gymkhana.full.1',prix:'grand-prix.diversity.5'},
  color:{turquoise:'five',tangerine:'areas'},
  effect:{stars:'levelten',stellar:'dungeon-jackpot.spirits.1'},
  background:{cosmos:'leveltwenty',fog:'sector-09.clear.1',plum:'season',
    coast:'life-jackpot.harborscore.700',blackout:'sector-03.mother.1'}
};
export function clothes(j){
  const safe={};
  for(const [slot,menu] of Object.entries(keys)){
    const item=j?.outfit?.[slot];
    if(typeof item==='string'&&Object.hasOwn(menu,item)&&Object.hasOwn(j.earned||{},menu[item]))safe[slot]=item;
  }
  return safe;
}
export function badge(row,friend){
  if(!row?.outfit||row.badge!=='dev'&&!(friend&&row.badge==='friends'))return {};
  const outfit=JSON.parse(row.outfit);
  return Object.keys(outfit).length?{outfit}:{};
}
export function readOptions(sql,owner){
  const row=sql.exec('SELECT badge,compare,matches FROM lounge_options_v1 WHERE owner=?',owner).toArray()[0];
  return {badge:row?.badge||'off',compare:!!row?.compare,matches:!!row?.matches};
}
export function setOptions(storage,owner,profile,d){
  if(Object.keys(d).length!==6||!['off','friends','dev'].includes(d.badge)||
      typeof d.compare!=='boolean'||typeof d.matches!=='boolean')return Response.json({error:'input'},{status:400});
  if(profile.public===false&&(d.badge!=='off'||d.compare||d.matches))return Response.json({error:'private'},{status:403});
  storage.transactionSync(()=>{
    storage.sql.exec(`INSERT INTO lounge_options_v1(owner,badge,compare,matches,outfit) VALUES (?,?,?,?,?)
      ON CONFLICT(owner) DO UPDATE SET badge=excluded.badge,compare=excluded.compare,
        matches=excluded.matches,outfit=excluded.outfit
      WHERE badge!=excluded.badge OR compare!=excluded.compare OR matches!=excluded.matches OR outfit!=excluded.outfit`,
      owner,d.badge,+d.compare,+d.matches,JSON.stringify(d.badge==='off'?{}:clothes(profile.journey)));
    if(!d.matches)storage.sql.exec('DELETE FROM lounge_seats_v1 WHERE actor=?',owner);
  });
  return Response.json({version:1,options:readOptions(storage.sql,owner)});
}
// Evaluate the synced profile, rather than the incoming partial payload.
// Explicit privacy changes take precedence. Re-enabling never reopens a row.
export function observeCloset(storage,owner,profile){
  const sql=storage.sql;
  if(profile.public===false){
    storage.transactionSync(()=>{
      sql.exec("UPDATE lounge_entries_v1 SET scope='off' WHERE owner=? AND scope!='off'",owner);
      sql.exec("DELETE FROM lounge_options_v1 WHERE owner=?",owner);
      sql.exec('DELETE FROM lounge_seats_v1 WHERE actor=?',owner);
    });
    invalidate(storage);
    return;
  }
  const row=sql.exec("SELECT outfit FROM lounge_options_v1 WHERE owner=? AND badge!='off'",owner).toArray()[0];
  if(!row)return;
  const outfit=JSON.stringify(clothes(profile.journey));
  if(row.outfit!==outfit)sql.exec('UPDATE lounge_options_v1 SET outfit=? WHERE owner=?',outfit,owner);
}
