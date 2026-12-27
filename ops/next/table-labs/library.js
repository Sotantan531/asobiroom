// Load only the rules used by this game. Source maps and fixture data
// never appear in a game page.
export const controls={
  'balance-tower':'支えの研究',
  'checkers':'連続取り','kingdom-wars':'攻城問題','diamond-game':'跳び石問題',
  'marble-push':'押し込み問題','labyrinth-duel':'壁の研究','gravity-balance':'重さの問題',
  'backgammon':'出目の研究','chess':'戦術問題', 'go':'定石・基本形', 'gomoku':'詰め五目',
  'connect-four':'詰め四目', 'cube-four':'立体詰め',
};
export const aids={
  'balance-tower':'選んだブロックを抜いたときの重心と支えの目安を表示します。赤は崩れやすい場所、黄は注意です。',
  'checkers':'取れる相手に赤い輪。さらに取れるかキングになれる着地点に金の輪を表示します。',
  'kingdom-wars':'敵の利きに赤い印を表示。城に届く敵の駒を金の輪で知らせます。',
  'diamond-game':'最初の着地点は水色。連続ジャンプで届く場所も金の点で示します。',
  'marble-push':'押すとき支える味方に金の輪。盤外へ落とせる相手には赤い二重の輪を表示します。',
  'labyrinth-duel':'相手の駒を除いた最短経路を先手は金、後手は水色で表示。仮置き中も変化します。',
  'gravity-balance':'負荷が減る場所に水色の輪、12以上に金の点、15を超える場所に赤いバツが付きます。',
};
export async function openRules(slug){
  switch(slug) {
    case 'balance-tower':return (await import('./tower.js')).tower;
    case 'checkers':return (await import('./checkers.js')).checkers;
    case 'kingdom-wars':return (await import('./kingdom.js')).kingdom;
    case 'diamond-game':return (await import('./diamond.js')).diamond;
    case 'marble-push':return (await import('./marble.js')).marble;
    case 'labyrinth-duel':return (await import('./labyrinth.js')).labyrinth;
    case 'gravity-balance':return (await import('./gravity.js')).gravity;
    case 'backgammon':return (await import('./backgammon.js')).backgammon;
    case 'chess':return (await import('./chess.js')).chess;
    case 'go':return (await import('./go.js')).go;
    case 'connect-four':case 'cube-four':case 'gomoku':
      return (await import('./lines.js')).lineGame(slug);
    default:throw Error('Unsupported study '+slug);
  }
}
export async function lessons(slug,model) {
  if(slug==='balance-tower'){
    const {examples}=await import('./tower-book.js');
    return examples.map(row=>({...row,init:()=>model.initial()}));
  }
  if(aids[slug])return (await import('./tactics.js')).tasks(slug,model);
  if(slug==='backgammon'){
    const {openings}=await import('./dice.js');
    return openings.map(row=>({...row,init:()=>model.initial()}));
  }
  if(slug==='chess'){
    const [{patterns},{fromPosition}]=await Promise.all([import('./chess-book.js'),import('./chess.js')]);
    return patterns.map((row,i)=>({
      ...row,title:(i+1)+'　'+(row.fen.includes(' w ')?'白':'黒')+'　'+Math.ceil(row.proof.length/2)+'手でメイト',
      note:'自分の手は毎回チェック。最短の手順でキングの逃げ道をふさぎましょう。',
      init:()=>fromPosition(row.fen)
    }));
  }
  if(slug==='go'){
    const {joseki}=await import('./go-book.js');
    return joseki.map((row,i)=>({...row,title:(i+1)+'　'+row.title,init:()=>model.initial(row)}));
  }
  const {shots}=await import('./line-book.js');
  return shots[slug].map((row,i)=>({...row,title:(i+1)+'　'+row.proof.length+'手詰',
    note:row.proof.length===1?'次の一手でそろえましょう。':row.proof.length===3?
       '相手がどちらを止めてもそろう二つの狙いを作りましょう。':
       '相手に一手受けさせて、二つの狙いを作りましょう。',
    init:()=>row.moves.reduce((p,m)=>model.play(p,m),model.initial())
  }));
}
