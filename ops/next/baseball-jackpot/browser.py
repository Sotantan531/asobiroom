"""Full seeded tournament through the real DEV controls. All I/O is local."""
import sys,os,json,struct
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'life-jackpot'))
from qa import *
from measure import benchmark,resource,heap
slug='baseball-jackpot'
key='asobiroom.dev.baseball-jackpot.pennant.v1'
past='asobiroom.baseball-jackpot.career.v1'
shared='asobiroom:next:v1:'+slug

def load(p,key=key):
    return p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)
def state(p):
    return p.locator('#waveShell').get_attribute('data-screen')
def ready(p):
    expect(p.locator('#pennant')).to_be_visible(timeout=26000)
def field(p,engine='webgl'):
    expect(p.locator('#waveField')).to_have_attribute('data-ready','1',timeout=36000)
    expect(p.locator('#waveField')).to_have_attribute('data-engine',engine)
def guest(p,seed):
    url=p.evaluate("seed=>AsobiNext.challengeURL({seed,mode:'pennant',label:'青波カップ',score:6100,unit:'pt'})",seed)
    p.goto(url)
    p.reload()
    ready(p)
    expect(p.locator('#pennantLabel')).to_have_text('同じ大会に挑戦')

def tournament(suite,b,size,out,seed,engine):
    w=size[0]
    with suite.tab(b,'labs/'+slug,size) as p:
        tap=p.tap if min(size)<600 else p.click
        def shot(label):
            snapshot(p,Path(out)/(str(w)+'-'+label+'.png'))
            no_overflow(p)
        def choose(q):
            target='#waveCall'+str(q)
            tap(target)
            if state(p)=='live':tap('#waveSkip')
            assert state(p)=='receipt',state(p)
        def rejoin():
            before=load(p)
            p.reload();ready(p)
            expect(p.locator('#pennantLabel')).to_have_text('中断した大会を再開')
            tap('#pennant')
            field(p,engine)
            tap('#waveStart')
            assert before==load(p)
        p.on('pageerror',lambda e:print('JS',str(e)[:146],flush=True))
        ready(p);shot('start')
        tap('#start')
        expect(p.locator('#options button').first).to_be_visible()
        tap('#options button:first-child')
        original=load(p,past)
        assert original['backup']['phase']=='ready'
        guest(p,seed)
        shot('resume')
        tap('#pennant')
        field(p,engine);shot('welcome')
        tap('#waveAudio')
        expect(p.locator('#waveAudio')).to_have_text('消音中')
        tap('#waveAudio')
        tap('#waveGear')
        expect(p.locator('#waveSetup')).to_be_visible()
        p.select_option('#waveSettingquality','1')
        tap('#waveResume')
        p.wait_for_function('!AsobiRoom.clock.paused')
        tap('#waveRules');shot('rules');tap('#waveBack')
        tap('#waveStart')
        assert load(p)['active']['seed']==seed
        shot('camp')
        tap('#waveOrder');shot('order')
        tap('#waveOrder1');tap('#waveOrder3')
        tap('#waveBench11');tap('#waveReplace6')
        tap('#waveBack');tap('#waveTeam');shot('stats')
        tap('#waveBack')
        for game in range(3):
            assert state(p)=='camp'
            tap('#waveBracket')
            if game:shot('bracket-'+str(game))
            tap('#waveBack')
            for i in range(2):
                tap('#waveTrain')
                p.select_option('#wavePlayer',str([0,1,9,3,10,4][game*2+i]))
                if not game and i==0:shot('drill')
                tap('#waveDrill'+str((game+i)%3))
                assert state(p)=='growth'
                if not game:shot('grow'+str(i))
                tap('#waveNext')
            if game:
                tap('#waveOrder')
                tap('#waveBench'+str([0,9,10][game]));tap('#waveReplace0')
                tap('#waveBack')
            tap('#wavePlay')
            assert state(p)=='play'
            if not game:
                shot('pitch')
                choose(1)
                shot('receipt')
                tap('#waveReview')
                p.select_option('#waveLens','2')
                tap('#waveImpact')
                shot('impact')
                tap('#waveRewind');p.wait_for_timeout(150);tap('#waveRewind')
                tap('#waveBack')
                tap('#waveNext')
                rejoin()
                assert state(p)=='play'
            for it in range(24):
                current=state(p)
                if current=='receipt':tap('#waveNext')
                current=state(p)
                if current in ('conclusion','podium'):break
                assert current=='play',current
                if not game and it==1 and p.locator('#waveRelief').count():
                    tap('#waveRelief')
                    shot('relief')
                    tap('#waveArm9')
                    choose(2)
                elif it==0:
                    choose(game)
                else:
                    tap('#waveCoach')
                    tap('#waveConfirm')
            print('GAME',size,game+1,state(p),flush=True)
            assert state(p)==('conclusion' if game<2 else 'podium')
            shot('outcome'+str(game+1))
            if game<2:tap('#waveNext')
        snapshot(p,Path(out)/(str(w)+'-champion.png'))
        data=load(p)
        assert not data['active'] and data['played']==1
        rec=data['archive'][0]
        assert rec['game']['seed']==seed and rec['rank'] in range(1,9)
        assert load(p,past)==original
        assert load(p,shared)['n']==1 and load(p,shared)['best']['pennant']['score']==rec['points']
        assert data['medals']
        tap('#waveReview')
        p.select_option('#waveLens','1')
        p.locator('#waveSeek').press('End')
        shot('aerial')
        tap('#waveImpact');p.select_option('#waveLens','0')
        with p.expect_download() as download:tap('#wavePhoto')
        raw=Path(download.value.path()).read_bytes()
        assert struct.unpack('>II',raw[16:24])==(1200,1200)
        (Path(out)/('photo-'+str(w)+'.png')).write_bytes(raw)
        tap('#waveBack')
        tap('#waveGames');tap('#waveGame2');shot('final-ledger')
        tap('#waveBack');tap('#waveBack')
        tap('#waveShare')
        expect(p.locator('[aria-label="招待URL"]')).to_be_visible()
        tap('dialog .close')
        tap('#waveClose');p.reload();ready(p)
        tap('#pennant');field(p,engine)
        tap('#waveArchive');tap('#waveHistory0');tap('#waveReview')
        tap('#waveImpact');shot('review')
        assert load(p)==data and load(p,past)==original and load(p,shared)['n']==1
        tap('#waveClose')
        tap('#resume')
        assert load(p,past)==original
        print('PASS',size,engine,'3 games',rec['rank'],rec['points'],rec['hits'],rec['homers'],'lineup / camp / coach / replay / photo / preserved career',flush=True)

if __name__=='__main__':
    src,features,out=sys.argv[1:]
    suite=fixture(src,features,slug)
    gl=os.getenv('ENGINE','webgl')
    with suite.browser(gl=gl=='webgl') as b:
        for i in range(int(os.getenv('START','0')),int(os.getenv('END','2'))):
            tournament(suite,b,SIZES[i],out,int(os.getenv('SEED','38115')),gl)
