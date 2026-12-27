"""Inspect actual PNGs, QR payloads, plain challenge links and recorded frames."""
import re
from urllib.parse import urlsplit
from PIL import Image
import zxingcpp
from check import (sys, Path, candidate, engine, GAME, client, wait, enter, press,
                   slide, snap, launch, NEW, SETUP)
from features import win, local, check_identity


def picture(p,label):
    press(p,'crImage')
    wait(p,'#crPicture')
    for mode,dims in [('wide',(1200,630)),('tall',(1080,1920)),('square',(1080,1080))]:
        p.select_option('#crRatio',mode)
        wait(p,'#crSave[href]')
        with p.expect_download() as pending:
            p.click('#crSave')
        download=pending.value
        assert mode in download.suggested_filename
        target=Path(sys.argv[3]) / f'croon-{label}-{mode}.png'
        download.save_as(target)
        picture=Image.open(target)
        assert picture.size==dims
        qr=zxingcpp.read_barcode(picture)
        assert qr and re.search('/dev/refresh/labs/croon/#clock=[0-9]+$',qr.text), qr
        print(label,mode,dims,qr.text)
        picture.close()
    press(p,'crCopy')
    p.wait_for_function("document.querySelector('#crFeedback').textContent.includes('URL')||document.querySelector('#crFeedback').textContent.includes('/dev/refresh/')")
    press(p,'crDismiss')
    p.wait_for_selector('#crPopup',state='hidden')
    assert p.locator('#crCanvas').evaluate('c=>c.width')==1


def friend(browser,assets,source,points):
    url=urlsplit(source)
    assert url.path.endswith('/labs/croon/')
    suffix=('?'+url.query if url.query else '')+('#'+url.fragment if url.fragment else '')
    with client(browser,GAME,assets,(320,568),flat=True,query=suffix,init=SETUP) as p:
        p.on("pageerror",lambda error:print(error.stack))
        wait(p,'#crInvited');assert p.is_visible('#crGo')
        assert points in p.inner_text('#crTarget')
        snap(p,'invited',320)
        enter(p,None)
        p.select_option('#crSpeed','4')
        win(p)
        assert p.inner_text('#crTotal')==points
        assert '同点' in p.inner_text('#crRecord') and not p.is_visible('#crLeague')
        assert local(p) is None
        press(p,'crBack');wait(p,'#crDecline');press(p,'crDecline')
        assert p.is_visible('#crSigns')
        check_identity(p)



def invite(p):
    press(p,'crSend')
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
        wait(p,'#crOpen:enabled');enter(p,3)
        p.select_option('#crSpeed','4')
        win(p)
        assert p.locator('canvas[data-asobi-next-picture]').count()==1
        points=p.inner_text('#crTotal')
        assert p.is_visible('#crImage')
        picture(p,label)
        if flat:
            link=invite(p)
            friend(browser,assets,link,points)
        press(p,'crReview')
        wait(p,'#crPosition')
        film(p,'crFilm')
        assert p.is_enabled('#crBack')
        press(p,'crBack')
        wait(p,'#crRetry')
        press(p,'crRetry')
        assert p.locator('canvas[data-asobi-next-picture]').count()==0
        check_identity(p)
        if flat:
            press(p,'crBack');wait(p,'#crAbort');press(p,'crAbort')
            wait(p,'#crIntro');press(p,'crBack')
            wait(p,'#start');press(p,'start')
            p.select_option('#speed','2')
            press(p,'ten')
            # Opening the report pauses the ordinary table. Wait for
            # at least one exit or continue the live table before retrying.
            for _ in range(10):
                p.wait_for_timeout(3200)
                press(p,'log')
                if p.is_visible('#memory'):break
                press(p,'resume')
            assert p.is_visible('#memory')
            for w,h in [(320,568),(568,320),(390,844)]:
                p.set_viewport_size({'width':w,'height':h})
                snap(p,'legacy-film',w)
            film(p,'crFilmClassic')
            press(p,'resume')
            assert p.is_enabled('#drop')



def main():
    assets=candidate()
    with engine() as browser:
        check(browser,assets,flat=sys.argv[4]!='gl')
    print('Croon media checks OK')


if __name__=='__main__':
    main()
