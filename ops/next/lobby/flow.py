"""One room, four active players and a fifth observer. No synthetic game state."""
import sys
from browser import run,tap,by,game,play_reversi,draw,selected,snap,validate,matrix,expect,KEY

def identity(p):
    return p.evaluate('probe.members.at(-1)')

def pick(p,kind,key):
    tap(p,'#gsPick')
    tap(p,'[data-category="'+kind+'"]')
    tap(p,'[data-offer="'+key+'"]')

def meeting(t):
    a=t.create('series',4)
    b=t.join(390,844)
    c=t.join(1024,768)
    d=t.join(375,667)
    w=t.join(430,932,True)
    players=[a,b,c,d]
    crowd=players+[w]
    before=[identity(p) for p in crowd]
    assert len({rec['party'] for rec in before})==1
    assert len({rec['self'] for rec in before})==5
    # A real spectator takes an offered seat and switches back. Their
    # identity stays attached to the same connection.
    for guest in (d,d):
        me=identity(guest)['self']
        prior=next(e['watch'] for e in identity(guest)['slots'] if e['slot']==me)
        tap(guest,'.member .seat-actions [data-swap=P4]' if prior else '.member .seat-actions [data-swap]')
        expect(by(w,'交代する')).to_be_visible()
        tap(w,by(w,'交代する'))
        guest.wait_for_function("""p=>{
          const m=probe.members.at(-1);return m.slots.find(q=>q.slot===m.self).watch!==p;
        }""",arg=prior)
        assert identity(guest)['self']==me
    w.wait_for_function("probe.members.at(-1).slots.find(q=>q.slot===probe.members.at(-1).self).watch")
    pick(b,'table','reversi')
    tap(b,'#gsConfirm')
    tap(a,'.gs-votes button')
    tap(a,'#gsConfirm')
    a.wait_for_function("probe.mode==='reversi'")
    for p in [w,c,d]:expect(p.locator('#netReady')).to_have_count(0)
    t.start(a,[a,b])
    for p in crowd:game(p)
    for p in [w,c,d]:
        expect(game(p).locator('#matchText')).to_contain_text('観戦中')
        assert not game(p).evaluate('window.asobiPlayer?.get?.().games?.reversi')
    snap(w,'stand')
    tap(c,'#gsMenu')
    tap(c,'.gs-body .signals >> xpath=.. >> summary')
    tap(c,'.gs-body .signals button:first-child')
    expect(a.locator('.gs-toast')).to_contain_text('よろしく')
    tap(c,'.gs-head button')
    play_reversi(a)
    tap(a,'#gsMenu')
    tap(a,a.locator('.gs-members>div').nth(2).get_by_role('button'))
    c.wait_for_function('probe.host')
    tap(a,'.gs-head button')
    assert identity(a)['host']==before[2]['self']
    draw(a,b)
    for p in crowd:
        assert len(validate(p,int(p in [a,b]))['receipts'])==int(p in [a,b])
    tap(c,'#gsMenu')
    tap(c,'.gp-switch[open] .gs-totals summary')
    expect(c.locator('.gp-switch[open] .gs-totals li strong')).to_have_text(['88 pt','88 pt'])
    snap(c,'bench-transfer')
    tap(c,'#gsAgain')
    for p in [a,b,w]:expect(p.locator('#netReady')).to_have_count(0)
    t.start(c,[c,d])
    for p in crowd:game(p)
    play_reversi(c)
    expect(game(w).locator('#matchText')).to_contain_text('観戦中')
    d.reload()
    game(d)
    d.wait_for_function('probe.table?.index===1')
    assert identity(d)['self']==before[3]['self']
    draw(c,d)
    for p in crowd:validate(p,int(p!=w))
    print('PASS invitations, role exchange, suggestion, stamps, host transfer, rotation and live spectator')
    tap(c,'#gsNext')
    selected(c,'single','otoshidama-gacha')
    for p in crowd:expect(p.locator('.gp-air')).to_have_count(0)
    t.start(c,players,False)
    for i,p in enumerate(players):
        tap(p,'#netStart')
        expect(p.locator('#netStart')).to_have_count(0)
        if not i:
            # Reduced motion leaves auto play disabled until explicitly opted in.
            tap(w,by(w,'自動再生 オフ'))
            w.locator('.broadcast').scroll_into_view_if_needed()
            expect(w.locator('.cast-camera')).to_have_attribute('data-event','otoshidama-gacha')
            snap(w,'single-watch',True)
    c.wait_for_function("""probe.results.some(q=>q.kind==='single')||!!document.querySelector('#netNext')""")
    if c.locator('#netNext').count():
        tap(c,'#netNext')
        for i in range(4):
            c.wait_for_function("probe.round===1")
            for wait in range(90):
                active=next((p for p in players if p.locator('#netStart:enabled').count()),None)
                if active or c.evaluate("probe.results.some(q=>q.kind==='single')"):break
                c.wait_for_timeout(150)
            if not active:break
            tap(active,'#netStart')
            f=active.frames[-1]
            expect(f.locator('#arena')).to_have_attribute('data-phase','go')
            active.wait_for_timeout(184+100*i)
            active.keyboard.press('Space')
            expect(active.locator('#netStart')).to_have_count(0)
    for p in players:
        p.wait_for_function("probe.results.some(q=>q.kind==='single')")
        details=validate(p,2)
        assert not details['gp'],details
        assert details['receipts'][-1]['complete']
    assert validate(w,0)['receipts']==[]
    tap(c,'.gs-card .gs-totals summary')
    expect(c.locator('.gs-totals li')).to_have_count(4)
    snap(c,'single-finish',True)
    tap(b,'.gs-options [data-hall=history]')
    expect(b.locator('.gs-history')).to_have_count(2)
    snap(b,'history')
    tap(b,'.gs-head button')
    pick(c,'series','series')
    c.locator('.gp-switch .gs-body>label.tick input').check()
    tap(c,'#gsConfirm')
    c.wait_for_function("probe.mode==='series'")
    expect(c.locator('.net-title')).to_contain_text('チーム戦')
    t.start(c,players,False)
    expect(a.locator('#netStart')).to_be_visible()
    snap(a,'team-start',True)
    for i in range(4):
        tap(players[i],'#netPass')
        expect(players[i].locator('#netPass')).to_have_count(0)
    expect(c.locator('#netNext')).to_be_visible()
    tap(c,'#netNext')
    for i in range(4):tap(players[(i+1)%4],'#netPass')
    c.wait_for_function("probe.gp.length||!!document.querySelector('#netNext')")
    if c.locator('#netNext').count():
        tap(c,'#netNext')
        for i in range(4):tap(players[(i+2)%4],'#netPass')
    for i,p in enumerate(crowd):
        p.wait_for_function('probe.gp.length===1')
        row=validate(p,0 if p==w else 3)
        assert row['member']['self']==before[i]['self']
        assert row['member']['party']==before[i]['party']
        assert row['gp'][0]['spectator']==(p==w)
        if p!=w:
            last=row['receipts'][-1]
            assert last['kind']=='series' and not last['complete']
            assert [r['team'] for r in last['players']]==[1,2,1,2]
    print('PASS single race, team series, incomplete pass flags and receipt privacy')
    assert len(t.streams)==6
    t.end(c)
    for p in crowd:
        p.wait_for_function('probe.members.at(-1)===null')
    print('PASS whole room end')

if __name__=='__main__':
    with run(sys.argv[1:]) as t:meeting(t)
