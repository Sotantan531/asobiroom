"""No service token, external account or analytics. Reuse the authenticated DEV route map."""
import json,sys,subprocess,re,http.client
from pathlib import Path
from lab_browser import fixture,check
root=Path(sys.argv[3])
local=Path(sys.argv[6])
page='/dev/home-library/'
island=Path(sys.argv[5])
custom={
    page+'index.html':((local/'after.html').read_bytes(),'text/html'),
    page+'popularity':(b'{}','application/json'),
    '/dev/platform/icon-192.png':(Path('icon-192.png').read_bytes(),'image/png'),
    '/dev/asobi-island/thumbs/asobi-island-tile.webp':((island/'thumbs/asobi-island-tile.webp').read_bytes(),'image/webp')
}
for key,val in json.loads((local/'images.json').read_text()).items():
    custom['/dev/refresh/'+key]=(val.encode(),'application/json')
for key,source in json.loads(Path(sys.argv[1]).read_text()).items():
    if key.startswith('next/awards/') and not key.endswith('listen.js'):
        custom['/dev/platform/features/'+key.split('/')[-1]]=(source.encode(),'text/css' if key.endswith('.css') else 'text/javascript')


server=subprocess.Popen(['node',str(Path(__file__).resolve().parents[1]/'awards/server.mjs')],stdout=subprocess.PIPE,text=True)
try:
    host=server.stdout.readline().strip()
    assert re.fullmatch(r'http://127\.0\.0\.1:[1-9][0-9]{2,4}',host)
    def handle(path,body):
        assert path in ['/dev/platform/social/'+k for k in ('player','friends','leaderboard')]
        req=http.client.HTTPConnection('127.0.0.1',int(host.split(':')[-1]),timeout=8)
        try:
            req.request('POST',path,body,{'Origin':host,'Content-Type':'application/json'})
            r=req.getresponse()
            return r.status,r.read(150000)
        finally:req.close()
    with fixture(*sys.argv[1:3],custom,post=handle) as (url,requests),check(sys.argv[4],root) as t:
        t.size(390,844)
        t.visit(url+page+'#journey')
        t.wait("!!document.querySelector('#devJourney[open]')")
        q="document.querySelector('#devJourney>div').shadowRoot"
        def get(selector):return q+'.querySelector('+json.dumps(selector)+')'
        def click(selector):
            t.wait("!!"+get(selector)+"&&!"+get(selector)+".disabled")
            t.js("(()=>{const v="+get(selector)+";v.scrollIntoView({block:'center'});v.click();return true})()")
        def waittext(selector,content):t.wait(get(selector)+'?.textContent.includes('+json.dumps(content,ensure_ascii=False)+')')
        def layout():
            assert t.js(get('.scroll')+'.scrollWidth<='+get('.scroll')+'.clientWidth+1')
        t.wait("!!window.asobiPlayer?.festival")
        assert t.js("""(()=>{const p=asobiPlayer;p.record('bowling','start');p.result('bowling',{score:213});
            p.record('bowling','clear');return p.get().journey.best['bowling.score']===213})()""")
        assert not any('/social/' in k or k.endswith('lounge-social.mjs') for k,ok in requests)
        click('.sync button')
        waittext('.sync span','DEVに同期しました')
        click('nav button:nth-child(6)')
        click('.lr-tabs button:nth-child(2)')
        waittext('.lr-records .sb-empty','記録はまだ')
        layout()
        click('.lr-visibility summary')
        t.wait(get('.lr-visibility select')+".value==='friends'")
        click('.lr-choices button')
        waittext('.lr-records .sb-summary','213点')
        assert t.js(get('.lr-records .lr-check input')+'.checked')
        layout()
        t.snap('registered')
        click('.lr-visibility summary')
        click('.lr-visibility details>button')
        waittext('.lr-records .sb-empty','記録はまだ')
        layout()
        t.size(1366,768)
        click('.lr-options summary')
        t.wait("!!"+get('.lr-options select'))
        click('.lr-options div>button')
        waittext('.lr-options p[role=status]','保存しました')
        t.snap('privacy')
        assert all(ok for k,ok in requests),[k for k,ok in requests if not ok]
        assert not any('/api/' in k for k,ok in requests)
        print('PASS local opt-in, 213, withdrawal, preferences and no public API')
finally:
    server.terminate()
    server.wait(timeout=10)
