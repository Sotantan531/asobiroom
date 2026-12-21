import {DurableObject} from 'cloudflare:workers';
import {BilliardsPhysics,TABLE} from '../billiards/physics.js';
import {MatchRules} from '../billiards/rules.js';
const origins=['https://asobiroom.net','https://www.asobiroom.net','https://asobiroom-dev.aza106302.workers.dev'];
const json=(data,status=200)=>Response.json(data,{status});
const clone=v=>JSON.parse(JSON.stringify(v));
const validOptions=(g,o={})=>g==='gravity-crash'?{stage:o?.stage==='deck'?'deck':'normal'}:g==='reversi'?{}:g==='billiards'?{mode:o.mode==='8'?'8':'9'}:{mode:['301','501','701','cr','cu'].includes(o.mode)?o.mode:'501',out:['open','double','master'].includes(o.out)?o.out:'open',bull:o.bull==='split'?'split':'fat'};
const key=(g,o)=>g+':'+JSON.stringify(o);
function reversiFlips(b,i,s){if(!Number.isInteger(i)||i<0||i>=64||b[i]!==0)return[];const a=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;let r=(i>>3)+dr,c=i%8+dc,line=[];while(r>=0&&r<8&&c>=0&&c<8&&b[r*8+c]===-s){line.push(r*8+c);r+=dr;c+=dc}if(line.length&&r>=0&&r<8&&c>=0&&c<8&&b[r*8+c]===s)a.push(...line)}return a}
function reversiLegal(b,s){return b.some((_,i)=>reversiFlips(b,i,s).length>0)}
function reversiStart(r){r.board=Array(64).fill(0);r.board[27]=-1;r.board[28]=1;r.board[35]=1;r.board[36]=-1;r.turn=0;r.last=null;r.message='黒の番';r.winner=null}
function reversiMove(r,m){const i=m?.i,s=r.turn===0?1:-1,f=reversiFlips(r.board,i,s);if(!f.length)throw Error('そのマスには置けません');r.board[i]=s;for(const j of f)r.board[j]=s;r.last={i,side:s,flips:f};if(reversiLegal(r.board,-s)){r.turn=1-r.turn;r.message=''}else if(reversiLegal(r.board,s)){r.message='相手はパス'}else{const n=r.board.reduce((a,x)=>a+x,0);r.phase='ended';r.winner=n===0?-1:n>0?0:1;r.message='対局終了'}}

export default {async fetch(req,env){
 const origin=req.headers.get('Origin');
 if(origin&&!origins.includes(origin))return json({error:'アクセスできません'},403);
 const headers={'Access-Control-Allow-Origin':origin||origins[0],'Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Vary':'Origin'};
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method==='GET')return new Response('asobiroom multiplayer v1',{headers});
 if(req.method!=='POST')return json({error:'Method'},405);
 try{
  if(Number(req.headers.get('Content-Length'))>20000)return json({error:'Too large'},413);
  const text=await req.text();if(text.length>20000)throw Error('リクエストが大きすぎます');
  const b=JSON.parse(text),path=new URL(req.url).pathname;
  let result;
  if(path==='/match'){
   if(!['darts','billiards','reversi','gravity-crash'].includes(b.game))throw Error('ゲームが不正です');
   b.options=validOptions(b.game,b.options);
   result=await env.MATCHMAKER.getByName(key(b.game,b.options)).match(b);
  }else if(path==='/room'){
   if(!/^[A-Z0-9]{8}$/.test(b.code||''))throw Error('8文字の部屋コードを入力してください');
   result=await env.ROOMS.getByName(b.code).action(b,req.headers.get('Authorization')?.replace(/^Bearer /,''));
  }else throw Error('Not found');
  return new Response(JSON.stringify(result),{headers});
 }catch(e){return new Response(JSON.stringify({error:e.message||'接続に失敗しました'}),{status:400,headers});}
}};
export class Matchmaker extends DurableObject{
 async match(b){const previous=this.lock||Promise.resolve();let release;this.lock=new Promise(r=>release=r);await previous;try{return await this.doMatch(b);}finally{release();}}
 async doMatch(b){
  const token=typeof b.token==='string'&&/^[a-f0-9-]{36}$/.test(b.token)?b.token:crypto.randomUUID();
  const name=String(b.name||'プレイヤー').slice(0,20);
  if(b.kind==='random'){
   const q=await this.ctx.storage.get('queue');
   if(q&&q.until>Date.now()){
    const room=this.env.ROOMS.getByName(q.code);
    const joined=await room.action({type:'join',game:b.game,name,options:b.options},token);
    if(!joined.error){if(joined.seat===1)await this.ctx.storage.delete('queue');return {...joined,token};}
   }
  }
  const code=crypto.randomUUID().replace(/-/g,'').slice(0,8).toUpperCase();
  await this.env.ROOMS.getByName(code).create({code,game:b.game,options:b.options,token,name});
  if(b.kind==='random')await this.ctx.storage.put('queue',{code,until:Date.now()+120000});
  return {code,token,seat:0};
 }
}
export class GameRoom extends DurableObject{
 async create(b){await this.ctx.storage.put('room',{code:b.code,game:b.game,options:b.options,players:[{token:b.token,name:b.name,seen:Date.now()}],phase:'waiting',seq:0,created:Date.now()});await this.ctx.storage.setAlarm(Date.now()+180000);}
 async action(b,token){const previous=this.lock||Promise.resolve();let release;this.lock=new Promise(r=>release=r);await previous;try{return await this.doAction(b,token);}finally{release();}}
 async doAction(b,token){
  const r=await this.ctx.storage.get('room');if(!r)return {error:'部屋が見つかりません'};
  if((r.game==='reversi'||r.game==='gravity-crash')&&(typeof token!=='string'||!/^[a-f0-9-]{36}$/.test(token)))throw Error('参加情報が無効です');
  let seat=r.players.findIndex(p=>p.token===token);
  if(b.type==='join'){
   if(r.game!==b.game)return {error:'別のゲームの部屋です'};
   if(seat<0){if(r.players.length>=2||r.phase!=='waiting'||Date.now()-r.created>180000||((r.game==='reversi'||r.game==='gravity-crash')&&Date.now()-r.players[0].seen>45000))return {error:'満員、または終了した部屋です'};seat=1;r.players.push({token,name:String(b.name||'プレイヤー').slice(0,20),seen:Date.now()});this.start(r);}
  }
  if(seat<0)throw Error('参加情報が無効です');
  r.players[seat].seen=Date.now();
  if(r.phase==='playing'&&r.players.some(p=>Date.now()-p.seen>45000)){r.phase='ended';r.message='相手との接続が切れました。';delete r.pending;r.winner=seat;r.seq++;}
  if(r.pending&&Date.now()>=r.pending.readyAt){Object.assign(r,r.pending.final);delete r.pending;r.seq++;}
  if(b.type==='leave'&&r.phase!=='ended'){r.phase='ended';r.message='相手が対戦を退出しました。';delete r.pending;r.winner=1-seat;r.seq++;}
  if(r.game==='gravity-crash'){
   const state=processGravity(r,b,seat);
   await this.ctx.storage.put('room',r);await this.ctx.storage.setAlarm(Date.now()+600000);
   return state;
  }
  if(b.type==='move'){
   if(r.phase!=='playing'||r.pending||r.turn!==seat)throw Error('今はあなたの手番ではありません');
   if(b.seq!==r.seq)throw Error('状態を更新しています。もう一度お試しください');
   if(r.game==='reversi')reversiMove(r,b.move);else if(r.game==='billiards')this.poolMove(r,b.move);else this.dartMove(r,b.move);
   r.seq++;
  }
  await this.ctx.storage.put('room',r);await this.ctx.storage.setAlarm(Date.now()+600000);
  return {code:r.code,seat,game:r.game,options:r.options,players:r.players.map(p=>p.name),phase:r.phase,seq:r.seq,turn:r.turn,balls:r.balls,rules:r.rules,darts:r.darts,pending:r.pending?{id:r.seq,move:r.pending.move,balls:r.pending.balls,readyAt:r.pending.readyAt}:null,winner:r.winner,message:r.message,last:r.last,board:r.board};
 }
 start(r){
  r.phase='playing';r.turn=crypto.getRandomValues(new Uint8Array(1))[0]%2;r.seq++;
  if(r.game==='gravity-crash'){startGravity(r);return;}
  if(r.game==='reversi'){reversiStart(r);}
  else if(r.game==='billiards'){r.balls=new BilliardsPhysics(r.options.mode).balls;r.rules=clone(new MatchRules(r.options.mode,r.turn));}
  else r.darts={scores:[0,0].map(()=>isNaN(+r.options.mode)?0:+r.options.mode),marks:[{},{}],hits:[],round:1,count:0,first:r.turn,start:isNaN(+r.options.mode)?0:+r.options.mode};
 }
 poolMove(r,m){
  if(!m||![m.angle,m.power,m.spinX,m.spinY].every(Number.isFinite)||m.power<.09||m.power>1||Math.abs(m.angle)>Math.PI||Math.abs(m.spinX)>1||Math.abs(m.spinY)>1)throw Error('ショットが不正です');
  const p=new BilliardsPhysics(r.options.mode),rules=Object.assign(new MatchRules(r.options.mode),r.rules);p.balls=clone(r.balls);
  if(rules.ballInHand){if(!Number.isFinite(m.x)||!Number.isFinite(m.z)||(rules.ballInHand==='kitchen'&&m.z<TABLE.headString)||!p.placeCue(m.x,m.z))throw Error('手球の位置が不正です');}
  const call=m.call;
  if(r.options.mode==='8'&&!rules.breaking&&(!call||!rules.targets(p.balls).includes(call.ball)||!Number.isInteger(call.pocket)||call.pocket<0||call.pocket>5))throw Error('球とポケットを指定してください');
  const before=p.active.filter(b=>b.id!==0).map(b=>b.id),initial=clone(p.balls);
  p.shoot(m.angle,m.power,m.spinX,m.spinY);
  for(let i=0;i<4200&&p.inShot;i++)p.update(1/180);
  const result=rules.finishShot(p.log,before,call);result.spot.forEach(id=>p.spotBall(id));
  if(result.ballInHand){p.cue.pocketed=false;p.placeClosest(0,result.ballInHand==='kitchen'?1.63:1.35,result.ballInHand==='kitchen');}
  const final={balls:p.balls,rules:clone(rules),turn:rules.turn,message:result.reason,winner:rules.winner,phase:rules.winner===null?'playing':'ended'};
  r.pending={move:m,balls:initial,readyAt:Date.now()+Math.ceil(p.log.duration*1000)+500,final};
 }
 dartMove(r,m){
  if(!m||![m.x,m.y].every(Number.isFinite)||Math.abs(m.x)>5000||Math.abs(m.y)>5000)throw Error('投球が不正です');
  const s=r.darts,p=r.turn,o=r.options,rad=Math.hypot(m.x,m.y),scale=170/196.85;
  const nums=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  let n=rad>170?0:rad<44.5*scale/2?25:nums[(Math.floor(Math.atan2(m.x,-m.y)/(Math.PI/10)+.5)+20)%20];
  let mult=!n?0:n===25?(rad<15.9*scale/2?2:1):rad>170-19.1*scale?2:rad>=104.7*scale&&rad<123.8*scale?3:1;
  const v=n===25?(mult===2||o.bull==='fat'?50:25):n*mult;
  let bust=false,win=false;
  if(!isNaN(+o.mode)){
   s.scores[p]-=v;const finish=o.out==='open'||mult===2||(o.out==='master'&&(mult===3||n===25));
   bust=s.scores[p]<0||(s.scores[p]===0&&!finish)||(s.scores[p]===1&&o.out!=='open');
   if(bust)s.scores[p]=s.start;else win=s.scores[p]===0;
  }else if(o.mode==='cr'){
   if(n>=15&&n<=20||n===25){const old=s.marks[p][n]||0;s.marks[p][n]=Math.min(3,old+mult);if((s.marks[1-p][n]||0)<3)s.scores[p]+=Math.max(0,old+mult-3)*n;win=[15,16,17,18,19,20,25].every(n=>s.marks[p][n]===3)&&s.scores[p]>=s.scores[1-p];}
  }else s.scores[p]+=v;
  (s.hits||=[]).push({x:m.x,y:m.y});s.count++;r.last={x:m.x,y:m.y,n,m:mult,v,bust,player:p,id:r.seq+1};
  if(win){r.phase='ended';r.winner=p;r.message='ナイスフィニッシュ！';return;}
  if(bust||s.count>=3){const complete=p!==s.first;const cap=o.mode==='cr'?20:o.mode==='cu'?8:15;
   if(complete&&s.round>=cap){const d=s.scores[0]-s.scores[1];r.winner=d===0?-1:(!isNaN(+o.mode)?d<0:d>0)?0:1;r.phase='ended';r.message='規定ラウンド終了';return;}
   if(complete)s.round++;r.turn=1-p;s.count=0;s.hits=[];s.start=s.scores[r.turn];
  }
 }
 async alarm(){await this.ctx.storage.deleteAll();}
}

// Gravity Crash uses the host's Cannon simulation, not the billiards replay
// protocol. Keep the action ledger distinct from r.pending (timed replays).
const normalPose = [0, 1, 2, 3, 4, 5, 6, 7, 6, 4, 4, 0, 6, 5, 4, 0, 6, 5, 4, 0];
const gravityPhases = new Set(['turn', 'sink', 'settle', 'safe', 'change', 'crash', 'ended']);
function startGravity(r) {
  r.turn = 0;
  r.gravity = { serial: 0, ack: 0, round: 0, pending: null, allowed: null };
}
function checkGravity(ok) {
  if (!ok) throw Error('物理ステージの状態が一致しません');
}
function gravityBody(b) {
  if (!Array.isArray(b) || b.length !== 9 || !b.every(Number.isFinite)) return false;
  const length = Math.hypot(b[3], b[4], b[5], b[6]);
  return (
    b.slice(0, 3).every((v) => Math.abs(v) < 1e4) &&
    Math.abs(length - 1) < 0.01 &&
    [0, 1].includes(b[7]) &&
    [0, 1].includes(b[8])
  );
}
function gravityUp(b) {
  const [x, y, z, w] = b.slice(3, 7);
  return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
}
function gravityFallen(g, s) {
  if (!s.posts.some((p) => p[0] === 0)) return true;
  // A sample at the exact impact is optional: two polls can span a rebound.
  const samples = [g.slots.map((i) => s.bodies[i])];
  if (Array.isArray(s.impact) && s.impact.length === g.slots.length && s.impact.every(gravityBody))
    samples.push(s.impact);
  return samples.some((frames) =>
    frames.some((b, i) => {
      const first = g.origin[i],
        up = gravityUp(b);
      if (g.slots[i] === 0) return first[1] - b[1] > 0.7 || up[1] < 0.66;
      const ref = gravityUp(first),
        dot = up.reduce((sum, v, k) => sum + v * ref[k], 0);
      return dot < Math.cos(0.73) || first[1] - b[1] > (g.slots.includes(16) ? 0.65 : 1);
    }),
  );
}
function gravitySnapshot(r, input, now) {
  const g = r.gravity,
    prev = g.snapshot;
  const s = input.snapshot,
    deck = r.options.stage === 'deck';
  checkGravity(
    s &&
      Number.isInteger(s.variant) &&
      s.variant >= 0 &&
      s.variant < 20 &&
      (deck ? [8, 9].includes(s.n) : s.n === normalPose[s.variant]) &&
      Number.isInteger(s.seed) &&
      s.seed >= 0 &&
      s.seed <= 0xffffffff,
  );
  const pair = !deck && [8, 9].includes(s.variant);
  checkGravity(
    Array.isArray(s.bodies) && s.bodies.length === (deck ? 40 : pair ? 30 : 16) && s.bodies.every(gravityBody),
  );
  checkGravity(
    Array.isArray(s.posts) &&
      s.posts.length === 64 &&
      s.posts.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          [0, 1, 2].includes(p[0]) &&
          Number.isFinite(p[1]) &&
          p[1] >= -0.1 &&
          p[1] <= 1.006 &&
          (p[0] !== 0 || Math.abs(p[1] - 1.005) < 0.001),
      ),
  );
  checkGravity(
    gravityPhases.has(s.phase) &&
      [0, 1].includes(s.side) &&
      Number.isInteger(s.used) &&
      s.used >= 0 &&
      s.used <= 3 &&
      Number.isFinite(s.time) &&
      s.time >= 0 &&
      s.time <= 60,
  );
  if (!prev) {
    const count = s.posts.filter((p) => !p[0]).length;
    checkGravity(
      input.ack === 0 &&
        s.phase === 'turn' &&
        s.side === 0 &&
        s.used === 0 &&
        s.winner === -1 &&
        !s.posts.some((p) => p[0] === 1) &&
        (deck ? count === 24 : count > 0),
    );
    g.slots = deck ? [0, 26] : pair ? [1, 16] : [1];
    g.origin = g.slots.map((i) => s.bodies[i]);
    g.deadline = now + s.time * 1000;
  } else {
    checkGravity(s.n === prev.n && s.seed === prev.seed && s.variant === prev.variant);
    checkGravity(prev.phase !== 'crash' || ['crash', 'ended'].includes(s.phase));
    const changed = [];
    s.posts.forEach(([state, y], i) => {
      const [old, top] = prev.posts[i];
      checkGravity(state >= old && y <= top + 0.01);
      if (!old && state) changed.push(i);
    });
    const passed = s.side !== r.turn;
    // If a poll spanned the change phase, the next turn already shows 60s.
    const timeout = (now >= g.deadline - 1150 && s.time === 0) || (passed && now >= g.deadline);
    if (input.ack !== g.ack) {
      const action = g.pending;
      checkGravity(action && input.ack === action.id && action.seat === r.turn);
      g.pending = null;
      g.ack = action.id;
      if (action.kind === 'down' && (!timeout || (changed[0] === action.i && !s.auto))) g.allowed = action.i;
      else g.change = true;
    }
    if (timeout) {
      g.change = true;
      // The clock may have elapsed while a poll was in flight. Retire
      // an unacknowledged click so it cannot be applied on a later turn.
      if (g.pending) g.pending = null;
    }
    const used = prev.used + changed.length;
    checkGravity(used <= 3 && (passed ? s.used === 0 : s.used === used));
    if (changed.length) {
      g.downAt = now;
      const auto = g.change && g.allowed === null && (!prev.used || g.automatic);
      checkGravity(auto || (changed.length === 1 && g.allowed === changed[0]));
      if (auto) g.automatic = true;
      g.allowed = null;
    }
    if (s.phase === 'turn' && !passed) checkGravity(used < 3 && !g.change);
    if (s.phase === 'change' || passed) {
      checkGravity(used > 0 && (used === 3 || g.change) && (!g.automatic || used === 3));
    }
    if (passed) {
      checkGravity(s.phase === 'turn' && g.allowed === null);
      g.deadline = now + s.time * 1000;
      g.round++;
      g.automatic = g.change = false;
      r.turn = s.side;
    } else {
      checkGravity(s.time <= prev.time + 0.07);
      g.deadline = Math.min(g.deadline, now + s.time * 1000);
    }
    if (['crash', 'ended'].includes(s.phase)) {
      checkGravity(used > 0 && (g.fallen || gravityFallen(g, s)));
      g.fallen = true;
    } else if (s.phase !== 'turn') checkGravity(used > 0);
    if (s.phase === 'ended') {
      checkGravity(prev.phase === 'crash' || (g.downAt && now - g.downAt >= 4100));
      checkGravity(s.winner === 1 - r.turn);
      r.winner = 1 - r.turn;
      r.message = (r.turn === 0 ? 'BLUE' : 'RED') + ' がクラッシュくんを倒しました。';
      r.phase = 'ended';
      g.pending = null;
    } else checkGravity(s.winner === -1);
  }
  // Store the wire fields only. The server owns turns, acknowledged moves
  // and winners. The room is not a trusted source of ranked physics scores.
  g.snapshot = {
    n: s.n,
    variant: s.variant,
    seed: s.seed,
    side: s.side,
    phase: s.phase,
    used: s.used,
    time: s.time,
    winner: s.winner,
    bodies: s.bodies,
    posts: s.posts,
  };
  r.seq++;
}
function processGravity(r, b, seat, now = Date.now()) {
  const g = r.gravity;
  if (r.phase === 'playing' && b.type === 'sync') {
    if (seat !== 0) throw Error('ホスト以外はステージを更新できません');
    gravitySnapshot(r, b, now);
  }
  if (r.phase === 'playing' && b.type === 'move') {
    const m = b.move,
      s = g.snapshot;
    if (!m || !['down', 'change'].includes(m.kind)) throw Error('操作が無効です');
    if (
      !s ||
      s.phase !== 'turn' ||
      seat !== r.turn ||
      g.pending ||
      g.allowed !== null ||
      g.change ||
      s.used >= 3 ||
      now >= g.deadline ||
      (m.round !== undefined && m.round !== g.round) ||
      (m.serial !== undefined && m.serial !== g.serial)
    )
      throw Error('手番が進みました。もう一度お試しください');
    if (m.kind === 'down' && (!Number.isInteger(m.i) || s.posts[m.i]?.[0] !== 0))
      throw Error('この支柱は選べません');
    g.pending = { id: ++g.serial, seat, kind: m.kind, i: m.kind === 'down' ? m.i : -1 };
  }
  const s = g?.snapshot;
  const snapshot = s && { ...s, time: Math.min(s.time, Math.max(0, (g.deadline - now) / 1000)) };
  return {
    code: r.code,
    seat,
    game: r.game,
    options: r.options,
    players: r.players.map((p) => p.name),
    phase: r.phase,
    seq: r.seq,
    turn: r.turn,
    winner: r.winner,
    message: r.message,
    pending: r.phase === 'playing' ? g.pending : null,
    serial: g?.serial,
    round: g?.round,
    snapshot,
  };
}
