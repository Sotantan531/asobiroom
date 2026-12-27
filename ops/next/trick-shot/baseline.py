"""Smoke test for the isolated legacy training desk, real throws included."""
from harness import *
def run(gl):
    with suite.browser(gl=gl) as b:
        for size in [SIZES[0] if gl else SIZES[2],SIZES[1]]:
            with suite.tab(b,path,size) as p:
                p.on('console',lambda m: print('console',m.type,m.text[:188],flush=True) if m.type in ['error','warning'] else None)
                p.on('pageerror',lambda e: print('page error',e,flush=True))
                stage(p)
                prefix=('base-' if base else 'trial-')+str(size[0])+'-'+str(gl)+'-'
                print('Menu ready',size,'GPU',p.locator('#view').is_visible(),flush=True)
                preview(p,prefix+'menu')
                p.locator('#levelCards button').first.click();stage(p,'detail')
                preview(p,prefix+'detail')
                p.click('#trial');stage(p,'play')
                p.click('#fineMode')
                p.fill('#force','134.4');p.click('#angle')
                preview(p,prefix+'dials')
                p.click('#cast')
                stage(p,'study')
                preview(p,prefix+'film')
                p.click('#runFilm')
                expect(p.locator('#runFilm')).to_have_text('停止')
                p.click('#freeze')
                p.click('#dialIn');stage(p,'play')
                assert p.locator('#force').input_value()=='134.4'
                if base:
                    p.click('#cast');stage(p,'study');p.click('#leaveFilm')
                else:
                    p.keyboard.press('Escape');p.click('#quit')
                stage(p)
                print('PASS practice, throw, return and recover controls',size,flush=True)
if __name__=='__main__':run('gl' in sys.argv)
