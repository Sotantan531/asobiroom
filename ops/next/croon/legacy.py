"""Legacy table, alternate cabinet links and restricted storage."""
from check import (candidate,client,engine,enter,launch,wait,press,GAME,OLD,NEW,SETUP,snap)
from features import local,check_identity
import json


def read(p):
    return p.evaluate('key=>localStorage.getItem(key)',OLD)


def table(browser,assets):
    for data in ['{"balls":10,"win":2,"future":{"x":5}}','{','{"v":3,"balls":4}','{"balls":true}']:
        init=f"localStorage.setItem({OLD!r},{data!r})"
        with client(browser,GAME,assets,(320,568),flat=True,init=init) as p:
            wait(p,'#start:enabled');press(p,'start')
            press(p,'drop')
            p.wait_for_function("document.getElementById('n').textContent==='1'")
            wait(p,'#queue:enabled');press(p,'queue')
            assert '1番' in p.inner_text('#queue')
            p.keyboard.press('ArrowRight')
            assert p.input_value('#tilt')=='0.5'
            press(p,'level')
            assert p.input_value('#tilt')=='0'
            press(p,'log')
            wait(p,'#resume')
            if 'future' in data:
                assert json.loads(read(p))=={'balls':11,'win':2,'future':{'x':5}}
            else:
                assert read(p)==data and 'この画面のみ' in p.inner_text('#info')
            press(p,'leave')
            if p.is_visible('#ask'):
                press(p,'yes')
            wait(p,'#start')
            assert local(p) is None
            if 'future' in data:
                assert '11' in p.inner_text('#lifetime')
            else:
                assert 'この画面のみ' in p.inner_text('#lifetime') and read(p)==data
    print('legacy inputs and malformed data retained')


def tracking(browser,assets):
    # Locate the real ball from changed canvas pixels. No application internals.
    for w,h in [(390,844),(1366,768)]:
        with client(browser,GAME,assets,(w,h),flat=True,init=SETUP) as p:
            wait(p,'#start:enabled');press(p,'start')
            p.select_option('#speed','.5')
            p.wait_for_timeout(360)
            p.evaluate("""()=>{
              const c=document.querySelector('#orbit');
              window.mask=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            }""")
            press(p,'drop')
            p.wait_for_timeout(145)
            x,y=p.evaluate("""()=>{
              const c=document.querySelector('#orbit');
              const b=c.getBoundingClientRect();
              const next=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
              let u=0,v=0,count=0;
              for(let j=0;j<next.length;j+=4){
                if(Math.abs(next[j]-mask[j])+Math.abs(next[j+2]-mask[j+2])<22)continue;
                u+=(j/4)%c.width;v+=Math.floor(j/4/c.width);count++;
              }
              if(!count)throw Error('No moving image');
              return [b.x+b.width*u/count/c.width,b.y+b.height*v/count/c.height];
            }""")
            if w<600:p.touchscreen.tap(x,y)
            else:p.mouse.click(x,y)
            assert '1番' in p.inner_text('#queue')
            assert p.locator('button[data-v=auto]').get_attribute('aria-pressed')=='true'
            press(p,'drop')
            wait(p,'#queue:enabled');press(p,'queue')
            assert '2番' in p.inner_text('#queue')
            snap(p,'selected',w)
            p.click('button[data-v="-1"]')
            assert '追う' in p.inner_text('#queue')
            print('tracked by pixel, cycle and release',w,h)


def links(browser,assets):
    for fragment,tab,target in [('cup',1,None),('bench-5-2-0-0',2,'3段 三枚羽根 低速・左回り'),('duel',3,None),('relay',3,None)]:
        with client(browser,GAME,assets,(320,568),flat=True,init=SETUP,query='#clock='+fragment) as p:
            wait(p,'#crIntro')
            assert p.locator(f'#crTab{tab}').get_attribute('aria-pressed')=='true'
            if target:assert p.inner_text('#crTag')==target
            if tab==3:
                assert p.locator('#crRelay' if fragment=='relay' else '#crRace').get_attribute('aria-pressed')=='true'
            snap(p,'open-'+fragment,320)
            assert not p.is_visible('[data-next-modal]') and local(p) is None
            check_identity(p)
    print('QR links select only the matching mode')


def failed_write(browser,assets):
    init=SETUP+""" ;const save=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.includes('next:croon:'))throw new DOMException('Quota','QuotaExceededError');
        return save.call(this,k,v)
      };
    """
    with client(browser,GAME,assets,(390,844),flat=True,init=init) as p:
        wait(p,'#crOpen:enabled');enter(p)
        launch(p);wait(p,'#crResult')
        assert '保存領域' in p.inner_text('#crSaved')
        assert p.is_visible('#crReview')
        press(p,'crBack');wait(p,'#crIntro')
        assert p.inner_text('#crTally')=='★3/36' and '保存領域' in p.inner_text('#crNote')
        check_identity(p)
        assert local(p) is None
    print('quota refusal held in current window only')


def main():
    assets=candidate()
    with engine() as browser:
        tracking(browser,assets)
        table(browser,assets)
        links(browser,assets)
        failed_write(browser,assets)


if __name__=='__main__':
    main()
