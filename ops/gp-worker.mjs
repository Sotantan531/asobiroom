import { DurableObject } from 'cloudflare:workers';
import { advance, create, standings, record } from '../grand-prix/rules.mjs';
import { phrases, courseOK } from '../grand-prix/room-protocol.mjs';
import { validAttempt } from './gp-checks.mjs';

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

  async publish() {
    const r = this.room;
    r.updated = Date.now();
    await this.ctx.storage.put('room',r);
    const when = Math.min(r.updated+idle,r.turn?.until ?? Infinity);
    const alarm = await this.ctx.storage.getAlarm();
    if (!alarm || alarm > when) await this.ctx.storage.setAlarm(when);
    const list = r.members.map(({id,name,ready,watch}) => ({id,name,ready,watch,online:this.online(id)}));
    for (const ws of this.ctx.getWebSockets()) {
      const id = ws.deserializeAttachment()?.id;
      if (!list.some(p => p.id===id)) continue;
      const turn = r.turn && {
        key:r.turn.key, until:r.turn.until,
        seed:r.turn.player===id ? r.turn.seed : undefined
      };
      send(ws,{type:'state',code:r.code,you:id,host:r.host,limit:r.limit,team:r.team,
        members:list,course:r.course,game:r.game,turn});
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
      this.score(null,true);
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
        salt,pin:await digest(salt,m.pin),game:null,turn:null };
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
    const seed = info.id==='crystal-pop' || info.id==='new-year-jump'
      ? (r.game.seed + Math.imul(r.game.round,2654435761))>>>0 : integer();
    const now = Date.now();
    r.turn = {player:player.id,seed,key:crypto.randomUUID(),since:now,until:now+limit};
  }

  score(value, retired = false) {
    const r = this.room;
    r.game = record(r.game,standings(r.game).next.i,value,retired);
    this.next();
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
        r.game = create(group.map(row => row.name),r.team,r.course,integer());
        this.next();
        break;
      }
      case 'finish': {
        const t = r.turn;
        ensure(t && t.player===p.id && t.key===m.key && Date.now()<t.until,'この手番は終了しています。');
        ensure(await validAttempt(standings(r.game).id,t.seed,Date.now()-t.since,m.score,m.moves),
          '条件に合わない記録です。この手番をやり直してください。');
        this.score(m.score);
        break;
      }
      case 'advance':
        ensure(host && r.game && m.round===r.game.round);
        r.game = advance(r.game);
        this.next();
        break;
      case 'rematch':
        ensure(host && r.game && standings(r.game).decided && courseOK(m.course));
        r.game = null;
        r.course = m.course;
        for (const member of r.members) member.ready = false;
        break;
      case 'remove':
        ensure(host && !r.game && !this.online(m.id) && m.id!==r.host);
        r.members = r.members.filter(row=>row.id!==m.id);
        break;
      case 'leave':
        ensure(!r.game || p.watch || standings(r.game).decided,'対戦中は一時退出を使ってください。');
        if (r.game && !p.watch) {
          r.game = null;
          for (const member of r.members) member.ready = false;
        }
        r.members = r.members.filter(row=>row.id!==p.id);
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
      try {
        ensure(a?.code && typeof data==='string' && data.length<1600);
        if (Date.now()-a.at>10000) { a.at=Date.now(); a.count=0; }
        if (++a.count>24) return ws.close(1008,'rate');
        ws.serializeAttachment(a);
        await this.handle(ws,JSON.parse(data),a);
      } catch(e) {
        send(ws,{type:'error',message:e.message?.match(/^[ぁ-龯ァ-ヶ]/u) ? e.message : '操作できません。'});
        if (!a?.id) ws.close(1008,'refused');
      }
    });
  }

  webSocketClose(ws) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const r = this.room, id = ws.deserializeAttachment()?.id;
      if (!r || !id) return;
      ws.serializeAttachment({});
      if (r.host===id) {
        const next = r.members.find(row=>!row.watch && this.online(row.id));
        if (next) r.host = next.id;
      }
      await this.publish();
    });
  }
  webSocketError(ws) { return this.webSocketClose(ws); }
}
