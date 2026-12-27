from check import SIZES, candidate, engine, client, ready, screen, automate

def bounds(p):
    errors=p.evaluate("""()=>{
      const errors=[];
      const list=[
       '.ticket','#nightOpen','#nightBox[open]','#nightBody','#nightBox button','#nightPanel button',
       '#nightReport','.scorebug','.pitchPanel','#nightLens','#nightCut','#nightStamp','#nightGo','#nightCaption',
       '#nightClose','#nightTabs','#nightBody label','#menu','#hint','#plateBar','.tracker','#nightStatus',
      ];
      for(const e of document.querySelectorAll(list.join(','))){
        if(!e.clientWidth||!e.clientHeight)continue;
        if(e.scrollWidth>e.clientWidth+2)errors.push([e.id||e.textContent,e.clientWidth,e.scrollWidth]);
        const r=e.getBoundingClientRect();
        if(r.left<-.5||r.right>innerWidth+.5)errors.push([e.id,r]);
        if(['nightOpen','start','nightGo','nightClose'].includes(e.id)&&(r.top<-.5||r.bottom>innerHeight+.5))
           errors.push([e.id,r]);
      }
      const box=s=>document.querySelector(s).getBoundingClientRect();
      function conflict(a,b){
        const q=box(a),p=box(b);
        if(q.width&&p.width&&p.left<q.right&&q.left<p.right&&p.top<q.bottom&&q.top<p.bottom)errors.push([a,b,q,p]);
      }
      conflict('.tracker','.pitchPanel');
      conflict('#nightOpen','#engine');
      conflict('#nightOpen','#start');
      conflict('#nightCut','#nightStamp');
      return errors;
    }""")
    assert not errors,(p.viewport_size,errors)

def game(p,w):
    ready(p)
    def check(tag):
        if w in (320,390,568,844,768,1440):screen(p,tag)
        bounds(p)
    check('home')
    p.click('#nightOpen')
    check('menu')
    for key in ['rush','clutch','rookie','battle','lab']:
        p.click('#night-'+key)
        if key=='lab':
            p.select_option('#nightKind','5')
            check('change')
        else:bounds(p)
    p.click('#nightGo')
    p.wait_for_selector('#nightStat')
    check('view')
    p.wait_for_selector('#target')
    bounds(p)
    if w==390:
        p.set_viewport_size({'width':844,'height':390})
        p.wait_for_timeout(360)
        bounds(p)
        screen(p,'rotated')

if __name__=='__main__':
    import sys
    assets=candidate()
    with engine() as b:
        bad=[]
        for w,h in SIZES:
            if len(sys.argv)>4 and str(w) not in sys.argv[4:]:continue
            with client(b,assets,(w,h),flat=True) as p:
                try:game(p,w)
                except AssertionError as e:
                    print('failed',str(e)[:640]);bad.append((w,h))
                    screen(p,'layout-error')
                else:print('pass',w,h)
        assert not bad,bad
