"""All requests in this harness are local. No account, ads or public counter."""
from pathlib import Path
from urllib.parse import urlsplit
import gzip,json,sys,time
from collections import Counter
from qa import run,matrix
root=Path(sys.argv[3])
task=sys.argv[4]
page='/dev/home-library/'
images=json.loads((root/'images.json').read_text())
cover='/dev/refresh/next/hub/covers/'
island='/dev/asobi-island/thumbs/asobi-island-tile.webp'
tracker='asobiroom.dev.progress.v2'
record='asobiroom:next:v1:gymkhana'
favorite='asobiroom.library.dev.favorites.v1'

def configure(t,kind):
    t.files.update(images)
    t.custom[page]=((root/(kind+'.html')).read_text(),'text/html; charset=utf-8')
    t.custom['/dev/platform/icon-192.png']=(Path('icon-192.png').read_bytes(),'image/png')
    t.custom[island]=(Path(sys.argv[5]+'/thumbs/asobi-island-tile.webp').read_bytes(),'image/webp')
    # No popularity data is available on this intentionally offline route.
    t.custom[page+'popularity']=('{}','application/json')
    for movie in Path(sys.argv[6]).glob('*.webm'):
        t.custom['/dev/platform/dev-clips/'+movie.name]=(movie.read_bytes(),'video/webm')

def visit(t,kind='after',width=390,height=844,init=None,reduce=True):
    configure(t,kind)
    t.visits.clear()
    p=t.launch(page,w=width,h=height,init=init,reduce=reduce)
    p.wait_for_function("n=>document.querySelectorAll('#apGames .ap-card').length===n",arg=47 if kind=='after' else 44)
    p.wait_for_function("!document.querySelector('.ap-feature').offsetHeight || !!document.querySelector('.ap-banner img')?.naturalWidth")
    p.wait_for_function("!!document.querySelector('#apGames .ap-cover img')?.naturalWidth")
    return p

def tap(p,selector):
    target=p.locator(selector) if isinstance(selector,str) else selector
    if p.evaluate('navigator.maxTouchPoints>0'):target.tap()
    else:target.click()

def search(p,q):
    if not p.locator('#libSearch').is_visible():tap(p,'.ap-mobile-search')
    p.locator('#libSearch').fill(q)

def titles(p):return p.locator('.ap-card').evaluate_all('a=>a.map(e=>e.dataset.gameId)')

def measure(t,p,w,h,kind):
    p.wait_for_timeout(490)
    counts=Counter(t.visits)
    sizes={}
    for url in counts:
        if url in t.custom:body=t.custom[url][0]
        else:body=t.files[url.removeprefix('/dev/refresh/')]
        if type(body)==str:body=body.encode()
        sizes[url]=len(gzip.compress(body,compresslevel=9))
    assert not any(k.endswith('.webm') for k in counts)
    covers={k:n for k,n in counts.items() if k.startswith(cover)}
    assert all(n==1 for n in covers.values())
    if kind=='after':assert 0<len(covers)<12
    row=p.evaluate("""()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      const paint=performance.getEntriesByType('paint').find(p=>p.name==='first-contentful-paint');
      return {dcl:nav.domContentLoadedEventEnd,fcp:paint?.startTime??null,heap:performance.memory?.usedJSHeapSize,
       width:innerWidth,canvas:document.documentElement.scrollWidth,ready:window._gameReady,largest:window._largest};
    }""")
    row.update(kind=kind,view=[w,h],groups=len(covers),requests=len(t.visits),bytes=sum(n*sizes[k] for k,n in counts.items()))
    print('initial',json.dumps(row))
    assert row['width']==row['canvas']==w,row
    return row

def explore(t):
    p=visit(t)
    measure(t,p,390,844,'after')
    t.snap(p,'home-390')
    tap(p,'.ap-refine')
    for k in ['coop','3','unplayed']:tap(p,'[data-condition="'+k+'"]')
    assert set(titles(p))>={'treasure-rail','crystal-pop','kanji-travelers','choice-ten'}
    t.snap(p,'filters-390')
    tap(p,'#apConditions div button:first-child')
    assert len(titles(p))==47
    search(p,'１台で５人 協力')
    assert set(titles(p))=={'kanji-travelers','five-bomber'}
    p.locator('#libSearch').press('Enter')
    assert json.loads(p.evaluate("localStorage.getItem('asobiroom.search.v1')"))[0]=='１台で５人 協力'
    p.locator('#libSearch').blur()
    tap(p,'[data-lib-open="kanji-travelers"]')
    dlg=p.locator('#libGameDialog[open]')
    assert '1台で協力 2〜5人' in dlg.inner_text()
    assert dlg.get_by_role('link').first.get_attribute('href')=='/dev/kanji-travelers/'
    t.snap(p,'detail-390')
    tap(p,'[data-lib-close]')
    tap(p,'#apGames [data-lib-fav="kanji-travelers"]')
    assert 'kanji-travelers' in json.loads(p.evaluate('k=>localStorage.getItem(k)',favorite))
    search(p,'じむかーね')
    assert not titles(p) and 'MIDNIGHT GYMKHANA' in p.locator('.ap-related').inner_text()
    t.snap(p,'correction-390')
    tap(p,'.ap-suggestions button:first-of-type')
    assert titles(p)==['gymkhana']
    p.reload()
    p.wait_for_selector('#apGames .ap-card')
    assert p.locator('#apGames [data-lib-fav="kanji-travelers"]').get_attribute('aria-pressed')=='true'
    p.context.close()
    print('Filters, local drilldown, history, corrections, favorites PASS')

def layout(t):
    for w,h in matrix:
        p=visit(t,'after',w,h)
        p.wait_for_function("""()=>Array.from(document.querySelectorAll('#apGames .ap-cover img'))
          .filter(i=>i.getBoundingClientRect().top<innerHeight-25).every(i=>i.naturalWidth>0)""")
        basket=p.locator('.ap-prix')
        assert not basket.locator('a').count() and 'grand-prix' not in titles(p)
        assert p.locator('.ap-quick').evaluate("e=>e.offsetHeight<=50"),(w,h,'shelf tabs')
        assert not any('/next/world/' in k for k in t.visits)
        t.snap(p,'home-'+str(w))
        edge=p.evaluate("""()=>{
          const r=document.querySelector('#apGames .ap-cover').getBoundingClientRect();
          const b=document.elementFromPoint(r.left+r.width/2,Math.min(innerHeight-1,r.bottom-6));
          return {visible:!!b?.closest('.ap-card'),top:r.top,bottom:r.bottom};
        }""")
        print('first row',w,edge)
        assert edge['visible'] and edge['bottom']<h,edge
        tap(p,'.ap-refine')
        for k in ['online','5']:tap(p,'[data-condition="'+k+'"]')
        assert 'bowling' in titles(p) and 'treasure-rail' not in titles(p)
        t.snap(p,'filters-'+str(w))
        tap(p,'#apConditions div button:last-child')
        tap(p,'[data-lib-genre="スポーツ"]')
        assert 'homerun-impact' in titles(p) and 'choice-ten' not in titles(p)
        tap(p,'[data-lib-open="gymkhana"]')
        t.snap(p,'sport-'+str(w))
        tap(p,'[data-lib-close]')
        if w<=1024:
            p.set_viewport_size(dict(width=h,height=w))
            t.snap(p,'rotated-'+str(w))
        p.context.close()
        print('matrix',w,h)

def all_images(t):
    p=visit(t,'after',1440,900)
    measure(t,p,1440,900,'after')
    for id in titles(p):
        loc=p.locator('[data-game-id="'+id+'"] img')
        loc.scroll_into_view_if_needed()
        p.wait_for_function("id=>document.querySelector('[data-game-id=\"'+id+'\"] img')?.naturalWidth>0",arg=id)
    requests=Counter(k for k in t.visits if k.startswith(cover))
    assert len(requests)==12 and max(requests.values())==1
    assert not p.locator('.ap-missing').count()
    p.locator('#libSort').select_option('quick')
    assert titles(p)[0]=='new-year-jump'
    p.locator('#libSort').select_option('name')
    p.locator('#libSort').select_option('popular')
    assert sum(k.startswith(cover) for k in t.visits)==12
    p.context.close()
    print('All 47 covers loaded, requests coalesced, sorting PASS')

def nav(t):
    p=visit(t,'after',1200,816)
    belt=p.locator('.ap-filters')
    p.wait_for_timeout(200)
    assert belt.evaluate("e=>e.scrollWidth>e.clientWidth")
    click=p.locator('.ap-gen-next')
    assert click.is_visible()
    click.click()
    p.wait_for_function('document.querySelector(".ap-filters").scrollLeft>1')
    t.snap(p,'genre-final')
    p.locator('[data-lib-genre="スロット"]').click()
    assert 'life-jackpot' in titles(p) and 'grand-prix' not in titles(p)
    p.keyboard.press('ArrowRight')
    assert p.evaluate('document.activeElement.dataset.libGenre')=='その他'
    p.keyboard.press('ArrowRight')
    assert p.evaluate('document.activeElement.dataset.libGenre')=='すべて'
    p.keyboard.press('Enter')
    assert len(titles(p))==47
    p.context.close()
    print('Mouse reaches last genre, keyboard wraps and selects PASS')

def bench(t):
    rows=[]
    for w,h in [(390,844),(1366,768)]:
        for i in range(6):
            for variant in (['before','after'] if i%2==0 else ['after','before']):
                p=visit(t,variant,w,h,init="""(()=>{
          // First content may be just the logo. Time the visible game image
          // and the largest paint separately, also on the previous release.
          window._gameReady=null;
          window._largest=null;
          new PerformanceObserver(list=>{
            for(const paint of list.getEntries())window._largest=Math.round(paint.startTime);
          }).observe({type:'largest-contentful-paint',buffered:true});
          function frame(){
            const cover=document.querySelector('#apGames .ap-cover img');
            const hero=document.querySelector('.ap-banner img');
            if(cover?.naturalWidth&&hero?.naturalWidth)window._gameReady=Math.round(performance.now());
            else if(performance.now()<10000)requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        })()""")
                rows.append(measure(t,p,w,h,variant))
                p.context.close()
    (root/'perf.json').write_text(json.dumps(rows))

def views(t):
    for w,h in [(390,844),(1366,768),(320,568),(568,320),(768,1024),(1440,900)]:
        p=visit(t,'after',w,h)
        p.wait_for_timeout(290)
        t.snap(p,'home-'+str(w))
        tap(p,'[data-quick=local]')
        t.snap(p,'local-'+str(w))
        tap(p,'.ap-refine')
        t.snap(p,'advanced-'+str(w))
        p.context.close()
        print('PASS home controls',w)
from focus_test import focus
cases={'focus':lambda t:focus(t,visit,tap,search,titles),'views':views,'nav':nav,'explore':explore,'covers':all_images,'layout':layout,'bench':bench}
with run() as t:cases[task](t)
