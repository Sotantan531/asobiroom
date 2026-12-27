"""Recover a journey, repair a bridge and finish via the public game controls."""
from flow import *
def mission(p,prefix):
    legacyFixture(p);visit(p)
    capture(p,prefix+'menu')
    assert get(p,key) is None and get(p,diary) is None
    desk(p)
    capture(p,prefix+'hall')
    click(p,'#skyGuide');page(p,'guide');click(p,'#skyGot');page(p,'home')
    click(p,'#skyTrip');page(p,'branch')
    capture(p,prefix+'board')
    start=depart(p,0,True)
    step(p,1730)
    click(p,'#right' if start['right']==-1 else '#left')
    capture(p,prefix+'ask')
    click(p,'#pause')
    assert step(p,19311)['paused']
    click(p,'#skyClose')
    assert not step(p)['paused']
    answer(p,keyboard=True)
    step(p,535,'rush')
    step(p,1000,'fork')
    capture(p,prefix+'fork')
    step(p,1650,'got')
    step(p,2485,'station')
    page(p,'branch')
    db=seq(p)
    assert db['active']['legs'][0]['sand']
    assert len(db['active']['legs'][0]['take']['turns'])==2
    capture(p,prefix+'next')
    depart(p,1)
    answer(p,False)
    arrive(p,False)
    page(p,'yard')
    capture(p,prefix+'repair')
    click(p,'#skyClue');assert p.locator('.hint').count()==1
    # Rotate a harmless part first, including boards with a one-turn
    # alternate route. A corner with no usable exit cannot finish a bridge.
    decoy=p.evaluate("""()=>{
      for(const i of [0,3,12,15]){
        const tile=document.getElementById('skyPart'+i)
        const value=Number(tile.dataset.part)
        const next=(value<<1|value>>3)&15
        if(i<4?next&1:next&4)return tile.id
      }
      return 'skyPart5'
    }""")
    click(p,'#'+decoy)
    click(p,'#skyUndo');assert p.locator('#skyUndo').is_disabled()
    if int(p.inner_text('#skyTurns').split()[1])>4:
        click(p,'#skyClue')
        click(p,'#'+p.locator('.hint').get_attribute('id'))
    before=get(p,key)
    p.reload();scene(p,'home')
    desk(p);click(p,'#skyResume');page(p,'yard')
    assert get(p,key)==before
    solve(p)
    page(p,'branch')
    capture(p,prefix+'rescued')
    print('PASS first, exact answer, pause, miss, puzzle undo, reload and rescue',flush=True)
    st=depart(p,1)
    p.reload();scene(p,'home')
    desk(p);click(p,'#skyResume');page(p,'branch')
    click(p,'#skyRestart')
    st2=step(p,1850,'ask')
    assert st2['question']==st['question'] and st['right']==st2['right'] and st2['until']==8000
    answer(p,keyboard=True);arrive(p,True,index=2)
    for i in (3,4):
        depart(p,0 if i==3 else 1)
        step(p,2217)
        capture(p,prefix+'zone'+str(i+1))
        answer(p,True,650)
        step(p,3100,'got')
        if i==4:
            step(p,2425,'finish')
            step(p,1350,'finish')
            capture(p,prefix+'chest')
            step(p,2000,'station')
        else:step(p,2350,'station')
    page(p,'result')
    earned(p)
    book=seq(p)
    assert len(book['runs'])==1 and len(book['runs'][0]['legs'])==5
    assert not book['active'] and len(list(filter(bool,book['friends'])))==4
    assert book['wins']==[1,0,0] and book['badges']['work']
    assert get(p,old)==oldText
    capture(p,prefix+'score')
    print('PASS 5 stations completed, 4 genuine answers, rescue, total',p.inner_text('#skyScore'),flush=True)
    unaltered=get(p,key)
    click(p,'#skyWatch');scene(p,'film')
    capture(p,prefix+'movie')
    click(p,'#skyFold');expect(p.locator('#skyConsole')).to_be_hidden()
    p.keyboard.press('Escape');expect(p.locator('#skyConsole')).to_be_visible()
    click(p,'#skyMinus')
    click(p,'#skyPlus')
    click(p,'#skyAngle')
    p.select_option('#skyScene','1')
    p.select_option('#skyMarks',label='崩落')
    click(p,'#skyAngle')
    capture(p,prefix+'miss')
    p.select_option('#skyScene','0')
    p.select_option('#skyMarks',label='分岐')
    click(p,'#skySpeed')
    expect(p.locator('#skySpeed')).to_have_text('×0.5')
    click(p,'#skyRoll')
    expect(p.locator('#skyRoll')).to_have_text('停止')
    p.wait_for_timeout(240)
    click(p,'#skyRoll')
    click(p,'#skyReturn');page(p,'result')
    assert get(p,key)==unaltered
    click(p,'#skyRepair1');page(p,'yard');solve(p);page(p,'repaired')
    click(p,'#skyRepairBack');page(p,'result')
    assert get(p,key)==unaltered
    click(p,'#skyStudy1')
    for i in range(2):
        q=step(p,1800,'ask')
        assert q['practice'] and q['stage']==1 and q['until']==15000
        answer(p);arrive(p,True)
        page(p,'review')
        if not i:click(p,'#skyPracticeAgain')
    assert any(r['mastered'] and not r['due'] for r in seq(p)['study'].values())
    capture(p,prefix+'review')
    click(p,'#skyPracticeReturn');page(p,'result')
    click(p,'#skyShare')
    box=p.locator('[data-next-modal]')
    invitation=box.locator('input').input_value()
    assert invitation.startswith(origin+path+'#ch=')
    box.locator('button.close').click()
    click(p,'#skyStationHome')
    click(p,'#skyJourneys');page(p,'records');capture(p,prefix+'log')
    click(p,'#skyRecord0');page(p,'result');click(p,'#skyBack');page(p,'records')
    click(p,'#skyBack');page(p,'home')
    click(p,'#skySet');page(p,'friends')
    capture(p,prefix+'buddies')
    click(p,'#skyCompanion0');page(p,'preview')
    for i in range(5):
        if i:click(p,'#skyNextBuddy')
        step(p,550,'station')
        capture(p,prefix+'buddy'+str(i))
    click(p,'#skyEquip')
    assert seq(p)['escort']==4
    click(p,'#skyBack');page(p,'friends')
    click(p,'#skyBack');page(p,'home')
    click(p,'#skyBack');scene(p,'home')
    visit(p,fragment='#'+invitation.split('#')[1])
    assert seq(p)['escort']==4
    desk(p);capture(p,prefix+'invite')
    click(p,'#skyAccept');page(p,'branch')
    assert p.locator('#skyRoute1').count()==0
    st=depart(p,0)
    assert st['question']==start['question'] and st['right']==start['right']
    step(p,1230,'ask');capture(p,prefix+'escort')
    assert get(p,old)==oldText and json.loads(get(p,diary))['n']==1
    print('PASS archive, replay, puzzle practice, study, passengers, invited route, old scores preserved',prefix,flush=True)
if __name__=='__main__':
    gl='gl' in sys.argv
    size=sizes[0] if 'pc' in sys.argv else sizes[1]
    prefix='game-'+str(size[0])+('-gl-' if gl else '-ink-')
    with browser(gl=gl) as b,tab(b,size,go=False) as p:mission(p,prefix)
