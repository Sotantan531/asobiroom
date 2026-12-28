"""Real legacy quiz and navigation bar, controlled notification payload."""
from awards.browser import local, tap
def notice(t):
    path='/dev/refresh/next/five-bomber/index.html#classic'
    for w,h in [(844,390),(390,844),(320,568),(1366,768),(568,320)]:
        p=t.launch(path,w=w,h=h)
        p.locator('#start-btn').wait_for()
        p.wait_for_function("document.querySelector('asobi-controls')?.shadowRoot?.querySelector('nav')?.offsetHeight>0")
        p.locator('#difficulty').select_option('easy')
        tap(p,p.locator('#start-btn'))
        p.locator('#answer-input:enabled').wait_for()
        # A notice during play is intentionally injected. No fabricated
        # achievement or profile is inserted and no game points are granted.
        p.evaluate("asobiProgress.notify(['実績解除　はじめの一歩 ほか3件','ミッション達成　今日の初プレイ'])")
        toast=p.locator('[data-lounge-notice]')
        toast.wait_for()
        p.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        def clear():
            metrics=toast.evaluate("""e=>{
              const r=e.getBoundingClientRect();
              const bar=document.querySelector('asobi-controls').shadowRoot.querySelector('nav');
              const intersect=Array.from(bar.querySelectorAll('a,button')).filter(b=>{
                const q=b.getBoundingClientRect();
                return q.width>0&&q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top;
              }).map(b=>[b.tagName,b.className,b.textContent.slice(0,10),b.getBoundingClientRect().toJSON()]);
              if(intersect.length) return [intersect,r.toJSON()]
              return [0,r.left>=0,r.right<=innerWidth,r.top>=0,r.bottom<=innerHeight,
                getComputedStyle(e).pointerEvents==='none'];
            }""")
            assert metrics==[0,True,True,True,True,True],(w,h,metrics)
        clear()
        t.snap(p,'notice-'+str(w))
        p.set_viewport_size({'width':h,'height':w})
        # Wait for the new responsive menu to be exposed to the same
        # animation frame as the active quiz and its notice.
        p.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        clear()
        toast.wait_for(state='detached')
        assert not p.locator('asobi-controls .title').evaluate("e=>e.style.visibility")
        p.locator('#answer-input:enabled').wait_for()
        p.locator('#answer-input').fill('asobiroom')
        t.safe()
        print('PASS active quiz, controls, rotation, duration and input',w,h)
        p.context.close()

if __name__=='__main__':
    with local() as t:notice(t)
