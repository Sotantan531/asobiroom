"""Exercise real touch events, hold repetition, camera, settings and rotation."""
from browser import *
prefs='asobiroom.dev.trick-shot.controls.v1'
def run(p):
    stage(p);traces(p)
    assert p.evaluate('navigator.maxTouchPoints')>0
    click(p,'tsDoor');click(p,'tsPick');click(p,'tsGate0');launch(p)
    click(p,'tsPause')
    click(p,'tsLeft');click(p,'tsContrast');click(p,'tsReduce')
    p.select_option('#tsScale','1.1')
    click(p,'resume')
    tune(p,0,120)
    stream=p.context.new_cdp_session(p)
    def send(kind,*points):
        stream.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(points)]})
    b=p.locator('#right').bounding_box()
    send('touchStart',(b['x']+b['width']/2,b['y']+b['height']/2))
    p.wait_for_function("()=>document.querySelector('#angle').valueAsNumber>=1.5")
    send('touchEnd')
    expected=p.input_value('#angle')
    p.wait_for_timeout(240)
    assert p.input_value('#angle')==expected
    click(p,'tsStepA');click(p,'tsStepP')
    data=json.loads(get(p,prefs))
    assert data['angle']==1 and data['power']==1 and data['sensitivity']==1.1 and data['tsLeft'] and data['tsContrast'] and data['tsReduce']
    assert p.locator('#cast').bounding_box()['x']<p.locator('#left').bounding_box()['x']
    p.set_viewport_size({'width':844,'height':390})
    p.wait_for_function('()=>innerWidth===844');fit(p)
    preview(p,'swipe-wide')
    p.set_viewport_size({'width':390,'height':844})
    click(p,'fineMode')
    send('touchStart',(122,356),(237,355))
    send('touchMove',(101,384),(286,368))
    send('touchEnd')
    p.wait_for_timeout(250);stage(p,'play')
    send('touchStart',(207,350));send('touchCancel')
    p.wait_for_timeout(200);stage(p,'play')
    send('touchStart',(188,398))
    send('touchMove',(191,375))
    send('touchMove',(198,341))
    send('touchEnd')
    stage(p,'tsDesk')
    log=json.loads(get(p,course))['open']['log'];assert len(log)==1
    assert 57<log[0]['move']['p']<69,log
    click(p,'tsFilm');stage(p,'tsLens')
    send('touchStart',(126,335),(244,334))
    send('touchMove',(102,337),(310,337))
    send('touchEnd')
    expect(p.locator('#tsPose')).to_have_text('手動')
    preview(p,'swipe-view')
    p.reload();stage(p)
    p.locator('#levelCards button').first.tap();click(p,'trial');stage(p,'play')
    click(p,'fineMode')
    expect(p.locator('#tsStepA')).to_contain_text('1°')
    expect(p.locator('#tsStepP')).to_contain_text('1 刻み')
    p.keyboard.press('ArrowUp')
    assert p.input_value('#force')=='141'
    p.keyboard.press('Shift+ArrowRight')
    assert p.input_value('#angle')=='10'
    print('PASS native touch, hold/release, left hand, sensitivity, cancel, pinch, replay, rotation, key steps and settings reload',flush=True)
if __name__=='__main__':
    with suite.browser(gl=False) as b:
        with suite.tab(b,path,SIZES[1]) as p:run(p)
