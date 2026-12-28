// Presentation parameters. This module has no Three.js or DOM dependency.
// The network and save formats are sparse, normalized deviations from the
// neutral pose. The motion solver uses immutable expanded values.
export const groups = {
  '基本姿勢': {
    stance:'足幅', toes:'足の開き', balance:'重心', posture:'胴の立て方', chest:'胸の張り',
    shoulder:'肩の高さ', neck:'首の伸び', gaze:'物見の深さ', turnSpeed:'物見の速さ',
    stature:'身長', build:'体格', reach:'腕の長さ',
  },
  '弓構え': {
    circle:'円相', elbows:'両肘の張り', readyHeight:'弓の高さ', hookSpeed:'取り懸けの速さ',
    hookDepth:'取り懸けの深さ', setGrip:'手の内を整える速さ', turnAt:'物見の時機', wait:'構えの間',
  },
  '打起し': {
    raise:'打起しの高さ', liftSpeed:'打起しの速さ', start:'初動の速さ', accel:'加減速', length:'両腕の伸び',
    pause:'打起し後の間', level:'左右の拳の高低差', cant:'弓の傾き',
  },
  '大三': {
    high:'大三の高さ', wide:'大三の広さ', handHeight:'馬手拳の高さ', handBack:'馬手拳の位置',
    elbowHeight:'馬手肘の高さ', elbowSpread:'馬手肘の張り', press:'押し開き', setPalm:'手の内の締め',
    transition:'大三への速さ', stop:'大三の間', restart:'引分けへの移り',
  },
  '引分け': {
    speed:'全体の速さ', early:'序盤の速さ', middle:'中盤の速さ', late:'終盤の速さ',
    push:'押し引きの配分', elbowPath:'馬手肘の軌道', pullPath:'馬手拳の軌道', bowPath:'弓手の軌道',
    scapula:'肩の開き', chestOpen:'胸の開き', descent:'矢の下ろし方', settling:'会への収まり',
  },
  '会': {
    hold:'会の長さ（CPU・再生）', breathing:'呼吸', sway:'微動', extension:'伸び合い', fit:'詰合い',
    mouth:'口割り', cheek:'頬付け', fist:'馬手拳の角度', elbow:'馬手肘の位置', steady:'弓手の安定', brake:'会の直前の減速',
  },
  '離れ': {
    release:'小離れ 〜 大離れ', trail:'馬手拳の軌道', travel:'移動距離', direction:'上下の方向',
    spread:'馬手肘の開き', snap:'鋭さ', releaseSpeed:'離れの速さ', expand:'左右の伸び', recoil:'反動', follow:'残心への移り',
  },
  '残心': {
    finishHeight:'馬手拳の高さ', finishElbow:'肘の高さ', finishWidth:'腕の開き', finishPush:'弓手の押し',
    bowTilt:'弓の傾き', linger:'残心の長さ', lower:'弓倒しの速さ', gazeBack:'物見を戻す速さ',
  },
  '馬手': {
    twist:'回内の強さ', hookTwist:'取り懸け', readyTwist:'弓構え', raiseTwist:'打起し', highTwist:'大三',
    earlyTwist:'引分け前半', lateTwist:'引分け後半', holdTwist:'会', snapTwist:'離れ', endTwist:'残心',
  },
  '手の内': {
    index:'人差し指の曲げ', thumb:'親指の曲げ', wrap:'三指の巻き', middleGrip:'中指', ringGrip:'薬指',
    pinky:'小指の締め', size:'手の内の大きさ', pressure:'上押し', heel:'角見の働き',
  },
  '弽': { glove:'弽の種類', color:'鹿革の色' },
  '弓返り': {
    rotationSpeed:'回転の速さ', rotation:'返りの角度', delay:'回り始め', inertia:'慣性', slip:'滑り', damp:'振動の減衰',
  },
};
export const gloveColors = {brown:'茶', tan:'薄茶', dark:'濃茶', ivory:'白', ink:'黒'};
export const presets = {
  '基本射形': {},
  'ゆったりとした射': {liftSpeed:-.65, speed:-.8, wait:.6, hold:.42, start:-.2, stop:.47, lower:-.55, linger:.6},
  '鋭い射': {liftSpeed:.55, speed:.72, transition:.4, early:.55, snap:.75, releaseSpeed:.8, rotationSpeed:.52, recoil:.26},
  '伸びのある射': {length:.56, press:.4, scapula:.6, high:.38, extension:.8, expand:.8, release:.45, hold:.45, chest:.35},
  'コンパクトな射': {stance:-.35, circle:-.33, high:-.5, wide:-.55, release:-.85, travel:-.36, size:-.54, index:.48},
  '大きく引く射': {stance:.35, circle:.41, high:.63, raise:.6, wide:.64, release:.8, travel:.28, spread:.36, press:.43},
  '安定感のある射': {start:-.25, stop:.37, brake:.55, breathing:-.15, sway:-.6, steady:.68, hold:.56, damp:.62},
  '大学弓道風': {start:.25, liftSpeed:.24, speed:.28, high:.37, wait:-.36, hold:.14, release:.44, twist:.25, rotationSpeed:.52},
};
const keys = Object.values(groups).flatMap(g=>Object.keys(g)).filter(k=>k!=='glove' && k!=='color');
const neutral = Object.freeze({...Object.fromEntries(keys.map(k=>[k,0])),glove:3,color:'brown'});
const cache = new WeakMap();
const bounded = x=>Math.max(-1,Math.min(1,x));
export function normalizeForm(data) {
  const p = {};
  if (!data || typeof data!=='object' || Array.isArray(data)) return p;
  if (data.glove===4) p.glove=4;
  if (typeof data.color==='string' && Object.hasOwn(gloveColors,data.color) && data.color!=='brown') p.color=data.color;
  for(const k of keys) {
    const n=Number.isFinite(data[k]) ? Math.round(bounded(data[k])*100)/100 : 0;
    if (n) p[k]=n;
  }
  return p;
}
// Replace (never mutate) person.shooting when editing a pose.
export function formFor(person) {
  const raw=person?.shooting;
  if (!raw || typeof raw!=='object') return neutral;
  if (!cache.has(raw)) cache.set(raw,Object.freeze({...neutral,...normalizeForm(raw)}));
  return cache.get(raw);
}

export function randomForm(rng=Math.random) {
  const options = Object.values(presets);
  const p={...options[Math.floor(rng()*options.length)]};
  const dev=()=>rng()+rng()-1;
  // Correlate features within a phase, not with skill or hit rate.
  const height=dev(), rhythm=dev(), open=dev();
  for(const [keys,bias] of [
    [['high','raise','elbowHeight'],height],
    [['liftSpeed','speed','rotationSpeed','transition'],rhythm],
    [['circle','wide','release','spread'],open],
    [['twist','index','hold','stop','pressure','breathing','heel','posture','snap','finishHeight'],0],
  ]) for(const k of keys) p[k]=bounded((p[k]||0)+.45*bias+.54*dev());
  p.glove=rng()<.32?4:3;
  p.color=['brown','tan','brown','dark','ivory','ink'][Math.floor(rng()*6)];
  return normalizeForm(p);
}

export function timingFor(person, shotIndex=0) {
  const f=formFor(person);
  const noise=.028*Math.sin((shotIndex+1)*3.73+5*f.wide+7*f.twist);
  return {
    prep:1+.14*f.wait-.05*f.hookSpeed+noise,
    uchi:1-.25*f.liftSpeed+.09*f.pause-noise,
    hiki:1-.23*f.speed+.12*f.stop-.08*f.transition+noise,
    kai:1+.42*f.hold+1.5*noise, zanshin:1+.27*f.linger+noise, lower:1-.22*f.lower,
  };
}
