// Special rules are deliberately separate from official ten-frame scoring.
// All dimensions of the drills are lane coordinates (metres).
const banks = [-1,1].map(s=>({x:s*.36,z:-19.25,angle:-s*.48}));
export const splits = [
  ['10番ピン', [10], '右奥の1本。左から斜めに、薄く内側を狙おう。'],
  ['7番ピン', [7], '右に立って、左奥へレーンを横切るように。'],
  ['ベビースプリット', [3,10], '3番の右を薄くかすめ、奥の10番へ。'],
  ['左のベビー', [2,7], '2番の左側に薄く当てて7番を狙おう。'],
  ['8–9', [8,9], '最奥の中央へ真っすぐに。遅めの球速も試そう。'],
  ['5–6', [5,6], '5番と6番のすき間へ真っすぐに。'],
  ['バケット', [2,4,5,8], '手前の2番へ厚く当てて奥の8番まで運ぼう。'],
  ['3–6–10', [3,6,10], '3番の右側から、奥の2本を巻き込もう。'],
  ['4–7–10', [4,7,10], '左から4番へ。奥の反射板で10番まで狙おう。'],
  ['7–10', [7,10], '最難関。角の1本を強く弾き、奥の反射板を狙おう。'],
].map(([title,pins,tip]) => ({title,pins,tip, posts:pins.includes(7)&&pins.includes(10) ? banks : undefined}));

export const tour = [
  {title:'ベイサイド', oil:'house', length:38, target:90},
  {title:'サンセット', oil:'short', length:32, target:135},
  {title:'ノースドーム', oil:'long', length:44, target:180},
];

const post = (x,z,r=.072) => ({x,z:-z,r});
const full = Array.from({length:10},(_,i)=>i+1);
export const courses = [
  ['中央ゲート', [post(-.30,7), post(.30,7)], '中央のすき間を抜けて6本以上。', 6],
  ['右サイド', [post(-.34,6),post(0,6)], '右を通過し左へ戻そう。7本以上。', 7],
  ['左サイド', [post(.33,9),post(.05,9)], '左側から中央へ曲げて7本以上。', 7],
  ['斜め抜け', [post(-.05,4),post(.21,13)], '手前は右、奥は左を抜けて8本以上。', 8],
  ['針の穴', [post(-.21,8,.084),post(.21,8,.084),post(-.27,15),post(.27,15)], '狭い中央を抜けて9本以上。', 9],
].map(([title,posts,tip,target]) => ({title,posts,tip,target,pins:full}));
const mega = {title:'100ピン', pins:Array.from({length:100},(_,i)=>i+1),
  tip:'小型ピン100本に1球勝負。連鎖で80本を狙おう。', target:80};
export const modes = {
  split: {name:'スプリット道場', unit:'回', limit:5, hint:'残りピンを1投で一掃。5球で何回成功できる？'},
  trick: {name:'トリックショット', unit:'回', limit:5, hint:'赤いポールに触れずに目標本数を倒そう。全5面、各1球。'},
  hundred: {name:'100ピン・ラッシュ', unit:'本', limit:100, hint:'小型のピン100本が一度に並びます。1投の最高本数に挑戦。'},
  tour: {name:'プロツアー', unit:'点', limit:900, hint:'3会場で各10フレーム。投げるたびにオイルが変化。各会場終了後に保存。'},
};

export class Drill {
  constructor(kind, split = 0) {
    this.kind = kind;
    this.index = 0;
    this.cleared = 0;
    this.streak = 0;
    this.results = [];
    this.blocked = false;
    this.rounds = kind === 'trick' ? courses : kind === 'hundred' ? [mega] : Array(5).fill(splits[split]);
  }
  get current() { return this.rounds[this.index]; }
  get progress() {
    if (this.kind === 'hundred') return '1球勝負';
    const goal = this.current.target;
    return (this.index+1) + ' / 5' + (goal ? ' · ' + goal + '本' : ' 投目');
  }
  resolve(knocked) {
    const {title,pins,target=pins.length} = this.current;
    const success = !this.blocked && knocked.length >= target;
    this.streak = success ? this.streak + 1 : 0;
    this.cleared += +success;
    this.results.push({title,pins,knocked,success,blocked:this.blocked});
    this.blocked = false;
    const done = this.results.length === this.rounds.length;
    if (!done) this.index++;
    return {success,done,cleared:this.cleared};
  }
}

const KEY = 'asobiroom.dev.bowling.club.v1';
const exists = (n,max) => Number.isSafeInteger(n) && n>=0 && n<=max;
const empty = () => ({v:1, split:0, resume:[], best:{}, unlocked:[], skin:0});
const bestKeys = {tour:900,trick:5,hundred:100,...Object.fromEntries(splits.map((_,i)=>['split'+i,5]))};
export const finishes = [
  {title:'オリジナル', rule:'重さ別の標準カラー'},
  {title:'潮騒', color:'#18ece7', dark:'#0e305d', rule:'道場で1回成功'},
  {title:'火花', color:'#ff893e', dark:'#710d37', rule:'トリックショットで3面成功'},
  {title:'白夜', color:'#fff4b2', dark:'#626bde', rule:'100ピンで80本'},
  {title:'月食', color:'#ff407f', dark:'#221052', rule:'プロツアーを完走'},
  {title:'金環', color:'#ffd75a', dark:'#753408', rule:'プロツアーの全会場で目標達成'},
];
export class Locker {
  data = empty();
  persisted = true;
  writable = true;
  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw == null) return;
      const value = JSON.parse(raw);
      // Retain damaged/newer records untouched for recovery.
      if (value?.v!==1 || !Array.isArray(value.resume) || !Array.isArray(value.unlocked) ||
          !value.best || typeof value.best!=='object' || value.resume.length>=tour.length ||
          value.resume.some(n=>!exists(n,300))) throw Error();
      const data = this.data;
      data.resume = value.resume.slice();
      for (const [k,max] of Object.entries(bestKeys)) if (exists(value.best[k],max)) data.best[k] = value.best[k];
      if (exists(value.split,splits.length-1)) data.split = value.split;
      data.unlocked = [...new Set(value.unlocked.filter(i=>exists(i,finishes.length-1) && i>0))];
      if (data.unlocked.includes(value.skin)) data.skin = value.skin;
      this.raw = raw;
    } catch {
      this.persisted = this.writable = false;
    }
  }
  save() {
    try {
      if (!this.writable || localStorage.getItem(KEY)!==(this.raw??null)) throw Error();
      const raw = JSON.stringify(this.data);
      localStorage.setItem(KEY,raw);
      this.raw = raw;
      this.persisted = true;
    } catch { this.persisted = false; }
  }
  commit(mode, score, rounds, split) {
    const d = this.data;
    const key = mode === 'split' ? 'split'+split : mode;
    const next = mode === 'tour' && rounds.length<tour.length;
    const previous = d.best[key];
    if (!next) d.best[key] = Math.max(previous||0,score);
    if (mode==='tour') d.resume = next ? rounds.slice() : [];
    const unlock = [];
    const grant = n => {
      if (d.unlocked.includes(n)) return;
      d.unlocked.push(n);
      unlock.push(n);
    };
    if (mode==='split' && score>=1) grant(1);
    if (mode==='trick' && score>=3) grant(2);
    if (mode==='hundred' && score>=80) grant(3);
    if (mode==='tour' && !next) {
      grant(4);
      if (rounds.every((n,i)=>n>=tour[i].target)) grant(5);
    }
    this.save();
    return {previous, next, unlock};
  }
}
