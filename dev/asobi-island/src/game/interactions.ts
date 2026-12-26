import { tiles, zone } from './board';
import { drawItem, items } from './items';
import { cap, integer, pick } from './random';
import { current, seatName, standings, type Continuation, type Match, type Player, type Travel } from './state';

export function note(s: Match, text: string, n = current(s).pos, seat = s.active) {
  s.log.push({ round: s.round, seat, n, text });
  if (s.log.length > 300) s.log.shift();
}
export function money(p: Player, amount: number) {
  const earned = Math.max(-p.coins, amount);
  p.coins += earned;
  p.earned += Math.max(0, earned);
  return earned;
}
export function notice(
  s: Match,
  title: string,
  detail: string,
  tone: 'good' | 'bad' | 'action' | 'item' = 'good',
  after: Continuation = 'end',
  item?: number,
  n = current(s).pos,
) {
  note(s, title + '　' + detail, n);
  s.stage = { type: 'notice', n, title, detail, tone, item };
  s.after = after;
}
export function find(s: Match, tier = 0, title = 'アイテム発見！') {
  const p = current(s),
    id = drawItem(s, tier);
  if (p.bag.length >= 3) {
    const cost = Math.ceil(items[id].price / 2);
    money(p, cost);
    notice(s, 'バッグがいっぱい！', items[id].name + 'をコイン' + cost + '枚と交換', 'good', 'end', id);
  } else {
    p.bag.push(id);
    p.collected++;
    notice(s, title, items[id].name, 'item', 'end', id);
  }
}
export function move(s: Match, seat: number, to: number, via: Travel['via'], protect = true): Travel {
  const p = s.players[seat],
    from = p.pos;
  to = cap(to, 0, 80);
  if (to < from && protect && p.protection !== -1) {
    const item = p.protection;
    to = item === 12 ? from - Math.floor((from - to) * 0.5) : from;
    p.protection = -1;
    note(s, items[item].name + 'が守ってくれた！', from, seat);
  }
  if (to > from)
    for (const gate of [25, 55])
      if (from <= gate && to >= gate && !p.gate.includes(gate)) {
        to = gate;
        break;
      }
  if (to !== p.pendingGate) p.pendingGate = 0;
  p.distance += Math.abs(to - from);
  p.pos = to;
  return { from, to, via, seat };
}
export function itemReason(s: Match, item: number): string {
  const p = current(s);
  if (s.used) return 'この手番ではすでに使っています';
  if (s.stage.type !== 'turn' || p.pos >= 80 || p.pendingGate) return 'サイコロを振る前に使えます';
  if (p.slow && [0, 1, 2].includes(item)) return 'のろのろダイス中です';
  if ((item === 7 || item === 8) && p.shield !== -1) return 'すでに防御中です';
  if ([12, 14, 16].includes(item) && p.protection !== -1) return 'すでに後退を防いでいます';
  if ([4, 15].includes(item)) {
    const n = p.pos + Number(item === 15);
    if (n === 0 || n >= 80 || [25, 55].includes(n)) return '関門・桟橋・神殿には置けません';
    if (s.traps.some((t) => t.n === n)) return 'すでに仕掛けがあります';
  }
  if (items[item].target === 'rival' && !rivals(s, item).length) return '対象になる相手がいません';
  return '';
}
export function rivals(s: Match, item: number) {
  const p = current(s);
  return standings(s).filter((id) => {
    const q = s.players[id];
    if (id === s.active || q.pos >= 80 || !q.lives) return false;
    if (item === 11)
      return (
        zone(p.pos) === zone(q.pos) &&
        p.pos !== q.pos &&
        !q.pendingGate &&
        ![25, 55].includes(q.pos) &&
        ![25, 55].includes(p.pos)
      );
    if (item === 10) return !q.slow;
    if (item === 5) return q.pos > 0;
    return true;
  });
}
export function useItem(s: Match, slot: number, target = -1) {
  const p = current(s),
    id = p.bag[slot],
    spec = items[id];
  if (!Number.isInteger(slot) || !spec || itemReason(s, id)) return false;
  if (spec.target === 'rival' && !rivals(s, id).includes(target)) return false;
  if (spec.target === 'number' && (!Number.isInteger(target) || target < 1 || target > 6)) return false;
  p.bag.splice(slot, 1);
  p.uses++;
  s.used = true;
  let message = spec.text;
  let q = s.players[target],
    owner = p;
  if (spec.target === 'rival' && q.shield !== -1) {
    const shield = q.shield;
    q.shield = -1;
    if (shield === 7 || id === 11) {
      notice(s, spec.name, seatName(s, q.id) + 'の' + items[shield].name + 'で無効！', 'action', 'turn', id);
      return true;
    }
    owner = q;
    q = p;
    message = seatName(s, owner.id) + 'が反射！ ';
  }
  const tell = (str: string) => {
    message = (q === p ? message : '') + str;
  };
  switch (id) {
    case 0:
    case 1:
    case 2:
      s.mods.item = id;
      if (id === 2) {
        s.mods.exact = target;
        tell(target + 'マスに決定！');
      }
      break;
    case 3:
      s.mods.boost = 5;
      break;
    case 4:
    case 15: {
      const n = p.pos + Number(id === 15);
      s.traps = s.traps.filter((t) => t.owner !== p.id || t.item !== id);
      s.traps.push({ n, owner: p.id, item: id });
      tell(n + 'マス目にセット！');
      break;
    }
    case 5: {
      const t = move(s, q.id, q.pos - 4, 'fly', false);
      s.pending.push(t);
      tell(seatName(s, q.id) + 'が' + t.to + 'マス目へ');
      break;
    }
    case 6: {
      let got = 0;
      for (const v of s.players)
        if (v !== p) {
          if (v.shield !== -1) {
            if (v.shield === 8) money(v, -money(p, -3));
            v.shield = -1;
            continue;
          }
          got -= money(v, -3);
        }
      money(p, got);
      tell('コイン' + got + '枚を引き寄せた！');
      break;
    }
    case 7:
    case 8:
      p.shield = id;
      break;
    case 9: {
      if (q.bag.length && owner.bag.length < 3) {
        const stolen = q.bag.splice(integer(s, q.bag.length), 1)[0];
        owner.bag.push(stolen);
        tell(seatName(s, owner.id) + 'が' + items[stolen].name + 'をゲット！');
      } else {
        const coins = -money(q, -5);
        money(owner, coins);
        tell(seatName(s, owner.id) + 'がコイン' + coins + '枚をゲット！');
      }
      break;
    }
    case 10:
      q.slow = true;
      tell(seatName(s, q.id) + 'の次の出目は1〜3！');
      break;
    case 11: {
      const { pos } = p;
      s.pending = [move(s, p.id, q.pos, 'portal'), move(s, q.id, pos, 'portal')];
      tell(seatName(s, q.id) + 'と位置を交換！');
      break;
    }
    case 12:
    case 16:
      p.protection = id;
      break;
    case 13: {
      if (integer(s, 3) === 0) {
        const gift = drawItem(s, 1, id);
        p.bag.push(gift);
        tell(items[gift].name + 'を発見！');
      } else tell('コイン' + money(p, 12 + integer(s, 9)) + '枚を発見！');
      break;
    }
    case 14:
      p.protection = id;
      s.mods.boost = 7;
      break;
    case 17: {
      const gifts = [drawItem(s, 0, id), drawItem(s, 0, id)].slice(0, 3 - p.bag.length);
      p.bag.push(...gifts);
      tell(gifts.map((x) => items[x].name).join(' ＋ '));
      break;
    }
  }
  notice(s, spec.name, message, 'item', 'turn', id);
  return true;
}
export function mystery(s: Match, n: number) {
  const outcome = integer(s, 4),
    title = tiles[n].title;
  if (outcome === 0) find(s, n === 68 ? 2 : 1, title);
  else if (outcome === 1)
    notice(s, title, 'コイン' + money(current(s), n === 68 ? 24 : n === 41 ? 18 : 12) + '枚を手に入れた！');
  else if (outcome === 2) {
    const p = current(s),
      other = pick(
        s,
        s.players.filter((x) => x !== p),
      );
    money(p, 8);
    money(other, 8);
    notice(s, title, seatName(s, other.id) + 'と山分け！ ふたりに8枚ずつ');
  } else {
    current(s).protection = 16;
    notice(s, title, 'お守りの力で次の後退を防ぐ！', 'item', 'end', 16);
  }
}
