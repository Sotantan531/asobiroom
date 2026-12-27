"""Regression for the two DEV entry points that share a throwing engine."""
import sys
from qa import run

with run(webgl='gl' in sys.argv[4:]) as t:
    for w,h in [(1366,768),(390,844)]:
        p=t.launch('/dev/refresh/labs/trick-shot-room/',w=w,h=h)
        p.on('console',lambda m:print(m.text[:280]) if m.type=='warning' and 'HANGER' in m.text else None)
        pick=lambda s: (p.locator(s).tap if w<500 else p.locator(s).click)()
        pick('.levelcard[data-level="1"]')
        pick('#trial')
        p.locator('#hud').wait_for()
        t.snap(p,'trial-'+str(w))
        pick('#fineMode')
        pick('#cast')
        # At 0 degrees / 140 the first hanger lands and opens the film automatically.
        p.locator('#study').wait_for()
        t.snap(p,'study-'+str(w))
        pick('#dialIn')
        p.locator('#hud').wait_for()
        assert p.locator('#finePanel').is_visible()
        assert float(p.locator('#force').input_value())==140
        p.locator('#angle').fill('47')
        pick('#cast')
        p.wait_for_function('document.getElementById("throws").textContent!=="0" && document.getElementById("ballCount").textContent==="0 / 5"',timeout=28000)
        pick('#inspect')
        p.locator('#study').wait_for()
        pick('#dialIn')
        assert float(p.locator('#angle').input_value())==47
        assert not p.evaluate('window.AsobiNext?.book()?.history?.length')
        p.goto(t.origin+'/dev/refresh/hanger-toss/')
        p.locator('.levelcard[data-level="1"]').wait_for()
        assert p.locator('#washDesk').count()==1
        p.context.close()
        print('practice > cast > inspect > restore > main',w,'PASS')
