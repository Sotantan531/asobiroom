export const names=Object.freeze({
  reversi:'3Dリバーシ',shogi:'将棋',chess:'チェス',go:'囲碁',gomoku:'五目並べ',
  'connect-four':'四目落とし','cube-four':'立体四目',backgammon:'バックギャモン',
  checkers:'チェッカー','diamond-game':'ダイヤモンドゲーム','marble-push':'マーブルプッシュ',
  'labyrinth-duel':'迷路対決','kingdom-wars':'キングダムウォーズ',
  'gravity-balance':'重力バランス','balance-tower':'バランスタワー'
});
export const hasGame=id=>typeof id==='string'&&Object.hasOwn(names,id);
export const entry=id=>hasGame(id)?'/dev/refresh/'+(id==='shogi'||id==='reversi'?'':'labs/')+id+'/':null;
export const phrase=['よろしく！','もう一回！','ナイス！','ありがとう！','おつかれ！','ちょっと待って！'];
export const root='/dev/platform/table/';
export const protocol='asobi.table.v1';
export const idle=30*60*1000,grace=90000;
export const side=(m,i)=>m?.seats.indexOf(i)+1||0;
export const player=i=>Number.isInteger(i)?'P'+(i+1):'未定';
export function className(value,games){
  if(!games)return '未対局';
  if(games<5)return '仮レート';
  return value<1440?Math.min(10,Math.ceil((1440-value)/60))+'級':
    ['初','二','三','四','五','六','七','八'][Math.min(7,Math.floor((value-1440)/90))]+'段';
}
export const variant=(game,options={})=>{
  const size=game==='go'&&[9,13,19].includes(options?.size)?options.size:9;
  const restricted=(game==='gomoku'||game==='backgammon')&&options?.restricted===true;
  const timed=game==='shogi'&&options?.timed===true;
  return {size,restricted,timed};
};
export const ruleNote=(game,options)=>{
  if(game==='go')return options.size+'路・白コミ6.5・石と地の合計';
  if(game==='gomoku')return options.restricted?'黒の禁じ手あり':'自由五目';
  if(game==='shogi')return options.timed?'各3分＋秒読み30秒':'時間制限なし';
  if(game==='backgammon')return options.restricted?'両方の目を使う・大きい目優先':'出目は自由に選択';
  return '先手・後手の2人対戦';
};
export const rankDetails='対局数とレート・段級位を匿名で同室に表示します。端末には作品別の専用キーを保存し、サーバーでは最後の集計から90日間記録します。共通プロフィールは使用しません。';
