"""Frame recovery, offline-safe history, navigation and disposal checks."""
from browser import ROOT,GP,PREFIX,run,game,tap,by,play_reversi,draw,expect,snap,KEY
from urllib.parse import urlsplit
import json
import runpy
import sys

metrics=runpy.run_path(str(ROOT/'grand-prix/test-metrics.py'))
def exercise(t):
    a=t.create('reversi',w=1366,h=768)
    b=t.join(390,844)
    pages=[a,b]
    # A future-format local book must remain byte-for-byte untouched.
    future='{"version":8,"records":[],"unknown":"keep"}'
    b.evaluate('([k,v])=>localStorage.setItem(k,v)',[KEY,future])
    session=a.context.new_cdp_session(a)
    session.send('Performance.enable')
    rounds=[]
    for index in range(6):
        t.start(a,pages)
        first=pages[index%2]
        play_reversi(first)
        if index==1:
            tap(b,'#gsMenu')
            old=b.locator('iframe').element_handle()
            tap(b,by(b,'画面を復元'))
            old.wait_for_element_state('hidden')
            old.dispose()
            current=game(b)
            expect(current.locator('#capture')).to_contain_text('枚返し')
            assert b.evaluate('probe.table.index===1')
            snap(b,'recovered')
        draw(a,b)
        assert b.evaluate('k=>localStorage.getItem(k)',KEY)==future
        assert a.evaluate('k=>JSON.parse(localStorage.getItem(k)).records.length',KEY)==index+1
        tap(a,'#gsMenu')
        tap(a,'#gsAgain')
        for p in pages:
            expect(p.locator('#netReady')).to_be_visible()
            expect(p.locator('iframe')).to_have_count(0)
            assert not p.evaluate('document.querySelector("main").inert')
        a.wait_for_timeout(310)
        row=metrics['read'](session,True)
        if row['Frames']>1:
            a.wait_for_timeout(600)
            row=metrics['read'](session,True)
        rounds.append(row)
        print('released',index+1,row)
        assert row['Frames']==1
    assert len(t.streams)==2
    t.start(a,pages)
    f=game(b)
    expect(f.locator('#matchText')).to_contain_text('対局室')
    tap(b,f.locator('[data-panel=home]'))
    link=f.locator('a.primary[href]').filter(has_text='ホームに戻る')
    expect(link).to_be_visible()
    # Record the actual outer navigation request. The test does not
    # contain a replacement portal, so stop before committing that URL.
    home=t.origin+'/dev/'
    captured=[]
    def end(r):
        captured.append(r.request.frame==b.main_frame)
        return r.fulfill(status=204)
    b.route(home,end)
    with b.expect_request(lambda req:req.url==home):tap(b,link)
    a.wait_for_function('probe.members.at(-1).slots.filter(p=>p.online).length===1')
    assert captured==[True],captured
    t.end(a)
    print('PASS restore, six repeated boards, private history protection and parent navigation')
    print(json.dumps(rounds))

if __name__=='__main__':
    with run(sys.argv[1:]) as t:exercise(t)
