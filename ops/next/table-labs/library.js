// Load only the rules used by this game. Source maps and fixture data
// never appear in a game page.
export const controls={
  'backgammon':'出目の研究','chess':'戦術問題', 'go':'定石・基本形', 'gomoku':'詰め五目',
  'connect-four':'詰め四目', 'cube-four':'立体詰め',
};
export async function openRules(slug){
  switch(slug) {
    case 'backgammon':return (await import('./backgammon.js')).backgammon;
    case 'chess':return (await import('./chess.js')).chess;
    case 'go':return (await import('./go.js')).go;
    case 'connect-four':case 'cube-four':case 'gomoku':
      return (await import('./lines.js')).lineGame(slug);
    default:throw Error('Unsupported study '+slug);
  }
}
export async function lessons(slug,model) {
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
