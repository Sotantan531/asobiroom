"""Real horror-game routes. Only clock stepping and read-only state probes.
No altered enemies, scripted camera flight, direct actor writes, or unlocked saves.
"""
from studio import FPS


def area(s,selector):
    box=s.p.locator(selector).bounding_box()
    unit=int(min(box['width']/16,box['height']/9))
    assert unit>=30,box
    w,h=unit*16,unit*9
    x=round(box['x']+(box['width']-w)/2)
    y=round(box['y']+(box['height']-h)/2)
    s.clip=(x,y,w,h)
    s.note('ゲーム描画範囲',selector=selector,crop=s.clip)


def pump(s):
    key='next/sector-01/pump.js'
    gate='      raf=0;\n      if(!active||signal.aborted) return;'
    s.src.patch(key,gate,'      raf=0; return;')
    anchor='    input=bindInput'
    s.src.patch(key,anchor,"""    window.advancePump=(n,paint)=>{
      for(let i=0;i<n&&active;i++)sim.step(input.read());
      if(paint){view.draw(g,g.time*1000);refresh()}
      return {time:g.time,tick:g.tick,player:g.player,enemy:g.enemy.mode,chases:g.chases,outcome:g.outcome};
    };
"""+anchor)
    p=s.setup(736,470)
    s.goto()
    p.click('#to-plant')
    p.select_option('#pump-room [name=operation]','time')
    p.locator('#pump-room details').evaluate('d=>d.open=true')
    p.select_option('#pump-room [name=quality]','high')
    p.click('#pump-room [data-start]')
    p.wait_for_function("!!window.advancePump && !document.querySelector('#pump-room .overlay')")
    s.hide('#pump-room .view > :not(.hall):not(.glass):not(.shutter)')
    area(s,'.hall')
    def advance(n,paint=False):
        return p.evaluate('([n,paint])=>window.advancePump(n,paint)',[n,paint])
    p.keyboard.down('Shift')
    p.keyboard.down('w')
    advance(53)
    p.keyboard.press('e')
    row=advance(67)
    assert row['tick']==120 and 19<row['player']['z']<22,row
    s.note('地下揚水棟　タイムアタックで防水扉を開く')
    elapsed=120
    for i in range(108):
        until=120+round((i+1)*60/FPS)
        while elapsed<until:
            if elapsed==138:
                p.keyboard.up('w')
                p.keyboard.down('a')
            if elapsed==179:
                p.keyboard.up('a')
                p.keyboard.up('Shift')
                p.keyboard.press('q')
            step=min(n for n in (until,138,179) if n>elapsed)
            row=advance(step-elapsed,step==until)
            elapsed=step
        assert row['tick']==elapsed and not row['outcome'],row
        s.frame()
    assert row['chases'] and row['enemy']=='pursue',row
    s.note('硬貨を投げて監視員が迫る',**row)


def manor(s):
    key='sector-02/game.js'
    anchor='  clock = timeline(game, () => pause());'
    s.src.patch(key,anchor,"""  clock = {advance(){},start(){}};
  window.advanceHall=(ticks,show)=>{
    if(raf)playClock.cancelAnimationFrame(raf);
    raf=0;
    for(let k=0;k<ticks;k++)game.update(1/300);
    if(show){
      paintNeeded=true;frame(startedAt+s.time*1000);
      if(raf)playClock.cancelAnimationFrame(raf);
      raf=0;
    }
    const e=s.enemies[0];
    return {t:s.time,phase:s.phase,stage:e.stage,side:e.side,remaining:e.remaining,
      photo:s.duty.photos,repels:s.duty.repels,look:s.look};
  };""")
    p=s.setup(736,470,seed=401)
    s.goto()
    p.wait_for_function("!document.querySelector('#start').disabled")
    p.click('#duty-select')
    p.click('#night-begin')
    s.hide('#hud>:not(#duty-screen):not(#lockPanel)')
    area(s,'#world')
    def advance(ticks,paint=False):
        return p.evaluate('([ticks,paint])=>advanceHall(ticks,paint)',[ticks,paint])
    for _ in range(250):
        row=advance(12)
        if row['stage']==2 and row['remaining']<=1.28:break
    assert row['stage']==2,row
    key='a' if row['side']==-1 else 'd'
    s.note('連夜観測　階上の影',**row)
    for i in range(96):
        if i in [7,77]:p.keyboard.press(key)
        if i==18:p.keyboard.press('c')
        if i==56:p.keyboard.press('f')
        row=advance(round((i+1)*300/FPS)-round(i*300/FPS),True)
        assert row['phase']=='play',row
        s.frame()
    assert row['photo']==1 and row['repels']==1,row
    s.note('記録と撃退',**row)


def blackout(s):
    key='labs/sector-04/blackout.js'
    s.src.patch('next/sector-04/operations.js','saved?.seed||seed()','saved?.seed||404')
    s.src.patch(key,'  advance,\n  prefs,','  ()=>{},\n  prefs,')
    s.src.patch(key,'  if (active()) schedule();','  // next draw requested by the sampling clock')
    s.src.patch(key,'function tick(stamp) {',"""window.corridor=(ms,draw)=>{
  if(frame)clock.cancelAnimationFrame(frame);frame=0;
  while(ms>180){advance(last+180);ms-=180}
  if(draw){stage.invalidate();tick(last+ms)}
  else if(ms>0)advance(last+ms);
  return {mode,time:game.time,cut:game.cycle.cut,seed:game.shift.seed,level,
    player:game.player,dark:game.power.dark,near:game.danger,
    cast:game.enemies.map(e=>[e.role,e.x,e.z,e.mood])};
};
function tick(stamp) {""")
    p=s.setup(736,470)
    # The existing low-motion preference gently dims the lights at the
    # warning, avoiding a rapid flash during repeated previews.
    p.add_init_script("""localStorage.setItem('sector04-blackout',
        JSON.stringify({soft:true,quality:'high'}))""")
    s.goto()
    p.click('#reverse')
    p.click('#start-shift')
    p.wait_for_function("!document.getElementById('shift-console').open")
    s.hide('#hud,#operations')
    area(s,'#world')
    def advance(ms,draw=False):
        return p.evaluate('([t,d])=>corridor(t,d)',[ms,draw])
    row=advance(0)
    assert row['seed']==404 and row['level']=='normal',row
    before=round(row['cut']*1000)-2830
    advance(before)
    s.note('逆送試験　最初の消灯前に廊下へ',seed=404,walkAt=before)
    def inputs(i):
        if i==0:p.keyboard.down('a')
        if i==28:
            p.keyboard.up('a')
            p.keyboard.down('w')
        if i==86:p.keyboard.up('w')
    s.collect(92,lambda n:advance(n,True),inputs)
    row=advance(0)
    assert row['mode']=='play' and row['dark'] and row['near']<3,row
    s.note('３体の追跡',**row)


def chapel(s):
    from pathlib import Path
    key='sector-11/index.html'
    anchor='window.sector11Ready=true;'
    travel=Path(__file__).with_name('chapel-inputs.js').read_text()
    s.src.patch(key,anchor,travel+'\n'+anchor)
    p=s.setup(736,414,seed=11077)
    p.add_init_script("""{
       const real=requestAnimationFrame;
       window.requestAnimationFrame=f=>f.name==='frame'?0:real(f);
       HTMLCanvasElement.prototype.requestPointerLock=()=>{};
    }""")
    s.goto()
    p.wait_for_function('!!window.sector11Ready')
    p.evaluate("xiFilm.order(108)")
    assert p.evaluate("sector11Diagnostics().engine==='Three.js'")
    p.set_default_timeout(9000)
    def submit(data):
        def press(selector):
            p.locator(selector).click(force=True)
        press('.xi-mark button[data-choice="%s"]'%data['mark'])
        press('#xi-check-mark')
        press('.xi-tools button[data-choice="%s"]'%data['tool'])
        for _ in range(abs(data['dial']-4)):
            press('button[aria-label="周波数を%sげる"]'%('上' if data['dial']>4 else '下'))
        assert p.inner_text('.xi-energy b')=='信号 100%'
        press('.xi-count button[data-choice="%s"]'%data['amount'])
        press('#xi-measure')
        press('#xi-commit')
    s.hide('#hud > :not(canvas),#damage')
    area(s,'#world')
    row=p.evaluate('xiFilm.march()')
    s.note('残響を調べる',**row)
    assert row['state']=='inspect',row
    submit(row['site'])
    row=p.evaluate('xiFilm.march(230)')
    s.note('鐘楼へ',**row)
    assert row['state']=='play' and row['probe']==1,row
    for i in range(88):
        if i==25:p.keyboard.press('q')
        if i==45:
            p.keyboard.down('w')
            p.keyboard.down('ArrowRight')
        if i==49:p.keyboard.up('ArrowRight')
        if i<45:row=p.evaluate('xiFilm.march(1,0,1/24)')
        else:row=p.evaluate('xiFilm.walk(5)')
        if i%8==0:s.note('石像との距離',**row)
        if s.job=='cover' and (i%8 or row['state']!='play'):continue
        assert row['state']=='play',row
        p.evaluate('xiFilm.paint(0)')
        s.frame()
    p.keyboard.up('w')


def cover(s):
    # Route stills for local framing only. Never installed as gallery covers.
    assert s.name=='sector-11'
    chapel(s)


def clip(s):
    {'sector-01':pump,'sector-02':manor,'sector-04':blackout,'sector-11':chapel}[s.name](s)
