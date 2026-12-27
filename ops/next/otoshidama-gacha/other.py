"""Read only local fixtures with fresh browser profiles."""
from lab_browser import check,fixture
import sys,time

with fixture(*sys.argv[1:3]) as (url,visits),check(sys.argv[4],sys.argv[3]) as t:
    t.size(390,844)
    t.visit(url+'/dev/refresh/otoshidama-gacha/')
    t.wait("!!document.querySelector('#pass:enabled')")
    t.snap('usual')
    t.click('#pass')
    def page(id):
        t.wait("document.querySelector('#fair').dataset.page==='"+id+"'")
    page('street')
    t.wait("!!document.querySelector('.fy-camera canvas')")
    time.sleep(.4)
    t.snap('street')
    t.click('.fy-stall')
    page('opening')
    t.click('.fy-envelope')
    page('gift')
    t.snap('opened')
    assert t.js("JSON.parse(localStorage.getItem('asobiroom.otoshidama.dev.v1')).pulls===1")
    t.click('.fy-nav button')
    t.size(1366,768)
    page('street')
    t.click('.fy-stall:nth-child(2)')
    page('routes')
    t.click('.fy-stall:nth-child(5)')
    page('route')
    for n in range(6):
        t.click('.fy-route-commands button:nth-child(2)')
        t.click('.fy-submit button')
    page('receipt')
    assert t.js("document.querySelector('.fy-running').textContent.includes('1000 pt')")
    assert t.js("localStorage.getItem('asobiroom:next:v1:otoshidama-gacha')===null")
    t.snap('training')
    print('missing',[x for x,ok in visits if not ok])
    assert all(ok for path,ok in visits)
    print('PASS entry, release, save, resize, training, no practice rank')
