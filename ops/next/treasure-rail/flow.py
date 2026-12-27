"""Common real controls. The supplied time-step API is restricted to localhost."""
from harness import *
import re
key='asobiroom.dev.treasure-rail.express.v1'
display='asobiroom.dev.treasure-rail.display.v1'
oldText='{"best":8221,"clears":2,"recent":["sun","coin","snowman"],"quality":0,"future":"preserve"}'
def legacyFixture(p):
    p.add_init_script("""(()=>{if(!localStorage.getItem('%s'))localStorage.setItem('%s','%s');})()"""%(old,old,oldText))
def seq(p):
    return json.loads(get(p,key) or '{}')
def scene(p,name):
    expect(p.locator('#app')).to_have_attribute('data-scene',name,timeout=55000)
def page(p,name):
    scene(p,'station')
    expect(p.locator('#skyStation')).to_have_attribute('data-screen',name,timeout=55000)
    expect(p.locator('#skyStation')).to_be_visible()
def check(p):
    issue=p.evaluate("""()=>{
      if(document.documentElement.scrollWidth>innerWidth+1)return 'wide body';
      const dlg=document.querySelector('dialog[open]');
      const root=dlg||document.querySelector('#app');
      const r=root.getBoundingClientRect();
      if(r.left<-.9||r.right>innerWidth+.9||r.top<-.9||r.bottom>innerHeight+.9||root.scrollWidth>root.clientWidth+1)
        return ['root',r.toJSON(),root.scrollWidth,root.clientWidth];
      const active=[];
      for(const node of root.querySelectorAll('button,select,input,a,h2,#question,#hint,#hud,.railHeading,#skyConsole,.stReply,.stLine')){
        const b=node.getBoundingClientRect();
        if(!b.width||!b.height)continue
        if(b.x<-.8||b.right>innerWidth+.8||!dlg&&(b.top<-.8||b.bottom>innerHeight+.8)||
          !node.matches('input,select')&&(node.scrollWidth>node.clientWidth+3||node.scrollHeight>node.clientHeight+3)){
          return [node.id||node.className,node.textContent.slice(0,70),b.toJSON(),node.scrollWidth,node.clientWidth,node.scrollHeight,node.clientHeight];
        }
        if(!node.matches('button,a,select,input,#hud,#hint'))continue;
        for(const [id,other] of active){
          if(Math.min(b.right,other.right)-Math.max(b.x,other.x)>2&&Math.min(b.bottom,other.bottom)-Math.max(b.y,other.y)>2)
            return ['overlap',node.id||node.textContent.slice(0,20),id,b.toJSON(),other.toJSON()];
        }
        active.push([node.id||node.textContent.slice(0,20),b])
      }
      return null
    }""")
    assert not issue,issue
def capture(p,name):
    check(p)
    snap(p,name)
def desk(p):
    click(p,'#skyDoor');page(p,'home')
def depart(p,track,clock=False):
    page(p,'branch')
    if clock:click(p,'#skySand')
    click(p,'#skyRoute'+str(track))
    scene(p,'launch')
    raw=step(p,1700,'ask')
    assert raw['until']==(12000 if track==0 else 8000)+3000*clock,raw
    return raw
def answer(p,good=True,elapsed=2100,keyboard=False):
    st=step(p,elapsed,'ask')
    target=(1 if good else -1)*st['right']
    if keyboard:
        p.keyboard.press('ArrowRight' if target==1 else 'ArrowLeft')
        p.keyboard.press('Enter')
    else:
        choice='#right' if target==1 else '#left'
        click(p,choice);click(p,choice)
    scene(p,'rush')
    return st
def arrive(p,correct=True,index=0,timeout=False):
    if timeout:
        st=step(p,400,'fail')
        step(p,1800)
    else:
        step(p,2970,'got' if correct else 'fail')
        st=step(p,2420)
        if correct and index==4:
            assert st['phase']=='finish',st
            step(p,3200)
def solve(p,turns=13):
    for i in range(turns):
        if p.get_attribute('#skyStation','data-screen')!='yard':break
        click(p,'#skyClue')
        hint=p.locator('.stPieces .hint')
        expect(hint).to_have_count(1)
        click(p,'#'+hint.get_attribute('id'))
    assert p.get_attribute('#skyStation','data-screen')!='yard'
def earned(p,n=1):
    p.wait_for_function("([k,n])=>JSON.parse(localStorage.getItem(k))?.n===n",arg=[diary,n])
