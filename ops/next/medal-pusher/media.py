"""Inspect rendered images, the optional film and a fresh challenge context."""
from urllib.parse import urlsplit
from PIL import Image, ImageStat
import zxingcpp
from check import (sys,Path,candidate,engine,GAME,client,wait,press,snap,ready,SETUP)
from features import keep,guide,finished,verifyOld

def picture(p,label,night):
    assert p.locator('canvas[data-asobi-next-picture]').count()==1
    press(p,'print');wait(p,'#paper')
    assert p.input_value('#nickname')==''
    for mode,dims in [('wide',(1200,630)),('tall',(1080,1920)),('square',(1080,1080))]:
        press(p,mode)
        p.fill('#nickname','メダル遊園地' if mode=='wide' else '')
        wait(p,'#png:enabled')
        with p.expect_download() as pending:press(p,'png')
        out=pending.value
        assert mode in out.suggested_filename
        path=Path(sys.argv[3])/('medal-pusher-'+label+'-'+mode+'.png')
        out.save_as(path)
        image=Image.open(path)
        assert image.size==dims,image.size
        box={'wide':(85,195,520,546),'square':(100,251,603,821),'tall':(188,350,881,1110)}[mode]
        spread=ImageStat.Stat(image.crop(box).convert('RGB')).stddev
        assert min(spread)>12,spread
        qr=zxingcpp.read_barcode(image)
        assert qr and qr.text.endswith('/dev/refresh/labs/medal-pusher/'+('#night' if night else '')),qr
        print(label,mode,dims,'RGB',list(map(round,spread)),qr.text)
        image.close()
    press(p,'copyLink')
    p.wait_for_function('document.querySelector("#noteCopy").textContent.includes("URL")')
    press(p,'closePlate');wait(p,'#results')
    assert not p.input_value('#nickname')
    assert p.locator('#paper').evaluate('c=>c.width')==1

def invite(p):
    press(p,'invite')
    field=p.locator('input[readonly]:visible, textarea[readonly]:visible').first
    field.wait_for()
    link=field.input_value()
    assert '/dev/refresh/labs/medal-pusher/#ch=' in link
    p.keyboard.press('Escape')
    return link

def friend(browser,assets,link,score):
    u=urlsplit(link)
    with client(browser,GAME,assets,(320,568),flat=True,query='#'+u.fragment,init=SETUP) as p:
        wait(p,'#challengeNight')
        snap(p,'challenge-320')
        assert str(score) in p.inner_text('#challengeNight')
        assert p.evaluate('document.activeElement.id')=='challengeNight'
        assert not p.is_visible('#play')
        press(p,'challengeNight');wait(p,'#play')
        guide(p,2)
        n=finished(p);assert n>0
        assert not p.is_visible('#monthly')
        assert p.is_visible('#invite')
        assert not keep(p) and p.evaluate('AsobiNext.book().n===0')
        verifyOld(p)
        print('challenge isolated',n)
    # Only the calendar advances. The ticket carries the previous board.
    init=SETUP+";const now=Date.now.bind(Date);Date.now=()=>now()+32*86400000"
    with client(browser,GAME,assets,(320,568),flat=True,query='#'+u.fragment,init=init) as p:
        wait(p,'#ticketPlan[open]')
        assert p.locator('#ticketPlan .scoreboard span').count()==28
        assert p.inner_text('#ticketPlan .scoreboard')!=p.inner_text('#lineup')
        assert not p.is_visible('#play')
        assert p.evaluate('document.activeElement.id')=='challengeNight'
        snap(p,'prior-ticket')
        print('previous month highlighted alongside current goals')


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
      v.muted=true;v.loop=false;await v.play();let hash=sample();
      // Sampling only the first 1.2s can miss later motion on software WebGL.
      let frames=1;
      for(let j=0;j<88&&!v.ended;j++){
        frames++;
        await new Promise(ok=>setTimeout(ok,147));
        const n=sample();
        if(n!==hash)count++;
        hash=n;
      }
      return {count,frames,time:v.currentTime,ended:v.ended};
    }""")
    print('film changes',n)
    assert n['count']>=2 and n['time']>0
    with p.expect_download() as pending:
        p.locator('[data-next-modal] a[download]').first.click()
    download=pending.value
    output=Path(sys.argv[3])/(name+'-'+str(width)+'-'+download.suggested_filename)
    download.save_as(output)
    assert output.stat().st_size>1500
    print('recorded',name,output.stat().st_size)
    p.keyboard.press('Escape')
    p.wait_for_selector('video',state='hidden')


def regular(browser,assets,flat=True):
    with client(browser,GAME,assets,(390,844),flat=flat,reduced=False,init=SETUP) as p:
        ready(p);press(p,'start');wait(p,'#play')
        p.keyboard.down('a');p.keyboard.down('d')
        # The stack can grow through genuine returns even during two held throws.
        p.wait_for_function('Number(document.querySelector("#score").textContent)>0',timeout=100000)
        p.keyboard.up('a');p.keyboard.up('d')
        press(p,'finish');wait(p,'#results')
        print('ordinary',p.inner_text('#tally'))
        picture(p,'ordinary' if flat else '3d',False)
        before=keep(p)
        press(p,'lookBack');wait(p,'#export:enabled')
        press(p,'aspect');press(p,'rate')
        p.fill('#seek','500')
        snap(p,'scrub-390');print('length',p.inner_text('#elapsed'))
        film(p,'export')
        press(p,'closeFilm');wait(p,'#results')
        assert keep(p)==before
        press(p,'retry');wait(p,'#play')
        assert p.locator('canvas[data-asobi-next-picture]').count()==0
        verifyOld(p,False)

def night(browser,assets):
    with client(browser,GAME,assets,(375,667),flat=True,reduced=False,init=SETUP) as p:
        ready(p);press(p,'paradeGate');press(p,'startNight');wait(p,'#play')
        guide(p);n=finished(p)
        assert n>0
        picture(p,'parade',True)
        link=invite(p)
        verifyOld(p)
    friend(browser,assets,link,n)

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        if sys.argv[4]=='ordinary':regular(browser,assets)
        if sys.argv[4]=='gl':regular(browser,assets,False)
        if sys.argv[4]=='night':night(browser,assets)
