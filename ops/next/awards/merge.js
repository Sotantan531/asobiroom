// Typed masks retain the union of distinct puzzles and island stamps.
// Scores are maxima. No timestamp or play time is estimated from a result.
export function combine(previous,current){
  const out={...previous},books=new Set();
  for(const [k,n] of Object.entries(current)){
    const i=k.indexOf('.'),name=k.slice(0,i),field=k.slice(i+1);
    if((field==='lower'||field==='upper')&&i>0||
      name==='asobi-island'&&/^stamp[a-e]$/.test(field)){
      if(n>=0&&n<=65535){
        const value=(out[k]||0)|n;
        out[k]=name==='asobi-island'&&field==='stampe'?value&63:value;
        books.add(name);
      }
    }else out[k]=Math.max(out[k]||0,n);
  }
  for(const name of books){
    const island=name==='asobi-island';
    const parts=island?['stampa','stampb','stampc','stampd','stampe']:['lower','upper'];
    const count=parts.reduce((s,k)=>s+(out[name+'.'+k]||0).toString(2).split('1').length-1,0);
    const key=name+'.'+(island?'postmarks':'study');
    out[key]=Math.max(out[key]||0,count);
  }
  return out;
}
export function mergeDates(before,after) {
  const result={...before};
  for(const [key,at] of Object.entries(after)){
    if(!Object.hasOwn(result,key)||at<result[key])result[key]=at;
  }
  return result;
}
