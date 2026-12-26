import type { RollMods, Toss } from './dice';
import type { Comeback } from './highlight';
import type { Stream } from './random';

export const characterNames = ['カイ', 'マリン', 'ロイ', 'ルナ'];
export const characterLines = [
  'ライバルと競うほど燃える、冒険隊のリーダー。',
  '海が大好き！ 知らないものを見ると目が輝く。',
  '仲間を支える力持ち。古い地図が大のお気に入り。',
  'どんな道にも一番乗り。勇気とランタンで道を照らす。',
];
export const levels = ['よわい', 'ふつう', 'つよい', '最強'];
export const modes = {
  adventure: ['冒険すごろく', 'ミニゲームとサイコロで黄金神殿を目指す！'],
  free: ['ミニゲーム', '好きな種目を選んですぐ対戦'],
  five: ['5番勝負', '5種目の合計ポイントで勝負'],
  ten: ['10番勝負', '全10種目。最後まで逆転のチャンス！'],
  king: ['島王決定戦', '3エリアの予選とポイント2倍の決勝に挑戦'],
  survival: ['サバイバル', '最後のひとりになるまで、最下位がライフを失う'],
  record: ['自己ベスト', '種目を選んで最高記録に挑戦'],
} as const;
export type Mode = keyof typeof modes;
export interface Config {
  mode: Mode;
  humans: number;
  heroes: number[];
  level: number;
  game: number;
}
export interface Player {
  id: number;
  hero: number;
  human: boolean;
  pos: number;
  coins: number;
  earned: number;
  bag: number[];
  gate: number[];
  attempts: number[];
  misses: number[];
  shield: number;
  protection: number;
  slow: boolean;
  distance: number;
  wins: number;
  medals: number;
  lives: number;
  // A failed gate is retried before the next die. A cleared gate remains open for this player.
  pendingGate: number;
  uses: number;
  shortcuts: number;
  points: number;
  collected: number;
}
export interface Travel {
  from: number;
  to: number;
  via: 'step' | 'dolphin' | 'portal' | 'vine' | 'cart' | 'spring' | 'fly' | 'slip' | 'fall' | 'slide';
  seat: number;
}
export interface Trial {
  n: number;
  targets: number[];
  seed: number;
  attempt: number;
}
export interface Challenge {
  id: number;
  seed: number;
  players: number[];
  teams: boolean;
  duel: boolean;
}
export type Stage =
  | { type: 'tour' }
  | { type: 'draw' }
  | { type: 'brief' }
  | { type: 'play' }
  | {
      type: 'podium';
      scores: number[];
      order: number[];
      gains: number[];
      newRecord?: boolean;
      comeback?: Comeback;
    }
  | { type: 'turn' }
  | { type: 'dice'; toss: Toss }
  | { type: 'travel'; moves: Travel[]; stop: 'visit' | 'end' | 'arrive' | 'step' | 'gate' | 'next' }
  | { type: 'branch'; n: number }
  | { type: 'shop'; n: number; offers: number[] }
  | { type: 'pick'; n: number }
  | { type: 'trial'; trial: Trial }
  | {
      type: 'notice';
      n: number;
      title: string;
      detail: string;
      tone: 'good' | 'bad' | 'action' | 'item';
      item?: number;
    }
  | { type: 'lock' }
  | { type: 'treasure' }
  | { type: 'finish' };
export type Continuation =
  'turn' | 'roll' | 'land' | 'step' | 'arrive' | 'next' | 'end' | 'resolve' | 'victory';
export interface EventLog {
  round: number;
  seat: number;
  n: number;
  text: string;
}
export interface Match extends Stream {
  schema: 1;
  config: Config;
  players: Player[];
  round: number;
  stage: Stage;
  seq: number;
  active: number;
  order: number[];
  orderIndex: number;
  challenge: Challenge;
  gameHistory: number[];
  remaining: number;
  reroll: boolean;
  used: boolean;
  mods: RollMods;
  bridge: number;
  brokenAt: number;
  traps: { n: number; owner: number; item: number }[];
  log: EventLog[];
  after: Continuation;
  pending: Travel[];
  winner: number;
  lastRound: number[];
  eliminated: number[];
}
export interface MatchResult {
  scores: number[];
  order: number[];
}
export type Decision =
  | { kind: 'next' }
  | { kind: 'roll' }
  | { kind: 'use'; slot: number; target?: number }
  | { kind: 'choose'; index: number }
  | { kind: 'buy'; item: number }
  | { kind: 'pass' };
export type Outcome = { kind: 'played'; result: MatchResult } | { kind: 'resolved'; results: number[] };
export type Action = Decision | Outcome;
export const seatName = (s: Match, seat = s.active) => characterNames[s.players[seat].hero];
export const current = (s: Match) => s.players[s.active];
export const standings = (s: Match): number[] => {
  const by = (a: number, b: number) => {
    if (s.winner === a || s.winner === b) return s.winner === a ? -1 : 1;
    const x = s.players[a],
      y = s.players[b];
    if (s.config.mode === 'adventure')
      return y.pos - x.pos || y.misses.length - x.misses.length || y.coins - x.coins || y.wins - x.wins;
    if (s.config.mode === 'survival')
      return y.lives - x.lives || s.eliminated.indexOf(b) - s.eliminated.indexOf(a) || y.points - x.points;
    return y.points - x.points || y.wins - x.wins || s.order.indexOf(a) - s.order.indexOf(b);
  };
  return [0, 1, 2, 3].sort(by);
};
export const isBoardPhase = (stage: Stage) =>
  !['draw', 'brief', 'play', 'podium', 'finish'].includes(stage.type);
export const special = (s: Match) => s.round % 5 === 0 || (s.config.mode === 'king' && s.round === 7);
export const goalRank = (s: Match, id: number) => s.order.indexOf(id);
