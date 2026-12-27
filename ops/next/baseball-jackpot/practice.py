"""Try actual manual-practice timing with three different pitches, no awards."""
from browser import *

def drill(suite,b,out):
    with suite.tab(b,'labs/'+slug,SIZES[1]) as p:
        ready(p);p.tap('#pennant');field(p)
        p.tap('#waveLesson')
        assert state(p)=='practice'
        got=0
        for i,n in enumerate(['直球','スライダー','フォーク']):
            p.tap('#wavePitch'+str(i))
            expect(p.locator('#waveLead')).to_contain_text(n)
            p.tap('#waveCall'+str((i+1)%3))
            expect(p.locator('#waveSwing')).to_be_visible()
            p.wait_for_function("parseFloat(getComputedStyle(document.querySelector('#waveTiming')).getPropertyValue('--bat'))>=39")
            p.keyboard.press('Space')
            expect(p.locator('#waveShell')).to_have_attribute('data-screen','receipt')
            expect(p.locator('#waveIntro')).to_contain_text(n)
            label=p.locator('#waveTitle').inner_text()
            if label!='三振':got+=1
            print('manual',label,p.locator('#waveIntro').inner_text(),flush=True)
            snapshot(p,Path(out)/('lesson-'+str(i)+'.png'))
            p.tap('#waveBack')
        assert got>=1
        p.tap('#waveBack')
        assert state(p)=='welcome' and not load(p) and not load(p,past) and not load(p,shared)
        p.tap('#waveArchive')
        expect(p.locator('#waveContent h3').first).to_contain_text('0 / 8')
        print('PASS three training pitches / no score, tournament, medal, or career',flush=True)

if __name__=='__main__':
    src,features,out=sys.argv[1:]
    suite=fixture(src,features,slug)
    with suite.browser() as b:drill(suite,b,out)
