"""No service token, external account or analytics. Reuse the authenticated DEV route map."""
import json,sys,time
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

with fixture(*sys.argv[1:3],custom) as (url,requests),check(sys.argv[4],root) as t:
    t.size(390,844)
    t.visit(url+page+'#journey')
    t.wait("!!document.querySelector('#devJourney[open]')")
    q="document.querySelector('#devJourney>div').shadowRoot"
    def get(selector):return q+'.querySelector('+json.dumps(selector)+')'
    def click(selector):t.js("(()=>{const v="+get(selector)+";v.scrollIntoView({block:'center'});v.click();return true})()")
    def layout():
        assert t.js(get('.scroll')+'.scrollWidth<='+get('.scroll')+'.clientWidth+1')
    t.wait(get('#journeyItemsCount')+'?.textContent.endsWith("/ 26")')
    layout()
    click('.journey-panel summary')
    click('[data-key=lunar-preview]')
    t.wait("!!"+get('[data-item=lunar] .fitted svg'))
    layout()
    t.snap('collection')
    click('[data-key=lunar-favorite]')
    click('#journeyFavorites')
    assert t.js(q+".querySelectorAll('.journey-item').length") == 1
    click('nav button:nth-child(3)')
    t.js("(()=>{const menu="+get('#journeyGame')+";menu.value='all';menu.dispatchEvent(new Event('change'));return true})()")
    t.wait(q+".querySelectorAll('[data-award]').length===208")
    layout()
    t.size(1366,768)
    t.snap('honors')
    click('nav button:nth-child(2)')
    assert t.js(get('#journeyClaim')+'.disabled')
    assert t.js(q+".querySelectorAll('[data-mission]').length>=8")
    click('header button')
    t.visit(url+page+'#journey')
    t.wait("!!window.asobiPlayer?.get()?.journey?.favorites?.lunar")
    assert all(ok for k,ok in requests),[k for k,ok in requests if not ok]
    assert not any('social/' in k or '/api/' in k for k,ok in requests)
    print('PASS icons, filter, 208 badges, no sync, no missing assets, mission and favorite')
