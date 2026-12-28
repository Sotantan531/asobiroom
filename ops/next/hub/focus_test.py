"""Local, user-facing flows. No HTTP request is sent to the origin.
Run via hub/browser.py … focus. Fixtures store only test browser data.
"""
import json
from playwright.sync_api import expect

GROUP='asobiroom.library.dev.group.v1'
SIZE='asobiroom.library.dev.seats.v1'
FAV='asobiroom.library.dev.favorites.v1'
REC='asobiroom.library.dev.recent.v1'
OLD='asobiroom.grand-prix.archive.v1'
SEED={FAV:['grand-prix','darts'],REC:{'grand-prix':12,'kyudo':42},OLD:{'profile':'unchanged'}}
def focus(t,visit,tap,search,titles):
    seed='''(()=>{
      if(!sessionStorage._seeded){
        for(const [key,value] of Object.entries('''+json.dumps(SEED)+'''))localStorage.setItem(key,JSON.stringify(value));
        sessionStorage._seeded="1";
      }
    })()'''
    def safe(p):
        expect(p.locator('a[href*="grand-prix"],a[href*="/next/world/"],[data-game-id="grand-prix"],#gpQuizToggle')).to_have_count(0)
        assert not any(x in p.locator('body').inner_text() for x in ('グランプリ','GRAND PRIX','デイリー大会','ワールド'))
        assert not any('/grand-prix/' in s or '/next/world/' in s for s in t.visits)
        assert not any(s.endswith(('.webm','.mp4')) for s in t.visits)
        assert p.evaluate('document.documentElement.scrollWidth<=window.innerWidth+1')
    for w,h in [(390,844),(1366,768),(320,568),(844,390),(768,1024)]:
        p=visit(t,'after',w,h,init=seed)
        q=lambda k:p.locator('[data-quick="'+k+'"]')
        cap=p.locator('.ap-capacity')
        favorite=p.locator('#apGames [data-lib-fav="darts"]')
        mode=lambda key:p.locator('[data-condition="'+key+'"]')
        store=lambda key:p.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
        safe(p)
        expect(favorite).to_have_attribute('aria-pressed','true')
        assert len(titles(p))==47 and titles(p)[0]=='darts'
        assert len(set(titles(p)[:4]))==4
        assert p.locator('#apGames [data-game-id=darts] .ap-seats').inner_text()=='1〜4人'
        # All active controls are inside the window. Check hit testing at
        # the centre of each button, including the narrowest phone.
        assert p.locator('.ap-quick [data-quick]').evaluate_all("""a=>a.length===4&&a.every(b=>{
            const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
            return r.width>=43&&r.height>=43&&r.right<=innerWidth&&r.left>=0&&b.contains(t);
        })""")
        tap(p,q('local'))
        assert 'darts' in titles(p) and 'kyudo' not in titles(p)
        expect(mode('local')).to_have_attribute('aria-pressed','true')
        tap(p,q('online'))
        assert 'kyudo' in titles(p)
        expect(mode('local')).to_have_attribute('aria-pressed','false')
        expect(q('online')).to_have_attribute('aria-pressed','true')
        tap(p,q('3'))
        assert 'kyudo' in titles(p) and 'bowling' not in titles(p)
        tap(p,q('coop'))
        assert 'five-bomber' in titles(p) and 'kanji-travelers' in titles(p)
        assert 'kyudo' not in titles(p)
        tap(p,'.ap-refine')
        cap.select_option('seats:5')
        assert set(titles(p))=={'choice-ten','dobon-quiz','five-bomber','kanji-travelers'},titles(p)
        tap(p,mode('3'))
        expect(q('3')).to_have_attribute('aria-pressed','false')
        cap.select_option('seats:8')
        assert set(titles(p))=={'choice-ten','dobon-quiz'}
        tap(p,'#apConditions div button:last-child')
        tap(p,q('local'))
        assert set(titles(p))=={'choice-ten','dobon-quiz'}
        t.snap(p,'eight-'+str(w))
        tap(p,'[data-lib-genre="スポーツ"]')
        assert not titles(p)
        tap(p,'.ap-empty [data-reset]')
        assert len(titles(p))==47 and cap.input_value()==''
        expect(q('local')).to_have_attribute('aria-pressed','false')
        # Verify the journal and stored GP entry survive favorite changes.
        tap(p,favorite)
        assert store(FAV)==['grand-prix']
        tap(p,favorite)
        assert set(store(FAV))=={'darts','grand-prix'}
        tap(p,'a[data-lib-tab=favorites]')
        assert titles(p)==['darts']
        safe(p)
        tap(p,'a[data-lib-tab=home]')
        tap(p,'[data-lib-genre="最近遊んだ"]')
        assert titles(p)==['kyudo']
        tap(p,'[data-lib-genre="すべて"]')
        # Do not expose a development URL, even through the no-permission
        # fallback. Real share action is a copy only. No SNS website opened.
        tap(p,'#apGames [data-lib-open="darts"]')
        dlg=p.locator('#libGameDialog[open]')
        copy=dlg.locator('.ap-copy-url')
        p.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Denied')}}})")
        tap(p,copy)
        expect(dlg.locator('.ap-copy-notice input')).to_have_value('https://asobiroom.net/darts/')
        assert dlg.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        t.snap(p,'manual-copy-'+str(w))
        p.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>window._copied=s}})")
        tap(p,copy)
        assert p.evaluate('window._copied')=='https://asobiroom.net/darts/'
        expect(dlg.locator('[role=status].ap-copy-notice')).to_have_text('コピーしました')
        tap(p,'[data-lib-close]')
        tap(p,'#apGames [data-lib-open="sky-stack"]')
        expect(dlg.locator('.ap-copy-url')).to_have_count(0)
        tap(p,'[data-lib-close]')
        tap(p,'.ap-shuffle')
        for i in range(3):
            assert 'grand-prix' not in dlg.locator('[data-play]').first.get_attribute('href')
            tap(p,dlg.locator('[data-pick]'))
        tap(p,'[data-lib-close]')
        search(p,'ASOBI GRAND PRIX')
        assert not titles(p)
        safe(p)
        tap(p,'.ap-empty [data-reset]')
        tap(p,q('local'))
        if not cap.is_visible():tap(p,'.ap-refine')
        cap.select_option('seats:4')
        if p.locator('#apConditions').is_visible():tap(p,'#apConditions div button:last-child')
        assert 'darts' in titles(p) and 'bowling' not in titles(p)
        assert 'chess' not in titles(p)
        t.snap(p,'four-'+str(w))
        # Handle the launch in this test only by cancelling the default
        # navigation. The integrated round trip is tested in afterplay/.
        p.evaluate("document.addEventListener('click',ev=>{if(ev.target.closest('[data-play]'))ev.preventDefault()})")
        tap(p,'#apGames [data-play="darts"]')
        assert p.evaluate('k=>sessionStorage.getItem(k)',GROUP)=='local'
        assert p.evaluate('k=>sessionStorage.getItem(k)',SIZE)=='4'
        assert store(REC)['darts']>42 and store(REC)['grand-prix']==12
        assert store(OLD)==SEED[OLD]
        safe(p)
        # Even if the previous game was launched from Favorites, the list
        # button should return to the actual full list, below the banner.
        p.evaluate("sessionStorage.setItem('library-dev-tab','favorites')")
        p.goto(t.origin+'/dev/home-library/#games')
        expect(p.locator('#apGames .ap-card')).to_have_count(47)
        p.wait_for_function("document.activeElement?.classList.contains('ap-quick')")
        p.wait_for_timeout(170)
        t.snap(p,'back-'+str(w))
        edge=p.locator('.ap-quick').bounding_box()
        header=p.locator('.ap-header').bounding_box()['height']
        assert header-2<=edge['y']<=header+32,edge
        expect(p.locator('.ap-feature')).to_be_hidden()
        tap(p,'a[data-lib-tab=home]')
        assert '#games' not in p.url
        if h>500:expect(p.locator('.ap-feature')).to_be_visible()
        safe(p)
        p.context.close()
        print('PASS shortcuts, party size, lists, shuffle, copy, launch preference, return',w,h)
    p=visit(t,init="""localStorage.setItem('"""+FAV+"""','broken');localStorage.setItem('"""+REC+"""','broken');""")
    tap(p,'#apGames [data-lib-fav="darts"]')
    p.evaluate("document.addEventListener('click',ev=>ev.preventDefault())")
    tap(p,'#apGames [data-play="darts"]')
    for k in [FAV,REC]:assert p.evaluate('k=>localStorage.getItem(k)',k)=='broken'
    p.context.close()
    print('PASS invalid favorite and recent records preserved')
