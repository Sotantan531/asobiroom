// Adapt only the known private service in the same build that extends its
// profile limits. Do not add this endpoint to player-identity or public D1.
export const sourceHash='aeed83f6e5b4b9f69f26566c42834aa3f38d59c73ab750b451ad5fe3a4de5c67';
export const hooks=[
  ["import accounts from './social-dev-schema.sql';",`import accounts from './social-dev-schema.sql';
import lounge from './next/social/schema.sql';
import {handles,privateEndpoint} from './next/social/room.mjs';
import {observeCloset} from './next/social/privacy.mjs';
import {showPeople,cleanupSeats} from './next/social/links.mjs';`],
  ['      this.sql.exec(relationships);','      this.sql.exec(relationships);\n      this.sql.exec(lounge);'],
  ['    const next=Math.min(pending',`    const seat=this.sql.exec('SELECT expires FROM lounge_seats_v1 ORDER BY expires LIMIT 1').toArray()[0];
    const next=Math.min(seat?.expires??Infinity,pending`],
  ['    await cleanupFriends(this.db);','    await cleanupFriends(this.db);\n    cleanupSeats(this.sql);'],
  ["      if (resource==='player') {",`      if(handles(resource,data)){
        response=await privateEndpoint(this.db,this.ctx.storage,resource,data);
        if(response.ok&&data.action==='seats')await this.scheduleCleanup();
      } else if (resource==='player') {`],
  ['      const body=await response.json();',`      const body=await response.json();
      if(response.ok&&resource==='friends'&&body.people)showPeople(this.sql,data.playerId,body);
      if(response.ok&&resource==='player'&&data.playerId&&body.progress)
        observeCloset(this.ctx.storage,data.playerId,body.progress);`]
];
export const xpBadge=[
  ["import { visibleName } from './friends-worker.mjs';",`import { visibleName } from './friends-worker.mjs';
import {badge} from './next/social/privacy.mjs';`],
  ['SELECT s.owner,s.xp,s.',"SELECT s.owner,pair.state='accepted' accepted,s.xp,s."],
  ['p.name,p.avatar,p.frame,p.role,','p.name,p.avatar,p.frame,p.role,r.accepted,o.badge,o.outfit,'],
  ['JOIN player_profiles p ON p.player_id=r.owner',`JOIN player_profiles p ON p.player_id=r.owner
      LEFT JOIN lounge_options_v1 o ON o.owner=r.owner`],
  ['name:visibleName(r.name),','...badge(r,!!r.accepted||!!r.mine),name:visibleName(r.name),']
];
