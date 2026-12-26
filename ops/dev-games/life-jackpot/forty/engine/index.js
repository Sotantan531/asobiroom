import { isCollege, syllabus, studyChoices, scoreExam, graduate } from './school.js';
import { growth } from './growth.js';
import { recover } from './revivals.js';
import { STATS, AGES, PEOPLE, skillByName, SKILLS, MODES, modeByName } from './records.js';
import { JOBS, DREAMS, byName } from './careers.js';
import { byAge, byId } from './events.js';
export { STATS, AGES, STAGES, RANKS, PEOPLE, SKILLS, MODES, TITLES, ACHIEVEMENTS, ENDINGS } from './records.js';
export { JOBS } from './careers.js';
export { EVENTS } from './events.js';
export { finish } from './final.js';

// Local streams: a change to the careers on offer must never reroll a hit.
function stream(seed, step, track = 0) {
  let a = (seed + Math.imul(step + 1, 0x3c6ef375) + Math.imul(track, 0x9e3779b9)) >>> 0;
  return () => {
    let z = (a = (a + 0x6d2b79f5) >>> 0);
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
const towns = '横浜 札幌 東京 金沢 京都 那覇 福岡 松本 高松 神戸'.split(' ');
export function create(seed) {
  const stats = Object.fromEntries(STATS.map((k) => [k, 0]));
  Object.assign(stats, { 健康: 83, 幸福度: 44 });
  return {
    seed: seed >>> 0,
    goalAge: 35,
    stats,
    history: [],
    job: '',
    role: '',
    home: '実家',
    city: '',
    family: '両親',
    dream: '',
    skills: [],
    mode: '',
    left: 0,
    revivals: 0,
    earlyLosses: 0,
    losses: 0,
    service: 0,
    children: 0,
    streak: 0,
  };
}
const steps = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7, 8, 8, 9, 9, 9, 9];
const questions = {
  13: '放課後の使い方',
  15: '高校入試 ・ 志望校を選ぼう',
  16: '高校で選ぶコース',
  18: '卒業、その先へ',
  22: '最初の仕事',
  28: '次の一手',
  31: '未来を選ぶ',
};
const forks = {
  13: [
    ['勉強に集中', '知力が伸びる。体力は伸びにくい'],
    ['部活に全力', '体力を鍛える。健康を少し消費'],
    ['友達と過ごす', '会話と人脈が育つ。入試対策は手薄'],
  ],
  28: [
    ['今の道を極める', '信用勝負。安定した昇給を狙う'],
    ['仲間と独立', '人脈勝負。大幅増収か、開業資金の損失'],
    ['転職に挑む', '経験が鍵。新しい適性を試すが役職はリセット'],
  ],
  31: [
    ['海外に挑戦', '会話で世界へ。転居費用がかかる'],
    ['地元で活動', '体力で町に貢献。知名度より幸福度'],
    ['夢を追い直す', '努力で希望職に転身。収入が変わる'],
  ],
};
const generic = JOBS.filter((j) => j.field < 10),
  secret = JOBS.filter((j) => j.field === 10);
function candidates(s, r, desired, amount) {
  const all = generic.filter(
    (j) =>
      s.stats[j.stat] >= j.need &&
      j.name !== s.job &&
      (!j.degree || (s.university && s.history.length <= 11)) &&
      (!s.apprentice || (j.field !== 0 && j.name !== '小学校教師')),
  );
  // A low-stat save or a custom test configuration must still have a way out.
  if (all.length < amount)
    for (const j of generic.filter((j) => j.field === 9 && j.name !== s.job)) {
      if (!all.includes(j)) all.push(j);
      if (all.length >= amount) break;
    }
  const likely = all.filter((j) => j.field === desired);
  const offers = [];
  for (let i = 0; i < amount; i++) {
    const group = i === 0 && likely.length ? likely : all;
    const job = pick(group, r);
    if (!job) break;
    offers.push(job);
    all.splice(all.indexOf(job), 1);
  }
  return offers;
}
function planned(s, i) {
  const age = AGES[i],
    r = stream(s.seed, i, 1);
  if (age === 24 || age === 33) return byAge[age][JOBS.indexOf(byName[s.job])];
  const can = {
    ...s,
    boomerang: s.founded && !s.company && s.changed,
    rich: s.stats.資産 >= 7000,
    single: !s.married,
    loss: s.losses,
    friend: false,
    teacher: false,
    rival: false,
  };
  for (const h of s.history) if (h.person) can[h.person] = true;
  const rows = byAge[age];
  if (age === 0) return r() < 0.025 ? rows[7] : r() < 0.095 ? rows[6] : pick(rows.slice(0, 6), r);
  if (age === 19 && s.university) return rows[1];
  if (age === 30 && s.company && r() < 0.45) return rows[3];
  if (age === 32) {
    // Strange careers are cameos, not the default destination.
    const roll = r();
    if (roll < 0.009) return rows[2];
    if (roll < 0.018) return rows[3];
    if (roll < 0.038 && s.invention) return rows[0];
    if (roll < 0.057 && s.elite) return rows[4];
    if (roll < 0.14) return rows[6];
    return pick(
      rows.filter((e, k) => (k === 1 || k === 5 || k >= 7) && (!e.need || can[e.need])),
      r,
    );
  }
  return pick(
    rows.filter((e) => (!e.need || can[e.need]) && (e.need !== 'rich' || r() < 0.12)),
    r,
  );
}
export function previewExam(s, choice = 0) {
  const i = s.history.length,
    age = AGES[i];
  if (![15, 16, 18, 19].includes(age)) return null;
  const elective = age === 16 ? byAge[age].indexOf(planned(s, i)) : 0;
  return syllabus(s, age, choice, stream(s.seed, i, 10 + choice)(), elective);
}
export function next(s) {
  const i = s.history.length;
  if (i >= AGES.length) return null;
  const age = AGES[i],
    stage = steps[i],
    title = questions[age] || (age === 0 ? 'はじまりの朝' : planned(s, i).title);
  let choices = (forks[age] || []).map(([label, hint]) => ({ label, hint }));
  choices = studyChoices(s, age, (j) => previewExam(s, j)) || choices;
  if (age === 22)
    choices = s.offers.map((name) => {
      const j = byName[name];
      return {
        label: name,
        hint:
          (j.degree ? '資格取得後・' : j.stat + 'で挑戦・') +
          '年収目安' +
          j.pay +
          '万円' +
          (j.field === s.goal ? '・夢の道' : ''),
      };
    });
  return { age, stage, title, choices, timing: [11, 21, 33].includes(age) };
}
function power(s, k, type) {
  return s.skills.some((name) => {
    const a = skillByName[name];
    return a.stat === k && a.type === type;
  });
}
function modeIndex(s, age, event, level, revival) {
  if (level === 6) return 9;
  if (age === 21) return 4;
  if (revival) return 7;
  if (age < 12) return 0;
  if (event.person === 'partner' || (event.person === 'friend' && age === 30)) return 2;
  if (age < 18) return 1;
  if (age < 22) return 3;
  if ((age === 28 && s.company) || (age === 30 && event.need === 'company')) return 6;
  return level >= 5 ? 8 : 5;
}
function resolveMode(s, h, event, r, force) {
  const { age, stage, level, success, freeze, revival } = h;
  const possible =
    success &&
    age < 34 &&
    (level >= 4 ||
      revival ||
      (age === 21 && r() < 0.45) ||
      (age === 28 && s.company) ||
      r() < (power(s, event.stat, 3) ? 0.35 : 0.065));
  const start =
    force.mode ||
    (freeze === 10 ? MODES[10].name : possible ? MODES[modeIndex(s, age, event, level, revival)].name : '');
  const old = s.mode;
  // Limit a session to four spins, including extensions. Once finished, let
  // the next spin breathe unless the new hit carries a special guarantee.
  if (!old && s.history.at(-1)?.mode === start && !force.mode && freeze !== 10 && age !== 21) return;
  let phase = '';
  if (start && (!old || force.mode || freeze === 10 || age === 21 || (start === MODES[9].name && old !== start))) {
    s.mode = start;
    phase = old ? '昇格' : '突入';
    s.left = Math.min(AGES.length - s.history.length, start === '内定RUSH' ? 2 : stage <= 5 ? 2 : 3);
  } else if (old) phase = '継続';
  if (s.mode) {
    h.mode = s.mode;
    const boost = { ...modeByName[s.mode].bonus };
    if (s.mode === '努力覚醒ZONE') boost[event.stat] = (boost[event.stat] || 0) + Math.ceil(s.stats.努力 / 3);
    if (s.mode === '才能開花ZONE' && age >= 11) s.left = 1;
    if (s.mode === '青春RUSH' && age >= 18) s.left = 1;
    if (s.mode === '起業CHALLENGE') boost.資産 += s.stats.人脈 * 4;
    s.chain = phase === '継続' ? s.chain + 1 : 1;
    if (
      phase === '継続' &&
      s.chain < 3 &&
      success &&
      r() < 0.18 &&
      age !== 22 &&
      age < 33 &&
      age !== 18 &&
      age !== 11 &&
      s.mode !== '才能開花ZONE' &&
      s.mode !== '青春RUSH'
    ) {
      s.left = Math.min(AGES.length - s.history.length, s.left + 1);
      phase = level >= 4 ? '限界突破' : '上乗せ';
      if (level >= 4) for (const k in boost) boost[k] *= 2;
    }
    for (const k in boost) if (age >= 18 || (k !== '年収' && k !== '資産')) s.stats[k] += boost[k];
    if (--s.left <= 0) {
      s.mode = '';
      if (phase === '継続') phase = '終了';
    }
    h.phase = phase;
  }
}
function move(s, job) {
  s.changed ||= !!s.job && s.job !== job.name;
  s.job = job.name;
  s.role = '新人';
  s.stats.年収 = job.pay;
  s.fulfilled ||= job.field === s.goal;
  s.company = job.field === 7 && [70, 78].includes(JOBS.indexOf(job));
}
function story(s, h, event, choice, r, force) {
  const { age, success: ok, level } = h,
    t = s.stats;
  if (age === 0) {
    s.city = pick(towns, r);
    s.origin = s.city;
    for (const k of STATS.slice(0, 8)) t[k] = 10 + Math.floor(r() * 12);
    t.信用 = 12;
    t.人脈 = 10;
    t[event.stat] += 5;
    if (event.bonus === '資産') t.資産 = event.id === '0-7' ? 700 : 250;
    h.text = s.city + 'に誕生。両親は' + event.win + '。';
  }
  if (age === 5) {
    s.goal = Math.floor(r() * DREAMS.length);
    s.dream = DREAMS[s.goal];
    h.text += '。「' + s.dream + '」';
  }
  if (event.title.includes('発明') && ok) s.invention = true;
  if (['8-0', '11-0', '13-5', '16-2'].includes(event.id)) s.sport = true;
  if (event.id === '11-4' && ok) {
    s.helped = true;
    s.service++;
  }
  if (age === 13) {
    if (choice === 0) t.知力 += 15;
    if (choice === 1) {
      t.体力 += 16;
      t.健康 -= 4;
      s.sport = true;
    }
    if (choice === 2) {
      t.人脈 += 8;
      t.会話 += 8;
    }
  }
  if (age === 18) {
    s.university = isCollege(choice);
    s.apprentice = choice === 1;
    s.elite = s.university && ok;
    if (s.apprentice) {
      t.年収 = ok ? 245 : 145;
      t.健康 -= 6;
      t.経験 += 9;
      s.job = '見習い';
      s.role = '研修中';
    } else {
      t.資産 -= 50;
      t[s.university ? '知力' : '創造'] += 13;
      if (choice === 2) t.経験 += 7;
    }
  }
  if (event.id === '19-2' && ok) t.知名度 += 35;
  if (event.id === '19-4' && ok) s.pro = true;

  if (event.id === '19-3' && ok) s.side = true;
  if (age === 22) {
    let job = byName[s.offers[choice]];

    s.job = '';
    move(s, job);
    if (ok) {
      t.年収 += level * 24;
      s.role = '期待の新人';
    } else {
      t.年収 = Math.floor(t.年収 * 0.83);
      s.role = '駆け出し';
    }
    s.home = '駅前の賃貸';
    h.text += '。' + job.name + 'として始動！';
    if (job.degree) {
      s.training = job.name;
      s.role = job.degree + 'で勉強中';
      t.年収 = 0;
      h.title = job.name + 'への実習';
      h.text = ok ? '希望した実習先が決定。卒業まであと二年。' : '実習は補講から。資格取得を目指す。';
      if (h.revival) h.revival = '実習先に空きが出た';
    }
  }
  if (age === 24 && s.training) {
    t.年収 = byName[s.training].pay;
    s.training = '';
    s.role = '新人';
    h.text = '資格を取得。' + h.text;
  }
  if (age === 24 && ok) {
    s.trial = event.title;
    t.年収 += Math.round(byName[s.job].pay * 0.16);
    s.role = '中堅';
  }
  if (age === 26 && ok) {
    if (event.id === '26-0') s.married = true;
    if (event.id === '26-1') s.home = '陽当たりの良い部屋';
    if (event.id === '26-2') s.side = true;
  }
  if (age === 28 && ok) {
    if (choice === 0) {
      s.role = byName[s.job].post;
      t.年収 += 150;
    }
    if (choice === 1) {
      s.company = true;
      s.founded = true;
      s.role = '代表取締役';
      t.年収 += Math.floor(t.人脈 * 6);
    }
    if (choice === 2) {
      const old = byName[s.job];
      move(s, old.field === 3 && r() < 0.5 ? byName['屋台の二代目エース'] : candidates(s, r, -1, 1)[0] || old);
      h.text += '、' + s.job + 'に転身。';
    }
  }
  if (age === 28 && choice === 1 && !ok) t.資産 -= 180;
  if (age === 30 && ok) {
    if (event.id === '30-1') s.married = true;
    if (event.id === '30-2') s.children++;
    if (event.id === '30-4') {
      s.owner = true;
      s.home = '海を望む家';
      t.資産 -= 250;
    }
    if (event.id === '30-5') s.service++;
  }
  if (age === 31 && ok) {
    if (choice === 0) {
      s.abroad = true;
      s.city = pick(['パリ', 'ロンドン', 'シドニー', '台北', 'バンクーバー'], r);
      s.home = '眺めのいいアパート';
      t.資産 -= 180;
      t.年収 += 230;
    }
    if (choice === 1) s.service += 2;
    if (choice === 2) {
      const job = candidates(s, r, s.goal, 1)[0];
      if (job && job.field === s.goal) {
        move(s, job);
        h.text += '。' + s.job + 'の道へ。';
      }
    }
  }
  if (age === 32 && ok) {
    if (event.id === '32-1') s.hundred = true;
    if (event.id === '32-8') {
      s.founded = true;
      s.company = true;
      s.role = '共同創業者';
      t.年収 += 140;
    }
    if (event.id === '32-9') s.service++;
    let next;
    if (event.id === '32-2') next = pick(secret, r);
    else if (event.id === '32-3') next = byName['猫の付き人'];
    else if (event.id === '32-4') next = byName['山奥の仙人'];
    else if (event.id === '32-0') next = byName['特許で暮らす自由人'];
    else if (event.id === '32-6') next = candidates(s, r, s.goal, 1)[0];
    if (next) {
      move(s, next);
      h.text += '。' + s.job + 'になった。';
    }
  }
  if (force.job && byName[force.job] && age >= 22) {
    s.training = '';
    move(s, byName[force.job]);
  }
  if (event.id === '32-0') {
    h.memory = s.history.find((x) => x.title.includes('発明') && x.success)?.age ?? -1;
    h.quote = 'あの設計図、まだ持ってる？';
  }
  if (event.id === '32-1') {
    h.memory = s.history.find((x) => !x.success)?.age ?? -1;
    h.quote = '試した数なら誰にも負けない。';
  }
  if (event.id === '30-3' && s.helped) {
    h.memory = 11;
    h.quote = 'あの日、駅まで案内してくれたよね。';
  }
  if (event.id === '30-0') {
    h.quote = '覚えてる？　二人で描いた未来。';
  }
  if (event.id === '32-8') {
    h.quote = '一緒に始めよう、僕らの会社。';
  }
  if (age === 33 && s.trial === byName[s.job].trial) {
    h.memory = 24;
    h.quote = 'あの初仕事を思い出そう。';
  }
  if (age === 33 && ok) {
    s.mastered = s.job;
    s.role = byName[s.job].post;
    t.年収 += Math.ceil((t.年収 * (level + 2)) / 6);
    s.service++;
  }
  if (h.freeze === 10) {
    s.rewrite = true;
    const old = s.history.find((e) => !e.success);
    h.memory = old?.age ?? 0;
    h.text += '。' + h.memory + '歳の記憶が力になった。';
    t.年収 += age >= 22 ? 1280 : 0;
    t.経験 += 22;
  }
  if (age >= 22 && ok && !s.training) {
    if (level >= 5) t.年収 += level === 6 ? 1400 : 530;
    if (s.side) t.資産 += 130;
  }
  if (age >= 22)
    s.family = s.married ? 'パートナー' + (s.children ? '・子ども' + s.children + '人' : '') : 'ひとり暮らし';
  if (age === 34 && ok) {
    if (event.id === '34-2') s.service++;
    if (event.id === '34-6') {
      s.role = '再雇用の相談役';
      s.returned = true;
    }
    if (event.id === '34-7') {
      s.city = s.origin;
      s.home = '実家';
      s.role = '世界企業の社長';
      s.family = '両親と同居' + (s.married ? '・' + s.family : '');
    }
    if (event.id === '34-8') {
      s.sprout = true;
      t.資産 += 1000000;
    }
  }
}

export function draw(prev, choice = 0, timingSuccess = false, force = {}) {
  const p = next(prev);
  if (!p) return prev;
  const s = { ...prev, stats: { ...prev.stats }, skills: [...prev.skills], history: prev.history.slice() };
  const i = s.history.length,
    { age, stage } = p;
  if (!p.choices[choice]) choice = 0;
  const r = stream(s.seed, i),
    a = stream(s.seed, i, 2),
    t = s.stats;
  const e =
    byId[force.event] ||
    ([18, 22, 28, 31].includes(age) ? byAge[age][age === 18 && isCollege(choice) ? 0 : choice % 3] : planned(s, i));
  if (e.job && force.event && s.job !== e.job) {
    s.training = '';
    move(s, byName[e.job]);
  }
  if ([18, 28, 31].includes(age) && force.event) choice = +e.id.split('-')[1];
  const { bonus, person } = e;
  const stat = age === 22 ? byName[s.offers[choice]].stat : e.stat;
  const batch = growth(prev, stat, stream(s.seed, i, 3));
  s.talents = batch.talents;
  s.growthTurns = batch.draws;
  const trade = byName[s.job];
  const act = t[stat] + (age === 33 ? t[trade.stat] / 3 + (s.trial === trade.trial ? 15 : 0) : 0);
  const odds = Math.min(
    0.91,
    0.51 +
      batch.bonus +
      Math.min(0.25, (act + t.運 * 0.33) / 190) +
      (power(s, stat, 1) ? 0.13 : 0) +
      (p.timing && timingSuccess ? 0.13 : 0) +
      (s.mode ? 0.1 : 0),
  );
  const exam =
    force.event && age === 16
      ? syllabus(prev, age, choice, stream(s.seed, i, 10 + choice)(), byAge[age].indexOf(e))
      : force.event && age === 19
        ? e.need === 'university'
          ? syllabus({ ...prev, university: true }, age, choice, 0.5)
          : null
        : previewExam(prev, choice);
  if (exam) scoreExam(s, exam, stream(s.seed, i, 4), force);
  const raw = exam ? exam.total >= exam.border : age === 0 || r() < odds;
  let revived =
    force.revival ??
    (!raw &&
      r() < 0.08 + t.精神 / 520 + (power(s, stat, 2) ? 0.27 : 0) + (s.helped && e.need === 'company' ? 0.56 : 0));
  if (exam) revived = Boolean(exam.extra || exam.waitlist);
  let success = raw || revived || !!force.freeze || !!force.promotion || force.level >= 4;
  const roll = r();
  let level =
    force.level ??
    (success
      ? roll < 0.006 && age >= 21
        ? 6
        : roll < 0.026
          ? 5
          : roll < 0.107
            ? 4
            : roll < 0.25
              ? 3
              : roll < 0.54
                ? 2
                : roll < 0.82
                  ? 1
                  : 0
      : Math.floor(r() * 2));
  if (revived) level = Math.max(3, level);
  let freeze = force.freeze ?? 0;
  if (!exam && !revived && force.freeze == null && success && age > 0 && level >= 3 && r() < 0.17) {
    freeze = 1 + Math.floor(r() * 3);
    if (level >= 4) freeze += 3;
    if (level >= 5 && age >= 18) freeze += 3;
  }
  if (!revived && force.freeze == null && age >= 28 && s.losses >= 3 && !s.rewrite && r() < 0.002) {
    freeze = 10;
    revived = false;
    success = true;
  }
  if (freeze) level = Math.max(level, freeze === 10 ? 6 : freeze >= 7 ? 5 : freeze >= 4 ? 4 : 3);
  const earlier = person && s.history.find((h) => h.person === person);
  const h = {
    ...batch.roll,
    ...(exam ? { exam } : {}),
    setback: e.lose,
    id: e.id,
    age,
    stage,
    title: e.title,
    text: success ? e.win : e.lose,
    success,
    level,
    mode: '',
    phase: '',
    revival: revived && !exam ? recover(s, e) : '',
    promotion: '',
    freeze,
    changes: {},
    person,
    memory: earlier ? earlier.age : -1,
    quote: earlier ? PEOPLE[person].line : '',
    choice: p.choices[choice]?.label || '',
    skill: '',
    job: '',
  };

  if (success) {
    s.streak++;
    if (revived) s.revivals++;
    const amount = 5 + level * 2 + Math.floor(a() * 5);
    t[stat] += amount + (power(s, stat, 0) ? 7 : 0);
    if (power(s, stat, 4)) t[STATS[(STATS.indexOf(stat) + 4) % 10]] += 7;
    t[bonus] +=
      bonus === '資産'
        ? age === 0
          ? 0
          : age < 22
            ? 45
            : amount * 28
        : bonus === '年収'
          ? amount * 9
          : Math.ceil(amount * 0.75);
    t.幸福度 += 2;
  } else {
    s.streak = 0;
    s.losses++;
    if (age <= 15) s.earlyLosses++;
    t.努力 += 8;
    t.精神 += 3;
    t.幸福度 -= 5;
    t.健康 -= 3;
  }
  if (age >= 18) t.健康 -= 2;
  t.経験 += success ? 4 : 6;
  t.努力 += 2;
  story(s, h, e, choice, a, force);
  if (exam) graduate(s, h, choice);
  resolveMode(s, h, e, a, force);
  if (age === 0 || age === 5 || level >= 4 || h.mode === '才能開花ZONE' || a() < 0.14) {
    const skill = pick(SKILLS, a);
    if (!s.skills.includes(skill.name)) {
      s.skills.push(skill.name);
      h.skill = skill.name;
      t[skill.stat] += 6;
    }
  }
  if (age === 21) {
    const offers = candidates(s, a, s.goal, s.credits || h.mode === '内定RUSH' ? 3 : 2);
    if (s.track != null && s.university) {
      const field = pick(s.track ? [0, 1, 8] : [2, 5, 7], a);
      const fit = candidates(s, a, field, 1)[0];
      if (fit.field === field && !offers.includes(fit)) offers[1] = fit;
    }
    if (s.pro && !offers.some((j) => j.field === 3)) {
      const sports = candidates(s, a, 3, 1)[0];
      if (sports.field === 3) offers[1] = sports;
    }
    if (level >= 4 && a() < 0.14) offers[offers.length - 1] = pick(secret, a);
    s.offers = offers.map((j) => j.name);
  }
  if (success && (force.promotion ?? ((age === 28 && choice === 0) || (level >= 4 && a() < 0.32)))) {
    h.promotion =
      age < 22 || s.training ? '才能が一段階開花' : age === 28 && choice === 0 ? s.role + 'へ昇格' : '特別昇給';
    if (age < 22 || s.training) t[stat] += 12;
    else t.年収 += 190;
  }
  if (s.training) t.年収 = 0;
  if (age >= 19) t.資産 += Math.floor(t.年収 * (age - prev.history.at(-1).age) * (success ? 0.27 : 0.12));
  if (age === 34) t.資産 += Math.floor(t.年収 * 0.25);
  if (age >= 19 && t.年収 > 0) {
    h.savings = Math.floor((t.年収 * (s.talents[4] / s.growthTurns)) / 420);
    t.資産 += h.savings;
  }
  for (const k of STATS) {
    t[k] = Math.max(0, Math.min(k === '幸福度' || k === '健康' ? 100 : 1e8, t[k]));
    const change = t[k] - prev.stats[k];
    if (change) h.changes[k] = change;
  }
  h.job = s.training ? s.role : s.job;
  s.history.push(h);
  return s;
}
