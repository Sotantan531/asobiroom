// Fictional admissions. One drum per scored subject. Each test's border is
// fixed when the school is offered. A separate stream supplies the marks.
export const tracks = ['文系', '理系'];
const schools = [
  ['青葉高校', '国語 数学 英語', 54, '基礎を固める・努力＋8'],
  ['港南高校', '国語 数学 英語 理科 社会', 63, '幅広い科目・人脈＋10'],
  ['星陵高校', '国語 数学 英語 理科 社会', 73, '進学校・知力＋15'],
];
export const colleges = [
  {
    id: 0,
    name: '北辰大学',
    kind: '国立',
    line: 75,
    common: [
      '国語:200 英語:200 数ⅠＡ 数ⅡＢＣ 日本史 地理 理科基礎 情報Ⅰ',
      '国語:200 英語:200 数ⅠＡ 数ⅡＢＣ 物理 化学 地理 情報Ⅰ',
    ],
    second: ['国語:200 英語:200 日本史 数学', '数学:200 英語:200 物理 化学'],
  },
  {
    id: 3,
    name: '海都市立大',
    kind: '公立',
    line: 67,
    common: ['国語:200 英語:200 数ⅠＡ 公共 日本史 情報Ⅰ', '英語:200 数ⅠＡ 数ⅡＢＣ 化学 生物 情報Ⅰ'],
    second: ['英語:150 小論文:150', '数学:200 化学:150 英語'],
  },
  {
    id: 4,
    name: '桜庭大学',
    kind: '私立併用',
    line: 63,
    common: ['国語 英語 世界史', '英語 数ⅠＡ 物理'],
    second: ['小論文:150', '数学:150 物理'],
  },
  {
    id: 5,
    name: '光陵学院大',
    kind: '私立一般',
    line: 69,
    common: ['', ''],
    second: ['現代文 英語 日本史', '数学 英語 化学'],
  },
];
const exam = (name, list) => ({
  name,
  subjects: list.split(' ').map((cell) => {
    const [label, weight] = cell.split(':');
    return { label, max: +weight || 100 };
  }),
});
const schoolSkills = ['努力', '人脈', '知力'];
export const isCollege = (i) => colleges.some((c) => c.id === i);
const electives = ['美術', '家庭科', '体育', '英会話', '情報', '音楽'];
export function syllabus(s, age, i, roll, elective = 0) {
  const track = age === 16 ? i : (s.track ?? 0);
  let title, school, kind, base, papers;
  if (age === 15) {
    [school, , base] = schools[i];
    title = '高校入試';
    kind = '高校';
    papers = [exam(title, schools[i][1])];
  } else if (age === 16) {
    title = '高校・学年末';
    school = s.highSchool || '高校';
    kind = tracks[track];
    base = 59;
    papers = [exam('学年末テスト', (track ? '数学 英語 物理 化学 ' : '国語 英語 歴史 地理 ') + electives[elective])];
  } else if (age === 18 && isCollege(i)) {
    const c = colleges.find((x) => x.id === i);
    title = '大学入試';
    school = c.name;
    kind = c.kind + '・' + tracks[track];
    base = c.line;
    papers = c.common[track]
      ? [exam('共通テスト', c.common[track]), exam('二次試験', c.second[track])]
      : [exam('一般入試', c.second[track])];
  } else if (age === 19 && s.university) {
    title = '大学・学年末';
    school = s.college || '大学';
    kind = tracks[track];
    base = 60;
    papers = [exam('単位認定試験', track ? '微積分 力学 統計 化学実験 情報' : '経済学 英語 法学 社会学')];
  } else return null;
  for (const p of papers) p.max = p.subjects.reduce((sum, g) => sum + g.max, 0);
  const max = papers.reduce((a, c) => a + c.max, 0);
  const border = Math.round((max * (base + Math.floor(roll * 11) - 5)) / 100);
  return { title, school, kind, track: tracks[track], papers, max, border, entrance: age === 15 || age === 18 };
}
export function studyChoices(s, age, forecast) {
  if (age === 16)
    return tracks.map((label, i) => ({
      label: label + 'を選ぶ',
      hint: i ? '数学・物理・化学を磨き、技術の道へ' : '国語・歴史・地理を磨き、表現や社会の道へ',
    }));
  if (age === 15)
    return schools.map(([label, subjects, , reward], i) => ({
      label: label + '　' + subjects.split(' ').length + '教科',
      hint: forecast(i).border + '点以上で合格 ・ ' + reward,
    }));
  if (age !== 18) return;
  const list = [
    null,
    { label: '働きながら学ぶ', hint: '見習いとして年収を得る。休みは少なめ' },
    { label: '専門学校へ', hint: '実技で特待生を目指す。経験を積む' },
  ];
  for (const c of colleges) {
    const x = forecast(c.id);
    list[c.id] = {
      label: c.kind + '　' + c.name,
      hint:
        x.papers
          .map(
            (p) =>
              (p.name === '共通テスト' ? '共通' : p.name === '二次試験' ? '二次' : '一般') + p.subjects.length + '科目',
          )
          .join('＋') +
        '\n' +
        x.border +
        ' / ' +
        x.max +
        '点',
    };
  }
  return list;
}
export function scoreExam(s, x, r, force) {
  const t = s.stats,
    ability = (s.talents?.[1] || 0) / Math.max(1, s.growthTurns || 0);
  const prep = Math.min(14, t.努力 * 0.055 + t.知力 * 0.105 + ability * 0.61);
  const condition = (r() + r() - 1) * 23;
  const marks = x.papers.flatMap((p) => p.subjects);
  for (const subject of marks) {
    const strength = /英|国|史|文|地理|法|経済/.test(subject.label)
      ? t.会話
      : /体育/.test(subject.label)
        ? t.体力
        : t.創造;
    const pct = 53 + prep + condition + Math.min(6, strength * 0.12) + (r() + r() - 1) * 32;
    subject.points = Math.round((Math.max(0, Math.min(100, pct)) * subject.max) / 100);
  }
  // The developer preview can specify a successful cue or a near miss.
  // Construct a consistent scorecard before committing that preview.
  if (force.revival || force.freeze || force.promotion || force.level >= 4) {
    let left = x.border + (force.revival ? -1 : 3);
    for (const subject of marks) {
      subject.points = Math.min(left, Math.floor((subject.max * x.border) / x.max));
      left -= subject.points;
    }
    for (const subject of marks) {
      const n = Math.min(subject.max - subject.points, left);
      subject.points += n;
      left -= n;
    }
  }
  x.total = 0;
  for (const p of x.papers) {
    p.points = p.subjects.reduce((a, b) => a + b.points, 0);
    x.total += p.points;
  }
  const gap = x.border - x.total;
  const saved =
    gap > 0 && gap <= Math.ceil(x.max * 0.046) && (force.revival ?? r() < 0.44 + Math.min(0.24, t.精神 * 0.003));
  if (saved) {
    if (x.entrance) x.waitlist = x.total;
    else x.extra = gap;
  }
  return x;
}
export function graduate(s, h, i) {
  const x = h.exam,
    ok = h.success,
    t = s.stats;
  const school = x.school;
  h.title = x.title + ' ・ ' + school;
  h.revival = x.waitlist ? '補欠合格の電話' : x.extra ? '追試で＋' + x.extra + '点' : '';
  let msg = '';
  if (h.age === 15) {
    s.highSchool = ok ? school : '若葉高校';
    if (ok) t[schoolSkills[i]] += [8, 10, 15][i];
    msg = ok ? school + 'に進学！' : '第二志望の若葉高校に進学。';
  } else if (h.age === 16) {
    s.track = i;
    t[i ? '創造' : '会話'] += 10;
    msg = x.track + 'へ。' + (ok ? '得意科目に自信がついた。' : '補習で苦手を克服しよう。');
  } else if (h.age === 18) {
    s.college = ok ? school : '若葉大学';
    s.elite = ok && i === 0;
    if (ok) t[i === 0 ? '知力' : i === 3 ? '信用' : i === 4 ? '人脈' : '創造'] += 12;
    msg = ok ? s.college + 'に進学！' : '併願の' + s.college + 'に進学。';
  } else {
    s.credits = ok;
    msg = ok ? '単位を取得。就職の選択肢が広がった！' : '単位を落とし、再履修へ。';
  }
  h.text = msg;
}
