"""Real answers and shots in the existing game UI. No client-side overrides."""
from browser import run,game,tap,snap,validate,by,selected,PREFIX,SITE
from playwright.sync_api import expect
import json
import sys

games={
    'rush':'choice-ten/relay','rush-race':'choice-ten/duel',
    'rail':'five-bomber/rail-crew','rail-race':'five-bomber/rail-race',
    'pit':'dobon-quiz/relay','pit-race':'dobon-quiz/duel',
    'shot':'trick-shot/studio-crew'
}
def quiz(pages,mode):
    coop='race' not in mode
    def ready(f):
        f.wait_for_function("""()=>{
          const root=document.querySelector('[data-quiz]')?.shadowRoot;
          return root?.querySelector('#answers button:enabled')||!root?.querySelector('#result')?.hidden;
        }""")
    def sample(f):
        return f.evaluate("""()=>{
          const r=document.querySelector('[data-quiz]').shadowRoot;
          const labels=['index','theme','ask','pair','score'].map(k=>r.getElementById(k).textContent);
          const titles=[...r.querySelectorAll('#answers button span')].map(s=>s.textContent);
          const buttons=[...r.querySelectorAll('#answers button')].map((b,i)=>b.disabled?-1:i).filter(i=>i>=0);
          return {labels,titles,buttons,done:!r.querySelector('#result').hidden};
        }""")
    for p in pages:expect(game(p).locator('[data-quiz] #play')).to_be_visible()
    for i in range(31):
        who=pages[i%len(pages)] if coop else pages[0]
        if who.evaluate('probe.arena.status==="results"'):break
        frame=who.locator('.gs-viewport iframe').element_handle().content_frame()
        ready(frame)
        main=sample(frame)
        if main['done']:break
        if i==1:
            pages[1].reload()
            game(pages[1])
        for p in pages:
            f=game(p)
            f.wait_for_function("""labels=>{
              const r=document.querySelector('[data-quiz]')?.shadowRoot;
              return r&&['index','theme','ask','pair','score'].every((k,i)=>r.getElementById(k).textContent===labels[i]);
            }""",arg=main['labels'])
            if not coop:ready(f)
            assert sample(f)['titles']==main['titles'],i
            if coop and who!=p:assert not sample(f)['buttons'],i
            if i==1:snap(p,mode+'-resume')
        assert main['buttons'],i
        if i==2:who.evaluate("probe.cut='"+('move' if coop else 'post')+"'")
        for p in ([who] if coop else pages):
            node=game(p).locator('[data-quiz] #answers button').nth(main['buttons'][0])
            tap(p,node)
        if i%8==0:print('quiz',mode,i)
    else:raise Exception('Quiz did not finish')
    return None

def rail(t,pages,mode):
    raw=t.files[PREFIX+'next/five-bomber/index.html'][0].decode().split('const bank=')[1]
    bank=json.JSONDecoder().raw_decode(raw)[0]
    terms={q['q']:[a['term'] for a in q['answers']] for q in bank}
    for p in pages:
        game(p).locator('#railQuestion').wait_for()
        snap(p,mode+'-start')
    def answer(p,n):
        f=game(p)
        f.locator('#railWord').wait_for()
        term=terms[f.locator('#railQuestion').text_content()][n%5]
        f.locator('#railWord').fill(term)
        f.locator('#railWord').press('Enter')
    for i in range(15):
        if mode=='rail':
            actor=pages[i%len(pages)]
            if i==3:actor.evaluate("probe.cut='move'")
            if i==7:
                actor.reload()
                f=game(actor)
                f.locator('#railWord').wait_for()
                assert f.locator('.r-lit').count()==2
                snap(actor,'rail-resumed')
            answer(actor,i)
        else:
            for j,p in enumerate(pages):
                if i==8 and j==1:
                    p.reload()
                    f=game(p)
                    f.locator('#railWord').wait_for()
                    assert f.locator('.r-lit').count()==3
                    snap(p,'race-resumed')
                if i==11 and j==1:p.evaluate("probe.cut='post'")
                answer(p,i)
        if i%5==4:print('rail station',i//5+1)
    return 1800

def shots(pages):
    solutions=json.loads((SITE.parent/'trick-shot/test-gates.mjs').read_text().split('const solutions=')[1].split(';')[0])
    count=len(pages)
    for p in pages:expect(game(p).locator('#tsTotal')).to_have_text('0')
    best=[[0,0,0,0] for _ in range(3)]
    for i in range(count*3):
        p=pages[(i+i//count)%count]
        if i==1:p.reload()
        f=game(p)
        expect(f.locator('#tsNext')).to_be_visible()
        ident=f.evaluate("""async()=>{
          const {gateName}=await import('/dev/refresh/next/trick-shot/gates.js');
          const s=document.querySelector('.tsCardHead h2').textContent;
          return Array.from({length:30},(_,id)=>gateName(id)).findIndex(k=>s.endsWith(k));
        }""")
        assert 0<=ident<30
        tap(p,f.locator('#tsNext'))
        expect(f.locator('#tsShot')).to_be_visible()
        if not f.locator('#finePanel').is_visible():tap(p,f.locator('#fineMode'))
        if i%count==0:
            angle,power=solutions[ident]
            # A throw at the centre of both gates can still detach from
            # the physical hook. Compare all four measured components.
        else:angle,power=125,210
        f.fill('#angle',str(angle));f.fill('#force',str(power/10));f.locator('#force').blur()
        if i in (0,1):snap(p,'shot')
        if i==2:p.evaluate("probe.cut='move'")
        tap(p,f.locator('#cast'))
        for peer in pages:
            peer.wait_for_function('n=>probe.arena.steps===n',arg=i+1)
        expect(f.locator('.tsReport h3')).to_contain_text('この一投')
        points=[int(t) for t in f.locator('.tsReport .tsMetric strong').all_text_contents()]
        assert len(points)==4
        if i%count==0:assert points[:2]==[200,200] and points[2]>=170,points
        else:assert points==[0,0,0,0],points
        stage=i//count
        best[stage]=list(map(max,best[stage],points))
        total=sum(map(sum,best))
        for peer in pages:
            expect(game(peer).locator('#tsTotal')).to_have_text(str(total))
            expect(game(peer).locator('.tsReport .tsMetric strong')).to_have_text(list(map(str,points)))
        print('shot',i+1,ident,points,total)
    return total

def flow(t,modes):
    pages=[]
    for n,mode in enumerate(modes):
        key=games[mode]
        if n==0:
            a=t.create(key)
            b=t.join()
            pages=[a,b]
            watcher=t.join(768,1024,True)
            for p in pages:
                p.evaluate("""()=>{
                  for(const key of ['asobiroom:next:quiz:seat:choice-ten','asobiroom:next:quiz:seat:dobon-quiz','asobiroom:five-bomber:race:1'])
                    sessionStorage.setItem(key,'untouched');
                }""")
        else:
            # Reconnect may have changed host. Open the chooser on the actual leader.
            host=next(p for p in pages if p.evaluate('probe.host'))
            tap(host,'#gsNext')
            selected(host,'match' if 'race' in mode else 'coop',key)
        host=next(p for p in pages if p.evaluate('probe.host'))
        t.start(host,pages)
        for p in pages:game(p)
        assert not watcher.locator('iframe').count()
        snap(watcher,mode+'-observer')
        if mode.startswith('rail'):score=rail(t,pages,mode)
        elif mode=='shot':score=shots(pages)
        else:score=quiz(pages,mode)
        unique=set()
        for p in pages:
            p.wait_for_function('probe.arena?.status==="results"')
            item=validate(p,n+1)
            assert not item['gp']
            result=item['receipts'][-1]
            assert result['games']==[key.split('/')[0]] and result['complete']
            assert result['kind']==('match' if 'race' in mode else 'coop')
            unique.add(result['id'])
            assert p.evaluate("""['asobiroom:next:quiz:seat:choice-ten','asobiroom:next:quiz:seat:dobon-quiz','asobiroom:five-bomber:race:1']
              .every(k=>sessionStorage.getItem(k)==='untouched')""")
            if score!=None:assert [r['score'] for r in result['players']]==[score]*2
            frame=p.locator('iframe').element_handle().content_frame()
            frame.wait_for_function('AsobiNext.book().n>=1')
        assert len(unique)==1
        assert validate(watcher,0)['receipts']==[]
        tap(watcher,'.gs-intro .gs-totals summary')
        expect(watcher.locator('.gs-intro .gs-totals li')).to_have_count(2)
        snap(watcher,mode+'-final')
        print('PASS',mode,'entries',n+1,'verified',[r['score'] for r in result['players']])
    t.end(next(p for p in pages if p.evaluate('probe.host')))

if __name__=='__main__':
    with run(sys.argv[1:]) as t:flow(t,sys.argv[6:] or list(games))
