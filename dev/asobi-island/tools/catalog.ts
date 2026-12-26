import { games, available } from '../src/mini/catalog';
import { nextTip } from '../src/mini/hints';
import { patterns } from '../src/mini/variety';
import { areas } from '../src/game/board';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const kind = {
  race: 'レース',
  precision: 'タイミング',
  dodge: '回避',
  puzzle: 'パズル',
  luck: '運試し',
  move: 'アクション',
  memory: '記憶',
  battle: '対決',
};
const rows = JSON.parse(readFileSync('tools/tactics.json', 'utf8')) as [number, string, string][];
const themes = [
  '止める瞬間',
  '勢いをつける',
  '障害物をかわす',
  '道順を覚える',
  '動きを先読み',
  '狙いを定める',
  '足元のバランス',
  'お宝を集める',
  '小さな変化を追う',
  '飛ばす角度と勢い',
  '限界を見極める',
  '相手の裏をかく',
  'コース取り',
  '足場を選ぶ',
  '奪う・守る',
  '色と順番',
  '少ない手で解く',
  'リズムと一撃',
  '球を打ち返す',
  '空中を飛ぶ',
];
assert.equal(patterns.length, themes.length);
assert.equal(rows.length, available.length);
const list = available.map((id) => {
  const [n, decision, comeback] = rows[id - 1];
  assert.equal(id, n);
  assert.ok(decision && comeback && nextTip(id));
  const g = games[id - 1];
  const joy = g.pad === 'none' ? '' : g.pad === 'stick' ? '上下左右' : '左右';
  const controls = [joy, g.primary ? 'A ' + g.primary : '', g.secondary ? 'B ' + g.secondary : '']
    .filter(Boolean)
    .join(' ／ ');
  return {
    ...g,
    areaName: areas[g.area],
    category: kind[g.genre],
    fresh: id === 35 || id >= 37,
    number: String(id).padStart(2, '0'),
    controls,
    decision,
    comeback,
    again: nextTip(id),
    related: themes.filter((_, i) => patterns[i].includes(id)),
  };
});
assert.equal(list.length, 70);
assert.equal(list.filter((g) => g.fresh).length, 35);
const output = process.argv[2];
if (output) {
  writeFileSync(output, JSON.stringify(list));
} else {
  const out = [
    '# 70種の遊び方と逆転のコツ',
    '',
    '全70種。南国ビーチ24種、ジャングル24種、火山22種。各行の番号から実際のステージ画像を開ける。',
    '',
    '重点3種の09、18、36に続き、残る67種のルール・CPU・演出を更新した。35と37〜70は「新着35」で選べる。星印はスペシャルラウンドの候補。',
    '',
    'AとBは画面ボタンまたはパッドの記号。キーボードの1Pは矢印キー、スペース、Xで操作できる。全種目とも本番前に練習可能。単発のローカル対戦は表彰台の「すぐ再戦」で同じ仲間とやり直せる。',
    '',
    '## 再確認の手順',
    '',
    'ゲームのディレクトリで `node --import tsx tools/catalog.ts` を実行するとこの表を再生成できる。操作は `src/mini/catalog.ts`、駆け引きと逆転の解説は `tools/tactics.json` にある。全種目の検証結果は [検証報告](TEST_REPORT.md) を参照。',
    '',
  ];
  for (const [i, area] of areas.entries()) {
    out.push(
      '## ' + area,
      '',
      '| 番号 | 種目 | 操作と目標 | 駆け引き | 逆転のコツ |',
      '| --- | --- | --- | --- | --- |',
    );
    for (const g of list.filter((g) => g.area === i)) {
      const img = '../public/captures/' + g.id + '.webp';
      assert.ok(readFileSync('docs/' + img).length > 5000);
      out.push(
        '| [' +
          g.number +
          '](' +
          img +
          ') | ' +
          (g.special ? '★ ' : '') +
          g.title +
          ' | ' +
          g.controls +
          '<br>' +
          g.aim +
          ' | ' +
          g.decision +
          ' | ' +
          g.comeback +
          ' |',
      );
    }
    out.push('');
  }
  writeFileSync('docs/MINIGAMES.md', out.join('\n'));
}
