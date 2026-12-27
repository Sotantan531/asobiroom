"""Additional Chromium operation tests with a real generated clip."""
from check import GAME,client,engine,candidate,ready,capture,begin,throw,bounds

def verify(browser,assets,flat):
    with client(browser,GAME,assets,(390,844),flat=flat,reduced=False) as p:
        ready(p)
        p.evaluate("document.documentElement.dataset.theme='dark'")
        p.tap('#washOpen')
        p.tap('#wash-make')
        p.locator('#wash-side').focus()
        p.keyboard.press('End')
        p.locator('#wash-span').focus()
        p.keyboard.press('End')
        assert p.is_disabled('#washTry') and p.is_disabled('#washSave')
        p.click('#washPreset')
        ac=p.locator('.washWork canvas')
        ac.scroll_into_view_if_needed()
        box=ac.bounding_box()
        X=box['x']+box['width']/2
        Y=box['y']+box['height']*.44
        p.mouse.move(X,Y)
        p.mouse.down()
        p.mouse.move(X+14,Y-12,steps=4)
        p.mouse.up()
        assert int(p.input_value('#wash-side'))>0
        capture(p,'hanger-toss-dark-'+str(int(flat)))
        p.tap('#wash-travel')
        begin(p,0)
        throw(p)
        p.wait_for_selector('#washReplay')
        p.tap('#washReplay')
        p.wait_for_selector('#washFilm')
        p.tap('#washFilm')
        p.wait_for_selector('[data-next-modal] video')
        p.wait_for_function("""()=>document.querySelector('[data-next-modal]').shadowRoot.querySelector('video')?.videoHeight===1280""")
        capture(p,'hanger-toss-clip-'+str(int(flat)))
        count=p.evaluate("""async ()=>{
          const video=document.querySelector('[data-next-modal]').shadowRoot.querySelector('video');
          const canvas=document.createElement('canvas');
          const ctx=canvas.getContext('2d');
          canvas.width=64;canvas.height=96;
          const shots=new Set();
          const sample=()=>{
            ctx.drawImage(video,0,0,64,96);
            shots.add(canvas.toDataURL());
            if(!video.ended)requestAnimationFrame(sample);
          };
          const end=new Promise(resolve=>video.addEventListener('ended',resolve,{once:true}));
          await video.play();sample();
          await Promise.race([end,new Promise(resolve=>setTimeout(resolve,5400))]);
          return shots.size;
        }""")
        assert count>3,count
        print('vertical video samples',count,flat)
        p.locator('[data-next-modal]').get_by_role('button',name='閉じる',exact=True).click()
        p.tap('#washList')
        begin(p,14)
        p.tap('#fineMode')
        p.set_viewport_size({'width':844,'height':390})
        p.wait_for_timeout(450)
        p.tap('#washMoving')
        p.wait_for_timeout(500)
        bounds(p,True)
        capture(p,'hanger-toss-wind-'+str(int(flat)))
        p.tap('#washMoving')
        print('dark, bounds guard, drag, responsive wind',flat)

if __name__=='__main__':
    with engine() as browser:
        assets=candidate()
        verify(browser,assets,True)
        verify(browser,assets,False)
