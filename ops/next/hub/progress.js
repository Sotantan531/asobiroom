// Memoize one filter pass. Re-evaluate after returning from a game or a
// write in another tab. Visiting ASOBI WORLD never counts as a game.
export function progress(evidence) {
  const cache=new Map();
  function read(key){
    try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
  }
  let check=null;
  function entry(id){
    if(cache.has(id))return cache.get(id);
    check??=evidence(read);
    const {played,clear}=check(id);
    const value={played,cleared:clear};
    cache.set(id,value);
    return value;
  }
  const reset=()=>{cache.clear();check=null;};
  addEventListener('pageshow',reset);
  addEventListener('storage',event=>{
    if(!event.key||event.key.startsWith('asobiroom'))reset();
  });
  return entry;
}
