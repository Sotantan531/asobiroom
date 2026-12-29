"""Input tape to WebGL + local private services. No fixed camera poses."""
import argparse
import json
import time
from pathlib import Path
from local import chrome
from session import test_page

CUES={
  "normal":[1,80,415,767,823,1088,1635,1882,1970,2161,2340,2600,3011,3428,3750,3835,4090,
    4349,4442,4570,4680,4738,4774,4990,5300,5900,6026,6084,6460,6730,6835,7050,7586,8120,
    8493,8647,8691,8742,8843,8931,8976,9029,9060,9091,9151,9268,9343,9483,9728,9831,9972,10150,10220],
  "easy":[1,322,554,889,1980,2450,2900,3007,3131,3640,4130,4144,4158,4811,5454,6060,6156,
    6688,7102,8142,8866,9197,9742,9854,9974,10125,10560,10957,11645,11850,12524,13076,13176,13506,
    13642,14482,15103,15635,16683,17009,17091,17296,17578,17594,17744,18000,18687,19040],
}


def run(args):
    args.out.mkdir(parents=True,exist_ok=True)
    tape=json.loads(args.tape.read_text())
    ticks=len(tape['frames'])
    w,h=[int(n) for n in args.size.split('x')]
    assert abs(tape['aspect']-w/h)<1e-6
    level=tape['options']['level']
    options=tape['options']|dict(quality=args.quality)
    moments=CUES.get(level,[])
    if args.points:
        moments=[int(k) for k in args.points.split(',')]
    moments={k for k in moments if 0<k<ticks}
    marks={k['tick'] for k in tape['marks']}
    moments.update(t-14 for t in marks if t>14 and t<ticks)
    with chrome() as browser:
        p,err,url=test_page(browser,args.port,w,h,args.touch)
        p.route(url+'game.js',lambda r:r.fulfill(path=str(args.bundle/'campaign.js'),content_type='text/javascript'))
        p.add_init_script("""
          localStorage.setItem('asobiroom.sector11.settings.v1',JSON.stringify(%s));
          localStorage.setItem('asobiroom.sector11.archive.v1','{"seen":true}');
        """%json.dumps(options))
        overall=time.monotonic()
        def phase(name):
            p.wait_for_function("n=>[n,'failed'].includes(document.body.dataset.phase)",arg=name)
            assert p.get_attribute('body','data-phase')==name,err
        def click(key):
            target=p.locator(key)
            if args.touch:target.tap(force=True)
            else:target.click(force=True)
        def picture(name):
            # End and record sheets ease in over the preceding dark frame.
            # Wait for finite transitions, including the first composite.
            if name in ('escape', 'times', 'records', 'honours'):
                p.evaluate("""async()=> {
                    const moving=document.getAnimations().filter(a=>
                      a.playState==='running' && Number.isFinite(a.effect.getComputedTiming().endTime));
                    await Promise.allSettled(moving.map(a=>a.finished));
                    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
                }""")
            p.screenshot(path=args.out/(name+'.png'))
        p.goto(url,wait_until='domcontentloaded')
        phase('menu')
        p.evaluate('(input)=>window.studies.set(input)',tape)
        print('ready',round(time.monotonic()-overall,2),level,w,h,flush=True)
        click('#start')
        phase('intro')
        click('#skip')
        phase('play')
        if args.profile:
            # This is the actual tracker asset, backed only by the fresh
            # test browser's device profile. Never use a signed-in page.
            assert p.evaluate("()=>devArcade.summary().games['sector-11'].start===1")
            assert not p.locator('body > div[role=status]:not([id])').count()
        start=time.monotonic()
        checks=[]
        tick=0
        while tick<ticks:
            # The local leaderboard checks wall-clock time too. If ahead,
            # draw more intermediate frames. Never alter the server clock.
            next_tick=min([k for k in moments if k>tick]+[ticks])
            if not args.fast:
                elapsed=time.monotonic()-start
                budget=max(1,int(elapsed*60)-tick)
                next_tick=min(next_tick,tick+budget)
            tick=next_tick
            scene=p.evaluate('(n)=>studies.advance(n)',tick)
            if tick in moments or tick==ticks:
                label=f"{tick:05d}-{scene['room']}"
                picture(label)
                print('view',label,scene['found'],scene['checked'],round(time.monotonic()-start,2),flush=True)
            checks.append(scene)
        assert scene['checked']==len(tape['checkpoints']) and scene['outcome']=='escape'
        assert scene['found']==5
        phase('escape')
        for t in [.12,.63,.87,1.31,3.57,4.93]:
            p.evaluate('t=>studies.film(t)',t)
        phase('end')
        picture('escape')
        assert p.locator('#share').is_visible()
        if not args.fast:
            click('#end .rankingLink')
            p.wait_for_selector('#ranking[open]')
            p.wait_for_function("()=>document.querySelector('#boardStatus').textContent!=='読み込み中'")
            picture('times')
            assert 'DEV版' in p.locator('#boardStatus').inner_text()
            assert '匿名' in p.locator('#boardRows').inner_text()
            for period in ['day','week','month','all']:
                p.locator('#boardPeriod').select_option(period)
                p.wait_for_function("()=>document.querySelector('#boardStatus').textContent!=='読み込み中'")
                assert '匿名' in p.locator('#boardRows').inner_text()
            p.keyboard.press('Escape')
        data=p.evaluate("""async()=>({
          record:document.querySelector('#report').textContent,
          archive:JSON.parse(localStorage.getItem('asobiroom.sector11.archive.v1')),
          stats:devArcade.list ? devArcade.summary().history
            .filter(m=>m.game==='sector-11').map(m=>[m.game,m.action]).reverse()
            : JSON.parse(localStorage.getItem('fixture.log')),
          earned:devArcade.list?.('sector-11')?.filter(a=>a.earned)??[],
          awards:document.querySelector('#awarded').textContent,
          level:document.querySelector('#boardLevel').value,
        })""")
        stats=data['archive']['stats'][level]
        assert stats['attempts']==stats['wins']==1
        assert abs(stats['times'][0]-ticks/60)<1e-5
        assert data['stats']==[['sector-11','start'],['sector-11','clear']]
        if args.profile:
            xp=sum(a['xp'] for a in data['earned'])
            assert xp>0 and '+'+str(xp)+' XP' in data['awards'],data['awards']
            assert not p.locator('body > div[role=status]:not([id])').count()
            expected={'sector-11:s1','sector-11:c0'}
            if level=='normal' and ticks<=36000:
                expected.add('sector-11:c2')
            assert {a['key'] for a in data['earned']}==expected,data['earned']
        click('#return')
        phase('menu')
        p.evaluate('studies.front()')
        click('#difficulty')
        p.wait_for_selector('#levels[open]')
        locked=p.locator('[data-level="nightmare"]').is_disabled()
        if level=='normal':
            assert not locked
        p.keyboard.press('Escape')
        p.wait_for_selector('#levels[open]',state='hidden')
        click('#records')
        p.wait_for_selector('#archive[open]')
        picture('records')
        if args.profile:
            click('[data-pane=honours]')
            p.wait_for_selector('#honours .portalAwards')
            count=len(data['earned'])
            assert p.locator('#honours .portalAwards').text_content()=='Asobiroom　'+str(count)+' / 7'
            for entry in data['earned']:
                assert entry['title'] in p.locator('#honours').inner_text()
            p.locator('#honours > div').last.scroll_into_view_if_needed()
            picture('honours')
        (args.out/'results.json').write_text(json.dumps(dict(
            elapsed=time.monotonic()-start,level=level,quality=args.quality,last=scene,errors=err,results=data,
            samples=len(checks),snapshots=checks,nightmareLocked=locked,
            browser=browser.version,viewport=[w,h],
        ),ensure_ascii=False,indent=2))
        p.context.close()
        print('results',data['record'],stats,'issues',err,flush=True)
        assert not err,err


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('bundle',type=Path)
    cli.add_argument('tape',type=Path)
    cli.add_argument('out',type=Path)
    cli.add_argument('--port',type=int,default=8794)
    cli.add_argument('--quality',default='high')
    cli.add_argument('--size',default='1280x720')
    cli.add_argument('--points')
    cli.add_argument('--touch',action='store_true')
    cli.add_argument('--profile',action='store_true',help='Use the private fixture with S11_TEST_DEV_PROGRESS')
    cli.add_argument('--fast',action='store_true',help='Skip time verification. Use only against a local worker.')
    run(cli.parse_args())
