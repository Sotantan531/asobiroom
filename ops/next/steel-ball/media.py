"""Inspect actual PNGs, QR payloads, plain challenge links and recorded frames."""
import re
from urllib.parse import urlsplit
from PIL import Image, ImageStat
import zxingcpp
from check import (sys, Path, candidate, engine, GAME, client, wait, enter, press,
                   snap, launch, NEW, SETUP)
from features import local, unchanged, hit, program, PAIRS, shift


def picture(p,label):
    press(p,'smPhoto')
    wait(p,'#smPicture')
    for mode,dims in [('wide',(1200,630)),('tall',(1080,1920)),('square',(1080,1080))]:
        p.select_option('#smSize',mode)
        wait(p,'#smSave[href]')
        with p.expect_download() as pending:
            p.click('#smSave')
        download=pending.value
        assert mode in download.suggested_filename
        target=Path(sys.argv[3]) / f'steel-ball-{label}-{mode}.png'
        download.save_as(target)
        picture=Image.open(target)
        assert picture.size==dims
        # The game occupies this rectangle without labels or trim.
        crop={'wide':(80,110,550,533),'square':(100,240,632,740),'tall':(140,450,940,1030)}[mode]
        spread=ImageStat.Stat(picture.crop(crop).convert('RGB')).stddev
        print('image RGB deviations',[round(v,1) for v in spread])
        assert min(spread)>13
        qr=zxingcpp.read_barcode(picture)
        assert qr and re.search('/dev/refresh/labs/steel-ball/#forge=[0-9]+$',qr.text), qr
        print(label,mode,dims,qr.text)
        picture.close()
    press(p,'smCopy')
    p.wait_for_function("document.querySelector('#smFeedback').textContent.includes('URL')||document.querySelector('#smFeedback').textContent.includes('/dev/refresh/')")
    press(p,'smDismiss')
    p.wait_for_selector('#smPopup',state='hidden')
    assert p.locator('#smPicture').evaluate('c=>c.width')==1


def friend(browser,assets,source,points,kind="line"):
    url=urlsplit(source)
    assert url.path.endswith('/labs/steel-ball/')
    suffix=('?'+url.query if url.query else '')+('#'+url.fragment if url.fragment else '')
    with client(browser,GAME,assets,(320,568),flat=True,query=suffix,init=SETUP) as p:
        p.on("pageerror",lambda error:print(error.stack))
        wait(p,'#smIgnore');assert p.is_visible('#smStart')
        assert points in p.inner_text('#smStory')
        snap(p,'invited-'+kind)
        enter(p,None)
        if kind=='pair':
            program(p,PAIRS[4])
            launch(p)
        elif kind=='month':
            shift(p)
        else:hit(p)
        assert p.inner_text('#smTotal')==points
        assert '同点' in p.inner_text('#smChange') and not p.is_visible('#smLeague')
        assert local(p) is None
        assert p.evaluate('AsobiNext.book().n')==0
        press(p,'smLeave');wait(p,'#smIgnore');press(p,'smIgnore')
        assert p.is_visible('#smTabs')
        unchanged(p)



def invite(p):
    press(p,'smSend')
    field=p.locator('input[readonly]:visible, textarea[readonly]:visible').first
    field.wait_for()
    link=field.input_value()
    assert '/dev/refresh/' in link
    p.keyboard.press('Escape')
    return link


def film(p,name):
    press(p,name)
    wait(p,'video')
    player=p.locator('video').first
    p.wait_for_function("document.querySelector('[data-next-modal]').shadowRoot.querySelector('video').videoWidth>100")
    width,height=player.evaluate('v=>[v.videoWidth,v.videoHeight]')
    print('film',name,width,height)
    assert width>=400 and height>=400
    n=player.evaluate("""async v=>{
      let count=0;
      const c=document.createElement('canvas'),g=c.getContext('2d');
      c.width=c.height=72;
      const sample=()=>{g.drawImage(v,0,0,72,72);return c.toDataURL()};
      v.muted=true;v.loop=true;await v.play();let hash=sample();
      for(let j=0;j<8;j++){
        await new Promise(ok=>setTimeout(ok,147));
        const n=sample();
        if(n!==hash)count++;
        hash=n;
      }
      return count;
    }""")
    print('film changes',n)
    assert n>=2
    with p.expect_download() as pending:
        p.locator('[data-next-modal] a[download]').first.click()
    download=pending.value
    output=Path(sys.argv[3])/(name+'-'+str(width)+'-'+download.suggested_filename)
    download.save_as(output)
    assert output.stat().st_size>1500
    print('recorded',name,output.stat().st_size)
    p.keyboard.press('Escape')
    p.wait_for_selector('video',state='hidden')


def check(browser,assets,flat):
    label='photo' if flat else '3d'
    with client(browser,GAME,assets,(390,844),flat=flat,reduced=False,init=SETUP) as p:
        p.on("pageerror",lambda e:print(e.stack))
        wait(p,'#smOpen:enabled');enter(p,11)
        points=hit(p)
        assert p.locator('canvas[data-asobi-next-picture]').count()==1
        assert p.is_visible('#smPhoto')
        picture(p,label)
        if flat:
            link=invite(p)
            friend(browser,assets,link,points)
        press(p,'smReview')
        wait(p,'#smMovie:enabled')
        film(p,'smMovie')
        assert p.is_enabled('#smLeave')
        press(p,'smLeave');wait(p,'#smAgain')
        press(p,'smAgain')
        assert p.locator('canvas[data-asobi-next-picture]').count()==0
        unchanged(p)
        if flat:
            press(p,'smLeave');wait(p,'#smConfirm');press(p,'smConfirm')
            wait(p,'#smHome');press(p,'smLeave')
            wait(p,'#start');press(p,'start')
            press(p,'spread');wait(p,'#result')
            press(p,'replay');wait(p,'#smOldFilm')
            for w,h in [(320,568),(568,320),(390,844)]:
                p.set_viewport_size({'width':w,'height':h})
                snap(p,'legacy-film-'+str(w))
            film(p,'smOldFilm')
            press(p,'back');press(p,'home')
            wait(p,'#start:enabled')
            unchanged(p)

def more(browser,assets):
    for kind,frag in [('pair','pair-4'),('month','shift')]:
        with client(browser,GAME,assets,(390,844),flat=True,query='#forge='+frag,init=SETUP) as p:
            wait(p,'#smStart')
            enter(p,None)
            if kind=='pair':
                program(p,PAIRS[4])
                points=launch(p)
            else:points=shift(p)
            link=invite(p)
            friend(browser,assets,link,points,kind)
            print('PASS invitation',kind,points)

def main():
    assets=candidate()
    with engine() as browser:
        check(browser,assets,flat=sys.argv[4]!='gl')
        if sys.argv[4]=='flat':more(browser,assets)
    print('Steel media checks OK')

if __name__=='__main__':
    main()
