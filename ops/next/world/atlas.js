// Clockwise from the gate. Each ticket leads to the existing game, including
// the stand-alone previews. Nothing is marked visited by merely opening a link.
export const parks=[
  ['flight','風のスタジアム','スポーツ','狙いを決めて一投。次はタイムを削ろう。','#ee552a','kyudo bowling darts billiards homerun-impact gymkhana'],
  ['orbit','月の遊園地','アーケード','軌道や転がり、わずかな力加減で決まる6作品。','#d83882','steel-ball croon medal-pusher hanger-toss trick-shot gravity-crash'],
  ['rainbow','虹の天文台','クイズ','速さとひらめきが頼りの、知識の旅。','#187ace','zero-dive choice-ten dobon-quiz five-bomber treasure-rail kanji-travelers'],
  ['hush','霧の岬','ホラーと探索','暗い廊下の向こうに、隠れた出口を探そう。','#7750c9','sector-01 sector-02 sector-03 sector-04 sector-11 dungeon-jackpot'],
  ['festival','祝祭通り','パーティー','大勢で盛り上がる勝負から、運試しの一回まで。','#bc4629','grand-prix asobi-island otoshidama-gacha new-year-jump life-jackpot baseball-jackpot'],
  ['castle','風見の城','ボード','相手の狙いを読んで、盤上の流れを変えよう。','#4555ce','chess checkers diamond-game backgammon labyrinth-duel kingdom-wars'],
  ['spring','翡翠の庭','ボード','次の一手をめぐる、静かな駆け引き。','#008769','shogi reversi go gomoku connect-four cube-four'],
  ['gem','ひらめき鉱山','パズルと瞬発力','連鎖とバランス、一瞬の判断を楽しもう。','#087d99','crystal-pop gunman sky-stack marble-push gravity-balance balance-tower']
].map(([id,name,kind,description,color,ids],i)=>{
  const a=i*Math.PI/4;
  return {id,name,kind,color,description,ids:ids.split(' '),x:Math.sin(a)*12,z:Math.cos(a)*12,i};
});
export const sky=['朝日の港','青空','夕焼け','月夜'];
export const times=['自動','朝','昼','夕','夜'];
export function season(at=Date.now()){
  const d=new Date(at+32400000),m=d.getUTCMonth(),hour=d.getUTCHours();
  const k=Math.floor((m+1)%12/3);
  return {at,key:d.toISOString().slice(0,7),jst:d.toISOString().slice(0,10),
    light:hour<5||hour>=19?3:hour<8?0:hour<16?1:2,palette:k,
    title:['初日の出の港','雪灯りの丘','つぼみの庭','花吹雪の道','青葉めぐり','水辺の小道',
      '星まつり','灯ろうの宵','月見の浜辺','仮装パレード','色づく園路','冬の星明かり'][m]};
}
export function today(at) {
  // A uniform, UTC+9 walk; a note on each of four distinct islands.
  const s=season(at);
  let y=Number(s.jst.replaceAll('-',''));
  function draw(n){
    y=(Math.imul(1664525,y)+1013904223)>>>0;
    return Math.floor(y*n/4294967296);
  }
  const all=parks.slice();
  return Array.from({length:4},()=>{
    const p=all.splice(draw(all.length),1)[0];
    return {i:p.i,game:p.ids[draw(p.ids.length)]};
  });
}
