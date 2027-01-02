// Small local snapshots. Foreign versions, unreadable records and stale
// writers become read-only for this tab, never an empty replacement save.
export function slot(key, empty, valid, storage=()=>localStorage){
  let raw=null, value=empty(), issue=''
  const warn=()=>'記録を更新できません。端末の空き容量と保存設定をご確認ください。'
  try{
    raw=storage().getItem(key)
    if(raw!==null){
      const o=JSON.parse(raw)
      if(!valid(o))throw Error()
      value=o
    }
  }catch{issue='端末の元の記録を保護しました。このタブの続きは一時保存です。'}
  return {
    get value(){return value},
    get issue(){return issue},
    save(next){
      value=next
      if(issue)return false
      try{
        if(storage().getItem(key)!==raw){
          issue='別のタブの記録を保護しました。このタブは一時保存です。続きは再読み込みで確認できます。'
          return false
        }
        const text=JSON.stringify(next)
        storage().setItem(key,text)
        raw=text
        return true
      }catch{issue=warn();return false}
    }
  }
}
function validRecords(o) {
  return !!o && typeof o === 'object' && !Array.isArray(o) &&
    (!('best' in o) || (Number.isInteger(o.best) && o.best >= 0 && o.best <= 10000)) &&
    (!('clears' in o) || (Number.isSafeInteger(o.clears) && o.clears >= 0)) &&
    (!('recent' in o) || (Array.isArray(o.recent) && o.recent.every(id => typeof id === 'string')))
}
export function legacy(o) {
  return validRecords(o) &&
    (!('v' in o) || o.v === 1) && (!('version' in o) || o.version === 1) &&
    (!('reduced' in o) || typeof o.reduced === 'boolean') &&
    (!('quality' in o) || [0,1,1.5,2].includes(o.quality)) &&
    (!('triple' in o) || typeof o.triple === 'boolean') &&
    (!('three' in o) || validRecords(o.three))
}
