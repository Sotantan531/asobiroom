"""One local Grand Prix through its own embedded game routes."""
from studio import step_ms


def tournament(s):
    portrait=s.job=='cover'
    p=s.setup(1312 if portrait else 960,626 if portrait else 540,clock=True,seed=2793)
    s.goto()
    run=p.clock.run_for
    p.set_default_timeout(9500)
    run(120)
    action=lambda selector:p.locator(selector).click(force=True)
    def coast(ms):
        # Rehearse off-camera in 50 ms increments. Visible actions are
        # recorded at 24 fps through the same clock used by the competition.
        for _ in range(ms//50):p.clock.fast_forward(50)
        if ms%50:p.clock.fast_forward(ms%50)

    def start():
        for _ in range(180):
            if p.locator('#start:enabled').count():break
            run(40)
        assert p.locator('#start').is_enabled()
        action('#start')
        run(60)
        for _ in range(90):
            if len(p.frames)>1:
                game=p.frames[-1]
                if game.url.startswith('http://127.0.0.1:') and game.locator('#ammo,#board,#arena').count():
                    run(80)
                    return game
            run(20)
            p.wait_for_timeout(20)
        raise AssertionError('The next competition did not load')

    p.select_option('#length','3',force=True)
    p.select_option('#selection','manual',force=True)
    course=['darts','crystal-pop','gunman']
    if portrait:course.reverse()
    for i,game in enumerate(course):
        p.locator('#picks select').nth(i).select_option(game,force=True)
    action('#create')
    run(300)
    s.note('３種目のグランプリを開始')
    if portrait:
        screenshot(s,start())
        return
    for seat in [1,2]:
        frame=start()
        s.note('ダーツ',seat=seat,game=frame.url.split('?')[0])
        if seat==1:p.keyboard.press('ArrowRight')
        for i,dt in enumerate([160,352,366] if seat==1 else [559,470,298]):
            assert frame.inner_text('#ammo')=='残り'+str(3-i)+'投'
            p.keyboard.down('Space')
            coast(dt)
            p.keyboard.up('Space')
            coast(620)
            if i<2:s.note('着弾',label=frame.evaluate('impacts.at(-1)?.h.label'))
        coast(4800)
        if p.locator('#interrupt').is_visible():
            assert p.inner_text('#interrupt')=='結果へ'
            action('#interrupt')
        if seat==1:
            action('[data-replay=best]')
            for _ in range(100):
                if p.locator('.gp-replay').get_attribute('data-phase')=='flight':break
                run(10)
                p.wait_for_timeout(12)
            assert p.locator('.gp-replay').get_attribute('data-phase')=='flight'
            s.note('ベストの１投')
            s.collect(41,p.clock.fast_forward)
            action('.gp-replay header button')
    action('#content .primary')
    for seat in [2,1]:
        frame=start()
        s.note('クリスタル・ポップ',seat=seat,game=frame.url.split('?')[0])
        run(430)
        for i in range(5):
            for _ in range(100):
                if frame.evaluate('!game.busy'):break
                run(100)
            moves=frame.evaluate('game.possible()')
            rect=frame.locator('#board').bounding_box()
            for cell in moves:
                x=rect['x']+rect['width']*(cell%7+.5)/7
                y=rect['y']+rect['height']*(cell//7+.5)/7
                p.mouse.click(x,y)
            if seat==1 and i in [0,3]:
                s.note('結晶を入れ替え',moves=moves)
                s.collect(17)
            coast(960)
        coast(3600)
    action('#content .primary')
    for seat in [1,2]:
        f=start()
        s.note('早撃ちガンマン',seat=seat,game=f.url.split('?')[0])
        for _ in range(260):
            if f.locator('#arena').get_attribute('data-phase')=='go':break
            coast(40)
        assert f.locator('#arena').get_attribute('data-phase')=='go'
        if seat==1:
            s.note('合図')
            s.collect(8)
        else:
            run(425)
        p.keyboard.press('Space')
        if seat==1:
            # End on the shot, before the competition returns to the lobby.
            for _ in range(19):
                run(step_ms(len(s.frames)))
                if f.is_detached() or not f.locator('#arena').is_visible():break
                s.frame()
        coast(2800)
    assert p.locator('.podium').count()
    s.note('最終成績',podium=p.locator('.podium').text_content())
    s.collect(23)


def screenshot(s,f):
    p=s.p
    run=p.clock.run_for
    for _ in range(260):
        if f.locator('#arena').get_attribute('data-phase')=='go':break
        run(40)
    assert f.locator('#arena').get_attribute('data-phase')=='go'
    f.add_style_tag(content='#arena>:not(#world){visibility:hidden!important}')
    world=f.locator('#world').bounding_box()
    width,height=912,513
    assert world['width']>=width and world['height']>=height,world
    s.clip=(round(world['x']+(world['width']-width)/2),round(world['y']+(world['height']-height)/2),width,height)
    run(210)
    s.note('第１種目　実際の対決画面',world=world,crop=s.clip)
    s.frame('対決')
    p.keyboard.press('Space')
    for dt in [31,31,64,85,106,124]:
        run(dt)
        s.frame('早撃ち')


def cover(s):
    if not s.src.manifest.get('prix'):
        # Original five-event game before the illustrated stadium arrived.
        tournament(s)
        return
    p=s.setup(1280,720,seed=2793)
    s.goto()
    p.wait_for_selector('.gold-cup')
    p.wait_for_selector('.gp-tile img',state='attached')
    # Recompose only the game's own trophy and actual competition tiles as
    # 16:9 box art. Crop the labels out; never use a tile in a motion preview.
    s.css("""
      body>*:not(main),main>*:not(.banner){display:none!important}
      main .banner{
        position:fixed!important;inset:0!important;margin:0!important;padding:0!important;
        border-radius:0!important;justify-content:center!important;
      }
      .banner>div:not(.gp-art){display:none!important}
      .banner::after{
        inset:-40px!important;width:auto!important;height:auto!important;
        transform:skew(-13deg)!important;opacity:.68;z-index:-3!important;
      }
      .banner::before{left:34%!important;right:auto!important;z-index:-1!important;
        inset-block:-100px!important;transform:skew(-14deg)!important}
      .banner .gold-cup{
        position:relative;display:block!important;margin:0!important;z-index:2;
        width:552px!important;max-width:none!important;filter:drop-shadow(0 20px 0 #05152773)
      }
      .banner .gp-art{
        display:block;position:absolute;width:574px;height:236px;margin:0;overflow:hidden;
        background:#102b45;border-radius:0;z-index:-2;pointer-events:none;
      }
      .banner .gp-art img{
        display:block;position:absolute;max-width:none!important;
        margin:0;padding:0;border:0;border-radius:0;
      }
      .banner .gp-art.left{left:0;clip-path:polygon(0 0,100% 0,89.7% 100%,0 100%)}
      .banner .gp-art.right{right:0;clip-path:polygon(10.3% 0,100% 0,100% 100%,0 100%)}
      .banner .gp-art:nth-last-child(6){left:-44px}
      .banner .gp-art:nth-last-child(5){left:-104px}
      .banner .gp-art:nth-last-child(4){left:-164px}
      .banner .gp-art:nth-last-child(3){right:-164px}
      .banner .gp-art:nth-last-child(2){right:-104px}
      .banner .gp-art:nth-last-child(1){right:-44px}
    """)
    tiles=p.evaluate("""async()=>{
      const art=[
        ['kyudo',990,-405,-119],['billiards',730,-78,-167],['gunman',845,143,-169],
        ['crystal-pop',681,-5,-3],['bowling',721,-29,-123],['darts',701,-69,-8]
      ];
      const shots=[...document.querySelectorAll('.gp-tile img')];
      await Promise.all(art.map(async([name,w,x,y],i)=>{
        const tile=shots.find(e=>e.src.endsWith('/'+name+'-tile.webp'));
        if(!tile)throw Error('Missing game tile: '+name);
        const visible=document.createElement('div');
        visible.className='gp-art '+(i<3?'left':'right');
        visible.style.top=(i%3*242)+'px';
        document.querySelector('.banner').append(visible);
        const c=new Image();
        c.src=tile.src;
        c.style.cssText='width:'+w+'px;height:'+w*9/16+'px;left:'+x+'px;top:'+y+'px';
        visible.append(c);
        await c.decode();
        if(c.naturalWidth<600)throw Error('Thumbnail loaded in place of large cover');
      }));
      return art;
    }""")
    s.note('８種目版のカップと競技カード',tiles=tiles)
    s.frame('スタジアム')
    s.css("""
      main .banner .gp-art{display:none}
      .banner::before{left:18%!important}
      .banner::after{left:17%!important}
      .banner .gold-cup{width:688px!important}
    """)
    s.frame('大会のカップ')


def clip(s):
    tournament(s)
