import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFileSync, existsSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { compile, types } from './build-service.mjs';
import { patchPreview } from './portal.mjs';

export const site = 'https://asobiroom-dev.aza106302.workers.dev';
export const mount = '/dev/asobi-island/';
export const makeFixtures = () => ({
  'worker.js': String.raw`
 const RENEWAL_HOST='asobiroom-dev.aza106302.workers.dev';
 const sign=async(env,exp)=>'fixture-'+exp;
 const devTracker='window.devArcade={record(){},summary(){return {profile:{name:"テスト"}}}}';
 const page=x=>new Response(x,{headers:{'Content-Type':'text/html; charset=utf-8'}});
 function refreshGames(){return null}
 export default {async fetch(req,env){let u=new URL(req.url),p=u.pathname;
 let token=(req.headers.get('Cookie')||'').match(/(?:^|; *)devsession=([^;]+)/)?.[1]||'',[exp,sig]=token.split('.');
 let ok=!!exp&&Number(exp)>Date.now()&&sig===await sign(env,exp);
 if(p==='/dev/login'&&req.method==='POST')return page('not applicable');
 if(!ok)return page('<p>開発者専用ログイン</p>');
 if(u.hostname===RENEWAL_HOST){const gameResponse=refreshGames(req,u,devTracker);if(gameResponse)return gameResponse;}
 return page("新規開発中<span class=\"game-count\">6作品</span><a class=\"game-row\" href=\"/dev/sector-03/\">既存</a>新規開発中 <small>6作品</small><a class=\"tile\" href=\"/dev/sector-03/\">既存</a>")}}
 `,
  'home-library.mjs': String.raw`export const libraryHtml="go([{\"id\":\"sector-11\",\"recommended\":42}], {\"sector-11\":\"test\"});";`,
  'dev-progress.mjs':
    "export const devTracker=\"const ids=['crystal-pop','trick-shot'];const specific={'trick-shot':['初成功']};\";",
  'other.mjs': 'export const original=true;',
});
export const cookie = () => {
  const exp = Date.now() + 30 * 60 * 1000;
  return 'devsession=' + exp + '.fixture-' + exp;
};
export const fixtureId = 'b1'.repeat(20);
export async function harness(assets, extra = {}, patched = patchPreview(makeFixtures())) {
  const portal = patched['worker.js'];
  const script = await compile(fixtureId);
  const workers = [
    {
      name: 'portal',
      script: portal,
      modules: true,
      serviceBindings: { ISLAND_PREVIEW: 'island' },
      outboundService: () => new Response(null, { status: 403 }),
    },
    {
      name: 'island',
      script,
      durableObjects: { ROOMS: { className: 'IslandRoom', useSQLite: true } },
      modules: true,
      serviceBindings: { ASSETS: assets },
      outboundService: () => new Response(null, { status: 403 }),
      ...extra,
    },
  ].map((w) => ({ compatibilityDate: '2026-10-01', ...w }));
  return new Miniflare(convertV4MiniflareOptions({ workers, host: '127.0.0.1' }));
}
export function fileSource(dir) {
  const base = resolve(dir);
  return (req) => {
    const key = new URL(req.url).pathname;
    const path = resolve(base, '.' + (key === '/' ? '/index.html' : key));
    if (!path.startsWith(base + '/') || !existsSync(path) || !types[extname(path)])
      return new Response(null, { status: 404 });
    return new Response(req.method === 'HEAD' ? null : readFileSync(path), {
      headers: { 'Content-Type': types[extname(path)] },
    });
  };
}
