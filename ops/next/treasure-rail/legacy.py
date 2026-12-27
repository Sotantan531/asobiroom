"""Run the existing UI checks. Only replace its eval-based wait for the local CSP."""
from harness import *

sys.path.insert(0,str(folder.parent))
from lab_browser import fixture
source=bundle or sys.argv[3]
with fixture(source,sys.argv[4],custom=files) as (origin,visits):
    sys.argv=['test-treasure-rail.py',origin+path,str(out/'legacy')]
    script=src/'ops/test-treasure-rail.py'
    code=script.read_text()
    wait="pg.wait_for_function('!!window.rail')"
    assert code.count(wait)==1
    sequence="""pg.locator('#loading').wait_for(state='hidden',timeout=55000)
    assert pg.evaluate('!!window.rail')"""
    scope={'__name__':'__main__','__file__':str(script)}
    detail="""()=>[...document.querySelectorAll('button,#card,#menu p,#hint,#hud')].map(b=>{
      if(b.closest('dialog'))return null
      const r=b.getBoundingClientRect()
      return !r.width||r.top>=-1&&r.bottom<=innerHeight+1&&r.x>=-1&&r.right<=innerWidth+1&&b.scrollWidth<=b.offsetWidth+1
            ?null:[b.id,r.toJSON(),b.scrollWidth,b.offsetWidth]
    }).filter(Boolean)"""
    code=code.replace('pg.evaluate(\'()=>[innerWidth,innerHeight]\')','pg.evaluate(detail)')
    exec(compile(code.replace(wait,sequence),str(script),'exec'),{**scope,'detail':detail})
    assert visits and all(found for p,found in visits),[p for p,found in visits if not found]
    print('PASS',len(visits),'served, no 404')
