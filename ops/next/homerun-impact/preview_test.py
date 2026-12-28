"""Test the four-file preview delta against the portal's own player and room client."""
from pathlib import Path
import json
import sys
from check import engine,ready,screen,package
from match_test import contact_game,network
from room_test import room

if __name__=='__main__':
    files,features=package('homerun-impact',True)
    report=json.loads(Path(sys.argv[1]).with_name('report.json').read_text())
    data=(files,features)
    with engine() as browser:
        for test in sys.argv[4:] or ['links','contact','restore']:
            if test=='links':
                with room(browser,data) as hub:
                    p=hub.page((390,844),hub.home+'?from=library')
                    p.on('pageerror',lambda err:print(str(err)))
                    p.wait_for_url(hub.base+report['page']+'?from=library')
                    ready(p)
                    assert p.locator('meta[name="asobi-baseball-build"]').get_attribute('content')==report['gameRevision']
                    assert p.locator('meta[name=robots]').get_attribute('content').startswith('noindex')
                    screen(p,'preview')
                    p.tap('#diamondOpen')
                    p.wait_for_selector('#dmOnline')
                    p.tap('#dmBack')
                    p.wait_for_selector('#start:enabled')
                    p.tap('#start')
                    p.wait_for_selector('#target')
                    print('Authenticated shell fixture, catalog link, build and contest OK')
            elif test=='contact':
                contact_game(browser,data)
            elif test=='restore':
                network(browser,data)
            else:raise KeyError(test)
