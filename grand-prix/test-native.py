"""Run with the local ops/next/lab_browser.py fixture and desktop drivers.
No external API, deployment, account or WebSocket. DOM activation only.
"""
import sys,runpy,json,time,tempfile
from pathlib import Path
from lab_browser import fixture,check

preview,output,kind=sys.argv[1:]
bundle=runpy.run_path(str(Path(__file__).with_name('test-bundle.py')))
mount=bundle['MOUNT']
files=bundle['assets'](preview)[1]

with tempfile.TemporaryDirectory() as scratch:
    # Only the explicit allow-list above. The fixture's other two trees
    # have no files in this isolated browser process.
    empty=Path(scratch)/'empty'
    empty.write_text('{}')
    base=Path(scratch)/'base'
    base.write_text('fixture\nconst base = {};\n')
    with fixture(empty,base,custom=files) as (local,visits),check(kind,Path(output)) as browser:
        url=local+mount+'/grand-prix/'
        def sel(s):
            return 'document.querySelector('+json.dumps(s)+')'
        def set_menu(selector,value):
            browser.js('(()=>{const f='+sel(selector)+';f.value='+json.dumps(value)+';f.dispatchEvent(new Event("change"));return true;})()')
        def game(selector):
            return 'document.querySelector("#track iframe")?.contentDocument?.querySelector('+json.dumps(selector)+')'
        def step(selector):
            control=game(selector)
            browser.wait('!!'+control+'&&!'+control+'.disabled',90)
            browser.js('('+control+'.click(),true)')
        def wait(key):
            browser.wait(game('body')+'?.dataset.phase==='+json.dumps(key),90)
        def handoff():
            browser.wait(sel('#stage')+'.hidden || '+sel('#stage')+'.inert',40)
        def home():
            browser.visit(url)
            browser.wait('!!'+sel('#room-entry'),50)
        def ready():
            browser.wait('!!'+sel('#start')+'&&!'+sel('#start')+'.disabled',90)
            browser.click('#start')
            wait('aim')
        def run(name,index=0):
            ready()
            print(kind,name,index,browser.js(game('#engineNote')+'.textContent'))
            if index==0:browser.snap('gp-'+name)
            amount=4 if name=='kyudo' else 3
            for i in range(amount):
                if name=='billiards':step('#stroke')
                if name=='bowling':
                    if not index:
                        side=1 if '10' in browser.js(game('#pinCall')+'.textContent') else -1
                        browser.js('(()=>{const f='+game('#position')+';f.value='+str(side*(35-i*10))+';f.dispatchEvent(new Event("input"));return true;})()')
                    step('#rollButton')
                if name=='kyudo':
                    step('#drawGuide')
                    browser.wait('!'+game('#shoot')+'.disabled',60)
                    time.sleep(2.8)
                    step('#shoot')
                wait('result')
                print(kind,name,index,i,browser.js(game('#sportResult')+'.textContent'),flush=True)
                if not index and not i:
                    browser.snap('gp-'+name+'-hit')
                    if name=='bowling':
                        home();browser.click('#restore');ready()
                        assert '2 / 3' in browser.js(game('#sportCounter')+'.textContent')
                        continue
                step('#proceed')
                if i+1<amount:wait('aim')
            handoff()
        browser.size(390,844)
        home()
        browser.snap('gp-menu')
        set_menu('#selection','manual')
        course=['billiards','bowling','kyudo']
        for i,name in enumerate(course):
            set_menu('#picks .gp-event-picker:nth-child('+str(i+1)+') select',name)
        browser.click('#create')
        for i,name in enumerate(course):
            if i:browser.click('#content .primary')
            run(name,0)
            run(name,1)
            browser.snap('gp-'+name+'-scores')
        if not browser.js('!!'+sel('.podium')):
            browser.click('#content .primary')
            for _ in range(2):
                browser.click('#start')
                browser.wait(game('#arena')+'?.dataset.phase==="go"',45)
                time.sleep(.22)
                browser.js(game('#world')+'.dispatchEvent(new KeyboardEvent("keydown",{code:"Space",bubbles:true}))')
                handoff()
        browser.wait('!!'+sel('.podium'),45)
        browser.click('.gp-picture summary')
        browser.wait('!!'+sel('.gp-picture .save')+'?.download',45)
        browser.js('('+sel('.gp-picture')+'.scrollIntoView({block:"start"}),true)')
        browser.snap('gp-share')
        browser.click('[data-sport="kyudo-best"]')
        browser.wait(sel('.gp-replay')+'?.dataset.phase==="done"',90)
        browser.snap('gp-film')
        browser.click('.gp-replay header button')
        missing=[k for k,ok in visits if not ok]
        assert not missing,missing
        print('PASS',kind,len(visits),'local assets',flush=True)
