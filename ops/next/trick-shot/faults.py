"""Deliberate module load, stale-tab, pause and malformed challenge cases."""
from browser import *
def block(p):
    stage(p)
    p.route('**/next/trick-shot/studio.js*',lambda r:r.abort())
    click(p,'tsDoor')
    expect(p.locator('#tsNotice')).to_be_visible()
    stage(p)
    p.locator('#levelCards button').first.click();click(p,'trial');stage(p,'play')
    tune(p,0,134.4);click(p,'cast');stage(p,'study')
    click(p,'tsFocus')
    expect(p.locator('#tsIssue')).to_be_visible()
    click(p,'dialIn');stage(p,'play')
    assert p.input_value('#force')=='134.4'
    print('PASS optional module request failed, legacy practice and dial restoration remain available',flush=True)
def stale(p):
    stage(p);traces(p)
    p.evaluate("location.hash='#gate=99'")
    click(p,'tsDoor')
    expect(p.locator('#tsLetter')).to_have_count(0)
    click(p,'tsBack');stage(p)
    p.evaluate("location.hash='#gate=5'")
    click(p,'tsDoor');click(p,'tsLetter')
    assert json.loads(get(p,course))['open']['seed']==6
    launch(p);tune(p,4,177.2)
    before=get(p,course)
    changed=json.loads(before);changed['open']['seed']=3
    put(p,course,json.dumps(changed))
    click(p,'cast');p.wait_for_timeout(170)
    p.evaluate('window.AsobiRoom.pause()')
    assert p.evaluate('window.AsobiRoom.clock.paused')
    p.wait_for_timeout(420)
    stage(p,'play')
    p.evaluate('window.AsobiRoom.resume()')
    stage(p,'tsDesk')
    assert get(p,course)==json.dumps(changed)
    expect(p.locator('#tsNote')).to_contain_text('別のタブ')
    expect(p.locator('#tsTotal')).to_have_text('1000')
    print('PASS URL validation, actual runtime pause/resume, stale-tab original untouched',flush=True)
if __name__=='__main__':
    with suite.browser(gl=False) as b:
        for name,task in [('blocked',block),('stale',stale)]:
            if len(sys.argv)>4 and name not in sys.argv[4:]:continue
            with suite.tab(b,path,SIZES[1]) as p:task(p)
