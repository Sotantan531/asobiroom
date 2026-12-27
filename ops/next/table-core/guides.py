"""python -B ops/next/table-core/guides.py REFRESH FEATURES OUT"""
import importlib.util
import os
from pathlib import Path
import sys
from isolated import Suite,ORIGIN,REFRESH,snapshot,expect

root=Path(__file__).resolve().parents[1]

def code(name):
    spec=importlib.util.spec_from_file_location(name,root/name/'browser.py')
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

def guides(suite,b,size,out,name,token):
    with suite.tab(b,name,size,start=False) as p:
        phone=min(size)<600
        tap=p.tap if phone else p.click
        p.goto(ORIGIN+REFRESH+name+'/#study-'+token)
        expect(p.locator('#guideBack')).to_be_visible()
        expect(p.locator('#loading')).to_be_hidden()
        module=code(name)
        module.layout(p)
        dest='/dev/platform/features/guides/'+name+'/index.html#quick-practice'
        expect(p.locator('#guideBack')).to_have_attribute('href',dest)
        prefix=name+'-'+str(size[0])+'-'
        snapshot(p,out/(prefix+'practice.png'))
        if name=='reversi':
            expect(p.locator('#dailyGoal')).to_contain_text('角')
            choose=lambda i:(p.touchscreen.tap if phone else p.mouse.click)(*module.position(p,i))
            choose(49)
            expect(p.locator('#studyComment')).to_contain_text('A8')
            choose(54)
            expect(p.locator('#studyComment')).to_contain_text('H8')
            choose(1)
            expect(p.locator('#studyComment')).to_contain_text('正解')
        else:
            expect(p.locator('#salonComment')).to_contain_text('角の利き')
            tap("#salonHand [data-type=G]")
            module.point(p,11,phone)
            expect(p.locator('#salonComment')).to_contain_text('正解')
        snapshot(p,out/(prefix+'success.png'))
        module.layout(p)
        assert p.evaluate("""()=>!Object.keys(localStorage).some(k=>k.includes('.study.v1')||k.startsWith('asobiroom:next:'))""")
        if size[0]==320:
            tap('#salonExit' if name=='shogi' else '#studyClose')
            expect(p.locator('#start')).to_be_visible()
            assert '#' not in p.url
            tap('#shogiTsume' if name=='shogi' else '#dailyOpen')
            expect(p.locator('#guideBack')).to_be_hidden()
        else:
            tap('#guideBack')
            expect(p).to_have_url(ORIGIN+dest)
        print('PASS guide / solve / no records / return',name,size,flush=True)

if __name__=='__main__':
    suite=Suite(sys.argv[1],sys.argv[2],['reversi','shogi'])
    with suite.browser() as b:
        for size in [(390,844),(320,568),(568,320),(1366,768)]:
            for name,token in [('reversi','corner'),('shogi','mate')]:guides(suite,b,size,Path(sys.argv[3]),name,token)
