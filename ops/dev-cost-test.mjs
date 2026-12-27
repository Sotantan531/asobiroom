// node ops/dev-cost-test.mjs [--browser]  No API requests, DB or credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {costModel,costPanel} from './dev-cost.mjs';

const {estimate,check}=costModel();
for(const [n,requests,writes,growth,steady,burst,rps] of [
  [100,810,2200,.12,[4780,4540],[5230,4360],14],
  [1000,8100,22000,1.18,[92800,45580],[142300,43600],135],
  [10000,81000,220000,12.30,[5428000,455980],[10423000,436000],1350]
]) {
  for (const peak of [false,true]) {
    const m=estimate(n,peak);
    assert.deepEqual([m.requests,m.writes,m.growth],[requests,writes,growth]);
    assert.deepEqual([m.reads,m.trial],peak?burst:steady);
    assert.equal(m.perSecond,peak?rps:requests/86400);
    if(n===10000)assert.equal(m.days,39);
  }
}
assert.throws(()=>estimate(0,false),RangeError);
for(const v of [null,undefined,'','  '])assert.equal(check(0,v),null);
for(const v of [-1,'-0','1,000','-1','5e2','NaN','0.2','9e900','<script>'])assert.ok(check(1,v).invalid);
for(const [key,num,level,left] of [
  [0,'0','',100000],[0,79999,'',20001],[0,80000,'注意',20000],[1,4500000,'警告',500000],
  [2,100000,'上限以上',0],[3,449.5,'注意',50.5],[3,500.01,'上限以上',0],[4,4500,'警告',500]
]) {
  const v=check(key,num);
  assert.equal(v.level,level);
  assert.equal(v.left,left);
}
const html=costPanel();
assert.ok(html.startsWith('<details class="dev-cost">')&&html.endsWith('</details>'));
assert.equal(html.match(/<script>/g)?.length,1);
assert.doesNotMatch(html,/\beval\(|new Function|fetch\(|localStorage|sessionStorage|innerHTML|<form|https?:/);
console.log('PASS 6 scenarios, 5 budgets, invalid and absent inputs');

if(process.argv.includes('--browser')) {
  const {chromium}=createRequire(import.meta.url)('playwright');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
  try {
    for(const width of [320,390,1440]){
      const page=await browser.newPage({viewport:{width,height:850},offline:true,serviceWorkers:'block'});
      page.setDefaultTimeout(4000);
      const issues=[];
      page.on('request',()=>issues.push('unexpected request'));
      page.on('pageerror',e=>issues.push(e.message));
      await page.setContent('<!doctype html><meta charset="utf-8"><section>'+html+'</section>');
      assert.deepEqual(issues,[]);
      await page.locator('.dev-cost>summary').click();
      const count=page.locator('[data-dc-meters]');
      assert.match(await count.innerText(),/92,800/);
      await page.locator('[data-dc-size]').selectOption('10000');
      assert.match(await count.innerText(),/108\.56%/);
      await page.locator('[data-dc-mode]').selectOption('burst');
      assert.match(await count.innerText(),/208\.46%/);
      assert.match(await count.innerText(),/436,000/);
      assert.match(await count.innerText(),/220%/);
      await page.locator('.dc-manual summary').click();
      const fields=page.locator('[data-dc-fields] input');
      const bars=page.locator('[data-dc-fields] progress');
      assert.equal(await fields.count(),5);
      assert.equal(await bars.count(),0);
      for(const [i,value] of ['0','4000000','95000','500.1','5000'].entries())await fields.nth(i).fill(value);
      assert.equal(await bars.count(),5);
      assert.match(await page.locator('[data-dc-fields]').innerText(),/残り 100,000/);
      assert.equal(await page.locator('[data-dc-fields] [data-level="上限以上"]').count(),2);
      await fields.first().fill('invalid');
      assert.equal(await fields.first().getAttribute('aria-invalid'),'true');
      assert.equal(await bars.count(),4);
      await page.locator('.dev-cost details:not(.dc-manual) summary').click();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.locator('[data-dc-reset]').click();
      assert.equal(await bars.count(),0);
      assert.deepEqual(issues,[]);
      await page.close();
      console.log('PASS browser',width);
    }
  } finally { await browser.close(); }
}
