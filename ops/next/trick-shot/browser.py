"""Exercise the real Cannon game through its visible controls only."""
from harness import *
from datetime import datetime
course='asobiroom.dev.trick-shot.studio.v1'
archive='asobiroom.dev.trick-shot.footage.v1'
old='trick-shot-room-hanger-01-v1'
diary='asobiroom:next:v1:trick-shot'
def traces(p):
    p.on('console',lambda m:print('console',m.type,m.text[:185],flush=True) if m.type in ['warning','error'] else None)
    p.on('pageerror',lambda e:print('page error',e,flush=True))
def click(p,id):
    if p.evaluate('navigator.maxTouchPoints>0'):p.tap('#'+id)
    else:p.click('#'+id)
def fit(p):
    areas=p.evaluate("""()=>Array.from(document.querySelectorAll('#tsBody,#tsLens,#tsDeck,#tsHead,#tsDialog[open],#tsDesk,#tsSpot,.tsPanel,#tsHUD,.tsFirst,.tsCard,.tsRow,.tsCamera,.tsTransport,.tsTools,.tsTake,.tsCardHead,#tsFrameHead,.tsMatrix,#tsShot,#tsDoor,#finePanel,.foot,.stats')).filter(x=>x.clientWidth&&x.scrollWidth>x.clientWidth+1).map(x=>[x.className||x.id,x.clientWidth,x.scrollWidth])""")
    assert not areas,areas
def launch(p,id='tsNext'):
    click(p,id);stage(p,'play')
    expect(p.locator('#tsShot')).to_be_visible()
def tune(p,a,f):
    if not p.locator('#finePanel').is_visible():click(p,'fineMode')
    p.fill('#angle',str(a));p.fill('#force',str(f));p.locator('#force').blur()
def cast(p):
    click(p,'cast');stage(p,'tsDesk')
    expect(p.locator('.tsReport')).to_be_visible()
def single(p,prefix):
    stage(p);traces(p)
    original='{"best":834,"bestThrows":4,"history":[{"time":834,"throws":4}],"future":"keep"}'
    put(p,old,original)
    preview(p,prefix+'-menu')
    assert not get(p,course) and not get(p,archive)
    click(p,'tsDoor');stage(p,'tsDesk')
    fit(p);preview(p,prefix+'-home')
    click(p,'tsHelp');expect(p.locator('#tsDTitle')).to_have_text('光の輪の遊び方')
    click(p,'tsClose')
    click(p,'tsPick');expect(p.locator('.tsPicks button')).to_have_count(30)
    fit(p);preview(p,prefix+'-choose')
    click(p,'tsGate0');fit(p)
    launch(p)
    fit(p);preview(p,prefix+'-aim')
    tune(p,0,134.4)
    click(p,'tsStepA');click(p,'tsStepP')
    click(p,'right');click(p,'harder')
    assert p.input_value('#angle')=='1' and p.input_value('#force')=='135.4'
    click(p,'left');click(p,'softer');fit(p)
    preview(p,prefix+'-dials')
    click(p,'tsPause')
    expect(p.locator('#restart')).to_be_hidden()
    click(p,'resume')
    assert p.input_value('#force')=='134.4'
    cast(p)
    print('first shot',p.inner_text('#tsBody')[:260],flush=True)
    expect(p.locator('#tsTotal')).to_have_text('1000')
    assert get(p,old)==original
    assert json.loads(get(p,course))['open']['log'][0]['move']['h']==2
    fit(p);preview(p,prefix+'-score')
    click(p,'tsFilm');stage(p,'tsLens')
    fit(p);preview(p,prefix+'-hook')
    t=p.inner_text('#tsWhen');click(p,'tsTickBack')
    assert p.inner_text('#tsWhen')!=t
    click(p,'tsTickNext');click(p,'tsSlow')
    expect(p.locator('#tsSlow')).to_have_text('×0.5')
    click(p,'tsPlay');expect(p.locator('#tsPlay')).to_have_text('停止')
    click(p,'tsPlay')
    p.select_option('#tsInstant',label='第1環')
    click(p,'tsPose');click(p,'tsPose')
    expect(p.locator('#tsPose')).to_have_text('全景')
    preview(p,prefix+'-overview')
    spot=p.locator('#tsSpot').bounding_box()
    x=spot['x']+spot['width']*.5;y=spot['y']+spot['height']*.5
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+40,y-18,steps=4);p.mouse.up()
    expect(p.locator('#tsPose')).to_have_text('手動')
    click(p,'tsSave');assert len(json.loads(get(p,archive))['films'])==1
    click(p,'tsSave');assert len(json.loads(get(p,archive))['films'])==1
    click(p,'tsExit');stage(p,'tsDesk')
    click(p,'tsGuide')
    launch(p,'tsRecall')
    assert p.input_value('#force')=='134.4'
    preview(p,prefix+'-ghost')
    tune(p,14,124);cast(p)
    expect(p.locator('#tsTotal')).to_have_text('1000')
    p.select_option('#tsShots','1')
    click(p,'tsFilm');stage(p,'tsLens')
    expect(p.locator('#tsCaption')).to_contain_text('134.4')
    click(p,'tsExit');stage(p,'tsDesk')
    p.select_option('#tsShots','0')
    click(p,'tsFilm');stage(p,'tsLens')
    expect(p.locator('#tsCaption')).to_contain_text('124')
    p.select_option('#tsGhostSource',label='前の投球')
    expect(p.locator('#tsPose')).to_have_text('全景')
    preview(p,prefix+'-compare')
    click(p,'tsDrill');stage(p,'play')
    expect(p.locator('#force')).to_have_value('124')
    click(p,'tsPause');click(p,'quit');stage(p,'tsDesk')
    assert len(json.loads(get(p,course))['open']['log'])==2
    p.reload();stage(p)
    click(p,'tsDoor');click(p,'tsResume')
    launch(p);tune(p,0,18);cast(p)
    expect(p.locator('#tsTotal')).to_have_text('1000')
    expect(p.locator('#tsChallenge')).to_be_visible()
    p.wait_for_function("k=>JSON.parse(localStorage.getItem(k))?.n===1",arg=diary)
    db=json.loads(get(p,course));assert len(db['records'])==1 and db['open'] is None
    preview(p,prefix+'-final')
    click(p,'tsBack');click(p,'tsRecord');expect(p.locator('#tsBody details')).to_have_count(1)
    click(p,'tsBack');click(p,'tsVault');fit(p)
    preview(p,prefix+'-vault')
    click(p,'tsView0');stage(p,'tsLens')
    expect(p.locator('#tsCaption')).to_contain_text('134.4')
    click(p,'tsDrill');stage(p,'play')
    expect(p.locator('#tsShot')).to_be_hidden()
    expect(p.locator('#force')).to_have_value('134.4')
    click(p,'cast');stage(p,'study')
    click(p,'tsFocus');stage(p,'tsLens')
    click(p,'tsExit');stage(p,'study')
    click(p,'leaveFilm');stage(p)
    click(p,'tsDoor');click(p,'tsVault');click(p,'tsRemove0')
    click(p,'tsClose');assert len(json.loads(get(p,archive))['films'])==1
    click(p,'tsRemove0');click(p,'tsConfirm')
    assert not json.loads(get(p,archive))['films']
    assert get(p,old)==original
    print('PASS mission, exact controls, ghost, replay, save, reload, event, archive, readjust, practice',prefix,flush=True)
if __name__=='__main__':
    gl='gl' in sys.argv
    with suite.browser(gl=gl) as b:
        for size in ([SIZES[0]] if 'pc' in sys.argv else [SIZES[1]]):
            with suite.tab(b,path,size) as p:
                single(p,'studio-'+str(size[0])+('-gl' if gl else '-cpu'))
