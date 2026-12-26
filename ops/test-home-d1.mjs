// Offline smoke test. Run the actual browser scripts with in-memory events,
// controllable time, and a fetch stub that never touches the real services.
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

class Element extends EventTarget {
  children = []; dataset = {}; style = {};
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute() {}
  replaceWith() {}
  after() {}
  querySelector(selector) {
    if (!nodes.has(selector)) nodes.set(selector, new Element());
    return nodes.get(selector);
  }
  querySelectorAll(selector) { return selector === '[data-period]' ? buttons : []; }
  createElement() { return new Element(); }
  click() { this.dispatchEvent(new Event('click')); }
}

const nodes = new Map();
const buttons = ['week','month','all'].map(period => {
  const el = new Element();
  el.dataset.period = period;
  return el;
});
const events = new EventTarget(), document = new Element();
const ctx = {
  document, performance, crypto, URL, CustomEvent, AbortController, setTimeout, clearTimeout,
  navigator:{onLine:true}, location:new URL('https://offline.invalid/'),
  addEventListener: events.addEventListener.bind(events),
  dispatchEvent: events.dispatchEvent.bind(events),
  localStorage:{getItem:()=>null, setItem(){}},
};
ctx.window = ctx;
runInNewContext(`
window.asobiApi = path => path;
window.calls = []; window.pop = 0;
window.now = Date.parse('2026-12-26T12:00:00+09:00');
Date.now = () => now;
window.timers = {};
window.setInterval = (fn, delay) => { (timers[delay] ??= []).push(fn); };
window.tick = () => { now += 20000; timers[20000].forEach(fn => fn()); };
window.hold = {};
window.fetch = async (url, opts = {}) => {
  const {pathname, searchParams:q} = new URL(url, location.href);
  const json = obj => ({ok:true, json: async () => obj});
  if (pathname === '/api/community') {
    const period = q.get('period'), feedOnly = q.get('view') === 'feed';
    calls.push([period,feedOnly]);
    if (hold.community) await new Promise(resolve => window.finishFeed = resolve);
    const feed = [{name:'update'+calls.length,action:'start',game:'darts',created:now}];
    return json(feedOnly ? {feed} : {feed, leaderboard:[{name:period, xp:333}]});
  }
  if (pathname === '/api/popularity') {
    pop++;
    if (hold.pop) await new Promise(resolve => window.finishPop = resolve);
    if (window.failPop) return {ok:false};
    return json({periods:Object.fromEntries(['today','week','month','all'].map(
       (key,i) => [key,{games:{darts:100*pop+i,'sector-09':7}}]))});
  }
  return json({name:'Guest',avatar:'🐣',frame:'classic'});
};
`, ctx);
for (const file of ['asobi-player.js', 'home-community.js', 'home-catalog.js']) {
  runInNewContext(readFileSync(new URL('../'+file, import.meta.url), 'utf8'), ctx, { filename:file });
}
const settled = () => new Promise(resolve => setImmediate(resolve));
test('poll feed, preserve ranks, coalesce changes, pause and refresh on return', async () => {
  await settled();
  for (let i=0;i<3;i++) { ctx.tick(); await settled(); }
  assert.deepEqual(Array.from(ctx.calls, x=>x[1]), [false,true,true,false]);
  assert.equal(nodes.get('#arcadeLeaderboard').children[0].children[2].textContent,'week');
  ctx.hold.community = true;
  ctx.tick();
  buttons[1].click(); buttons[2].click();
  ctx.hold.community = false;
  ctx.finishFeed(); await settled();
  assert.deepEqual(Array.from(ctx.calls.slice(4), x=>[...x]), [['week',true],['all',false]]);
  assert.equal(nodes.get('#arcadeLeaderboard').children[0].children[2].textContent,'all');
  nodes.get('#arcadeReload').click(); await settled();
  document.hidden=true;
  ctx.tick(); ctx.tick(); ctx.tick();
  assert.equal(ctx.calls.length, 7);
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange')); await settled();
  assert.equal(ctx.calls.length,8);
  assert.equal(ctx.calls.at(-1)[1],false);
  events.dispatchEvent(new CustomEvent('asobi:community-sent'));
  await new Promise(resolve=>setTimeout(resolve,550));
  assert.equal(ctx.calls.length,9);
  assert.equal(ctx.calls.at(-1)[1],false);
});

test('reuse all periods, dedup in flight, expire on JST midnight and play, retry failures', async () => {
  const {setPeriod,snapshot}=ctx.asobiCatalog;
  ctx.now+=31000;
  setPeriod('day'); await settled();
  assert.equal(snapshot().counts.darts,200);
  setPeriod('month'); setPeriod('all'); await settled();
  assert.equal(snapshot().counts.darts,203);
  ctx.hold.pop=true; ctx.now+=31000;
  setPeriod('month'); setPeriod('week');
  assert.equal(ctx.pop,3);
  ctx.hold.pop=false; ctx.finishPop(); await settled();
  assert.equal(snapshot().counts.darts,301);
  ctx.now=Date.parse('2026-12-26T23:59:59+09:00');
  setPeriod('all'); await settled();
  ctx.now+=2000; setPeriod('day'); await settled();
  assert.equal(snapshot().counts.darts,500);
  events.dispatchEvent(new CustomEvent('asobi:play-start'));
  setPeriod('month'); await settled();
  assert.equal(ctx.pop,6);
  assert.equal(snapshot().counts['sector-01'],7);
  ctx.failPop=true; ctx.now+=31000;
  setPeriod('all'); await settled();
  assert.equal(snapshot().loaded,false);
  ctx.failPop=false; setPeriod('day'); await settled();
  assert.equal(snapshot().counts.darts,800);
});
