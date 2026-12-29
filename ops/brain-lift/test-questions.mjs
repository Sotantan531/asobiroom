// Offline content and spelling checks. No storage, Worker or browser required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {questions, matches} from '../../brain-lift/questions.js';
import {flags, illustrations, diagrams} from '../../brain-lift/questions-art.js';

const ids = new Map(questions.map(q => [q.id, q]));

test('stable keys, unique clues, useful tier coverage and complete fields', () => {
  assert.ok(questions.length >= 300);
  assert.equal(ids.size, questions.length);
  assert.equal(new Set(questions.map(q => q.image || q.text)).size, questions.length);
  assert.equal(new Set(questions.map(q => q.genre)).size, 14);
  for (const level of [1,2,3,4,5,6]) {
    const tier = questions.filter(q => q.difficulty === level);
    assert.ok(tier.length >= 30, level);
    assert.ok(tier.some(q => q.image), level);
  }
  for (const q of questions) {
    assert.match(q.id,/^[a-z0-9]+$/);
    assert.ok(Number.isInteger(q.difficulty) && q.difficulty >= 1 && q.difficulty <= 6);
    for (const key of ['prompt','answer','reading','explanation','source','license']) {
      assert.ok(q[key].trim(), q.id + ' ' + key);
    }
    assert.ok(!!q.text !== !!q.image, q.id);
    assert.ok(q.text.length <= 18, q.id);
    assert.match(q.reading, /^[ぁ-ゔー]+$/, q.id);
    assert.ok(q.explanation.length >= 10);
    assert.doesNotMatch(JSON.stringify(q), /undefined|NaN/);
  }
});

test('every SVG is self-contained, has one owner and is reused by the bank', () => {
  const files = [flags,illustrations,diagrams].flatMap(obj => Object.values(obj));
  const served = questions.filter(q => q.image).map(q => q.image);
  assert.equal(served.length, files.length);
  assert.equal(new Set(served).size, files.length);
  assert.ok(served.length >= 100);
  for (const uri of files) {
    assert.ok(served.includes(uri));
    assert.match(uri, /^data:image\/svg\+xml;charset=utf-8,/);
    const svg = decodeURIComponent(uri.slice(uri.indexOf(',')+1));
    assert.match(svg, /^<svg .* viewBox="0 0 [0-9.]+ [0-9.]+">.*<\/svg>$/);
    assert.doesNotMatch(svg, /href=|<image|<script|<text|url\([^)#]/i);
    for (const [,name] of svg.matchAll(/url\(#(\w+)\)/g)) {
      assert.ok(svg.includes('id="'+name+'"'));
    }
  }
});

test('all canonical names, kana readings, aliases and exactly one of four choices match', () => {
  for (const q of questions) {
    assert.equal(q.wrong.length, 3);
    assert.equal(new Set([q.answer, ...q.wrong]).size, 4);
    for (const name of [q.answer, q.reading, ...q.aliases]) {
      assert.equal(matches(q,name), true, q.id + ' ' + name);
    }
    for (const bad of [...q.wrong, '', '　', null, undefined, q.answer+'です', '×'+q.reading, 'あ'.repeat(1200)]) {
      assert.equal(matches(q,bad), false, q.id + ' ' + bad);
    }
    if (q.genre === '漢字') {
      assert.equal(matches(q,q.text), false);
      assert.equal(matches(q,q.text,true), true);
    }
  }
});

test('IME, voice, romaji and aliases keep exact semantic boundaries', () => {
  for (const [id, names] of Object.entries({
    an01:['ﾊﾟﾝﾀﾞ','パ ん ダ','ジャイアントパンダ','PANDA','ｐａｎｄａ','pannda'],
    an03:['zou','zō','zoo','象'],
    jp13:['とうきょう','東京','東京都','tokyo','Tōkyō','toukyouto','toukyouto'],
    jp26:['kyoto','きょうとふ','京都府'],
    jp28:['兵庫','hyōgo','hyougoken'],
    k11:['sumou','sumoo','sumō'],
    k24:['kappa','kaxtupa','かわらべ'],
    k32:['おとつい','おととい','issakujitsu'],
    k35:['chuucho','tyuutyo','chūcho'],
    k36:['painappuru','パインアップル'],
    k40:['kinshuu','kinsyuu','kinshū'],
    e27:['sanso','sannso','酸素'],
    hi12:['DaVinchi','ダ・ビンチ','レオナルド・ダ・ヴィンチ','davint i'],
    fvn:['ヴェトナム','betonamu','vietnam'],
    gm13:['hankei','hannkei'],
    tl01:['doraiba-','doraibaa','マイナスドライバー'],
    fae:['ＵＡＥ','U A E','あらぶしゅちょうこくれんぽう'],
  })) {
    for (const word of names) assert.equal(matches(ids.get(id),word),true,id+' '+word);
  }
  for (const [id, names] of Object.entries({
    an01:['ぱん','パンダ犬','レッサーパンダ','パンダ。','panda1','pan','んだ','ぱんら'],
    an03:['zo','象徴','ぞ'],
    hi01:['徳川','徳川家光','家'],
    k24:['河 童','かっ','かっば'],
    jp13:['東','東京湾','東京タワー','toukyouken'],
    fvn:['越','タイ'],
    e27:['oxygen','さん'],
  })) {
    for (const word of names) assert.equal(matches(ids.get(id),word),false,id+' '+word);
  }
});
