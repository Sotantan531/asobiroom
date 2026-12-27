import { STRINGS, stringFor } from './bows.js?v=kyudo20261227';
import { MODELS, ARROWS, FEATHERS, THREADS, bowFor, kgFor, equipmentStats } from './flight.js?v=kyudo20261227';
import { MAX_LANES, POSITIONS_BY_SIZE } from './competition.js?v=kyudo20261227';
import { randomStream } from './athletes.js?v=kyudo20261227';

import { normalizeForm, randomForm, formFor } from './shooting-profile.js?v=kyudo20261227';

const styles = { shomen:'正面打起し', shamen:'斜面打起し' };
const hair = { short:'短髪', parted:'七三分け', crop:'刈り上げ', bob:'ボブ', bun:'まとめ髪', pony:'一つ結び' };
const palette = ['#211d1b','#30251f','#231f23','#43332c','#191919','#3b2b24'];
const pick = (rng, values) => values[Math.floor(rng()*values.length)];
const text = s => typeof s === 'string' ? [...s.normalize('NFC').replace(/[<>\p{Cc}\p{Cf}]/gu,'').trim()].slice(0,16).join('') : '';
export function restoreRoster(cfg, saved = {}) {
  cfg.lanes = [2,3,4,5,6].includes(saved.lanes) ? saved.lanes : MAX_LANES;
  cfg.position = Math.min(cfg.lanes, cfg.position);
  cfg.division = ['male','female','separate'].includes(saved.division) ? saved.division : 'male';
  cfg.tieArrows = saved.tieArrows === 1 ? 1 : 2;
  cfg.cpuStyle = Object.hasOwn(styles,saved.cpuStyle) ? saved.cpuStyle : 'varied';
  const ids = new Set(Array.from({length:MAX_LANES},(_,i)=>i));
  cfg.roster = Array.from({length: MAX_LANES}, (_,i) => {
    const p = saved.roster?.[i] || {};
    const slotId = ids.has(p.slotId)?p.slotId:ids.values().next().value;
    ids.delete(slotId);
    return {
      ...(Object.hasOwn(ARROWS,p.arrow) ? {
        arrow:p.arrow,feather:Object.hasOwn(FEATHERS,p.feather)?p.feather:'white',
        thread:Object.hasOwn(THREADS,p.thread)?p.thread:'red',
      }:{}),
      slotId, shooting:normalizeForm(p.shooting), name: text(p.name), gender:p.gender === 'female' ? 'female':'male',
      hair:Object.hasOwn(hair,p.hair) ? p.hair : 'auto',
      style:Object.hasOwn(styles,p.style) ? p.style:'shomen',
      bowSize:p.bowSize==='nobi'?'nobi':'nami',
      bowString:Object.hasOwn(STRINGS,p.bowString)?p.bowString:'kise',
      model:bowFor(Object.hasOwn(MODELS,p.model) ? p : cfg).id,
      kg:Math.round(kgFor(Number.isFinite(p.kg) ? p : cfg)),
    };
  });
  syncLegacy(cfg);
}
function syncLegacy(cfg) {
  const first = cfg.roster[0];
  cfg.model = first.model;
  cfg.bowSize=first.bowSize;
  cfg.bowString=first.bowString;
  cfg.weight = cfg.kg = first.kg;
  cfg.bow = ({sojin:'carbon',chikucho:'bamboo',genpo:'carbon',gengaku:'glass'})[first.model] || 'glass';
  cfg.style = first.style;
}
export function member(cfg, index, profile, online = false) {
  const p = cfg.roster[index] || cfg.roster[0];
  const f = formFor(p);
  const gender = online || cfg.division === 'separate' ? p.gender : cfg.division;
  const initial = p.name || (p.slotId ? '部員' + (p.slotId+1) : profile);
  return { arrow:cfg.arrow, feather:cfg.feather, thread:cfg.thread, ...p, initial, gender, hair:p.hair === 'auto' ? (gender==='female'?'bun':'short') : p.hair,
    height:1.68+.14*f.stature, face:p.slotId%4, build:1+.1*f.build, hairColor:palette[p.slotId], weight:p.kg,
    name:online ? initial : cfg.college+'大学 '+initial+'選手', college:cfg.college, human:true, rosterIndex:index };
}
export function appearance(key, gender, style) {
  const rng = randomStream('appearance-'+key);
  const female = gender === 'female';
  return {
    bowSize:randomStream('size-'+key)()<.35?'nobi':'nami',
    bowString:pick(randomStream('string-'+key),Object.keys(STRINGS)),
    shooting:randomForm(randomStream('shooting-'+key)),
    gender, style:style==='varied' ? pick(rng,Object.keys(styles)) : style,
    hair:pick(rng,female?['bob','bun','pony','short']:['short','parted','crop']),
    hairColor:pick(rng,palette), face:Math.floor(rng()*4),
    height:(female?1.60:1.72)+(rng()+rng()-1)*.105, build:.89+rng()*.21,
    kg:11+Math.floor(11*rng()), model:pick(rng,Object.keys(MODELS)),
  };
}

export function editRoster(cfg, profile, onChange, uniformFor) {
  const el = id => document.getElementById(id);
  const idx = () => Math.min(+el('editLane').value || 0,cfg.lanes-1);
  const current = () => cfg.roster[idx()];
  const options = (id, entries) => el(id).replaceChildren(...entries.map(([k,v])=>new Option(v,k)));
  options('drawWeight', Array.from({length:31},(_,i)=>[i+10,i+10+' kg']));
  options('bowMaterial',Object.entries(MODELS).map(([k,b])=>[k,b.name+' / '+b.material]));
  options('bowString',Object.entries(STRINGS).map(([k,s])=>[k,s.name+'　'+s.finish.split('・')[0]]));
  options('editStyle', Object.entries(styles));
  options('editHair',Object.entries({auto:'おまかせ',...hair}));
  function save() {
    syncLegacy(cfg);
    render();
    onChange();
  }
  const studio = document.createElement('button');
  studio.type='button';
  studio.id='openShotStudio';
  el('editNote').before(studio);
  studio.onclick=async ()=>{
    studio.disabled=true;
    try {
      const {editForm}=await import('./shot-studio.js?v=kyudo20261227');
      const person=current();
      editForm({...cfg,...member(cfg,idx(),profile())},uniformFor?.(cfg.college), shooting=>{
        person.shooting=normalizeForm(shooting);
        save();
      });
    } catch (error) {
      console.error(error);
      el('editNote').textContent='射形設定を開けませんでした。通信を確認してもう一度お試しください。';
    } finally { studio.disabled=false; }
  };
  function render() {
    const i=idx(), p=current();
    const f=formFor(p);
    studio.textContent='射形設定　'+(f.glove===4?'四つ弽':'三つ弽')+'　›';
    const slots=POSITIONS_BY_SIZE[cfg.lanes].map((name,l)=>[l,(l+1)+'番 '+name+'　'+member(cfg,l,profile()).initial]);
    options('editLane',slots);
    el('editLane').value=i;
    el('editName').value=p.name;
    el('editName').placeholder=p.slotId ? '部員'+(p.slotId+1) : profile();
    el('editStyle').value=p.style;
    el('editHair').value=p.hair;
    el('editGender').value=p.gender;
    el('drawWeight').value=p.kg;
    el('bowMaterial').value=p.model;
    el('bowSize').value=p.bowSize;
    el('bowString').value=p.bowString;
    const string=stringFor(p);
    el('stringNote').textContent=string.name+'　'+string.finish+'　／　弦輪は末弭が赤、本弭が青。';
    el('moveUp').disabled=i===0;
    el('moveDown').disabled=i===cfg.lanes-1;
    el('editNote').textContent=(cfg.division==='separate'?'男女別に立ちを組みます。':(cfg.division==='male'?'男子':'女子')+'大会では全員を'+(cfg.division==='male'?'男性':'女性')+'として表示。登録した性別は男女別の立ちで使います。')+
      ' 個人・自分のみ操作では名簿の先頭が自分です。';
    const list = el('bowList');
    list.replaceChildren();
    for (const [id,bow] of Object.entries(MODELS)) {
      const stats=equipmentStats({...cfg,...p,model:id});
      const b=document.createElement('button');
      b.type='button';
      b.setAttribute('aria-pressed',String(id===p.model));
      b.style.setProperty('--limb',bow.color);
      b.style.setProperty('--wrap',bow.accent);
      const label=document.createElement('strong');
      label.textContent=bow.name;
      const details=document.createElement('small');
      details.textContent=bow.material+'・'+Math.round(bow.weightKg*1000)+'g';
      const data=document.createElement('span');
      data.textContent=stats.speed.toFixed(1)+' m/s　'+Math.round(100/stats.sway)+'%';
      b.append(label,data,details);
      b.title=bow.note;
      b.onclick=()=>{p.model=id;save();list.querySelector('[aria-pressed="true"]').focus({preventScroll:true})};
      list.append(b);
    }
  }
  // Input can be followed by a programmatic change of a select, or an
  // immediate close. Commit the text without rebuilding a live IME field.
  el('editName').oninput=()=>{ current().name=text(el('editName').value); };
  el('editLane').onchange=()=>{render();onChange()};
  for(const [id,key] of Object.entries({editName:'name',editStyle:'style',editHair:'hair',editGender:'gender',drawWeight:'kg',bowMaterial:'model',bowSize:'bowSize',bowString:'bowString'})){
    el(id).onchange=()=>{
      const value=el(id).value;
      current()[key]=key==='name'?text(value):key==='kg'?Number(value):value;
      save();
    };
  }
  for(const [id,d] of [['moveUp',-1],['moveDown',1]])el(id).onclick=()=>{
    const i=idx(), j=i+d;
    if(j<0||j>=cfg.lanes)return;
    [cfg.roster[i],cfg.roster[j]]=[cfg.roster[j],cfg.roster[i]];
    el('editLane').value=j;
    save();
  };
  render();
  return { render, idx };
}
