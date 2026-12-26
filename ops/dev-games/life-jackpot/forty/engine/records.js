import { JOBS, FIELDS } from './careers.js';
export const STATS = '知力 体力 魅力 会話 努力 精神 創造 運 経験 人脈 資産 年収 幸福度 健康 知名度 信用'.split(' ');
export const AGES = [0, 3, 5, 8, 11, 13, 15, 16, 18, 19, 21, 22, 24, 26, 28, 30, 32, 34, 36, 39];
export const STAGES = '誕生編 幼少期編 小学生編 中学生編 高校生編 青年期編 社会人編 人生の転機編 飛躍編'.split(' ');
export const RANKS = 'D C B A S SS SSS EX LEGEND GOD ？？？'.split(' ');
export const PEOPLE = {
  friend: { name: 'ひなた', role: '幼なじみ', line: 'あの日の続き、今からやろう！' },
  rival: { name: '蓮', role: 'ライバル', line: 'あの頃より、ずっといい顔だ。' },
  teacher: { name: '朝倉先生', role: '恩師', line: '君が書いた夢を覚えてるよ。' },
  partner: { name: '澪', role: '大切な人', line: 'ずっと、ここで見てたよ。' },
  boss: { name: '桐生', role: '上司', line: 'あの時、君を信じてよかった。' },
  investor: { name: '藤堂', role: '経営者', line: '今度は私が助ける番だ。' },
  parents: { name: '父と母', role: '両親', line: 'いつでも帰っておいで。' },
  guide: { name: '灯', role: '運命の案内人', line: '物語の先を、のぞいてみる？' },
  future: { name: '未来の自分', role: '40歳', line: '遠回りも、ちゃんと道だった。' },
};
const skillTypes = [
  ['加点', '成長時に追加で伸ばす'],
  ['得意', '判定の成功率を上げる'],
  ['逆境', '失敗からの復活率を上げる'],
  ['連鎖', '成功時に特殊モードを呼ぶ'],
  ['転化', '伸びた力を別の能力にも分ける'],
];
export const SKILLS = [
  '記憶の天才 天才肌 問い直す力 研究熱 応用力',
  '運動の才能 俊足 ラストスパート 無尽蔵 体幹の達人',
  '表現力 カリスマ 変身の名人 スター性 輝く笑顔',
  '人たらし 交渉術 聞き上手 巻き込み力 意外な人望',
  '努力の鬼 習慣の達人 不屈の精神 覚醒前夜 文武両道',
  '鋼の心 集中力 逆境に強い 主人公補正 静かな余裕',
  '芸術の才能 絶対音感 ひらめき 発明家 夢の翻訳家',
  '直感 強運の持ち主 九死に一生 奇跡の連鎖 福のおすそ分け',
  '旅の達人 職人の勘 大器晩成 好奇心の塊 指導力',
  '縁結び 商売の才能 恩返し 号令ひとつ 顔の広さ',
].flatMap((line, i) =>
  line.split(' ').map((name, type) => {
    const stat = STATS[i],
      transfer = STATS[(i + 4) % 10];
    return {
      name,
      type,
      stat,
      transfer,
      hint: stat + '・' + skillTypes[type][1] + (type === 4 ? '（' + transfer + '）' : ''),
    };
  }),
);
export const skillByName = Object.fromEntries(SKILLS.map((s) => [s.name, s]));
export const MODES = [
  ['才能開花ZONE', '幼少期の成功で潜在能力を獲得', { 創造: 8, 知力: 6 }],
  ['青春RUSH', '中高生の連続成長', { 体力: 8, 人脈: 6, 魅力: 5 }],
  ['モテ期RUSH', '出会いが次の出会いを呼ぶ', { 会話: 8, 魅力: 7, 幸福度: 5 }],
  ['努力覚醒ZONE', '努力の蓄積を実力に変える', { 精神: 9 }],
  ['内定RUSH', '21歳の成功で複数の就職先を比較', { 信用: 8, 人脈: 9 }],
  ['出世街道RUSH', '仕事の活躍で昇給', { 年収: 105, 信用: 10 }],
  ['起業CHALLENGE', '独立後に仲間と事業を拡大', { 人脈: 9, 資産: 210 }],
  ['人生逆転ZONE', '挫折後の再挑戦で再起', { 努力: 10, 健康: 7, 幸福度: 7 }],
  ['黄金時代RUSH', '大人になって大成功', { 知名度: 15, 資産: 650, 幸福度: 8 }],
  ['神生RUSH', '運命を変える最高の好機', { 知名度: 38, 幸福度: 15, 創造: 18, 人脈: 20 }],
  ['運命再編', '過去の失敗が別の道を開く', { 精神: 20, 信用: 25, 知名度: 18 }],
].map(([name, hint, bonus]) => ({ name, hint, bonus }));
export const modeByName = Object.fromEntries(MODES.map((m) => [m.name, m]));

// The trophy cabinet has two independent paths: master a specific commission,
// or achieve a personal milestone across professions.
const records = [
  ['七転び八起き', '失敗から復活した', (s) => s.revivals > 0],
  ['逆境の申し子', '序盤の挫折を越えて夢を達成', (s) => s.earlyLosses >= 3 && s.fulfilled],
  ['未来への手紙', '小さな頃の夢を仕事にした', (s) => s.fulfilled],
  ['笑顔の達人', '幸福度100', (s) => s.stats.幸福度 === 100],
  ['元気印', '健康100', (s) => s.stats.健康 === 100],
  ['百の縁', '人脈100以上', (s) => s.stats.人脈 >= 100],
  ['億万長者', '総資産1億円以上', (s) => s.stats.資産 >= 10000],
  ['運命の編み手', '時間を巻き戻した', (s) => s.rewrite],
  ['地球の裏へ', '海外に渡った', (s) => s.abroad],
  ['おかえり', '懐かしい人との再会', (s) => s.history.some((h) => h.memory >= 0 && h.person === 'friend')],
  ['二足のわらじ', '副業で初収益', (s) => s.side],
  ['故郷に錦', '地元に恩返し', (s) => s.service >= 3],
  ['愛のかたち', '新しい家族を迎えた', (s) => s.children > 0],
  ['海を望む家', 'マイホームを建てた', (s) => s.owner],
  ['時の旅人', 'ロングフリーズを体験', (s) => s.history.some((h) => h.freeze >= 7)],
  ['独立宣言', '自分の会社を作った', (s) => s.company],
  ['天職探し', 'キャリアチェンジした', (s) => s.changed],
  ['世界が見ている', '知名度100以上', (s) => s.stats.知名度 >= 100],
  ['親のすねは世界一', '経営者として実家に帰った', (s) => s.home === '実家' && s.company],
  ['百億円のもやし', '資産100億円、庶民の食卓', (s) => s.sprout],
  ['出戻り創業者', '自分の会社に再就職', (s) => s.returned],
  ['奇跡の飼い主', '猫に養われる', (s) => s.job === '猫の付き人'],
  ['歩く黒歴史', '百回の失敗を越えた', (s) => s.hundred],
  ['空とぶ名刺', '異星人の仕事仲間', (s) => s.job === '宇宙文明の発見者' && s.mastered],
  ['走り抜けた40年', '20の章を完走した', (s) => s.history.length === AGES.length],
];
const laurels = [
  '命のリレー 白衣の伴走者 真夜中の灯 車輪のダンサー 産声の守人 光の診断士 野生の味方 深夜の聞き役 島の笑顔 歩みの設計者',
  '鋼の相棒 遊びの発明王 星空の案内人 海上の匠 雨雲の番人 音声の道しるべ 影の錬金術師 海の下の架け橋 音の建築家 素材の開拓者',
  '一万通の最終回 家族の語り部 銀幕の星 百人の指揮者 光の海 原画の魔法使い 世界の配信主 朝の収集家 無言の詩人 笑いの王様',
  '逆転の主砲 世界の決定力 無敗の指先 風の継承者 雲上の足跡 盤上の神話 氷の舞踏家 砂の覇者 奇跡のブザー 海峡の魚',
  '三世代の食卓 夜行の一杯 甘い街の市長 朝を焼く人 港の大将 香りの旅人 からっぽの鍋 白い熟成 月の献立 夜市の顔',
  '空の教室 炎の盾 走る書庫 町の弁護人 灯りの仕掛人 言葉の架け橋 森の先生 記憶の筆 海の学芸員 手のひらの歌',
  '月への切符 大空の舵取り 海風の車窓 国境なき旅 白夜の船長 路地裏の風 駅の主人 地底の眼 街角の案内人 道の上の星',
  '創業の旗手 商談の切り札 百社の帳簿 横丁の救世主 夢の金庫番 口ずさむ広告 和解の鑑定人 和の仕立屋 月面ツアー社長 光を束ねる人',
  '黄金の稲穂 海の庭師 千年桜の恩人 珊瑚の親 街の蜜 壁面の森 深海の道しるべ 花の絨毯 緑の遺産 救助犬の友',
  '潮風の棟梁 手の中の芸術 世界の鋏 世代の架け橋 歩く喜び 百年の椅子 薪の温もり 甦るエンジン 家族の設計図 百年目の鐘',
  '境界を渡る者 星を砕く拳 時の郵便屋 重力知らず 失われた王 永遠の探究者 銀河の共同経営者',
  '霞のソムリエ 猫の下僕 寝るほど黒字 湯切りのエース',
].flatMap((row) => row.split(' '));
export const TITLES = [
  ...JOBS.map((j, i) => ({ name: laurels[i], hint: j.name + 'で「' + j.work + '」を実現' })),
  ...records.map(([name, hint]) => ({ name, hint })),
];
export const ACHIEVEMENTS = [
  ...JOBS.filter((j) => j.field !== 11).map((j) => ({ name: j.trial, hint: j.name + 'の最初の挑戦に成功' })),
  ...records.map(([name, hint]) => ({ name: hint, hint: name })),
];
export function honors(s) {
  const unlocked = records.filter(([, , test]) => test(s));
  const titles = unlocked.map(([name]) => name),
    achievements = unlocked.map(([, name]) => name);
  if (s.mastered) titles.unshift(laurels[JOBS.findIndex((j) => j.name === s.mastered)]);
  if (s.trial) achievements.unshift(s.trial);
  return { titles, achievements };
}
export const ENDINGS = JOBS.map((j) => ({ name: j.work, hint: j.name + 'で40歳を迎える・' + FIELDS[j.field] }));
