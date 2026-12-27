"""Daily course, pass-and-play relay, interrupted input and save compatibility."""
from browser import *
def daily(p):
    stage(p);traces(p)
    click(p,'tsDoor');click(p,'tsToday')
    for i in range(9):
        launch(p);tune(p,95,19)
        cast(p)
        progress=json.loads(get(p,course))
        if i<8:
            assert len(progress['open']['log'])==i+1
            assert progress['open']['kind']=='today'
        if i==3:
            p.reload();stage(p);click(p,'tsDoor')
            click(p,'tsPick');click(p,'tsGate3');click(p,'tsClose')
            assert json.loads(get(p,course))==progress
            click(p,'tsBack');click(p,'tsResume')
    progress=json.loads(get(p,course))
    assert progress['open'] is None and len(progress['daily'])==1 and len(progress['records'])==1
    preview(p,'daily-final')
    click(p,'tsBack')
    p.select_option('#tsPlayers','4');click(p,'tsLocal')
    for i in range(12):
        launch(p)
        expect(p.locator('#tsTurn')).to_contain_text(str((i+i//4)%4+1)+'P')
        tune(p,-135,20);cast(p)
        if i==5:
            p.reload();stage(p);click(p,'tsDoor');click(p,'tsResume')
    db=json.loads(get(p,course))
    row=db['records'][0]
    assert row['count']==4 and row['kind']=='pair'
    assert [r['index'] for r in row['log']]==[(i+i//4)%4 for i in range(12)]
    assert len(db['records'])==2 and len(db['daily'])==1
    assert get(p,old)==None
    preview(p,'relay-final')
    print('PASS daily nine throws, interrupted decision, one-device relay 4 seats and local resume',flush=True)
def legacy(p):
    stage(p);traces(p)
    put(p,old,'{"v":2,"legacy":"keep"}')
    put(p,course,'unknown')
    put(p,archive,'{"v":2,"films":[]}')
    click(p,'tsDoor');click(p,'tsPick');click(p,'tsGate0')
    launch(p);tune(p,0,134.4);cast(p)
    expect(p.locator('#tsNote')).to_be_visible()
    click(p,'tsFilm');stage(p,'tsLens');click(p,'tsSave')
    expect(p.locator('#tsLensNote')).to_contain_text('保護')
    click(p,'tsExit');click(p,'tsBack');click(p,'tsBack')
    p.locator('#levelCards button').first.click();click(p,'start')
    stage(p,'play');tune(p,0,134.4);click(p,'cast');stage(p,'end')
    expect(p.locator('#storageWarning')).to_be_visible()
    assert get(p,old)=='{"v":2,"legacy":"keep"}' and get(p,archive)=='{"v":2,"films":[]}' and get(p,course)=='unknown'
    click(p,'finishStudy');stage(p,'study');click(p,'tsFocus');stage(p,'tsLens')
    click(p,'tsExit');stage(p,'study');click(p,'leaveFilm');stage(p,'end')
    click(p,'retry');stage(p,'play')
    put(p,old,'{"best":801,"bestThrows":8,"history":[{"time":801,"throws":8}],"legacy":"keep"}')
    p.reload();stage(p)
    p.locator('#levelCards button').first.click();click(p,'start');stage(p,'play')
    tune(p,0,134.4);click(p,'cast');stage(p,'end')
    row=json.loads(get(p,old))
    assert row['best']==801 and row['bestThrows']==1 and len(row['history'])==2 and row['legacy']=='keep'
    print('PASS time attack clear, result, footage, retry, older saves and malformed/newer format guards',flush=True)
if __name__=='__main__':
    with suite.browser(gl=False) as b:
        for name,run in [('daily',daily),('legacy',legacy)]:
            if len(sys.argv)>4 and name not in sys.argv[4:]:continue
            with suite.tab(b,path,SIZES[1]) as p:run(p)
