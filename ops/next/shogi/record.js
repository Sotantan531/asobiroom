import { apply, base, forced, inCheck, initial, kanji, legal, repetition, signIndex, types } from '../../shogi/rules.js?v=20261220';
import { describe, name, player } from '../../shogi/notation.js?v=20261220';
import { balance } from './engine.js';

const inventory={K:2,R:2,B:2,G:4,S:4,N:4,L:4,P:18};
const codeAt=i=>String(9-i%9)+'abcdefghi'[Math.floor(i/9)];
const stamp=(type,s)=>s===1?type:type.toLowerCase();
export function usi(m) {
  return (m.drop?m.drop+'*':codeAt(m.from))+codeAt(m.to)+(m.promote?'+':'');
}
export function sfen(st) {
  const rows=[];
  for(let y=0;y<9;y++){
    let row='',n=0;
    for(let x=0;x<9;x++) {
      const p=st.b[y*9+x];
      if(p) {
        if(n)row+=n;
        n=0;
        row+=stamp(p.t,p.s);
      }else n++;
    }
    if(n)row+=n;
    rows.push(row);
  }
  let hands='';
  for(const s of [1,-1])for(const t of types){
    const n=st.h[signIndex(s)][t];
    if(n)hands+=(n>1?n:'')+stamp(t,s);
  }
  return rows.join('/')+' '+(st.turn===1?'b':'w')+' '+(hands||'-')+' 1';
}

export function stock(st) {
  const left={...inventory};
  for(const p of st.b)if(p)left[base(p.t)]--;
  for(const t of types)for(const h of st.h)left[t]-=h[t];
  return left;
}
export function errorAt(st) {
  if(!st || !Array.isArray(st.b) || st.b.length!==81 || ![1,-1].includes(st.turn) ||
     !Array.isArray(st.h) || st.h.length!==2 ||
     st.h.some(hand=>!hand || types.some(t=>!Number.isInteger(hand[t])||hand[t]<0)))
    return '盤または持駒の形式が違います。';
  for(const s of [1,-1]) {
    const pawns=new Set();
    let kings=0;
    for(let i=0;i<81;i++){
      const p=st.b[i];
      if(p===null)continue;
      if(!p || ![1,-1].includes(p.s) || typeof p.t!=='string' || !Object.hasOwn(kanji,p.t))
        return '駒の形式が違います。';
      if(p.s!==s)continue;
      if(p.t==='K')kings++;
      if(forced(p.t,Math.floor(i/9),s))return '行き所のない駒があります。成駒か別の段を選びましょう。';
      if(p.t==='P') {
        if(pawns.has(i%9))return player(s)+'の'+(9-i%9)+'筋が二歩です。';
        pawns.add(i%9);
      }
    }
    if(kings!==1)return player(s)+'の玉を一枚だけ配置してください。';
  }
  for(const [t,n] of Object.entries(stock(st)))if(n<0)return name(t,1)+'の枚数が多すぎます。';
  if(inCheck(st.b,-st.turn))return '手番でない側に王手がかかっています。';
  return '';
}
export function parseSfen(text) {
  if(typeof text!=='string'||text.length>360)throw Error('局面が長すぎます。');
  const [board,side,hand,n,...extra]=text.trim().split(/\s+/);
  if(!['b','w'].includes(side)||!hand||extra.length||(n&&!/^[1-9]\d*$/.test(n))||board.split('/').length!==9)
    throw Error('SFENは盤面、手番、持駒、手数の順に指定します。');
  const st=initial();
  st.turn=side==='b'?1:-1;
  st.b=[];
  for(const row of board.split('/')){
    if(!/^(?:[1-9]|\+?[rbgsnlpkRBGSNLPK])+$/.test(row))throw Error('SFENの駒記号を確認してください。');
    const start=st.b.length;
    for(const token of row.match(/[1-9]|\+?[a-zA-Z]/g)){
      if(Number(token))st.b.push(...Array(+token).fill(null));
      else st.b.push({t:token.toUpperCase(),s:token===token.toUpperCase()?1:-1});
    }
    if(st.b.length-start!==9)throw Error('各段は九マスです。');
  }
  if(hand!=='-'){
    if(!/^(?:[1-9]?\d?[rbgsnlpRBGSNLP])+$/.test(hand))throw Error('持駒の表記を確認してください。');
    for(const token of hand.match(/\d*[a-zA-Z]/g)){
      const t=token.at(-1), i=t===t.toUpperCase()?0:1;
      const amount=token.length>1?Number(token.slice(0,-1)):1;
      if(!amount)throw Error('持駒は一枚以上で指定します。');
      st.h[i][t.toUpperCase()]+=amount;
    }
  }
  const error=errorAt(st);
  if(error)throw Error(error);
  return st;
}
export function root(st=initial()) {
  return {st,check:inCheck(st.b,st.turn),m:null,mover:0};
}
export function step(st,m) {
  const next=apply(st,m);
  return {st:next,m,desc:describe(st,m),check:inCheck(next.b,next.turn),mover:st.turn,gone:st.b[m.to]};
}
export function decode(record) {
  const line=[root(parseSfen(record.origin))];
  for(const code of record.moves){
    const st=line.at(-1).st;
    if(repetition(line))throw Error('終局後の指し手があります。');
    const m=legal(st).find(x=>usi(x)===code);
    if(!m)throw Error('棋譜に合法でない指し手があります。');
    line.push(step(st,m));
  }
  return line;
}
export function valid(record) {
  return ['study','local','cpu','online'].includes(record.kind) &&
    (record.kind!=='cpu' || (Number.isInteger(record.level) && record.level>=1 && record.level<=20 &&
      [1,-1].includes(record.near))) && typeof record.origin==='string' && record.origin.length<=360 &&
    Array.isArray(record.moves) && record.moves.length<=768 &&
    record.moves.every(m=>typeof m==='string'&&/^(?:[1-9][a-i]|[RBGSNLP]\*)[1-9][a-i]\+?$/.test(m));
}
export function serialize(line,kind='study',near=1,level=1) {
  return {kind,near,level,origin:sfen(line[0].st),moves:line.slice(1).map(p=>usi(p.m))};
}
export function recordName(record) {
  return record.kind==='cpu'?'CPU Lv.'+record.level+'・'+player(record.near):
    {local:'2人対戦',online:'オンライン',study:'研究譜'}[record.kind];
}
export function notation(position,i) {
  return !position.m?'開始局面':i+'手目 '+position.desc.code+'（'+position.desc.from+'）'+(position.check?' 王手':'');
}
export function portable(line) {
  const rec=serialize(line);
  return 'Asobiroom 将棋\nposition sfen '+rec.origin+(rec.moves.length?' moves '+rec.moves.join(' '):'')+'\n\n'+
    line.map(notation).join('\n')+'\n';
}
export function graphValue(position) {
  const {total}=balance(position.st);
  return Math.tanh(total/1350);
}
export function advantage(value) {
  return Math.abs(value)<.12?'ほぼ互角':(value>0?'先手':'後手')+(Math.abs(value)>.65?'優勢':'やや有利');
}
export function explain(prev,after,report){
  const code=usi(after.m),best=report.rows[0],played=report.rows.find(row=>usi(row.m)===code);
  if(!best||!played)return '次の一手を盤上で試しましょう。';
  const recommended=describe(prev.st,best.m);
  const tip=best.v>=99995?'詰みを狙える手です。':best.check?'王手をかけ、相手の応手を絞れます。':
    prev.st.b[best.m.to]?name(prev.st.b[best.m.to].t,-prev.st.turn)+'を取り、持駒を活用できます。':
    best.m.promote?'敵陣で成って、駒の働きを広げられます。':
    best.m.drop?'持駒を使って、駒の利きを増やします。':
    prev.check?'王手を外して玉の安全を確かめます。':'駒を動かした後の利きと、相手の持駒を比べましょう。';
  const good=best.v-played.v<=12;
  return report.depth+'手読みの目安。'+(good?'候補の一手です。':recommended.code+'（'+recommended.from+'）も候補。')+tip;
}
