const assert=require('node:assert/strict');const {test}=require('node:test');
const {games,selectGames,matchesSearch}=require('../home-catalog.js');
const ids=(query,genre='すべて')=>selectGames(games,{query,genre,sort:'recommended',tags:new Set()}).map(g=>g.id);
test('catalog Japanese kana and width normalization',()=>{assert.deepEqual(ids('びりやーど'),['billiards']);assert.deepEqual(ids('ＦＬＩＧＨＴＬＩＮＥ'),['darts']);assert.deepEqual(ids('隔離区画 ０２'),['sector-02']);});
test('search combines terms and category',()=>{assert.deepEqual(ids('クイズ','スポーツ・体感'),[]);assert.deepEqual(ids('野球 打撃'),['homerun-impact']);assert.equal(ids('').length,12);assert.equal(matchesSearch(games[0],'無関係な検索語'),false);});
