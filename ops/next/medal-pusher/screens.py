from check import (sys,Path,engine,candidate,client,GAME,wait,press,snap,ready,
                   SCREEN,SETUP)
def bounds(p,step):
    return p.evaluate("""()=>{
      const bad=[],w=innerWidth,h=innerHeight,root=document.querySelector('#game');
      const top=root.getBoundingClientRect().top;
      const visible=[];
      for(const el of root.querySelectorAll('button,input,summary,p,output,span,h2,h3,#stage,#checkpoint,.paper,.pavilion,.rail,.counter,.views,.night,.window')){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height||el.matches('span.sr, .rail .charge,.badge')||el.closest('[hidden]'))continue;
        if(el.closest('details:not([open])')&&!el.matches('summary'))continue;
        const scroller=el.closest('.night,#results');
        const k=el.id||el.className||el.textContent.slice(0,20);
        if(r.left<-.7||r.right>w+.7||(!scroller&&(r.top<top-.7||r.bottom>h+.7)))bad.push([k,'outside',r.toJSON()]);
        if(el.scrollWidth-el.clientWidth>1&&el.matches('button,p,.night,.pavilion,.window,.paper'))
          bad.push([k,'x-overflow',el.scrollWidth-el.clientWidth]);
        if(el.matches('button,input')&&r.height<26)bad.push([k,'short',r.height]);
        if(el.matches('button,input,.counter,.views,.rail,#status,#checkpoint')&&!scroller&&!el.disabled){
          for(const other of visible){
            if(el.contains(other.el)||other.el.contains(el))continue;
            const p=other.r;
            if(Math.min(p.right,r.right)-Math.max(p.left,r.left)>1.1&&
              Math.min(p.bottom,r.bottom)-Math.max(p.top,r.top)>1.1)bad.push([k,'overlap',other.k]);
          }
          visible.push({r,k,el});
        }
      }
      const stage=document.querySelector('#stage').getBoundingClientRect();
      if(['menu','play','models','replay'].includes(root.dataset.mode)&&(stage.height<80||stage.width<120))
        bad.push(['stage','too small',stage.width,stage.height]);
      if(document.documentElement.scrollWidth>w+1)bad.push(['page','overflow']);
      return bad;
    }""")

def suite(browser,assets,sizes):
    issues=[]
    for w,h in sizes:
        print('size',w,h)
        def check(stage):
            p.wait_for_timeout(85)
            if w in [320,568,768,1920]:snap(p,stage+'-'+str(w))
            bad=bounds(p,stage)
            if bad:
                issues.append([w,h,stage,bad]);print(stage,bad[:8])
        with client(browser,GAME,assets,(w,h),flat=True,init=SETUP) as p:
            ready(p);check('title')
            press(p,'parkGate');check('book')
            press(p,'visitPark');check('models')
            press(p,'nextRide');check('track')
            press(p,'exitTour');press(p,'backDoor')
            press(p,'start');wait(p,'#play');check('play')
            press(p,'dropL');press(p,'dropR')
            p.wait_for_timeout(380)
            press(p,'finish');wait(p,'#results');check('results')
            if p.is_visible('#lookBack'):
                press(p,'lookBack');check('replay');press(p,'closeFilm')
            if p.is_visible('#print'):
                press(p,'print');wait(p,'#paper');check('photo');press(p,'closePlate')
            press(p,'quit');wait(p,'#start:enabled')
            press(p,'paradeGate');check('night')
            press(p,'startNight');wait(p,'#play');check('round')
            p.wait_for_selector('#starter',state='hidden')
            press(p,'dropL');press(p,'dropR');check('aim')
            press(p,'finish');wait(p,'#results');check('break')
            press(p,'quit');wait(p,'#start:enabled')
    assert not issues,issues

if __name__=='__main__':
    assets=candidate()
    with engine() as browser:
        suite(browser,assets,SCREEN if sys.argv[4]=='all' else [(320,568),(568,320),(375,667),(667,375)])
