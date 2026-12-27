"""Off-network Chromium test. Set NODE_PATH to the local Wrangler node_modules."""
from pathlib import Path
from urllib.parse import urlsplit
import os
import subprocess
from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
PAGE = """<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<div id="host"></div>
<script type="module">
import {mountBoard} from './social-dev-board.js';
const root=document.querySelector('#host').attachShadow({mode:'open'});
root.innerHTML='<link rel="stylesheet" href="social-dev-board.css"><div id="target"></div>';
const account={playerId:crypto.randomUUID(),sessionToken:Array.from(crypto.getRandomValues(new Uint8Array(32)),
    b=>b.toString(16).padStart(2,'0')).join('')};
window.send=async(path,data)=>{
    const response=await fetch('/dev/platform/social/'+path,{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({...account,...data})});
    if(!response.ok)throw Error(path+' '+response.status);
    return response.json();
};
await send('player',{action:'sync',name:location.hash==='#a'?'テスト用ユーザー甲':'テスト用ユーザー乙'});
await mountBoard({credentials:()=>account,get:()=>({loggedOut:false})},root.querySelector('#target'));
</script></html>"""


def check(browser, site):
    errors = []

    def visit(size, who):
        page = browser.new_page(viewport=dict(width=size, height=700), has_touch=size < 640,
                               service_workers='block')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(6000)

        def route(r):
            if r.request.url.startswith(site + '/'):
                path = urlsplit(r.request.url).path
                if path == '/':
                    return r.fulfill(content_type='text/html', body=PAGE)
                if path in ['/social-dev-board.js','/social-dev-board.css']:
                    return r.fulfill(path=HERE / path[1:])
                if path in ['/dev/platform/social/'+key for key in ['player','friends','leaderboard']]:
                    return r.continue_()
            errors.append('Unexpected request')
            return r.abort()

        page.route('**/*', route)
        page.goto(site+'/#'+who)
        expect(page.locator('.sb-consent')).to_contain_text('現在は非公開')
        page.get_by_text('公開して参加する').click()
        expect(page.locator('.sb-consent')).to_contain_text('参加中')
        return page

    def refresh(page):
        page.get_by_text('更新', exact=True).click()
        expect(page.locator('.social-board')).not_to_have_attribute('aria-busy','true')

    a, b = visit(320,'a'), visit(780,'b')
    for page in [a,b]:
        page.evaluate("""async clear=>{
          const time=Date.now();
          const recent=[{game:'kyudo',action:'start',time}];
          if(clear)recent.push({game:'kyudo',action:'clear',time:time+1});
          await send('player',{action:'sync',progress:{xp:clear?35:10,starts:1,clears:clear?1:0,recent}});
        }""", page == b)
    refresh(a)
    expect(a.locator('.sb-summary')).to_contain_text('2位')
    expect(a.locator('.sb-summary')).to_contain_text('あと 26 XP')
    for page in [a,b]:
        page.get_by_text('累計',exact=True).click()
        expect(page.locator('.sb-state')).to_contain_text('2人')
        page.get_by_text('先月',exact=True).click()
        expect(page.locator('.sb-empty')).to_be_visible()
        page.get_by_text('今月',exact=True).click()
        expect(page.locator('.sb-row')).to_have_count(2)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if os.environ.get('SOCIAL_SCREEN_DIR'):
            page.screenshot(path=Path(os.environ['SOCIAL_SCREEN_DIR']) / ('board-'+str(page.viewport_size['width'])+'.png'))
    a.get_by_label('フレンド限定').check()
    expect(a.locator('.sb-row')).to_have_count(1)
    code = b.evaluate("async ()=>(await send('friends',{action:'create'})).code")
    ref = a.evaluate("""async code=>{
      await send('friends',{action:'create'});
      return (await send('friends',{action:'request',code})).people[0].ref
    }""",code)
    b.evaluate("ref=>send('friends',{action:'approve',ref})",ref)
    refresh(a)
    expect(a.locator('.sb-row')).to_have_count(2)
    b.get_by_text('公開を停止',exact=True).click()
    expect(b.locator('.sb-consent')).to_contain_text('現在は非公開')
    refresh(a)
    expect(a.locator('.sb-row')).to_have_count(1)
    assert not errors, errors
    print('PASS local workerd + Chromium 320/780, private by default, consent, periods, XP, friends, leave')


if __name__ == '__main__':
    process=subprocess.Popen(['node','social-dev-local.mjs','0'],cwd=HERE,stdout=subprocess.PIPE,text=True)
    try:
        origin=process.stdout.readline().strip()
        assert origin.startswith('http://127.0.0.1:'),origin
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
            check(browser,origin)
            browser.close()
    finally:
        process.terminate()
        process.wait(timeout=5)
