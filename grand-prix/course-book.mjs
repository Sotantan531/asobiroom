import { events, nameOK } from './rules.mjs';
import { courseOK } from './room-protocol.mjs';
import { sport, disciplines, legalMove } from './sport-shared.mjs';

export const shelves = 'asobiroom.grand-prix.courses.v1';
export const checkpoints = 'asobiroom.grand-prix.strokes.v1';
export const presets=Object.freeze([
  {title:'はじめての対決',course:['gunman','new-year-jump']},
  {title:'狙って、決める',course:['kyudo','darts','bowling']},
  {title:'球技三番勝負',course:['bowling','billiards','darts']},
  {title:'五種の頂点',course:['kyudo','crystal-pop','billiards','gunman','bowling']}
]);

// A read-only failure is isolated to its own key. No partial save can
// replace a newer tab, an unknown format or the existing GP score history.
export function localBook(key,empty,valid,storage=()=>localStorage){
  let data=empty(),raw=null,issue='';
  try {
    raw=storage().getItem(key);
    if(raw!==null){
      const old=JSON.parse(raw);
      if(!valid(old))throw Error();
      data=old;
    }
  } catch {
    issue='元の保存データを保護しています。このタブでは保存できません。';
  }
  return {
    get data(){return data;},
    get issue(){return issue;},
    save(next){
      if(issue)return false;
      try{
        if(!valid(next))return false;
        const local=storage();
        if(local.getItem(key)!==raw){
          issue='別のタブの変更を保護しました。再読み込みしてください。';
          return false;
        }
        const text=JSON.stringify(next);
        local.setItem(key,text);
        data=next;
        raw=text;
        return true;
      }catch{
        issue='端末の空き容量か保存設定を確認してください。';
        return false;
      }
    }
  };
}

const unique=(a,key)=>new Set(a.map(row=>row[key])).size===a.length;
const list=()=>({v:1,rows:[]});
const validCourses=s=>s?.v===1&&Array.isArray(s.rows)&&s.rows.length<=8&&
  s.rows.every(r=>nameOK(r.title)&&courseOK(r.course))&&unique(s.rows,'title');
export function courseBook(storage){
  const box=localBook(shelves,list,validCourses,storage);
  return {
    get items(){return box.data.rows;},
    get issue(){return box.issue;},
    add(title,course){
      if(!nameOK(title)||!courseOK(course))return false;
      return box.save({v:1,rows:[{title,course:[...course]},...box.data.rows]});
    },
    remove(title){
      return box.save({v:1,rows:box.data.rows.filter(r=>r.title!==title)});
    }
  };
}

// Do not store names, DOM nodes, audio, images or a claimed score. The
// event replays every command to recover the exact next attempt.
const recordOK=r=>Array.isArray(r?.tag)&&r.tag.length===4&&r.tag.every(Number.isSafeInteger)&&
  sport(r.id)&&Array.isArray(r.moves)&&r.moves.length<=disciplines[r.id].attempts&&
  r.moves.every(move=>legalMove(r.id,move));
const validStrokes=o=>o?.v===1&&Array.isArray(o.rows)&&o.rows.length<=4&&o.rows.every(recordOK)&&
  new Set(o.rows.map(r=>r.id+'/'+r.tag.join('/'))).size===o.rows.length;
export function checkpoint(state,id,index,storage){
  const tag=[state.seed,state.round,state.turns.length,index];
  const match=r=>r.id===id&&tag.every((n,i)=>r.tag[i]===n);
  const sink=localBook(checkpoints,list,validStrokes,storage);
  const remaining=()=>sink.data.rows.filter(row=>!match(row));
  const find=()=>sink.data.rows.find(match);
  return {
    get prior(){return find()?.moves||[];},
    get issue(){return sink.issue;},
    keep(moves){
      const row={tag,id,moves:moves.map(move=>move.slice())};
      return sink.save({v:1,rows:[row,...remaining()].slice(0,4)});
    },
    clear(){return !find()||sink.save({v:1,rows:remaining()});}
  };
}

function node(tag,text,className){
  const n=document.createElement(tag);
  n.textContent=text;
  if(className)n.className=className;
  return n;
}
function button(text,fn){
  const b=node('button',text);
  b.type='button';
  b.onclick=fn;
  return b;
}
export function mountBook(host,selected,apply){
  const panel=node('details','','course-book');
  const body=node('div','');
  const log=node('p','','book-status');
  const name=node('input','');
  name.type='text';name.maxLength=16;name.autocomplete='off';
  name.placeholder='例　日曜の三番勝負';
  const form=node('div','','book-save');
  const label=node('label','コース名');
  label.append(name);
  form.append(label,button('保存する',save));
  name.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing){ e.preventDefault();save(); }
  });
  panel.append(node('summary','おすすめ・保存したコース'),body,form,log);
  host.append(panel);
  let book;
  function save(){
    if(!book)refresh();
    const course=selected(),text=name.value.trim().normalize('NFKC');
    if(!nameOK(text)){log.textContent='コース名を16文字以内で入力してください。';return;}
    if(!courseOK(course)){log.textContent='異なる2種目以上を選んでください。';return;}
    if(book.items.some(r=>r.title===text)){log.textContent='別のコース名を入力してください。';return;}
    if(book.items.length===8){log.textContent='保存できるコースは8件までです。';return;}
    if(!book.add(text,course)){log.textContent=book.issue||'保存できません。';return;}
    name.value='';
    refresh();
    apply(course);
    log.textContent='この順番で端末に保存しました。';
  }
  function entry(row,stored){
    const box=node('div','','book-record');
    const use=button(row.title,()=>{
      apply(row.course);
      log.textContent='「'+row.title+'」の順に変更しました。';
    });
    use.append(node('small',row.course.map(id=>events[id].title).join(' → ')));
    box.append(use);
    if(stored){
      const remove=button('削除',()=>{
        if(confirm('「'+row.title+'」のコース設定を削除しますか？')){
          const ok=book.remove(row.title);
          if(ok)refresh();
          log.textContent=ok?'コース設定を削除しました。':book.issue;
        }
      });
      remove.className='subtle';
      box.append(remove);
    }
    body.append(box);
  }
  function refresh(){
    book=courseBook();
    body.replaceChildren();
    presets.forEach(row=>entry(row,false));
    body.append(node('h4','端末に保存　'+book.items.length+' / 8'));
    book.items.forEach(row=>entry(row,true));
    log.textContent=book.issue||'名前や大会結果は含みません。抽選時はここで一度抽選して順番を保存します。';
  }
  panel.ontoggle=()=>{if(panel.open)refresh();};
  return panel;
}
