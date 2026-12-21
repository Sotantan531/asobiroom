import { labels, EDU, RARITIES } from './catalog.js';
// Flavour only — eventTier still decides which of the original five outcomes is awarded.
const chapters = [
  [
    '小銭を貯める楽しみを知る',
    '家族そろって夕ごはん',
    '庭に小さなブランコが来た',
    '海の見える部屋ができた',
    '初めてのおもちゃは本物のピアノ',
  ],
  [
    '何度転んでも立ち上がる',
    '一人で靴が履けた',
    '積み木で大きな城を建てた',
    '絵本をすらすら読み聞かせ',
    '初めての発明は目覚ましロボット',
  ],
  [
    '帰り道に小さな秘密基地',
    '校庭では毎日おにごっこ',
    '休み時間に人が集まる',
    '放課後が待ちきれない',
    '二人で未来の夢を語った',
  ],
  [
    'お試し教室をはしごした',
    '初めての作品を家族に贈る',
    '夢中で練習、気付けば夕暮れ',
    '遠征先の大舞台に立った',
    '表彰台で見上げた空は青かった',
  ],
  [
    '真っ白な卒業文集とにらめっこ',
    'いつもの道を最後の登校',
    '小さな目標が一つかなった',
    '卒業式でみんなに拍手された',
    '恩師から未来への推薦状',
  ],
  [
    '何度も消した将来の夢',
    '朝の練習が日課になった',
    '苦手だったことが得意に',
    '仲間に頼られるようになった',
    '初めての挑戦が街の話題に',
  ],
  [
    '少し寄り道して考えよう',
    '最初の一歩を踏み出した',
    '進みたい方角が見えてきた',
    '背中を押してくれる仲間がいる',
    '憧れの人から誘いが届いた',
  ],
  [
    '見知らぬ街を散歩した',
    '挨拶から始めてみた',
    '任された仕事をやり遂げた',
    '新しい仲間と大きな挑戦',
    '夢だった企画が動き始めた',
  ],
  [
    '違う景色も見てみたい',
    '未来の自分に手紙を書いた',
    '前からの目標に手が届いた',
    '自分の強みを言葉にできた',
    '探していた場所から一本の電話',
  ],
  [
    '最初の履歴書を書き直す',
    '朝一番の電車に乗った',
    '初めて成果に名前が載った',
    '人前で堂々と夢を話した',
    '街の外からも声がかかる',
  ],
  [
    '迷った時間も力に変えて',
    '出会った人に話を聞いた',
    'これまでの経験がつながった',
    '決めた道をまっすぐ進める',
    '可能性がいくつも重なった',
  ],
  [
    '自分のペースで行こう',
    '手のひらの汗を拭いて一歩',
    '最後の質問にも答えられた',
    '胸を張って扉を開けた',
    'スポットライトがあなたを照らす',
  ],
];
export const stageIcons = [
  'home',
  'heart',
  'book',
  'cup',
  'scholar',
  'bolt',
  'compass',
  'planet',
  'sign',
  'pen',
  'star',
  'bag',
];
export const stagePrompt = [
  'どんな家で、どんな朝を迎える？',
  '夢中になれることを探そう',
  '新しい友だちに会いに行こう',
  '腕試しの舞台が待っている',
  '自分で選んだ道が始まる',
  '初めての大きな挑戦へ',
  '将来の夢を、ひとつ決めよう',
  '新しい場所で腕を磨こう',
  '今日の選択で進路が変わる',
  '最後の腕試しをしよう',
  '今までの経験を力にしよう',
  '最後の成長。いよいよ就職へ',
];
export function story(i, t) {
  return chapters[i][t];
}
// While the story is running the qualification stored for the job draw
// may still be several years away. Only the chapter HUD uses these labels.
export function studying(age, edu) {
  if (!edu && age >= 6 && age < 12) return '小学生';
  if (edu === 'm' && age < 15) return '中学生';
  if (edu === 'h' && age < 18) return '高校生';
  if (edu === 'v' && age < 22) return '専門学校生';
  if (edu === 'u' && age < 22) return '大学生';
  if (edu === 'l' && age < 24) return '専門資格課程';
  return EDU[edu] || '進路未定';
}
export const ageOf = (age, edu) => (age === 22 && edu === 'l' ? 24 : age);
export const total = (values) => values.reduce((s, n) => s + n, 0);
export const maxIndex = (values) => values.indexOf(Math.max(...values));
export const number = (id) => String(id).padStart(3, '0');
export const education = (edu) => (edu === '*' ? 'どの進路でもOK' : Array.from(edu, (m) => EDU[m]).join('・'));
export function goals(job, stats = []) {
  const s = [0, 2.8, 4.3, 6, 7.8, job.id === 99 ? 6 : 8][RARITIES.indexOf(job.rarity)];
  const threshold = Math.ceil(s * 12 * job.ids.length - 1e-8);
  const current = total(job.ids.map((i) => stats[i] || 0));
  return {
    needed: Math.max(0, threshold - current),
    threshold,
    current,
    names: job.ids.map((i) => labels[i]).join('・'),
    route: education(job.edu),
  };
}
export function goalHint(job, stats, edu, index, final = false) {
  const g = goals(job, stats),
    route = job.edu === '*' || (edu && job.edu.includes(edu));
  const missed = g.needed > (12 - index) * 20 * job.ids.length;
  if (final)
    return !route
      ? '進路の条件が未達'
      : g.needed
        ? g.names + ' があと ' + g.needed + ' 必要だった'
        : '今回の抽選候補に入った！';
  if (missed) return '必要な能力が届かないため、次の人生で再挑戦';
  if (!route && job.edu.length === 1)
    return g.route + 'ルート' + (g.needed ? ' ／ ' + g.names + ' あと' + g.needed : 'を目指そう');
  if (g.needed) return g.names + ' 合計あと ' + g.needed;
  return route ? '能力と進路の条件を達成' : '必要な進路を確認しよう';
}
export function preview(job, ids) {
  const goal = job?.ids.filter((n) => ids.includes(n)).length ?? 0;
  return goal > 0;
}
export function forkIcon(name) {
  if (name.includes('スポーツ')) return 'ring';
  if (name.includes('交流')) return 'chat';
  if (name.includes('ものづくり')) return 'hammer';
  if (name.includes('創作')) return 'pen';
  if (name.includes('専門学校') || name.includes('勉強')) return 'book';
  if (name.includes('挑む')) return 'bolt';
  if (name.includes('中学') || name.includes('進学') || name.includes('卒業')) return 'school';
  if (name.includes('資格')) return 'scholar';
  if (name.includes('就職') || name.includes('経験')) return 'bag';
  return 'compass';
}
