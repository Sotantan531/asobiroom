"""python -B ops/next/life-jackpot/browser.py REFRESH FEATURES OUTPUT
The original LIFE rules handle every spin; the test supplies only normal
controls and the same invitation link available from a finished game.
"""
from qa import *
import json, os, struct

slug='life-jackpot'
run='asobiroom.life-jackpot.forty.v1.run'
book='asobiroom.life-jackpot.forty.v1.book'
key='asobiroom.dev.life-jackpot.port.v1'
nextKey='asobiroom:next:v1:'+slug
signs=[
  'letter friend dynamo repair prep0 shop cat wind bench keep beacon festival'.split(),
  'star teacher poster repair prep1 house promise business child open beacon festival'.split()]
def stored(p,k):
    return p.evaluate('k=>localStorage.getItem(k)',k)

def content(p):
    return json.loads(stored(p,key))
def phase(p):
    return p.locator('#machine').get_attribute('data-phase')

def exercise(suite,b,size,out,route):
    w,h=size
    with suite.tab(b,'labs/'+slug,size) as p:
        tap=p.tap if min(size)<600 else p.click
        def shot(label,check=True):
            snapshot(p,Path(out)/(str(w)+'-'+label+'.png'))
            if check:no_overflow(p)
        def stamp():
            expect(p.locator('#portWorld')).to_have_attribute('data-ready','1')
        def unlock():
            expect(p.locator('#coastOpen')).to_be_visible()
        def enter():
            tap('#coastOpen')
            stamp()
            tap('#portNext')
        p.on('pageerror',lambda e:print('Error',str(e)[:177],flush=True))
        unlock()
        shot('title')
        tap('#title button[data-panel=settings]')
        tap('#content label:has-text("演出を省略")')
        tap('#back')
        tap('#begin')
        tap('#action')
        expect(p.locator('#machine')).to_have_attribute('data-phase','settled')
        saved=stored(p,run)
        assert len(json.loads(saved)['history'])==1
        invitation=p.evaluate("()=>AsobiNext.challengeURL({mode:'harbor',label:'灯台通り編',seed:341071,score:801,unit:'pt'})")
        p.goto(invitation)
        p.reload();unlock()
        expect(p.locator('#resume')).to_be_visible()
        expect(p.locator('#coastResume')).to_have_text('挑戦状')
        shot('title-resume')
        tap('#coastOpen')
        stamp()
        assert not stored(p,key)
        shot('intro')
        tap('#portHour')
        tap('#portHour')
        shot('night')
        tap('#portLights button:nth-child(2)')
        expect(p.locator('#portTip')).to_contain_text('波止場')
        shot('detail')
        tap('#portReset')
        tap('#portNext')
        assert content(p)['run']['seed']==341071
        assert stored(p,run)==saved
        visits=0
        restored=False
        for tick in range(155):
            mode=phase(p)
            if mode=='end':break
            if mode=='harbor':
                stamp()
                state=content(p)['run']
                assert len(state['coast']['log'])==visits
                age=state['history'][-1]['age']
                assert visits<12
                if visits==0 and not restored:
                    before=stored(p,key)
                    tap('#portClose')
                    assert phase(p)=='settled'
                    assert stored(p,key)==before
                    p.reload();unlock();enter()
                    assert phase(p)=='settled'
                    assert stored(p,key)==before
                    restored=True
                    continue
                if visits in (0,4,5,8,11):shot('choice-'+str(age))
                else:no_overflow(p)
                want=signs[route][visits]
                target='[data-pick="'+want+'"]:enabled'
                if not p.locator(target).count():target='.portOption:enabled'
                if not visits and route==0:
                    p.keyboard.press('1')
                    p.keyboard.press('Enter')
                else:
                    tap(target)
                    expect(p.locator('#portNext')).to_be_enabled()
                    if visits in (0,5):shot('confirm-'+str(age))
                    tap('#portNext')
                expect(p.locator('#portLead')).to_contain_text('件目')
                stamp()
                assert len(content(p)['run']['coast']['log'])==visits+1
                if visits in (0,5,8,11):shot('receipt-'+str(age))
                if visits==3:
                    before=stored(p,key)
                    p.reload();unlock();enter()
                    assert phase(p)=='settled' and stored(p,key)==before
                else:tap('#portNext')
                visits+=1
                if visits%4==0:print('chapter',size,visits,age,flush=True)
                continue
            if mode=='choice':
                tap('#options [data-option="0"]')
                continue
            if mode in ('ready','settled'):
                if mode=='settled':p.wait_for_timeout(288)
                if visits==0 and mode=='settled':shot('spin',False)
                tap('#action')
                continue
            raise AssertionError((tick,mode))
        assert visits==12 and phase(p)=='end'
        expect(p.locator('#portRemember')).to_be_visible()
        shot('result',False)
        final=content(p)
        record=final['album'][0]
        assert final['count']==1 and final['run'] is None
        assert len(record['coast']['log'])==12
        assert record['score']>0 and final['seen'][record['ending']['id']]
        assert stored(p,run)==saved and not stored(p,book)
        earned=json.loads(stored(p,nextKey))
        assert earned['n']==1 and earned['best']['harbor']['score']==record['score']
        tap('#portRemember');stamp()
        shot('album')
        p.locator('#portYear').press('Home')
        expect(p.locator('#portYear')).to_have_value('1')
        stamp()
        shot('younger')
        p.locator('#portYear').press('End')
        stamp()
        with p.expect_download() as download:tap('#portPhoto')
        image=Path(download.value.path()).read_bytes()
        assert image[:8]==bytes.fromhex('89504e470d0a1a0a')
        assert struct.unpack('>II',image[16:24])==(1200,1400)
        (Path(out)/('photo-'+str(w)+'.png')).write_bytes(image)
        tap('#portClose')
        tap('#portChallenge')
        link=p.locator('[aria-label="招待URL"]')
        expect(link).to_be_visible()
        assert '#ch=' in link.input_value() and 'harbor' not in link.input_value()
        tap('dialog .close')
        tap('#again')
        expect(p.locator('#machine')).to_have_attribute('data-phase','film')
        tap('#skip')
        expect(p.locator('#retry')).to_be_visible()
        assert content(p)==final and json.loads(stored(p,nextKey))['n']==1
        tap('#toTop')
        tap('#coastOpen');stamp()
        tap('#portAlbum')
        expect(p.locator('.portMemory')).to_have_count(1)
        expect(p.locator('.portPath')).to_have_count(14)
        shot('paths')
        tap('#portClose')
        tap('#resume')
        expect(p.locator('#machine')).to_have_attribute('data-phase','settled')
        assert stored(p,run)==saved
        assert content(p)==final
        print('PASS actual 20 draws / 12 decisions / resume / archive / replay / PNG / challenge / prior run',size,record['ending']['id'],record['score'],flush=True)

if __name__=='__main__':
    src,features,out=sys.argv[1:]
    suite=fixture(src,features,slug)
    with suite.browser(os.getenv('BROWSER','chromium')) as b:
        for i in range(int(os.getenv('START','0')),int(os.getenv('END','2'))):
            exercise(suite,b,SIZES[i],out,i%2)
