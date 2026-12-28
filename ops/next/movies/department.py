"""銀嶺百貨店の売場。消灯、追跡、懐中電灯での足止めを実キーボードで進める。"""


def begin(s):
    w,h=(1152,648) if s.job=='cover' else (704,396)
    game='sector-03/game.js'
    source="""window.advanceScene=(ms=0)=>{
  timeline.cancelAnimationFrame(raf)
  frame((last??0)+ms)
  timeline.cancelAnimationFrame(raf)
  return {phase:s.phase,off:s.count,time:s.time,d:s.nearest,player:s.player,
    doll:s.enemies[0],evaded:s.evaded,hit:s.hits,stun:s.enemies[0]?.stun,torch:s.light}
};
function boot(){"""
    s.src.patch(game,'function boot(){',source)
    p=s.setup(w,h+(56 if w>1000 else 42),seed=1930)
    p.add_init_script("""localStorage.setItem('asobi.sector-03.v1',
      JSON.stringify({level:'normal',quality:'high',brightness:1.15,route:false,captions:false}))""")
    s.goto()
    p.wait_for_function("!document.querySelector('#start').disabled")
    p.click('#start')
    def advance(ms=0):
        return p.evaluate('ms=>window.advanceScene(ms)',ms)
    assert advance()['phase']=='play'
    s.hide('#hud')
    rect=p.locator('#world').bounding_box()
    s.clip=tuple(round(rect[key]) for key in ['x','y','width','height'])
    assert s.clip[2:]==(w,h),s.clip
    p.keyboard.down('w')
    for _ in range(5):row=advance(300)
    p.keyboard.up('w')
    assert 10.0<row['player']['z']<10.5,row
    s.note('売場正面へ前進',ms=1500,atPlayer=row['player'])
    return p,advance


def clip(s):
    p,advance=begin(s)
    p.keyboard.press('e')
    p.keyboard.down('ArrowLeft')
    row=advance(257)
    p.keyboard.up('ArrowLeft')
    assert row['off']==1,row
    for _ in range(4):advance(400)
    s.note('１番売場の照明を落とした後、左へ振り返る')
    def inputs(i):
        if i==33:p.keyboard.down('s')
        if i==53:p.keyboard.up('s')
        if i==75:p.keyboard.press('f')
    s.collect(103,advance,inputs)
    row=advance()
    assert row['evaded']==1 and not row['hit'] and row['stun']>0,row
    s.note('懐中電灯で足止め',atPlayer=row['player'],evaded=row['evaded'])


def cover(s):
    p,advance=begin(s)
    p.keyboard.down('w')
    for _ in range(4):row=advance(297)
    p.keyboard.up('w')
    p.keyboard.down('ArrowLeft')
    for _ in range(3):row=advance(214)
    p.keyboard.up('ArrowLeft')
    s.note('服飾売場の通路に入る',position=row['player'])
    s.clip=(s.clip[0]+222,s.clip[1]+107,816,459)
    p.keyboard.down('w')
    for index in range(8):
        row=advance(84)
        assert row['phase']=='play' and not row['hit']
        if index>=2:s.frame('赤い服のマネキン '+str(index))
    p.keyboard.up('w')
    p.keyboard.press('f')
    p.keyboard.down('s')
    for index in range(6):
        row=advance(84)
        s.frame('懐中電灯の照明 '+str(index))
    p.keyboard.up('s')
