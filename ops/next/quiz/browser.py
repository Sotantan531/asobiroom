"""Exercise only the guarded quiz candidates. Local room backend is optional."""
import sys
import re
from qa import run,matrix

choices='choice-ten'
pit='dobon-quiz'
def page(t,game,w,h,fragment='',**kw):
    path='/dev/refresh/'+game+'/'+('play.html' if game==choices else '')
    return t.launch(path+fragment,w=w,h=h,**kw)

def ctl(p,key):return p.locator('[data-quiz] #'+key)
def button(p,name):return p.get_by_role('button',name=name,exact=True)
def matches(p,state):
    p.locator('[data-quiz] #frame[data-screen="'+state+'"]').wait_for(state='visible')
def click(el,touch=False):
    if touch:el.tap()
    else:el.click()
def check(t,p,name,snap=True):
    if snap:t.snap(p,name)
    dimensions=p.evaluate("""()=>{
      const root=document.querySelector('[data-quiz]').shadowRoot;
      const visible=e=>e.offsetWidth&&e.offsetHeight;
      const coords=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};
      const pane=root.querySelector('main'), buttons=[...root.querySelectorAll('button')].filter(visible);
      return [pane.scrollHeight-pane.clientHeight,buttons.filter(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left<-1).map(e=>e.textContent),coords(root.querySelector('#stage')),coords(buttons.at(-1))];
    }""")
    assert not dimensions[1],(name,dimensions)
    print(name,dimensions)

def screens(t,full=False,webgl=False):
    for game in (choices,pit):
        for w,h in (matrix if full else [(390,844),(1366,768),(320,568),(568,320)]):
            p=page(t,game,w,h,reduce=not webgl)
            touch=max(w,h)<=1024
            tag=f'{game}-{w}x{h}-'
            sample=(w,h) in [(1366,768),(390,844),(320,568),(568,320)]
            p.locator('#studioDoor').wait_for(state='visible')
            if sample:t.snap(p,tag+'classic')
            click(p.locator('#studioDoor'),touch)
            matches(p,'select')
            if webgl:
                ctl(p,'stage').locator('canvas').nth(1).wait_for(state='visible')
                p.wait_for_timeout(550)
            check(t,p,tag+('scene' if webgl else 'menu'),sample)
            click(ctl(p,'options').locator('button.primary'),touch)
            matches(p,'play')
            check(t,p,tag+('playgl' if webgl else 'game'),sample)
            assert ctl(p,'answers').locator('button').count()==(2 if game==choices else 11)
            if touch:click(ctl(p,'answers').locator('button').first,True)
            else:p.keyboard.press('1')
            if sample:t.snap(p,tag+('actiongl' if webgl else 'action'))
            click(ctl(p,'return'),touch)
            click(ctl(p,'end'),touch)
            matches(p,'select')
            click(ctl(p,'return'),touch)
            p.locator('#studioDoor').wait_for(state='visible')
            assert not p.evaluate("document.getElementById('studioDoor').closest('[inert]')")
            p.context.close()
            if webgl and w==1366:break

if __name__=='__main__':
    webgl='gl' in sys.argv
    with run(arena=True,webgl=webgl) as t:
        screens(t,'matrix' in sys.argv,webgl)
