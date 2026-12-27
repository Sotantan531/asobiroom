import {random} from './rail.js';

const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const kana='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
function shuffle(items,r){
  for(let i=items.length-1;i>0;i--){
    const j=r(i+1);
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}
const split=word=>{
  const parts=word.match(/.[ゃゅょぁぃぅぇぉャュョァィゥェォー]?/gu)||[];
  const count=parts.length>7?2:1;
  const result=[];
  while(parts.length)result.push(parts.splice(0,count).join(''));
  return result;
};
const single=new Map([
  ...['ド','レ','ミ','ファ','ソ','ラ','シ'].map((v,i)=>[v,'ドから数えて '+(i+1)+' 番目']),
  ...[...'ハニホヘトイロ'].map((v,i)=>[v,'ハ長調の「'+['ド','レ','ミ','ファ','ソ','ラ','シ'][i]+'」']),
  ['ロー','小文字は ρ'],['ぺー','麻雀の方角。南の反対'],['ちゃ','7番の的球の色'],['ぎ','正しい道を守る「正義」の2文字目']
]);
function form(a){
  if(/^[a-zA-Z0-9]+$/.test(a.term))return a.term.toUpperCase();
  const choices=[a.term,...a.aliases].filter(x=>/^[ぁ-ゖァ-ヶー]+$/.test(x));
  return choices.find(v=>v.length>1)||choices[0]||a.term;
}
export function ticket(answer,seed,n){
  const r=random(Math.imul(n+17,18613)^seed);
  const word=form(answer);
  const parts=split(word);
  const choices=[...parts];
  let tip='';
  if(parts.length===1){
    if(single.has(word))tip=single.get(word);
    else if(/^\d$/.test(word))tip=String(Number(word)+3)+' − 3';
    else if(abc.includes(word))tip='アルファベットの '+(abc.indexOf(word)+1)+' 番目';
    else if(kana.includes(word)){
      const index=kana.indexOf(word);
      if(index<=34)tip=kana[Math.floor(index/5)*5]+' 行・'+kana[index%5]+' 段';
      else tip='五十音の '+(index+1)+' 文字目';
    }else tip='「'+word+'」と同じ活字を探そう';
  }else{
    tip='「'+parts[0]+'」から始まる '+parts.length+' 枚';
  }
  const pool=/^[0-9]+$/.test(word)?'0123456789':/^[A-Z]+$/.test(word)?abc:
    /^[ァ-ヶー]+$/.test(word)?Array.from(kana,c=>String.fromCharCode(c.charCodeAt(0)+96)).join(''):kana;
  const decoys=parts.length===1?[
    ['ド','レ','ミ','ファ','ソ','ラ','シ'],[...'ハニホヘトイロ'],
    ['ロー','パイ','ミュー','イオタ','ベータ','ガンマ'],['ぺー','しゃー','はつ','なん','とん','はく'],
    ['ちゃ','あお','みどり','だいだい','あか'],['ぎ','じん','れい','ち','こう','しん']
  ].find(row=>row.includes(word)):null;
  const fillers=shuffle([...(decoys||pool)].filter(c=>!choices.includes(c)),r);
  while(choices.length<Math.max(5,parts.length+1)&&fillers.length)choices.push(fillers.pop());
  shuffle(choices,r);
  if(parts.length>1&&parts.every((v,i)=>choices[i]===v))choices.unshift(choices.pop());
  return {word,parts,choices,tip};
}
export function crossing(puzzle,selected){
  if(!Array.isArray(selected)||new Set(selected).size!==selected.length||selected.length!==puzzle.parts.length)return false;
  return selected.every((index,i)=>puzzle.choices[index]===puzzle.parts[i]);
}
