"""宝石列車. Five real answers, then the game's own multi-camera replay."""
from studio import FPS


def replay(s):
    w,h=(1280,720) if s.job=='cover' else (768,432)
    p=s.setup(w,h)
    s.goto('?test=1')
    p.wait_for_function("document.getElementById('loading').hidden&&!!window.rail")
    p.click('#skyOptions')
    p.select_option('#quality','1')
    p.click('#skyClose')
    p.click('#skyDoor')
    p.click('#skyDaily')
    def step(ms,phase=None):
        row=p.evaluate('n=>rail.step(n)',ms)
        if phase:assert row['phase']==phase,row
        return row
    for n in range(5):
        p.click('#skyRoute'+str(n%2))
        step(1700,'ask')
        row=step(1400,'ask')
        direction='ArrowRight' if row['right']==1 else 'ArrowLeft'
        p.keyboard.press(direction)
        p.keyboard.press('Enter')
        step(2970,'got')
        step(2420,'finish' if n==4 else None)
        s.note('星図',station=n+1,answer=direction)
    step(3200)
    p.click('#skyWatch')
    p.locator('#skyAngle').wait_for()
    p.click('#skyFold')
    s.hide('#skyFold')
    rect=p.locator('#world').bounding_box()
    s.clip=tuple(round(rect[key]) for key in ['x','y','width','height'])
    assert s.clip==(0,0,w,h),s.clip
    assert p.evaluate('document.querySelector("#world").width>=innerWidth')
    return p


def select(s,n,camera):
    p=s.p
    p.evaluate("""([index,camera])=>{
      const selector=document.getElementById('skyScene'), angle=document.getElementById('skyAngle');
      selector.value=String(index);
      selector.dispatchEvent(new Event('change'));
      for(let i=0;i<4&&angle.textContent!==camera;i++) angle.click();
    }""",[n,camera])
    assert p.inner_text('#skyAngle')==camera
    marks=p.evaluate("Object.fromEntries(Array.from(document.getElementById('skyMarks').options,x=>[x.textContent,Number(x.value)]))")
    s.note('映像室',station=n+1,camera=camera,marks=marks)
    return marks


def seek(p,ms):
    p.evaluate("""ms=>{
      const control=document.getElementById('skyCursor');
      control.value=String(Math.round(ms));control.dispatchEvent(new Event('input'))
    }""",ms)


def cover(s):
    p=replay(s)
    for n,mode,targets in [
        (2,'追走',['決定','分岐','宝石']),
        (2,'正面',['決定','宝石']),
        (4,'追走',['宝箱']),
        (4,'正面',['宝箱']),
    ]:
        marks=select(s,n,mode)
        for label in targets:
            seek(p,marks[label])
            s.frame(f'第{n+1}駅　{mode}　{label}')


def clip(s):
    p=replay(s)
    marks=select(s,2,'追走')
    first=marks['決定']-380
    for i in range(116):
        seek(p,first+i*1000/FPS)
        s.frame()
    assert first+115*1000/FPS>=marks['宝石']
