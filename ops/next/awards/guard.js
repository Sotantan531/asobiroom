// Return false before a migration could erase future fields or silently
// truncate an otherwise intact ledger. Legacy players have no journey.
export function readable(saved){
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return false;
  if(saved.v!=null&&saved.v!==1)return false;
  if(saved.festival!=null){
    const d=saved.festival;
    if(d.v!==1||!Array.isArray(d.receipts)||d.receipts.length>96||
      !d.receipts.every(k=>typeof k==='string'&&k.length>0&&k.length<122))return false;
  }
  const j=saved.journey;
  if(j==null)return true;
  if(j.v!==1)return false;
  for(const key of ['best','daily','earned','favorites','outfit']){
    const map=j[key];
    if(map!=null&&(typeof map!=='object'||Array.isArray(map)||Object.keys(map).length>640))return false;
  }
  return true;
}
