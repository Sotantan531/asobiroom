"""Integrated 48-title shelf. Network is intercepted before navigation.
Only isolated.mjs creates counts, in memory, for visual regression tests.
"""
from pathlib import Path
from collections import Counter
import json,os,sys,subprocess
from qa import run,matrix
from playwright.sync_api import expect

HOME='/dev/home-library/'
API='/dev/refresh/next/discovery/'
HERE=Path(__file__).resolve().parent
def fixture(t):
    src=Path(sys.argv[4])
    t.files.update(json.loads(Path(sys.argv[5]+'/images.json').read_text()))
    t.custom[HOME]=(src.read_text(),'text/html; charset=utf-8')
    t.custom['/dev/platform/icon-192.png']=(Path('icon-192.png').read_bytes(),'image/png')
    key='thumbs/asobi-island-tile.webp'
    t.custom['/dev/asobi-island/'+key]=((Path(os.environ['NEXT_ISLAND_CANDIDATE'])/key).read_bytes(),'image/webp')
    sample=json.loads(subprocess.check_output(['node',str(HERE/'isolated.mjs')]))
    def serve(kind,body):
        t.custom[API+kind]=(json.dumps(body),'application/json')
    t.custom[HOME+'popularity']=(json.dumps({'periods':sample['periods']}),'application/json')
    for kind in ['repeat','playing']:serve(kind,sample[kind])
    return sample,serve

def hit(p,selector):
    e=p.locator(selector)
    if p.evaluate('navigator.maxTouchPoints'):e.tap()
    else:e.click()

def rankings(t,w,h,extra):
    values,serve=fixture(t)
    t.visits.clear()
    p=t.page(w=w,h=h)
    if w in (320,393,1024,1440):p.emulate_media(color_scheme='dark')
    p.goto(t.origin+HOME,wait_until='domcontentloaded')
    expect(p.locator('#apGames .ap-card')).to_have_count(48)
    expect(p.locator('#apGames [data-game-id=bowling] .ap-count')).to_contain_text('54')
    assert p.locator('#apGames [data-news-mark=hot]').count()>0
    collisions=p.locator('.ap-image').evaluate_all("""images=>images.flatMap(el=>{
      const list=[...el.querySelectorAll('[data-news-mark],.ap-preview,[data-lib-fav],.ap-count:not(:empty)')];
      return list.flatMap((node,i)=>list.slice(i+1).flatMap(other=>{
        const a=node.getBoundingClientRect(),b=other.getBoundingClientRect();
        return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
          Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1?
          [[el.closest('[data-game-id]')?.dataset.gameId,node.className,other.className]]:[];
      }));
    })""")
    assert not collisions,collisions
    assert not any(API in v for v in t.visits)
    if w in (390,1366):t.snap(p,'labels-'+str(w))
    hit(p,'a[data-lib-tab=ranking]')
    expect(p.locator('#main .ranklist .rankrow')).to_have_count(5)
    assert p.locator('#main .ranklist .rankrow strong').all_text_contents()==['1','1','3','4','5']
    assert not any(API in v for v in t.visits)
    if w in (390,1366,320):t.snap(p,'closed-'+str(w))
    def choose(key):
        menu=p.locator('#apRankMetric')
        if menu.is_visible():menu.select_option(key)
        else:hit(p,'[data-rank-kind='+key+']')
        expect(menu).to_have_value(key)
    list_rows=p.locator('.ap-report .rankrow')
    empty=p.locator('.ap-report .empty')
    def check():
        expect(list_rows).to_have_count(4)
        assert list_rows.locator('strong').all_text_contents()==['1','1','3','4']
        expect(list_rows.first.locator('img')).to_be_visible()
    if extra:
        pending=[]
        def hold(route):pending.append(route)
        p.route('**'+API+'playing',hold)
        choose('playing')
        expect(p.locator('.ap-report')).to_contain_text('確認中')
        for i in range(50):
            if pending:break
            p.wait_for_timeout(30)
        assert len(pending)==1
        choose('hours')
        expect(list_rows).to_have_count(5)
        t.visits.append(API+'playing')
        pending.pop().fulfill(json=values['playing'])
        p.unroute('**'+API+'playing',hold)
        p.wait_for_timeout(50)
        expect(list_rows).to_have_count(5)
    choose('playing')
    check()
    hit(p,'.ap-report footer button')
    assert Counter(t.visits)[API+'playing']==1
    if extra:serve('repeat',{})
    choose('repeat')
    if extra:
        expect(empty).to_contain_text('取得できません')
        serve('repeat',values['repeat'])
        hit(p,'.ap-report footer button')
    check()
    expect(list_rows.first.locator('small')).to_contain_text('80.0%')
    p.wait_for_function("!!document.querySelector('.ap-report .rankrow img')?.naturalWidth")
    t.snap(p,'repeat-'+str(w))
    hit(p,'.ap-report [data-open=darts]')
    expect(p.locator('#libGameDialog')).to_be_visible()
    hit(p,'[data-lib-close]')
    for key in ['hours','rising','new']:
        choose(key)
        if key=='hours':expect(list_rows).to_have_count(5)
        if key=='rising':expect(list_rows.first).to_contain_text('+200.0%')
        if w==320:t.snap(p,key+'-320')
    choose('repeat')
    check()
    assert Counter(t.visits)[API+'repeat']==(2 if extra else 1)
    if extra:
        choose('starts')
        p.locator('#period').select_option('day')
        expect(empty).to_contain_text('この期間のプレイ記録はまだありません')
        expect(list_rows).to_have_count(0)
        p.locator('#period').select_option('week')
        expect(list_rows).to_have_count(5)
        serve('playing',{**values['playing'],'rows':[]})
        serve('repeat',{**values['repeat'],'rows':[],'coverage':'limited'})
        p.reload(wait_until='domcontentloaded')
        if not p.locator('#apRankMetric').count():hit(p,'a[data-lib-tab=ranking]')
        expect(list_rows).to_have_count(5)
        choose('playing')
        expect(empty).to_contain_text('条件を満たす記録')
        choose('repeat')
        expect(empty).to_contain_text('集計できる範囲')
        assert not list_rows.count()
        t.snap(p,'empty-'+str(w))
    p.context.close()
    print('PASS',w,h,Counter(x for x in t.visits if API in x))

with run() as t:
    for w,h in (matrix if sys.argv[6]=='matrix' else [(390,844),(1366,768),(320,568)]):
        rankings(t,w,h,w in (390,1366))
