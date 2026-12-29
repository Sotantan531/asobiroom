"""Isolate shared DEV rewards + opt-in, using the loopback fixture only.

campaign.py checks a complete run against the real local backend.
Here we observe the packets with fake responses to exercise repeated play,
revoked consent and invalid names, without submitting fabricated runs.
"""
import argparse
from local import GAME, chrome
from session import test_page

CLIENT = (GAME / 'interface/portal.js').read_text().replace('export function portal', 'function portal') + """
const control=new AbortController(),ui=portal(control.signal);
const box=document.querySelector('#includeDevName');
window.setName=(name)=>devArcade.edit({name});
window.optIn=(b)=>{if(box.checked!==b)box.click();return box.checked;};
window.probe=async outcome=>{
  const s={tick:0,seed:11,level:'normal',outcome,records:new Set(),visited:new Set(),found:0};
  ui.begin(s);
  ui.begin(s);
  ui.finish(s);
  ui.finish(s);
  await ui.ranks('normal','all');
  const {games,xp}=devArcade.summary(),table=ui.achievements.list();
  return [games['sector-11'],xp,ui.achievements.gained(),table.length,table.filter(q=>q.earned).length];
};
window.fallback=()=>{
  control.abort();
  const signal=new CustomEvent('asobi:cathedral-xp',{detail:{key:'sector-11:c1',xp:100},cancelable:true});
  return window.dispatchEvent(signal);
};
"""


def run(port):
    with chrome() as browser:
        p, errors, url = test_page(browser, port, 812, 375, touch=True)
        p.set_default_timeout(15000)
        packets = []

        def respond(route):
            if route.request.method == 'POST':
                packets.append(route.request.post_data_json)
            route.fulfill(status=200, json={'ok': True})

        p.route(url+'api/**', respond)
        p.route(url+'game.js', lambda route: route.fulfill(content_type='text/javascript', body=CLIENT))
        p.goto(url)
        assert p.evaluate("()=>typeof devArcade?.edit==='function'"), 'Use S11_TEST_DEV_PROGRESS in private.mjs'
        opt = '() => document.querySelector("#includeDevName").checked'
        assert p.evaluate(opt) is False
        p.evaluate("setName('聖堂の旅人')")
        assert p.evaluate("probe('caught')") == [dict(start=1, clear=0),10,10,7,1]
        assert 'name' not in packets[-1]
        assert p.evaluate("probe('escape')") == [dict(start=2,clear=1),40,30,7,2]
        assert packets[-1]['name'] == ''
        assert not p.locator('body > div[role="status"]:not([id])').count()
        assert p.evaluate('optIn(true)')
        p.reload()
        assert p.evaluate(opt)
        assert p.evaluate("probe('escape')") == [dict(start=3,clear=2),40,0,7,2]
        assert packets[-1]['name'] == '聖堂の旅人'
        for bad in ['ゲスト', '隠れた記号\u202e', '<名前>']:
            p.evaluate('setName', bad)
            p.evaluate("probe('escape')")
            assert packets[-1]['name'] == ''
        # The fifth escape should also give the repeat escape achievement.
        assert p.evaluate("devArcade.summary().xp") == 140
        assert len(packets) == 12
        assert p.evaluate('optIn(false)') is False
        p.wait_for_function("()=>document.querySelector('#devPrivacy').textContent.includes('匿名にしました')")
        assert packets[-1] == {'action': 'hide'}
        p.reload()
        assert not p.evaluate(opt)
        assert p.evaluate("probe('abandon')") == [dict(start=7,clear=5),140,0,7,3]
        assert 'name' not in packets[-1]
        assert p.evaluate("fallback()") is True
        assert not errors,errors
        print('PASS DEV: duplicate guards, awards, persistence, opt-in, invalid names, revocation, cleanup',flush=True)
        p.context.close()


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--port',type=int,default=8794)
    run(cli.parse_args().port)
