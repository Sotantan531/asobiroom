import { initial, types, base, kanji, signIndex } from '../../shogi/rules.js?v=20261220';
import { square, player, name } from '../../shogi/notation.js?v=20261220';
import { $, download } from '../table-core/records.js';
import { sfen, parseSfen, decode, errorAt, stock, valid } from './record.js';

export function handsText(st,s) {
  const hand=st.h[signIndex(s)];
  const list=types.filter(t=>hand[t]).map(t=>kanji[t]+(hand[t]>1?hand[t]:''));
  return player(s)+' '+(list.join(' ')||'なし');
}

export function editor({ viewer, note, adopt, cancel }) {
  let draft, mode, origin;
  const piece=$('editPiece');
  for(const type of Object.keys(kanji))piece.add(new Option(name(type,-1),type));
  piece.add(new Option('消しゴム','remove'));
  const bind=(id,fn)=>{ $(id).onclick=fn; };
  const side=()=>+$('editSide').value;

  function preview(message) {
    viewer.reset(draft.b);
    $('editTurn').value=draft.turn;
    $('editHands').textContent=handsText(draft,1)+'　/　'+handsText(draft,-1);
    const t=piece.value;
    const hand=t!=='remove' && t!=='K' && t[0]!=='+';
    $('editAdd').disabled=!hand || stock(draft)[t]<1;
    $('editRemove').disabled=!hand || !draft.h[signIndex(side())][t];
    const error=errorAt(draft);
    $('editApply').disabled=!!error;
    note(error||message||'種類を選び、盤をタップして配置。持駒は未使用の駒から加えられます。');
  }
  function open(st) {
    draft=structuredClone(st);
    piece.value='P';
    preview();
  }
  function put(i) {
    if(i<0||i>=81)return;
    const t=piece.value;
    if(t==='remove') {
      draft.b[i]=null;
      return preview(square(i)+'の駒を外しました。');
    }
    const s=side();
    const prev=draft.b[i];
    const same=prev&&prev.t===t&&prev.s===s;
    if(same) {
      draft.b[i]=null;
      return preview('同じ駒をタップして外しました。');
    }
    if(t==='K'){
      const from=draft.b.findIndex(p=>p?.s===s&&p.t==='K');
      if(from!==-1)draft.b[from]=null;
    } else if(!stock(draft)[base(t)] && base(prev?.t||'')!==base(t)) {
      return note('この種類の駒を使い切っています。先に盤や持駒から一枚外してください。');
    }
    draft.b[i]={t,s};
    preview(square(i)+'に'+player(s)+'の'+name(t,s)+'を配置しました。');
  }
  function changeHand(n) {
    const s=side(), t=piece.value;
    if(!types.includes(t)||n>0&&!stock(draft)[t]||n<0&&!draft.h[signIndex(s)][t])return;
    draft.h[signIndex(s)][t]+=n;
    preview();
  }
  function showText(text, forGame=false) {
    mode=forGame?'game':'position';
    origin=text;
    $('salonTextTitle').textContent=forGame?'棋譜の読み込み':'SFENで局面を読み書き';
    $('salonTextArea').value=text;
    $('salonTextStatus').textContent=forGame?'出力した棋譜の「position sfen …」行を貼り付けてください。':
      'SFENは盤面、手番、持駒、手数の順です。';
    $('salonTextSave').hidden=forGame;
    $('salonText').showModal();
    $('salonTextArea').select();
  }
  bind('salonTextClose',()=>$('salonText').close());
  bind('salonTextSave',()=>download('shogi-position.sfen',origin));
  bind('salonTextApply',()=>{
    const src=$('salonTextArea').value.trim();
    try {
      if(mode==='game'){
        const text=src.split('\n').map(s=>s.trim()).find(s=>s.startsWith('position '));
        if(!text)throw Error('position で始まる行を確認してください。');
        const [from,moves='']=text.split(' moves ');
        const record={ kind:'study',origin:from==='position startpos'?sfen(initial()):from.replace(/^position sfen /,''),
          moves:moves?moves.trim().split(/\s+/):[] };
        if(!valid(record))throw Error('USIの指し手を確認してください。上限は768手です。');
        const loaded=decode(record);
        $('salonText').close();
        adopt(loaded);
      } else {
        draft=parseSfen(src);
        $('salonText').close();
        preview('局面を読み込みました。');
      }
    } catch(e) { $('salonTextStatus').textContent=e.message; }
  });
  bind('editSFEN',()=>showText(sfen(draft)));
  bind('editRemove',()=>changeHand(-1));
  bind('editAdd',()=>changeHand(1));
  bind('editErase',()=>{ piece.value='remove'; preview('盤をタップして駒を外せます。'); });
  bind('editClear',()=>{draft=initial();draft.b=draft.b.map(p=>p?.t==='K'?p:null);preview();});
  bind('editReset',()=>{draft=initial();preview();});
  bind('editBack',cancel);
  bind('editApply',()=>{
    const error=errorAt(draft);
    if(error)return note(error);
    adopt(decode({origin:sfen(draft),moves:[]}));
  });
  $('editTurn').onchange=()=>{draft.turn=+$('editTurn').value;preview();};
  $('editSide').onchange=piece.onchange=()=>preview();
  return {open,put,importGame:()=>showText('',true)};
}
