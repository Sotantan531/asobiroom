"""Daily practice from the integrated library, either local JST date or fixture noon.

Run with PYTHONPATH=ops/next on loopback only, without a social or daily server.
The tournament question is only loaded when requested and cannot enroll a player.
"""
import os,sys,json
from pathlib import Path
from datetime import date,timedelta
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from qa import Trial
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'prix'))
from measure import data,page

shelf='/dev/home-library/'
artifact=Path(sys.argv[1])
library=Path(sys.argv[3])
out=Path(sys.argv[2])
island=Path(os.environ['NEXT_ISLAND_CANDIDATE'])
thumb='thumbs/asobi-island-tile.webp'
events=['otoshidama-gacha','gunman','bowling','new-year-jump','otoshidama-gacha','kyudo',
    'crystal-pop','billiards','gunman','darts']
def setup(t):
    t.files.update(json.loads((library/'images.json').read_text()))
    t.custom[shelf]=((library/'after.html').read_text(),'text/html; charset=utf-8')
    t.custom[shelf+'popularity']=('{}','application/json')
    t.custom['/dev/platform/icon-192.png']=(Path('icon-192.png').read_bytes(),'image/png')
    t.custom['/dev/asobi-island/'+thumb]=((island/thumb).read_bytes(),'image/webp')
    _,assets=data(artifact,os.environ['NEXT_PRIX_SOURCE'])
    t.custom.update(assets)
    t.custom[page]=assets[page+'index.html']
    for name in ['listen.js','dev-player.js']:
        path='next/awards/'+name
        if name=='listen.js':continue
        t.custom['/dev/platform/features/'+name]=(t.files[path],'text/javascript; charset=utf-8')
def voyage(t,i):
    day=str(date(2026,12,28)+timedelta(days=i))
    clock="""{const physical=Date.now.bind(Date),delta=Date.parse('"""+day+"""T12:00:00+09:00')-physical();
               Date.now=()=>physical()+delta}"""
    w,h=[(390,844),(1366,768),(320,568),(768,1024),(844,390)][i%5]
    t.visits.clear()
    p=t.launch(shelf,w=w,h=h,init=clock)
    p.set_default_timeout(24500)
    def press(s):
        target=p.locator(s).first
        target.tap() if w<=1024 else target.click()
    enabled=os.environ.get('TEST_DAILY_ENTRANCE')=='1'
    expect(p.locator('#apGames .ap-card')).to_have_count(48 if os.environ.get('TEST_GP_ENTRANCE')=='1' else 47)
    quiz='[data-dev-quiz]:visible'
    assert not any('/grand-prix/' in path or path.endswith('dev-quiz.js') for path in t.visits)
    press(quiz)
    expect(p.locator('#devQuiz[open] .daily-select option')).to_have_count(18)
    assert not any('/grand-prix/' in path for path in t.visits)
    if i==0:
        p.select_option('#devQuiz .daily-select','2')
        press('#devQuiz .daily-answers button')
        expect(p.locator('#devQuiz .daily-response')).not_to_be_empty()
    if not enabled:
        expect(p.locator('#gpQuizToggle, #gpQuizPanel, #devQuiz a[href*="grand-prix"]')).to_have_count(0)
        press('#devQuiz .quiz-header button')
        expect(p.locator('#devQuiz')).to_be_hidden()
        assert not any('/grand-prix/' in path for path in t.visits)
        print('PASS',day,w,h,'quiz works independently')
        assert not t.errors,t.errors
        p.context.close()
        return
    press('#gpQuizToggle')
    host=p.locator('#gpQuizPanel')
    expect(host.locator('.gp-options button')).to_have_count(2)
    expect(host.locator('small')).to_contain_text(day)
    example=p.evaluate("async()=>await(await import('/dev/platform/grand-prix/daily-puzzle.mjs')).question()")
    assert example['day']==day and example['id']==events[i]
    press('#gpQuizPanel .gp-options button')
    expect(host.locator('.gp-practice')).to_have_attribute('href',page+'#daily-practice='+day)
    assert p.locator('#devQuiz').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    t.snap(p,day+'-quiz-'+str(w))
    press('#gpQuizToggle')
    expect(p.locator('#quickPlay')).to_be_visible()
    press('#devQuiz .quiz-header button:not(#gpQuizToggle)')
    expect(p.locator('#devQuiz')).to_be_hidden()
    press(quiz)
    press('#gpQuizToggle')
    press('#gpQuizPanel .gp-options button')
    press('#gpQuizPanel .gp-practice')
    expect(p.locator('#practice')).to_be_checked()
    expect(p.locator('#startDaily')).to_be_enabled()
    daily=p.evaluate("async()=>await(await import('./daily.mjs')).challenge()")
    assert daily['day']==day and daily['id']==events[i] and daily['seed']==example['seed']
    assert not any(k.endswith('/daily') or '/social/' in k or '/api/' in k for k in t.visits)
    assert not p.evaluate("Object.keys(localStorage).some(k=>k.includes('.daily.install.')||k.includes('.daily.pending.'))")
    t.snap(p,day+'-practice-'+str(w))
    assert not t.errors,t.errors
    print('PASS',day,events[i],w,h,'practice',daily['seed'])
    p.context.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--disable-background-networking','--disable-webgl'])
    t=Trial(b,'http://127.0.0.1:8919',[artifact/'candidate.json',os.environ['NEXT_LOUNGE_SOURCE'],out])
    setup(t)
    expect.set_options(timeout=23000)
    try:
        for i in (list(map(int,sys.argv[4:])) or range(10)):voyage(t,i)
    except Exception:
        t.shutdown()
        raise
    finally:b.close()
