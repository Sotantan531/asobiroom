"""Read the two cached wing tiles in WebGL 2. No game debug API or GPU readbacks in play."""
from local import HERE, website, chrome, new_page


def instrument(source):
    needle = 'return {resize,render,dispose,geometry,renderer,camera,event:events.event,restore:key.invalidate};'
    assert source.count(needle) == 1
    return source.replace(needle, """
      function prep(state){
        updateHunters(state);
        updateDoors(state,{});
        updateSites(state);
        updateMachines(state,0,{});
      }
      return {geometry,renderer,dispose,key,prep,u};
    """)


if __name__ == '__main__':
    with website({'engine/stage.js':instrument, 'game.js':HERE/'lightfield.js'}) as url, chrome() as browser:
        page, errors = new_page(browser,640,360,show=True)
        page.goto(url)
        page.wait_for_function('typeof window.checkLight === "function"')
        checks = page.evaluate('checkLight()')
        print(checks,flush=True)
        assert not errors,errors
        assert len(checks)==6
        for c in checks:
            assert c['changed'] == 0 and c['restore'] == 0, c
            assert c['complete'] and c['moved']>50 and c['samples']>50, c
            assert .01 < c['bright'] < .98 and c['sky']>0, c
        page.close()
