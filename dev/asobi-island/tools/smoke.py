"""Chromium integration. Run against the localhost DEV preview, never production."""
import os,asyncio,sys,pathlib,json
from playwright.async_api import async_playwright

root=os.getenv('ORIGIN','http://127.0.0.1:5129/')
out=pathlib.Path(os.getenv("SHOTS","test-results/play"))
w,h=int(os.getenv("W","960")),int(os.getenv("H","540"))
full=os.getenv('FULL')
quality=int(os.getenv('Q','1'))
out.mkdir(exist_ok=True,parents=True)
args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-background-timer-throttling']
async def setup(browser,errors,still=True):
    page=await browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
    def log(msg):
        errors.append(str(msg))
        print("!!",errors[-1][:400],flush=True)
    page.on('console',lambda m: log(m.text) if m.type=='error' else None)
    page.on('pageerror',lambda e:log(e.stack or str(e)))
    page.on('response',lambda r:log([r.status,r.url]) if r.status>=400 else None)
    page.set_default_timeout(300000)
    await page.add_init_script("localStorage.setItem('asobiroom.island.dev.v1.settings',JSON.stringify({quality:"+str(quality)+",environment:50}))")
    await page.goto(root+'?lab'+('&still' if still else ''))
    await page.wait_for_function("window.island||document.querySelector('#boot.fatal')")
    assert not await page.locator('#boot.fatal').count(), errors
    await page.wait_for_function('island.ready && !island.loading && AsobiRoom.open!=null')
    return page

async def idle(page):
    await page.wait_for_function('island && island.ready && !island.loading')
async def cmd(page,key):
    loc=page.locator('[data-cmd="'+key+'"]').first
    await loc.wait_for(state='visible',timeout=25000)
    await loc.click(timeout=25000)
    await idle(page)
async def advance(page,sec):
    await page.evaluate('sec=>{island.time+=sec;island.advance(sec)}',sec)
    await idle(page)
async def frame(page,label,paint=True):
    await idle(page)
    result=await page.evaluate("""paint=>{
      if(paint)island.render(0);
      const s=island.session;
      const x=document.querySelector('#game');
      const dom=[...x.querySelectorAll('button:not(.pin):not([hidden])')].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width&&r.height&&(r.right>innerWidth+2||r.bottom>innerHeight+2||r.top<-2||r.left<-2);
      }).map(el=>el.dataset.cmd||el.innerText);
      return [island.page,s?.s.stage.type,island.panel,s?.ticks,island.host.stats().triangles,dom];
    }""",paint)
    print(label,result,flush=True)
    if label!='-':
        await page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        await page.screenshot(path=out/(label+'.jpg'),quality=95,animations='disabled')

async def launch():
  errors=[]
  async with async_playwright() as p:
    browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=args)
    page=await setup(browser,errors)
    await frame(page,'title')
    assert await page.evaluate('''()=>{
      const header=document.querySelector("asobi-controls").shadowRoot.querySelector("nav");
      const game=document.querySelector("#sea").getBoundingClientRect();
      return Math.abs(header.getBoundingClientRect().bottom-game.top)<=1&&game.bottom===innerHeight;
    }''')
    for tab in ['help','audio','more','home']:
        await page.locator('asobi-controls [data-panel='+tab+']').first.click()
        assert await page.evaluate("island.shared && AsobiRoom.clock.paused")
        await page.keyboard.press("Escape")
        assert await page.evaluate("!island.shared && !AsobiRoom.clock.paused")
    for k in ['menu','settings','close','adventure','count:1','select:0','team','level:1','begin']:
        await cmd(page,k)
        if k in ['menu','settings','count:1','level:1','begin','adventure','team','select:0']:await frame(page,k.split(':')[0],k not in ['settings','adventure','team','level'])
    await advance(page,.67)
    await cmd(page,'next')
    await advance(page,2.72)
    await frame(page,'draw')
    await cmd(page,'next')
    await advance(page,1.6)
    await frame(page,'brief')
    await cmd(page,'practice')
    await advance(page,4.31)
    await frame(page,'practice')
    await cmd(page,'endPractice')
    await cmd(page,'next')
    await advance(page,4.72)
    await frame(page,'play')
    await page.locator('asobi-controls [data-panel=pause]').first.click()
    assert await page.evaluate('island.shared && AsobiRoom.clock.paused')
    assert await page.locator('asobi-controls h2').inner_text()=='ポーズ中'
    await frame(page,'pause',False)
    await page.locator('asobi-controls [data-click=island-suspend]').click()
    await idle(page)
    await cmd(page,'restore')
    await frame(page,'restored')
    assert await page.evaluate('island.shared && AsobiRoom.clock.paused && island.session.ticks===283')
    await page.keyboard.press('p')
    assert await page.evaluate('!island.shared && !AsobiRoom.clock.paused')
    await advance(page,118)
    await advance(page,1.21)
    await frame(page,'podium')
    await cmd(page,'next')
    await frame(page,'first')
    await page.keyboard.press('p')
    await page.locator('asobi-controls [data-click=island-map]').click()
    assert await page.evaluate("island.panel==='map' && AsobiRoom.clock.paused")
    await frame(page,'map')
    await cmd(page,'close')
    if full:
        for i in range(24):
           st,human=await page.evaluate('[island.session.s.stage.type,island.session.s.players[island.session.s.active].human]')
           if st=='turn' and human:break
           await advance(page,15)
        await frame(page,'human')
        await cmd(page,'bag')
        await frame(page,'bag',False)
        await cmd(page,'close')
        await cmd(page,'roll')
        await advance(page,1.48)
        await frame(page,'roll')
        await advance(page,4.6)
        await advance(page,.58)
        await frame(page,'travel')
    print('Errors',len(errors),flush=True)
    await browser.close()
    assert not errors,errors
if __name__=='__main__':asyncio.run(launch())
