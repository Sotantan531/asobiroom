// Guard the two existing career.v1 records. Keep their exact schema and
// validation rules. Never turn an unreadable or competing save into {}.
export function ledger(key,notify,valid,area=()=>localStorage){
  let seen,locked=false;
  function protect(text){
    if(!locked)notify(text,5000);
    locked=true;
  }
  function read(){
    try{
      seen=area().getItem(key);
      if(seen===null)return {};
      const record=JSON.parse(seen);
      if(!record||typeof record!=='object'||Array.isArray(record)||
         Object.keys(record).some(k=>!['pace','backup','past'].includes(k))||
         (record.pace!==undefined&&(!Number.isInteger(record.pace)||record.pace<0||record.pace>2)))
        throw Error('Unsupported career save');
      const correct=(name,ended)=>{
        const item=record[name];
        if(item==null)return true;
        try{return !!valid(item)&&(item.phase==='ending')===ended;}catch{return false;}
      };
      const saved=correct('backup',false),past=correct('past',true);
      if(!saved||!past)protect('読み取れない記録を保護しました。この画面内だけで遊べます。');
      return {...record,backup:saved?record.backup:null,past:past?record.past:null};
    }catch{
      protect('元の記録はそのまま残し、この画面内だけで遊びます。');
      return {};
    }
  }
  function write(data){
    if(locked)return;
    try{
      if(area().getItem(key)!==seen){
        protect('別のタブの記録を保護しました。この画面内だけで遊べます。');
        return;
      }
      const encoded=JSON.stringify(data);
      area().setItem(key,encoded);
      seen=encoded;
    }catch{
      protect('この端末では保存できません。この画面内で遊べます。');
    }
  }
  return {get failed(){return locked;},read,write};
}
