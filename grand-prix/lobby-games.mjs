// Public descriptions shared by the room, the on-device record and
// the service. No credentials, routes supplied by players or free text.
import {events} from './rules.mjs';
export const version='asobi.lobby.v1';
export const series='series';
const tables={
  reversi:['3Dリバーシ','相手の石を挟んで返そう。角が勝負の分かれ目。','standard'],
  shogi:['将棋','持ち駒を打ち、相手の玉を追い詰めよう。','timed'],
  chess:['チェス','駒の利きを重ねてチェックメイト。','standard'],
  go:['囲碁','石をつないで陣地を広げよう。','size'],
  gomoku:['五目並べ','縦・横・斜めに5つ。黒の禁じ手を選べます。','restricted'],
  'connect-four':['四目落とし','上からコマを落とし、先に4つをつなごう。','standard'],
  'cube-four':['立体四目','奥行きにも注意。空間を横切る4つを狙おう。','standard'],
  backgammon:['バックギャモン','サイコロを振り、相手より先に全ての駒を上げよう。','restricted'],
  checkers:['チェッカー','飛び越えて駒を取り、奥へ進んで昇格。','standard'],
  'diamond-game':['ダイヤモンドゲーム','連続ジャンプで向かいの陣地へ移ろう。','standard'],
  'marble-push':['マーブルプッシュ','数で押し勝って相手の玉を外へ。','standard'],
  'labyrinth-duel':['迷路対決','壁を置くか、駒を進めるか。向かいの端まで競争。','standard'],
  'kingdom-wars':['キングダムウォーズ','兵士・騎兵・砲台で敵の城を攻め落とそう。','standard'],
  'gravity-balance':['重力バランス','重さの偏りを読んでバランスを保とう。','standard'],
  'balance-tower':['バランスタワー','支えを見極めて1本抜こう。崩れたら負け。','standard']
};
const modes=[
  ['five-bomber','rail-race','星継ぎ鉄道','3駅で15の言葉を集め、合計点を競おう。','match'],
  ['five-bomber','rail-crew','星継ぎ鉄道','1人ずつ言葉をつないで、3駅分の客車を満席にしよう。','coop'],
  ['choice-ten','duel','2択ラッシュ','同じ20問の合計点。5連続正解でフィーバー。','match'],
  ['choice-ten','relay','2択ラッシュ','1問ずつ交代して20連続正解を狙おう。','coop'],
  ['dobon-quiz','duel','ドボンクイズ','ハズレを避けて正解を積み重ねよう。','match'],
  ['dobon-quiz','relay','ドボンクイズ','交代で選び、ドボンを避けよう。','coop'],
  ['trick-shot','studio-crew','光の輪','ハンガーを投げ、3つの部屋でそれぞれのベストを持ち寄ろう。','coop']
];
const locationFor=game=>({
  reversi:'reversi/index.html',shogi:'shogi/index.html','choice-ten':'choice-ten/play.html',
  'dobon-quiz':'dobon-quiz/index.html','five-bomber':'next/five-bomber/index.html',
  'trick-shot':'labs/trick-shot-room/index.html'
})[game]||'labs/'+game+'/index.html';
const list=[{key:series,kind:series,title:'グランプリ',note:'複数の競技を遊び、総合得点を競います。'}];
for(const [game,info] of Object.entries(events)){
  const title=game==='darts'?'ダーツ':info.title;
  list.push({key:game,game,kind:'single',title,note:info.mode});
}
for(const [game,[title,note,setup]] of Object.entries(tables))
  list.push({key:game,game,kind:'table',title,note,setup});
for(const [game,mode,title,note,kind] of modes)
  list.push({key:game+'/'+mode,game,mode,kind,title,note});
for(const row of list){
  if(row.kind!=='series'&&row.kind!=='single')row.path='/dev/refresh/'+locationFor(row.game);
  Object.freeze(row);
}
export const catalogue=Object.freeze(list);
export const choice=key=>typeof key==='string'&&catalogue.find(row=>row.key===key);
export const uid=v=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(v);
export const seated=members=>members.filter(m=>!m.watch).sort((a,b)=>a.name.localeCompare(b.name));
export const isParty=kind=>kind==='match'||kind==='coop';
export const isGuest=kind=>kind==='table'||isParty(kind);
export const optionFor=(key,value={})=>{
  const spec=choice(key);
  return {size:spec?.setup==='size'&&[9,13,19].includes(value?.size)?value.size:9,
    restricted:spec?.setup==='restricted'&&value?.restricted===true,
    timed:spec?.setup==='timed'&&value?.timed===true};
};
export const optionName=(key,opts)=>{
  const spec=choice(key);
  if(spec?.setup==='size')return opts.size+'路・白コミ6.5';
  if(key==='gomoku')return opts.restricted?'黒の禁じ手あり':'自由五目';
  if(key==='backgammon')return opts.restricted?'両方の目・大きい目優先':'出目の選択は自由';
  if(key==='shogi')return opts.timed?'各3分＋秒読み30秒':'持ち時間なし';
  return 'フリー対戦';
};
