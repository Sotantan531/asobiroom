import {goals,curriculum,samples} from './goals.js';
import {combine} from './merge.js';
import {outcome,validResult,fromBook,slug,release,prix} from './facts.js';

// Within the original player closure. Save completion, XP, unlocks and the
// delivery marker in one write. The marker never travels off this device.
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
const readBook=id=>read('asobiroom:next:v1:'+id);
const has=(o,k)=>Object.hasOwn(o,k);
const same=(a,b)=>a&&b&&['mode','score','at','won','highlight','id','difficulty','seconds'].every(k=>a[k]===b[k]);
const short=x=>typeof x==='string'&&x.length>0&&x.length<=48&&!/[\p{Cc}\p{Cf}]/u.test(x);
const eligible=id=>has(goals,id)&&id!=='sector-11';
const room=mode=>['online','quickdraw','sky-match','sky-crew','rail-race','rail-crew','parade-crew','forge-duel','forge-team'].includes(mode);
export function festival({profile,level,completed,settle,day,ledger,save,fresh,now=Date.now}){
  function credit(id,proof,signature,{play=false,clear=false,mode='',time=now(),puzzle,online=false,seconds=0}={}){
    if(!fresh()||!short(signature)||!Object.keys(proof).length)return false;
    const me=profile();
    if(me.loggedOut)return false;
    const last=Array.isArray(me.festival?.receipts)?me.festival.receipts:[];
    const token=id+'/'+signature;
    if(last.includes(token))return false;
    const j=me.journey;
    if(!j||j.v!==1||(me.festival&&me.festival.v!==1))return false;
    const before=completed(),l=level(),xp=me.xp;
    const facts={...proof,observed:1};
    if(online||room(mode))facts.online=1;
    // Only a real finished round in a newly connected game supplies local
    // start/clear events. Original games continue using their native events.
    if(play&&eligible(id)){
      const earn=(action,bonus)=>{
        // Begin and clear can arrive in the same millisecond. Leave both at
        // their observed timestamp. The private weekly board groups them.
        const rapid=me.recent.some(e=>e.game===id&&e.action===action&&e.time>=time-2999);
        if(!rapid)me.xp+=bonus;
        me.recent.push({game:id,action,time});
      };
      if(!me.games[id]&&!j.best[id+'.observed'])facts.discovery=1;
      me.games[id]=(me.games[id]||0)+1;
      me.starts++;
      if(Number.isSafeInteger(seconds)&&seconds>0&&seconds<=21600&&Number.isSafeInteger(j.seconds+seconds))
        j.seconds+=seconds;
      earn('start',10);
      if(clear){me.clears++;earn('clear',25);facts.clear=1;}
      me.recent=me.recent.filter(e=>time-e.time<8*86400000).slice(-800);
    }
    if(Number.isInteger(puzzle)&&puzzle>=0&&puzzle<32){
      // Exactly one bit per exercise. Repeating an old solution cannot
      // advance the tally after a busy game's 48-result history has rotated.
      const key=puzzle<16?'lower':'upper';
      const half=h=>(j.best[id+'.'+h]||0)&65535;
      facts[key]=half(key)|(1<<(puzzle%16));
      const population=n=>n.toString(2).split('1').length-1;
      facts.study=population(facts.lower??half('lower'))+population(facts.upper??half('upper'));
    }
    const yesterday=j.date,previousNew=j.daily[id+'.study']||0;
    ledger.note(j,id,facts,day(time));
    if(puzzle!==undefined)j.daily[id+'.study']=Math.max(1,yesterday===day(time)?previousNew:0);
    me.festival={v:1,receipts:[token,...last].slice(0,96)};
    settle(true,l,before);
    save();
    return {xp:me.xp-xp,level:level(),game:id};
  }
  function accept(id,item,online=false){
    if(!has(ledger.goals,slug(id))||!validResult(item,now())||now()-item.at>60000)return false;
    const d=readBook(id);
    if(d?.v!==1||!Array.isArray(d.history)||!d.history.some(r=>same(r,item)))return false;
    if(item.id!=null&&!short(item.id))return false;
    const m=item.mode;
    if(['challenge','rail-link','rail-school','practice','cue-design'].includes(m)||m.startsWith('practice-'))return false;
    const facts=outcome(id,item);
    const puzzle=curriculum.includes(id)&&!samples.includes(id)&&m==='puzzle'&&item.won&&
      typeof item.id==='string'&&/^task-\d{1,2}$/.test(item.id)?Number(item.id.slice(5)):undefined;
    if(puzzle!==undefined)facts.study=1;
    if(id==='sector-03'||id==='sector-04')
      Object.assign(facts,fromBook(read,id,now()));
    // Evidence from a supplementary mode never changes the existing game's
    // XP, clear counter or competitive score. Practice is excluded above.
    if(!eligible(id))facts.observed=1;
    if(!Object.keys(facts).length&&room(m))facts.online=1;
    return credit(slug(id),facts,item.id||String(item.at)+'-'+item.score,{
      play:puzzle===undefined,clear:item.won,time:item.at,mode:m,puzzle,online,seconds:item.seconds
    });
  }
  function tournament(info){
    if(!short(info?.id)||info.spectator||info.retired||!info.completed||!info.recorded)return false;
    const proof=info.local?prix(info):{online:1};
    return credit('grand-prix',proof,info.id,{play:true,clear:true});
  }
  function post(info){
    if(!short(info?.id)||!fresh())return false;
    const id='asobi-island',proof={};
    let clear=false;
    if(Number.isInteger(info.game)&&info.game>=1&&info.game<=70){
      const key=['stampa','stampb','stampc','stampd','stampe'][Math.floor((info.game-1)/16)];
      const prior=profile().journey?.best||{};
      proof[key]=(prior[id+'.'+key]||0)|(1<<((info.game-1)%16));
      proof.postmarks=['stampa','stampb','stampc','stampd','stampe'].map(k=>(proof[k]??prior[id+'.'+k]??0)
        .toString(2).split('1').length-1).reduce((s,x)=>s+x,0);
      clear=info.won===true;
    }else if(Number.isInteger(info.stars)&&info.stars>=0&&info.stars<=3){
      proof.mail=info.stars;
      clear=info.stars>0;
    }else return false;
    return credit(id,proof,info.id,{play:true,clear,online:info.remote===true});
  }
  // Anonymous pre-existing books belong to a device rather than a player.
  // Let its owner choose to bring supported facts into the current profile.
  // There is no XP for import, no daily entries and no estimated time.
  function existing(apply=false,selection,owner){
    if(!fresh())return null;
    const me=profile(),j=me.journey;
    if(me.loggedOut||!j||(owner!==undefined&&owner!==me.id))return null;
    if(selection!==undefined&&(!Array.isArray(selection)||selection.some(id=>!has(goals,id))))return null;
    const changes={};
    for(const id of Object.keys(goals)){
      if(selection!==undefined&&!selection.includes(id))continue;
      const facts=fromBook(read,id,now());
      if(!Object.keys(facts).length)continue;
      const updates={};
      if(facts.escaped)facts.clear=1;
      for(const [field,n] of Object.entries({...facts,observed:1}))
        if(/^(?:upper|lower|stamp[a-e])$/.test(field)){
          const old=j.best[id+'.'+field]||0;
          if((old|n)!==old)updates[field]=old|n;
        }else if(n>(j.best[id+'.'+field]??-1))updates[field]=n;
      if(!Object.keys(updates).length)continue;
      changes[id]=updates;
    }
    if(apply&&Object.keys(changes).length){
      for(const [id,values] of Object.entries(changes))
        j.best=combine(j.best,Object.fromEntries(Object.entries(values).map(([field,n])=>[id+'.'+field,n])));
      settle(false);
      save();
    }
    return Object.keys(changes);
  }
  return Object.freeze({accept,tournament,post,existing});
}
