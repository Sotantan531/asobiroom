// Local only. Match a complete canonical form, never a partial word.
// Normalization must not turn 1.2 into 12, or -2 into 2.
export const normalize=value=>String(value??'').normalize('NFKC').trim().toLowerCase()
  .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
  .replace(/[\s・「」『』]/g,'').replace(/[。!?、.,]+$/g,'');
const memo=new WeakMap();
export function lookup(q,v){
  const clean=normalize(v);
  if(!clean||clean.length>48)return -1;
  if(!memo.has(q)){
    const aliases=new Map();
    for(const [i,a] of q.answers.entries())for(const name of [a.term,...a.aliases]){
      const alias=normalize(name);
      if(!alias||(aliases.has(alias)&&aliases.get(alias)!==i))throw Error('Review '+q.id+' '+alias);
      aliases.set(alias,i);
    }
    memo.set(q,aliases);
  }
  return memo.get(q).get(clean)??-1;
}
