import { DurableObject } from 'cloudflare:workers';
import { advance, create, standings, record } from '../grand-prix/rules.mjs';
import { phrases, courseOK } from '../grand-prix/room-protocol.mjs';
import { validAttempt } from './gp-checks.mjs';
import { releaseScore } from './gp-darts.mjs';
import { sport } from '../grand-prix/sport-shared.mjs';
import { complete, stroke, releases } from '../grand-prix/sport-referee.mjs';
import {
  seating, resetChoice, liveOffer, vote, ballots, nextGame, luck
} from '../grand-prix/room-actions.mjs';

// Internal service only. DEV must authenticate the request before forwarding
// the Upgrade, and preserve Origin. No public route or production binding.
const origin = 'https://asobiroom-dev.aza106302.workers.dev';
const idle = 15*60_000;
const limit = 4*60_000;
const integer = () => crypto.getRandomValues(new Uint32Array(1))[0];
const refuse = () => new Response('Not found',{status:404});
const send = (ws,data) => { try { ws.send(JSON.stringify(data)); } catch {} };
const ensure = (condition, message='現在は操作できません。') => {
  if (!condition) throw new Error(message);
};

async function digest(salt,pin) {
  ensure(typeof pin === 'string' && /^\d{4,8}$/.test(pin),'暗証番号は数字4〜8桁です。');
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+pin));
  return Array.from(new Uint8Array(bytes)).join('-');
}

export default {
  async fetch(req,env) {
    const url = new URL(req.url);
    const local = env.GP_LOCAL === '1' && ['localhost','127.0.0.1'].includes(url.hostname);
    const path = local ? url.pathname.replace(/^\/dev\/platform\/grand-prix/,'') : url.pathname;
    const match = /^\/rooms\/(new|\d{6})$/.exec(path);
    if (!match || req.method !== 'GET' || req.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
        (!local && (url.hostname !== 'gp-room.invalid' || url.protocol !== 'https:')) ||
        req.headers.get('Origin') !== (local ? url.origin : origin)) return refuse();
    const fresh = match[1] === 'new';
    const code = fresh ? String(100000 + integer()%900000) : match[1];
    const endpoint = new URL('https://gp.internal/'+code);
    if (fresh) endpoint.search = 'new=1';
    return env.GP_ROOMS.getByName(code).fetch(endpoint.href,{ headers:{Upgrade:'websocket'} });
  }
};

export class GrandPrixRoom extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    ctx.blockConcurrencyWhile(async () => {
      this.room = await ctx.storage.get('room');
    });
  }

  async fetch(req) {
    const url = new URL(req.url);
    const pair = new WebSocketPair();
    if (this.ctx.getWebSockets().length >= 12) return new Response('Busy',{status:429});
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({
      create:url.searchParams.has('new'),code:url.pathname.slice(1),at:Date.now(),count:0
    });
    if (!this.room && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now()+30000);
    return new Response(null,{status:101,webSocket:pair[0]});
  }

  snapshot(sockets) {
    const r=this.room, current=r.turn;
    const connected=new Set(sockets.filter(ws=>ws.readyState===1)
      .map(ws=>ws.deserializeAttachment()?.id));
    const members=r.members.map(({id,name,ready,watch})=>({id,name,ready,watch,online:connected.has(id)}));
    const track=current&&standings(r.game).id;
    const turn=current&&{
      key:current.key,until:current.until,
      layout:sport(track)?current.seed:undefined,
      accepted:sport(track)?releases(current):undefined
    };
    return {type:'state',code:r.code,host:r.host,limit:r.limit,team:r.team,
      members,course:r.course,game:r.game,turn,luck:luck(r),server:Date.now(),
      offer:liveOffer(r),votes:ballots(r),last:r.recent?.visible??r.recent?.clip};
  }

  report(ws,publicView) {
    const r=this.room, id=ws.deserializeAttachment()?.id;
    if(!r?.members.some(p=>p.id===id))return;
    const view=publicView??this.snapshot(this.ctx.getWebSockets());
    const turn=view.turn&&{...view.turn,seed:r.turn.player===id?r.turn.seed:undefined};
    send(ws,{...view,you:id,turn,vote:r.votes?.[id]});
  }

  async publish() {
    const r = this.room;
    r.updated = Date.now();
    await this.ctx.storage.put('room',r);
    const when = Math.min(r.updated+idle,r.turn?.until ?? Infinity);
    const alarm = await this.ctx.storage.getAlarm();
    if (!alarm || alarm > when) await this.ctx.storage.setAlarm(when);
    const sockets=this.ctx.getWebSockets();
    const view=this.snapshot(sockets);
    for(const ws of sockets)this.report(ws,view);
  }

  relay(p,payload) {
    const {turn,game}=this.room;
    const event={type:'action',key:turn.key,id:standings(game).id,seat:p.name,...payload};
    for(const ws of this.ctx.getWebSockets()){
      const id=ws.deserializeAttachment()?.id;
      if(id&&id!==p.id)send(ws,event);
    }
  }

  async end() {
    for (const ws of this.ctx.getWebSockets()) {
      send(ws,{type:'closed'});
      try { ws.close(1000,'closed'); } catch {}
    }
    this.room = null;
    await this.ctx.storage.delete('room');
    await this.ctx.storage.deleteAlarm();
  }

  async alarm() {
    const r = this.room;
    if (!r || r.updated+idle<=Date.now()) return this.end();
    if (r.turn && r.turn.until<=Date.now()) {
      // A lost final-response click cannot discard a completed, fully
      // verified sporting turn. No command is accepted beyond its deadline.
      const id=standings(r.game).id;
      const total=sport(id)?releases(r.turn).reduce((s,v)=>s+v.points,0):null;
      if(total!==null&&complete(id,r.turn,total))this.score(total);
      else this.score(null,true);
      return this.publish();
    }
    await this.ctx.storage.setAlarm(Math.min(r.updated+idle,r.turn?.until ?? Infinity));
  }

  async join(ws,m,a) {
    const now = Date.now();
    let r = this.room, p;
    if (a.create) {
      ensure(!r && m.type==='create','番号が使用中です。もう一度作成してください。');
      ensure([2,3,4].includes(m.limit) && (!m.team || m.limit===4) && courseOK(m.course));
      const salt = crypto.randomUUID();
      r = { code:a.code,limit:m.limit,team:!!m.team,course:m.course,members:[],
        salt,pin:await digest(salt,m.pin),game:null,turn:null,luck:m.luck===true };
      this.room = r;
    } else {
      ensure(r && r.updated+idle>now,'ルームが見つかりません。');
      if (m.type==='resume') {
        p = r.members.find(row => row.token===m.token);
        ensure(p && typeof m.token==='string','復帰情報が無効です。');
      } else {
        ensure(m.type==='join');
        ensure(!r.locked || r.locked<=now,'少し待ってからお試しください。');
        if (await digest(r.salt,m.pin)!==r.pin) {
          r.failures = (r.failures||0)+1;
          if (r.failures>=6) {
            r.locked = now+60_000;
            r.failures = 0;
          }
          await this.ctx.storage.put('room',r);
          throw Error('暗証番号が違います。');
        }
      }
    }
    if (!p) {
      const watch = !a.create && !!m.watch;
      const group = r.members.filter(x => x.watch===watch);
      ensure(watch ? group.length<4 : !r.game && group.length<r.limit,'満員または対戦中です。');
      const names = [1,2,3,4].map(i => (watch?'観戦':'P')+i);
      p = {id:crypto.randomUUID(),token:crypto.randomUUID(),ready:false,watch,
        name:names.find(n => group.every(x => x.name!==n))};
      r.members.push(p);
      r.host ??= p.id;
    }
    // Binding the socket identity is separate from the public seat number.
    for (const other of this.ctx.getWebSockets()) {
      if (other===ws || other.deserializeAttachment()?.id!==p.id) continue;
      other.serializeAttachment({});
      other.close(4001,'replaced');
    }
    if (!p.watch && !this.online(r.host)) r.host = p.id;
    ws.serializeAttachment({...a,id:p.id});
    send(ws,{type:'session',code:r.code,token:p.token});
    await this.publish();
  }

  online(id) {
    return this.ctx.getWebSockets().some(ws => ws.readyState===1 && ws.deserializeAttachment()?.id===id);
  }

  next() {
    const r = this.room;
    const info = standings(r.game);
    r.turn = null;
    if (!info.next) return;
    const player = r.members.find(m=>m.name===info.next.name);
    const shared=(r.game.seed+Math.imul(r.game.round,2654435761))>>>0;
    // The same hidden clock for every jumper. In-flight rooms created by
    // v1 keep their original clock until that round has been completed.
    if(info.id==='new-year-jump'&&!info.results.length)r.jumpSeed=integer();
    const seed=sport(info.id)||info.id==='crystal-pop'?shared:
      info.id==='new-year-jump'?r.jumpSeed??shared:integer();
    const now = Date.now();
    r.turn = {player:player.id,seed,key:crypto.randomUUID(),since:now,until:now+limit};
  }

  score(value, retired = false, message={}) {
    const r = this.room, t=r.turn;
    const {id,next}=standings(r.game);
    const clip={id,key:t.key,seat:next.name,score:value,round:r.game.round+1};
    if(value!==null){
      if(id==='new-year-jump')clip.stage=t.seed%10;
      else if(id!=='gunman')clip.seed=t.seed;
      if(sport(id))clip.accepted=releases(t);
      else if(id==='darts'||id==='crystal-pop')clip.moves=message.moves;
      else if(id==='new-year-jump'&&[1,-1].includes(message.side))clip.side=message.side;
    }
    const past=r.recent?.visible??r.recent?.clip;
    // Passing a turn must never publish a partial command history or
    // replace the spectator's last verified replay with an empty one.
    const visible=value===null&&Number.isInteger(past?.score)?past:undefined;
    r.recent={player:t.player,retired,clip,visible};
    r.game = record(r.game,next.i,value,retired);
    this.next();
  }

  active(p,key) {
    const t=this.room.turn;
    ensure(t&&t.player===p.id&&t.key===key&&Date.now()<t.until,'この手番は終了しています。');
    return t;
  }

  // Old races keep their end-of-turn verifier. Their optional live cues
  // are advisory, not authoritative. Only discrete public actions cross
  // the socket. No frame sampling, asset uploads or spectator polling.
  feed(p,m) {
    const turn=this.active(p,m.key),id=standings(this.room.game).id;
    const tag=m.tag;
    if(tag==='start'){
      this.relay(p,{tag,layout:(sport(id)||id==='crystal-pop')?turn.seed:undefined});
      return;
    }
    if(id==='gunman'&&tag==='go'||id==='new-year-jump'&&tag==='jump'){
      this.relay(p,{tag});return;
    }
    const {move,index}=m;
    if(id==='darts'&&tag==='dart'&&[0,1,2].includes(index)&&releaseScore(move)!==null){
      this.relay(p,{tag,move,index});return;
    }
    if(id==='crystal-pop'&&tag==='swap'&&[0,1,2,3,4].includes(index)&&
        Array.isArray(move)&&move.length===2&&move.every(n=>Number.isInteger(n)&&n>=0&&n<49)){
      this.relay(p,{tag,move,index,layout:turn.seed});return;
    }
    throw Error('Invalid live action');
  }

  async throwOnce(ws,p,m) {
    const r=this.room, turn=this.active(p,m.key), id=standings(r.game).id;
    const {stroke:entry,changed}=stroke(id,turn,m.index,m.move,Date.now()-turn.since);
    if(changed){
      // At most four writes per player in a sporting event. An hibernation
      // or a lost acknowledgement never triggers another physics run.
      r.updated=Date.now();
      await this.ctx.storage.put('room',r);
      this.relay(p,{tag:'stroke',layout:turn.seed,index:m.index,move:entry.move,points:entry.points});
    }
    send(ws,{type:'receipt',key:turn.key,index:m.index,points:entry.points});
  }

  async handle(ws,m,a) {
    if (!a.id) return this.join(ws,m,a);
    const r = this.room;
    const p = r?.members.find(row => row.id===a.id);
    ensure(p);
    const host = r.host===p.id;
    switch (m.type) {
      case 'signal': {
        ensure(Number.isInteger(m.index) && phrases[m.index] && Date.now()-(a.sent||0)>=1600);
        ws.serializeAttachment({...a,sent:Date.now()});
        for (const peer of this.ctx.getWebSockets()) if (peer.deserializeAttachment()?.id)
          send(peer,{type:'signal',from:p.name,index:m.index});
        return;
      }
      case 'feed':
        return this.feed(p,m);
      case 'stroke':
        return this.throwOnce(ws,p,m);
      case 'role':
      case 'offer':
      case 'answer':
        seating(r,p,m,id=>this.online(id));
        break;
      case 'vote':
        ensure(Date.now()-(a.voted||0)>=900,'投票の変更は少しお待ちください。');
        if(!vote(r,p,m))return;
        ws.serializeAttachment({...a,voted:Date.now()});
        break;
      case 'disband':
        ensure(host);
        return this.end();
      case 'transfer':
        ensure(host && r.members.some(member => !member.watch && member.id===m.id && this.online(m.id)));
        r.host = m.id;
        break;
      case 'ready':
        ensure(!p.watch && !r.game && typeof m.ready==='boolean');
        if (p.ready===m.ready) return;
        p.ready = !!m.ready;
        break;
      case 'start': {
        const group = r.members.filter(row => !row.watch).sort((a,b) => a.name.localeCompare(b.name));
        ensure(host && !r.game && group.length===r.limit &&
          group.every(row => row.ready && this.online(row.id)),'全員の準備をお待ちください。');
        resetChoice(r);
        r.recent=null;
        r.game = create(group.map(row => row.name),r.team,r.course,integer());
        r.game.tournament=crypto.randomUUID();
        this.next();
        break;
      }
      case 'finish': {
        if(r.recent&&r.recent.player===p.id&&r.recent.clip.key===m.key){
          ensure(m.score===r.recent.clip.score&&(m.withdraw===true)===!!r.recent.retired,
            'この手番は別の結果で確定しています。');
          return this.report(ws);
        }
        const t=this.active(p,m.key), id=standings(r.game).id;
        const checked=sport(id)&&m.score!==null
          ?complete(id,t,m.score)
          :await validAttempt(id,t.seed,Date.now()-t.since,m.score,m.moves);
        ensure(checked,'条件に合わない記録です。手番の同期をお試しください。');
        ensure(m.withdraw===undefined||m.withdraw===true&&m.score===null);
        this.score(m.score,m.withdraw===true,m);
        break;
      }
      case 'advance': {
        ensure(host);
        const next=advance(nextGame(r,m));
        r.game=next;
        r.course=next.course;
        resetChoice(r);
        this.next();
        break;
      }
      case 'rematch':
        ensure(host&&r.game&&standings(r.game).decided&&courseOK(m.course)&&
          (m.match===undefined||m.match===r.game.seed));
        ensure(m.team===undefined||typeof m.team==='boolean'&&(!m.team||r.limit===4));
        r.team=m.team??r.team;
        r.game=null;
        r.recent=null;
        r.luck=m.luck===true;
        r.course=m.course;
        resetChoice(r);
        for(const member of r.members)member.ready=false;
        break;
      case 'remove':
        ensure(host && !r.game && !this.online(m.id) && m.id!==r.host);
        r.members = r.members.filter(row=>row.id!==m.id);
        if(r.offer?.from===m.id||r.offer?.to===m.id)r.offer=null;
        break;
      case 'leave':
        ensure(!r.game || p.watch || standings(r.game).decided,'対戦中は一時退出を使ってください。');
        if (r.game && !p.watch) {
          r.game = null;
          r.recent=null;
          resetChoice(r);
          for (const member of r.members) member.ready = false;
        }
        r.members = r.members.filter(row=>row.id!==p.id);
        if(r.offer?.from===p.id||r.offer?.to===p.id)r.offer=null;
        ws.serializeAttachment({});
        ws.close(1000,'left');
        if (host) r.host = r.members.find(row=>!row.watch && this.online(row.id))?.id;
        if (!r.host) return this.end();
        break;
      default: throw Error('操作を確認してください。');
    }
    await this.publish();
  }

  webSocketMessage(ws,data) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const a = ws.deserializeAttachment();
      let command;
      try {
        ensure(a?.code && typeof data==='string' && data.length<1600);
        if (Date.now()-a.at>10000) { a.at=Date.now(); a.count=0; }
        if (++a.count>24) return ws.close(1008,'rate');
        ws.serializeAttachment(a);
        command=JSON.parse(data);
        await this.handle(ws,command,a);
      } catch(e) {
        const result=command?.type==='stroke'||command?.type==='finish';
        send(ws,{type:'error',message:e.message?.match(/^[ぁ-龯ァ-ヶ]/u) ? e.message : '操作できません。',
          reply:result?command.type:undefined,key:result&&typeof command.key==='string'?command.key.slice(0,36):undefined});
        if(result&&a?.id)this.report(ws);
        if (!a?.id) ws.close(1008,'refused');
      }
    });
  }

  webSocketClose(ws) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const r = this.room, id = ws.deserializeAttachment()?.id;
      if (!r || !id) return;
      ws.serializeAttachment({});
      if(r.offer?.from===id||r.offer?.to===id)r.offer=null;
      if (r.host===id) {
        const next = r.members.find(row=>!row.watch && this.online(row.id));
        if (next) r.host = next.id;
      }
      await this.publish();
    });
  }
  webSocketError(ws) { return this.webSocketClose(ws); }
}
