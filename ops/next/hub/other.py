"""Two independent browser engines, loopback only. No analytics requests."""
import json,sys,time
from pathlib import Path
from lab_browser import fixture,check
root=Path(sys.argv[3])
local=root/'local'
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
def search(q):
    t.js("""(()=>{const s=document.querySelector('#libSearch');s.value="""+json.dumps(q)+""";s.dispatchEvent(new Event('input',{bubbles:true}));return true;})()""")
def count(n):
    t.wait("document.querySelectorAll('#apGames .ap-card').length==="+str(n))
with fixture(*sys.argv[1:3],custom) as (url,requests),check(sys.argv[4],root) as t:
    t.size(390,844)
    t.visit(url+page)
    count(48)
    t.wait("!!document.querySelector('#apGames img')?.naturalWidth")
    t.snap('home')
    t.click('.ap-refine')
    t.click('[data-condition="coop"]')
    t.click('[data-condition="3"]')
    t.wait("!!document.querySelector('[data-game-id=kanji-travelers]')")
    t.snap('combo')
    t.click('#apConditions div button:first-child')
    count(48)
    t.click('.ap-mobile-search')
    search('ﾄﾛｯｺ')
    count(1)
    t.click('[data-lib-open=treasure-rail]')
    t.wait('!!document.querySelector("#libGameDialog[open]")')
    t.snap('detail')
    t.click('[data-lib-close]')
    search('じむかーね')
    count(0)
    t.wait("document.querySelector('.ap-related')?.innerText.includes('GYMKHANA')")
    search('')
    count(48)
    t.size(1366,768)
    t.js("localStorage.setItem('asobiroom.library.dev.theme.v1',JSON.stringify('dark'))")
    t.visit(url+page)
    t.wait("document.documentElement.dataset.theme==='dark'")
    t.wait("!!document.querySelector('#apGames img')?.naturalWidth")
    t.snap('dark')
    assert not any('.webm' in p or '/world/' in p for p,ok in requests)
    t.click('.ap-prix a[href*="world"]')
    t.wait("!!document.querySelector('#markers button')",55)
    t.wait("!!document.querySelector('#world').hidden||!!document.querySelector('#chart[hidden]')",55)
    assert t.js("document.documentElement.dataset.tone==='dark'")
    print('3D',t.js("!!document.querySelector('#chart[hidden]')"))
    t.snap('park')
    t.click('#markers [data-go="1"]')
    t.wait("document.querySelectorAll('#games a').length===6")
    if t.js("!document.getElementById('warp').hidden"):t.click('#warp')
    t.wait("JSON.parse(localStorage.getItem('asobiroom:world:v1'))?.visits.includes(1)")
    t.size(390,844)
    time.sleep(.45)
    t.snap('carnival')
    t.click('#openBook')
    t.snap('journal')
    print('Missing',[x for x,ok in requests if not ok])
    assert all(ok for p,ok in requests)
    print('PASS filters, drilldown, typo recovery, dark, 48 links, park selection and local journal')
