"""ASOBI ISLAND 島の郵便局。実際に配達機を操縦して光の輪を通る。"""
from nights import area


def clip(s):
    p=s.setup(800,492,seed=3775)
    p.add_init_script("""localStorage.setItem('asobiroom.island.dev.v1.settings',
        JSON.stringify({quality:2,environment:0}))""")
    s.goto('?lab&still')
    p.wait_for_function("window.island?.ready&&island.boot.hidden")
    def command(name):
        p.locator('[data-cmd="'+name+'"]:visible').first.click()
    command('menu')
    command('postal')
    p.wait_for_function("island.page==='postal'&&island.postal?.page==='desk'")
    command('delivery:route')
    command('delivery:start')
    p.wait_for_function('!!island.postal.run')
    s.hide('#ui,#controls,#popup,#lab,#alerts')
    area(s,'#sea')
    held=set()
    def steer():
        nonlocal held
        x,y,tick,hits=p.evaluate("""()=>{
          const s=island.postal.run,g=s.route.gates[s.gate];
          if(!g||s.done)throw Error('No more gates');
          const phase=g.phase+1.67*(s.tick/60+Math.min(4,(g.at-s.at)/s.speed));
          const x=g.x+g.sway*Math.sin(phase),y=g.y+g.sway*.76*Math.cos(phase);
          const drive=v=>Math.abs(v)<.23?0:Math.sign(v);
          return [drive((x-s.x)*1.15-s.vx*.17),drive((y-s.y)*1.31-s.vy*.17),s.tick,s.hits]
        }""")
        keys=set()
        if x:keys.add('ArrowLeft' if x<0 else 'ArrowRight')
        if y:keys.add('ArrowDown' if y<0 else 'ArrowUp')
        for button in held-keys:p.keyboard.up(button)
        for button in keys-held:p.keyboard.down(button)
        held=keys
        return tick,hits
    def move(n,draw=False):
        p.evaluate("""([n,paint])=>{
          for(let i=0;i<n;i++){island.time+=1/60;island.advance(1/60)}
          if(paint)island.render(n/60)
        }""",[n,draw])
    for _ in range(250):
        tick,hits=steer()
        if hits>=2:break
        move(6)
    assert hits>=2
    s.note('島便の3番目の輪を目指す',tick=tick,hits=hits)
    previous=hits
    for i in range(106):
        tick,hits=steer()
        if hits!=previous:
            s.note('光の輪を通過',tick=tick,hits=hits)
            previous=hits
        move(round((i+1)*2.5)-round(i*2.5),True)
        s.frame()
    for button in held:p.keyboard.up(button)
    assert hits>=3 and p.evaluate("island.postal.page!=='result'")
