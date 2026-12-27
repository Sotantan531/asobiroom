  const classicKey='new-year-jump-v1';
  // Keep the native v1/v2 loader and avoid replacing an unreadable,
  // newer or concurrently changed value with a fresh local session.
  let originalSave,saveSafe=false;
  try{
    originalSave=localStorage.getItem(classicKey);
    const record=originalSave===null?{}:JSON.parse(originalSave);
    const count=k=>!Object.hasOwn(record,k)||Number.isSafeInteger(record[k])&&record[k]>=0;
    saveSafe=!!record&&Object.getPrototypeOf(record)===Object.prototype&&
      !['__proto__','prototype','constructor'].some(k=>Object.hasOwn(record,k))&&
      [undefined,1,2].includes(record.rulesVersion)&&
      ['plays','win','lose','perfect'].every(count)&&(record.best==null||Number.isFinite(record.best))&&
      ['titles','stages'].every(k=>!Object.hasOwn(record,k)||Array.isArray(record[k]));
  }catch{}
  const data=loadProgress();
  function writeClassic(){
    try{
      if(!saveSafe||localStorage.getItem(classicKey)!==originalSave)return false;
      const next=JSON.stringify(data);
      localStorage.setItem(classicKey,next);
      originalSave=next;
      return true;
    }catch{return false;}
  }
