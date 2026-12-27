import {fresh,pending,current,select,advance,credit,changes,names} from './chronicle.js';
import {chapters} from './encounters.js';
import {postcard} from './finale.js';
import {harborSave} from './harbor-save.js';
import {pier} from './pier.js';

const $=id=>document.getElementById(id);
const el=(parent,tag,text)=>{
  const item=document.createElement(tag);
  item.textContent=text;
  parent.append(item);
  return item;
};
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%2147483647+1;
export function harbor({clock,settings,audio,engine,notice,saveSettings,begin,resume,record,invite,report}){
  const store=harborSave(engine,notice);
  const scene=chapters(engine.JOBS);
  const start=value=>{
    store.reload();
    if(store.data.run)return resume(store.data.run);
    begin(value||seed());
  };
  const view=pier({clock,settings,audio,store,saveSettings,scene,
    chosen:(s,id)=>select(s,scene,id),save:record,start,resume});
  function top(){
    view.close();view.dispose();
    store.reload();
    const run=store.data.run;
    $('coastOpen').hidden=false;
    $('coastResume').textContent=run?'再開　'+current(run)+'歳':invite?'挑戦状':'街を育てる';
  }
  function enter(){store.reload();view.intro(invite);}
  window.addEventListener('pagehide',e=>{if(!e.persisted)view.dispose();});
  function cue(s){
    if(!s.coast)return '';
    if(pending(s))return '灯台通りで選ぶ　・　'+scene(s).title;
    return credit(s);
  }
  function status(parent,s){
    if(!s?.coast)return;
    const section=document.createElement('div');
    el(section,'h3','灯台通りの歩み');
    const c=s.coast;
    if(c.estate)el(section,'p',names[c.estate]+'　物件収入の合計 '+c.returns+'万円');
    for(const event of c.log){
      const item=el(section,'div','');item.className='record';
      el(item,'b',event.age+'歳　'+event.title);
      el(item,'small',event.note);
      el(item,'small',changes(event.edit).join('　'));
    }
    if(!c.log.length)el(section,'p','最初の選択は5歳。');
    parent.prepend(section);
  }
  function result(s,r){
    const screen=$('ending');
    screen.scrollTop=0;
    screen.classList.toggle('harborResult',!!s.coast);
    if(!s.coast)return;
    const data=postcard(s,r);
    const art=screen.querySelector('.finishart');
    const group=document.createElement('div');
    group.className='portPoster';
    art.before(group);
    group.append(art);
    const box=document.createElement('div');
    box.className='portEnd';
    group.append(box);
    el(box,'small','灯台通りの結末　 /　 '+Object.keys(store.data.seen).length+' 件発見');
    el(box,'h3',data.ending.title);
    el(box,'p',data.ending.text);
    if(invite?.seed===s.seed)el(box,'p','挑戦状の目標 '+invite.score+' pt　'+(r.score>=invite.score?'達成':'あと'+(invite.score-r.score)+' pt'));
    const nav=el(box,'nav','');
    const revisit=el(nav,'button','街を振り返る');
    revisit.id='portRemember';revisit.onclick=()=>view.remember(data,view.close);
    const book=el(nav,'button','街の図鑑');
    book.onclick=()=>view.album(view.close);
    if(window.AsobiNext?.share){
      const b=el(nav,'button','挑戦状');
      b.id='portChallenge';
      b.onclick=()=>window.AsobiNext.share({...report(s,r),seed:s.seed});
    }
    $('retry').onclick=()=>start();
  }
  return {advance,pending,top,cue,status,result,enter,open:view.offer,
    nextRun:value=>({...engine.create(value),coast:fresh(),runId:'port-'+Date.now()+'-'+value}),
    save:(s,r)=>store.checkpoint(s,r)};
}
