import {curriculum,samples} from './goals.js';
// Each headline has a single, stable unit. Do not merge times with points
// or easier and harder course layouts just because the label matches.
export const headlines={
  ...Object.fromEntries(curriculum.map(id=>[id,samples.includes(id)
    ?['strength','CPU勝利','']:['study','自力で正解','問']])),
  ...Object.fromEntries(['03','04','11'].map(no=>['sector-'+no,['escaped','生還','']])),
  'life-jackpot':['harborscore','灯台通り編','pt'],
  'baseball-jackpot':['cup','青波カップ','pt'],
  'dungeon-jackpot':['classic','通常探索の討伐数','体'],
  'sky-stack':['perfect','建設で三つ星',''],
  'five-bomber':['full','全駅で三つ星',''],
  'trick-shot':['aim','光の輪','pt'],
  'croon':['full','星座で三つ星',''],
  'asobi-island':['postmarks','消印','競技'],
  gymkhana:['full','港の三つ星',''],
  'steel-ball':['finish','鋳造の三つ星',''],
  'treasure-rail':['perfect','五つ星の旅',''],
  'kanji-travelers':['voyage','星渡り航路','点'],
  'grand-prix':['diversity','1大会で','種目'],
  'medal-pusher':['light','ナイトパレード','点'],
};
export function showMark(j,id){
  const [field,caption,unit]=headlines[id];
  const n=j.best[id+'.'+field];
  if(!Number.isSafeInteger(n)||n<0)return '';
  if(field==='strength')return n>0&&n<=3?caption+' '+['','入門','標準','上級'][n]:'';
  if(!unit)return n===1?caption+' 達成':'';
  return caption+' '+n.toLocaleString('ja-JP')+unit;
}
export function seasonal(state,today,games,extended){
  const day=Date.parse(today+'T00:00Z')/86400000;
  const week=day-((day+3)%7);
  const monday=new Date(week*86400000).toISOString().slice(0,10);
  const core=state.journey,now=core.date===today?core.daily:{};
  const index=day%extended.length;
  const game=extended[index];
  const skills={
    'sky-stack':['site','工務店でひと区画、建設に挑戦'],
    'five-bomber':['tickets','星継ぎ鉄道で選んだ区間の各駅に星をつける'],
    'trick-shot':['clock','タイムアタックでゴール'],
    croon:['chart','星座の台で結果を見る'],
    gymkhana:['coast','港の常設コースで完走'],
    'steel-ball':['line','鋳造ラインの結果を見る'],
    'treasure-rail':['express','星図の特急で運行結果を見る'],
    'kanji-travelers':['crew','従来コースの一つをクリア'],
    'medal-pusher':['park','通常台で回収してタイトルへ戻る'],
    'life-jackpot':['harbor','灯台通り編の結末を見る'],
    'baseball-jackpot':['pennant','青波カップの大会結果を見る'],
    'dungeon-jackpot':['classic','通常探索で1体以上倒して結果を見る'],
    'sector-03':['escaped','百貨店で無事に退勤'],
    'sector-04':['escaped','逆送試験で生還'],
  };
  const [key,hint]=skills[game]||(samples.includes(game)?['finished','CPUと一局、最後まで対戦']:['study','ヒントなしで一問解く']);
  const weekGames=new Set(state.recent
    .filter(e=>e.action==='clear'&&e.time>=week*86400000-32400000&&e.time<(day+1)*86400000-32400000)
    .map(e=>e.game));
  const out=[
    {id:'itinerary',title:games[game].name,game,description:hint,icon:'◎',target:1,current:now[game+'.'+key]||0,bonus:30},
    {id:'goals',period:monday,title:'今週の二冠',description:'月曜から日曜までに2作品でクリアを記録',icon:'◇',target:2,current:weekGames.size,bonus:55},
  ];
  const newVisit=Object.entries(now).find(([k,v])=>k.endsWith('.discovery')&&v===1);
  if(newVisit||Object.keys(games).some(k=>!state.games[k]&&!core.best[k+'.observed']))
    out.push({id:'discover',title:'一歩、外へ',description:'このプロフィールで初めての作品に挑戦',icon:'＋',
      target:1,current:+!!newVisit,bonus:15,...(newVisit?{}:{game:Object.keys(games).find(k=>k!=='sector-11'&&!state.games[k]&&!core.best[k+'.observed'])})});
  const dates=today.slice(5);
  if(dates>='12-24'&&dates<='12-31'){
    const start=today.slice(0,4)+'-12-24';
    out.push({id:'solstice',period:start,game:'new-year-jump',title:'八夜のカウントダウン',
      description:'12/24〜31に年越しジャンプで1回遊ぶ',icon:'✦',target:1,bonus:30,
      current:+state.recent.some(e=>e.game==='new-year-jump'&&e.action==='start'&&
        e.time>=Date.parse(start+'T00:00+09:00')&&e.time<(day+1)*86400000-32400000)});
  }
  return out;
}
export const extraAxes={
  '正確性':[['trick-shot.aim',1000]],
  '知識':[['kanji-travelers.voyage',14000]],
  '戦略性':curriculum.map(id=>[id+'.strength',3]),
};
