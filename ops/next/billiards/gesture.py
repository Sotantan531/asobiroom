"""Real pointer, touch emulation, intro, wide clip and retry in another orientation."""
from check import GAME,capture,client,engine,layout_ok,ready,candidate,start

def position(p,selector,x=.5,y=.5):
    el=p.locator(selector)
    el.scroll_into_view_if_needed()
    rect=el.bounding_box()
    return rect['x']+rect['width']*x,rect['y']+rect['height']*y

def run(b,a):
    with client(b,GAME,a,(1366,768),reduced=False,init="localStorage.setItem('asobiroom-theme','dark');") as p:
        ready(p)
        if p.locator('#studioSkip').is_visible():
            p.locator('#studioSkip').dispatch_event('click')
        assert p.is_hidden('#studioSkip')
        p.click('#studioOpen')
        p.wait_for_selector('#studioChapter')
        p.check('#poolLeft')
        p.click('#editMenu')
        p.wait_for_selector('#editorX')
        before=p.input_value('#editorX')
        # Portrait board: centre=(210,368), coordinate mapping 122 px / unit.
        x,y=position(p,'#designerBoard',(210-122*.522)/420,(368+122*.157)/736)
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x+26,y+21,steps=10);p.mouse.up()
        assert p.input_value('#editorX')!=before
        p.click('#studioUndo')
        assert p.input_value('#editorX')==before
        capture(p,'billiards-dark-editor')
        p.click('#studioClose')
        start(p,1)
        assert position(p,'#powerTrack')[0]<position(p,'#aimLeft')[0]
        before=p.inner_text('#aimAngle')
        x,y=position(p,'#gameCanvas')
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x+19,y,steps=6);p.mouse.up()
        assert p.inner_text('#aimAngle')!=before
        p.click('#studioDial')
        p.fill('#dialaim','78.12');p.fill('#dialpower','45')
        p.click('#dialSet')
        p.click('#studioBegin')
        p.wait_for_selector('#shotMovie')
        p.click('#shotMovie')
        locator=p.locator('[data-next-modal] video')
        locator.wait_for()
        p.wait_for_function("""()=>{
          const v=document.querySelector('[data-next-modal]')?.shadowRoot?.querySelector('video');
          return v?.videoWidth===720 && v?.videoHeight===1280 && v.readyState>=2;
        }""")
        frames=locator.evaluate("""async v=>{
          const c=document.createElement('canvas');
          c.width=96;c.height=140;
          const ctx=c.getContext('2d',{willReadFrequently:true});
          v.muted=true;
          const seen=new Set;
          await v.play();
          await new Promise(resolve=>{
            const deadline=performance.now()+8500;
            function sample(){
              ctx.drawImage(v,0,0,96,140);
              seen.add(c.toDataURL('image/png'));
              if(seen.size>=3||v.ended||performance.now()>=deadline)resolve();
              else setTimeout(sample,80);
            }
            sample();
          });
          v.pause();
          return seen.size;
        }""")
        assert frames>=3,frames
        capture(p,'billiards-portrait-movie')
        p.locator('[data-next-modal]').get_by_text('閉じる').click()
        p.click('#retryPool')
        p.set_viewport_size({'width':390,'height':844})
        p.wait_for_timeout(180)
        layout_ok(p,True)
        x,y=position(p,'#powerTrack',.5,.06)
        tx,ty=position(p,'#powerTrack',.5,.45)
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(tx,ty,steps=12);p.mouse.up()
        p.wait_for_selector('#shotMap')
        assert p.inner_text('#studioHeading')=='ショット成功'
        p.click('#leaveTable')
        p.click('#studioClose')
        p.reload(wait_until='domcontentloaded')
        ready(p)
        p.click('#studioOpen')
        p.wait_for_selector('#studioChapter')
        assert p.is_checked('#poolLeft')
        print('dark theme, drag, orientation, left hand persistence, wide 720x1280 clip OK',flush=True)

if __name__=='__main__':
    a=candidate()
    with engine() as b:run(b,a)
