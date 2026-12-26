import { games, available } from '../src/mini/catalog';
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
const list = available.map((id) => {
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
  };
});
assert.equal(list.length, 70);
assert.equal(list.filter((g) => g.fresh).length, 35);
const output = process.argv[2];
if (output) {
  writeFileSync(output, JSON.stringify(list));
} else {
  const out = [
    '# ミニゲーム進捗',
    '',
    '全70種。南国ビーチ24種、ジャングル24種、火山22種。各行の番号から実際のステージ画像を開ける。',
    '',
    '先行DEV版は01〜34と36。今回追加した35種は35と37〜70で、ゲーム内の「新着35」から開ける。01〜50は当初の企画、51〜70は今回の追加企画。',
    '',
    '「テスト済み」はCPU戦、練習、本番、結果、ローカルリプレイ、再試行、ルームでの入力の再現と途中同期の自動検査を通した段階。全機種での完成判定は別途行う。星印はスペシャルラウンドの抽選候補。',
    '',
    '## 再確認の手順',
    '',
    'ルールと入力の一覧は `node_modules/.bin/tsx tools/catalog.ts` で再生成できる。操作と解説の原本は `src/mini/catalog.ts`。テスト結果は [検証報告](TEST_REPORT.md) と各地方の記録を参照。',
    '',
  ];
  for (const [i, area] of areas.entries()) {
    out.push('## ' + area, '', '| 番号 | 種目 | 進捗 | 操作 | 目標 |', '| --- | --- | --- | --- | --- |');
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
          ' | テスト済み | ' +
          g.controls +
          ' | ' +
          g.aim +
          ' |',
      );
    }
    out.push('');
  }
  writeFileSync('docs/MINIGAMES.md', out.join('\n'));
}
