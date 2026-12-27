import {has,ages} from './chronicle.js';

// The original career/goal epilogue is still awarded separately.
export const paths=[
  ['comet','空と海の境界','5歳の星図を観測に使い、三つの灯りを各8以上にして点灯式へ。',
    (c,[a,b,d])=>has(c,'festival')&&c.capsule===1&&has(c,'beacon')&&Math.min(a,b,d)>=8,
    s=>s.origin+'から見える海に、もう一つ空ができた。5歳の星図のいちばん端に、みんなで新しい星を描き込んだ。'],
  ['wind','風の通学路','16歳の発電機から本物の風車を作り、点灯式を開く。',
    c=>has(c,'festival')&&has(c,'dynamo')&&has(c,'wind'),
    s=>'坂を登る自転車の音が聞こえる。灯台をともした小さな車輪は、今は'+s.origin+'の風で学校に電気を送っている。'],
  ['rail','夜をかける一番列車','海外の暮らしを経て、街に点灯式を届ける。',
    (c,x,s)=>has(c,'festival')&&s.abroad,
    s=>s.city+'から届いた光を合図に、町を離れていた人たちが一番列車を降りた。「おかえり」。駅にその声が何度も響いた。'],
  ['book','閉館時間のない文庫','旧灯台守の家を街の文庫にして点灯式を開く。',
    c=>has(c,'festival')&&has(c,'house')&&has(c,'open'),
    ()=>'夏の最後のページで、子どもの手が止まった。「続きは明日ね」。灯台守の家には、今も夜ごとに誰かの物語が集まる。'],
  ['port','海を渡る千の灯り','街の灯りを4以上にして点灯式を開く。',
    c=>has(c,'festival'),
    s=>'商店街の光をたどった船が帰ってきた。'+s.coast.buddy+'と手を振り、また来年もここで待とうと約束した。'],
  ['school','二つ並んだ看板','後輩を育てた仕事場で、鍵を渡す。',
    c=>has(c,'torch')&&has(c,'apprentice'),
    s=>'看板に並ぶ二つの名前。年下の'+s.job+'が笑った。「最初に教わったこと、今度は私が伝えます」'],
  ['dream','あの日の夢のとなり','夢をかなえて大きな仕事場の鍵を渡す。',
    (c,x,s)=>has(c,'torch')&&has(c,'business')&&s.fulfilled,
    s=>'「'+s.dream+'」。新しい名刺の裏に、幼い頃の文字をそのまま刷った。後輩が大事そうに一枚持ち帰った。'],
  ['craft','桟橋の親方','研修を生かした仕事で仕事の灯りを13以上にし、鍵を渡す。',
    (c,[,b])=>has(c,'torch')&&c.paid&&b>=13,
    s=>s.coast.training+'の研修で使ったノートを見せると、弟子が身を乗り出した。古い桟橋にもう一つ工房が建つ。'],
  ['relay','店じまいの、その先','職場の鍵を後輩に託す。',
    c=>has(c,'torch'),
    s=>'鍵を渡して海辺を歩く。'+s.job+'の明日は、誰かと一緒に作れる。明かりの残る仕事場を一度だけ振り返った。'],
  ['cat','町で一番小さな灯台守','港の猫と、子どものいる食卓を囲む。',
    (c,x,s)=>c.cat&&s.children>0,
    ()=>'テーブルの下で猫が丸くなっている。小さな手でなでると、海を渡る汽笛に応えるように喉を鳴らした。'],
  ['letter','宛名の通りに','手紙を埋め、ひなたと過ごし、大人になって二人で読み返す。',
    c=>c.capsule===0&&has(c,'friend')&&has(c,'capsule'),
    ()=>'ひなたが笑う。「5歳の君、未来が見えてたんだね」。今度は二人で、50歳の自分たちに手紙を書いた。'],
  ['family','増えていく椅子','新しい家族を迎え、絆の灯りを13以上にして食卓を囲む。',
    (c,[a],s)=>a>=13&&(s.married||s.children>0),
    s=>'夕飯を並べて椅子を数え直す。'+s.family+'。ここから始まる話もきっと長くなる。'],
  ['garden','海の庭の休日','庭付きの家で絆の灯りを7以上にして食卓を囲む。',
    (c,[a])=>a>=7&&c.estate==='house',
    ()=>'庭のテーブルに集まったみんなで、波の音を聞きながら朝食を食べた。予定を決めない、ぜいたくな日曜日。'],
  ['supper','潮風の晩ごはん','大切な人に明かりを届ける。',
    ()=>true,
    s=>s.coast.buddy+'がお土産を抱えて階段を上がってきた。窓の向こうで灯台が光る。今夜は帰る時間を気にせずに話そう。']
];
export function finale(s){
  const c=s.coast;
  if(c.log.length!==ages.length)throw Error('Not at the lighting ceremony');
  const [id,title,, ,describe]=paths.find(row=>row[3](c,c.light,s));
  return {id,title,text:describe(s)};
}
export function postcard(s,r,at=Date.now()){
  const ending=finale(s);
  return {id:s.runId,at,coast:s.coast,ending,score:r.score,career:r.ending,
    city:s.origin,job:s.job,home:s.home,family:s.family,income:s.stats.年収,assets:s.stats.資産};
}
