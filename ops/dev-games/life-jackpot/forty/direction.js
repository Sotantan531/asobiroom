// Visual plans are pure lookups. They never consume the simulation's random streams.
import { PEOPLE, MODES, JOBS, AGES } from './engine/index.js';
export const locations =
  '産院 子ども部屋 遊び場 海辺の坂 教室 体育館 春の校門 夜の机 競技場 文化祭 大学 研究室 スタジオ ラーメン店 駅前 交差点 オフィス 会議室 一戸建て 海辺の豪邸 都心の住宅 結婚式場 パリ 山里 夏の花火 宇宙軌道 未来都市 結晶の花 桜吹雪 恋の観覧車 炎の渦 ビル群 天空の階段 電脳高速道 砕ける闇 天空の門'.split(
    ' ',
  );
export const freezes =
  '瞬止・残響 瞬止・逆光 瞬止・封印 鼓動・消えた星 鼓動・予告状 鼓動・蒼雷 追憶・約束の朝 追憶・再会 追憶・未来への扉 運命再編'.split(
    ' ',
  );
export const colors = ['#e7f6ff', '#53acff', '#4dffad', '#cb82ff', '#ff4052', '#ffd560', '#ffbbf6'];
export const grades = '通常 チャンス 大チャンス 激アツ 確定 プレミアム 超プレミアム'.split(' ');
export const modeId = (name) => MODES.findIndex((m) => m.name === name);
export const ageTile = (age) => [0, 6, 12, 15, 18, 22, 29, 39, 99].findIndex((n) => age <= n);
export const costume = (job) => [0, 0, 3, 2, 5, 1, 7, 1, 6, 4, 8, 4][JOBS.find((j) => j.name === job)?.field] ?? 1;
export const personIndex = (key) => Object.keys(PEOPLE).indexOf(key);
export const homeTile = (r) =>
  /庵/.test(r.home)
    ? 23
    : /宇宙|未来人|異世界/.test(r.job)
      ? 25
      : /豪邸|スポーツカー/.test(r.home + r.car)
        ? 19
        : /アパート|マンション|電気/.test(r.home + r.car)
          ? 20
          : 18;
export const background = (h) => {
  let m = modeId(h.mode),
    a = h.age;
  if (m >= 0) return [27, 28, 29, 30, 31, 32, 33, 34, 35, 26, 25][m];
  if (a === 0) return 0;
  for (let [re, n] of [
    [/猫/, 3],
    [/宇宙|交信|星空/, 25],
    [/祭|花火/, 9],
    [/旅|世界|海外/, 22],
    [/挙式|結婚/, 21],
    [/自宅|マイホーム|食卓/, 18],
    [/部活|練習/, 5],
    [/試合|大会|陸上/, 8],
    [/試験|受験|入試/, 7],
    [/発明|研究/, 11],
    [/音楽|動画|配信/, 12],
    [/山|農/, 23],
    [/料理|ラーメン/, 13],
    [/会社|審査|契約/, 17],
  ])
    if (re.test(h.title + h.job)) return n;
  return [0, 1, 2, 3, 4, 5, 6, 9, 14, 10, 15, 16, 17, 15, 16, 18, 22, 26, 17, 24][AGES.indexOf(a)] ?? 26;
};
export function sprite(el, sheet, i) {
  let cols = 3,
    rows = 3;
  if (sheet === 'bg') {
    sheet += Math.floor(i / 9);
    i %= 9;
  }
  if (sheet === 'cut') {
    sheet += Math.floor(i / 8);
    i %= 8;
    cols = 2;
    rows = 4;
  }
  const x = i % cols,
    y = Math.floor(i / cols);
  const zoom = sheet.startsWith('cut') || sheet.startsWith('bg') ? 1.065 : 1.02;
  const pos = (n, c) => (100 * (zoom * (n + 0.5) - 0.5)) / (zoom * c - 1);
  Object.assign(el.style, {
    backgroundImage: 'url("./forty/art/' + sheet + '.webp")',
    backgroundSize: cols * 100 * zoom + '% ' + rows * 100 * zoom + '%',
    backgroundPosition: pos(x, cols) + '% ' + pos(y, rows) + '%',
    backgroundRepeat: 'no-repeat',
  });
}
export const shots = [
  ['最初の声', 'きみに会えた。', 'birth'],
  ['紙飛行機', '雲より高く！', 'wind'],
  ['夕暮れの決走', 'あと一歩！', 'run'],
  ['小さな発明家', 'ひらめいた！', 'spark'],
  ['夜明けのノート', '昨日の自分を超える。', 'focus'],
  ['ゴールテープ', 'この一秒がすべてだ！', 'cheer'],
  ['桜の便り', '願いよ、届け。', 'letter'],
  ['青春の誓い', 'ここで決める！', 'blade'],
  ['疾走する街', 'この街で、生きていく。', 'footsteps'],
  ['勝負の眼差し', '逃げない。', 'metal'],
  ['ひらめきの軌道', '世界が変わる。', 'aura'],
  ['仲間と共に', 'ひとりじゃない！', 'cheer'],
  ['新しい扉', 'さあ、飛び込め！', 'gate'],
  ['雨の向こう', 'まだ終わってない。', 'rain'],
  ['ふたりの未来', 'ここからは、一緒に。', 'wedding'],
  ['水平線の先', 'あの日の夢が見える。', 'wind'],
  ['瞳に宿る炎', '目を開け。', 'fire'],
  ['逆転の一撃', 'すべてを、ひっくり返せ！', 'impact'],
  ['砕けた境界', '運命を変えろ！', 'glass'],
  ['覚醒の翼', '限界を超えろ！', 'wings'],
  ['未来の自分', 'その一歩が、今の僕だ。', 'echo'],
  ['案内人の祝福', 'この瞬間を待っていた。', 'unlock'],
  ['星の時計', '時よ、戻れ。', 'rewind'],
  ['雷光の龍', '人生、一度きり。', 'thunder'],
  ...Object.values(PEOPLE).map((p, i) => [
    p.role + '・' + p.name,
    p.line,
    ['call', 'run', 'letter', 'wedding', 'knock', 'metal', 'birth', 'wings', 'echo'][i],
  ]),
];
export const cuts = shots.map((s) => s[0]);
// Cues are a combination of the physical start profile, scene, special sound and lock pattern.
const cues = `空鳴り leverGold ring
ロング始動 longStart delay
音のない朝 - quiet
一拍遅れ knock delay
右の気配 footsteps right
中央の呼び声 call middle
逆巻く風 wind back
三連ノック knock brake
消えた光 veil dark
隣のランプ blink side
星のレール arrow rail
夕暮れの予感 light dusk
天気雨 rain rain
走査線 noise noise
薄氷 crack crack
遠い記憶 echo ghost
耳打ち call talk
青い手紙 letter mail
夜の帳 veil night
あと三秒 countdown count
近づく足音 footsteps walk
胸騒ぎ heart pulse
ロゴの星 spark logo
消えた右胴 wind right dark
隠し灯 blink lamp
白銀の案内人 wings guide
金属の爪 metal heavy
封を切る音 letter mail delay
影の訪問者 echo future
星が逆に流れる reverse back rail
残光のノート focus mail middle
雷雨 thunder rain noise
止まった雨 rain rain brake
案内人の秘密 echo guide talk
夜のカウント countdown night count
時を刻む足音 footsteps walk right
運命の亀裂 glass crack pulse
青い焔 fire flame
逆転への予感 reverse back talk
気配の消失 - quiet night
流星群 spark comet
はじける光 flash rail brake
宵の鐘 omen dusk mail
鼓動の中の声 heart pulse ghost
虚空の稲妻 thunder back bolt
一筋の光 unlock dark lamp
未来からの便り letter future mail
星のかけら shard crack comet
翼の残像 wings guide dusk
静寂の秒針 - quiet count
先読み・一通目 letter mail side
先読み・二通目 omenRise mail pulse
先読み・開封 gate mail rail`
  .split('\n')
  .map((x) => x.split(' '));
export const omens = cues.map((x) => x[0]);
const finishers = `七光の聖域 rainbow premium 23
黄金の翼 wings wings 19
運命の鐘 ring confirm 16
一斉解放 all stopAll 18
三つの星 stars spark 22
最後の一押し push push 17
震える鼓動 pulse heart 9
太陽のレバー lever leverGold 12
祝福の金箔 foil cheer 11
覚醒の瞬間 flame fire 19
案内人との約束 guide unlock 21
天空の王冠 crown premium 22
壁を越えて crack glass 18
天門開放 gate gate 12
天の光 ray aura 15
未来からの賛辞 future echo 20
隠された星 lamp light 16
白夜 inverse flash 9
雷鳴と共に bolt thunder 23
記憶のかけら mosaic memory 22`
  .split('\n')
  .map((x) => x.split(' '));
export const seals = finishers.map((x) => x[0]);
export function plan(s, f = {}) {
  const h = s.history.at(-1),
    n = s.history.length,
    m = modeId(h.mode);
  const k = (Math.imul(s.seed, 1664525) + n * 1013904223) >>> 0;
  // The three envelopes mark a distant dream and the two later career decisions.
  const chain = [5, 22, 32].indexOf(h.age);
  const omen = f.omen ?? (chain >= 0 ? 50 + chain : h.level >= 2 || k % 7 === 0 ? k % 50 : -1);
  const seal =
    f.seal ??
    (h.level === 6
      ? 0
      : h.level === 5
        ? [1, 6, 7, 8, 11, 13, 14, 15, 19][k % 9]
        : h.level === 4
          ? [2, 3, 4, 5, 9, 10, 12, 16, 17, 18][k % 10]
          : -1);
  const scene = background(h);
  const cut =
    f.cut ??
    (h.freeze === 10
      ? 22
      : h.revival && h.age >= 19
        ? 13
        : h.memory >= 0 && h.person && k % 2 === 0
          ? 24 + personIndex(h.person)
          : h.age < 7
            ? +!!h.age
            : h.age < 13
              ? 2 + (k % 2)
              : h.age < 19
                ? 4 + (k % 4)
                : h.level >= 5
                  ? 16 + (k % 8)
                  : h.person === 'partner'
                    ? 14
                    : scene === 11
                      ? 10
                      : h.age >= 32
                        ? 15
                        : [8, 9, 11, 12][k % 4]);
  const base =
    h.level === 6
      ? 'rainbow7'
      : h.level === 5
        ? 'gold7'
        : h.freeze
          ? 'awake'
          : h.level === 4
            ? 'red7'
            : m >= 0
              ? 'mode' + m
              : h.age === 0
                ? 'life'
                : h.person === 'partner'
                  ? ['ring', 'heart', 'bouquet'][k % 3]
                  : h.age === 18
                    ? ['university', 'pass', 'study'][k % 3]
                    : h.age === 22
                      ? ['offer', 'card', 'office'][k % 3]
                      : h.age === 28
                        ? ['company', 'contract', 'chart'][k % 3]
                        : [
                            'trophy',
                            'bell',
                            'cherry',
                            'book',
                            'blue7',
                            'melon',
                            'bar',
                            'diamond',
                            'star',
                            'crown',
                            'cash',
                            'fate',
                          ][k % 12];
  const symbols = f.symbol
    ? [f.symbol, f.symbol, f.symbol]
    : h.success
      ? [base, base, base]
      : [base, k % 2 ? 'blank' : 'replay', k % 3 ? 'bar' : 'melon'];
  return {
    h,
    m,
    scene,
    cut,
    omen,
    seal,
    symbols,
    grade: h.level,
    light: colors[h.level],
    cue: cues[omen] || [],
    fin: finishers[seal] || [],
    bonus: f.bonus || h.level >= 3 || h.phase === '上乗せ',
  };
}
