"""四季の射会の的中、港湾教習所の追走。標準の入力と判定を使用する。"""
import json
from pathlib import Path
import subprocess
from nights import area
from holiday import ready


def archery(s):
    key='kyudo-range/game.js'
    # event.timeStamp belongs to the host clock. The offline input must share
    # the page's stepped practice clock, including the exact instant of release.
    s.src.patch(key,'syncTime(playClock.stamp?.(e.timeStamp) ?? e.timeStamp);',
                   'syncTime(playClock.performance.now());')
    at='function restartClock(now = playClock.performance.now()) {'
    s.src.patch(key,at,"""window.__takeArrow=(n=0)=>{
        const from=state,part=stroke?.part;
        for(let i=0;i<n && from===state && part===stroke?.part;i++){
          runUpdate(1/120);
          if(state!==transition)transitionTo(state);
        }
        if(n)restartClock();
        const result=records.at(-1);
        return {state,part:stroke?.part,kai,charge,aim,wind,hit:result?.hit,fault:result?.fault,
          x:result?.impactX,y:result?.impactY,phase:stateAge,focus,software};
      };
      window.__arrowReplayTick=()=>{
        if(paintRequest)playClock.cancelAnimationFrame(paintRequest);
        const result=window.__takeArrow(1);
        const now=playClock.performance.now();
        last=now-1000/120;
        frame(now);
        return result;
      };
"""+at)
    p=s.setup(800,492,clock=True,seed=1915)
    p.add_init_script("localStorage.setItem('asobiroom-kyudo-audio-v1','0')")
    s.goto()
    button=p.locator('#seasonOpen')
    ready(p,button)
    button.click(force=True)
    ready(p,p.locator('.ss-card button').first)
    p.locator('.ss-card button').first.click(force=True)
    p.clock.fast_forward(64)
    p.locator('#world').focus()
    probe=lambda n=0:p.evaluate('n=>__takeArrow(n)',n)
    row=probe()
    for _ in range(5):
        if row['state']=='breathe':break
        row=probe(1440)
    assert not row['software'] and row['state']=='breathe',row
    probe(76)
    p.keyboard.down('Space')
    for _ in range(8):
        row=probe()
        if row['state']=='kai':break
        assert row['state'] in ('uchi','hiki') and row['part']<3,row
        arrow=['ArrowUp','ArrowLeft','ArrowDown'][row['part']]
        p.keyboard.down(arrow)
        probe(2500)
        p.keyboard.up(arrow)
    assert row['state']=='kai',row
    s.note('四季の射会　霞の朝',**row)
    targets=[]
    for axis,negative,positive in [('x','ArrowRight','ArrowLeft'),('y','ArrowUp','ArrowDown')]:
        count=round(row['aim'][axis]/.0004)
        targets.append((positive if count>0 else negative,abs(count)))
        s.note('狙いを調整',axis=axis,count=count)
    row=probe(552)
    assert .0<=row['kai']<=6.5 and abs(row['wind'])<.001,row
    area(s,'#world')
    s.hide('#hud > :not(#sight):not(#popup),#performance')
    def inputs(i):
        if i<21:
            # Ease into the correct sight picture over the final second.
            def count(n,j):
                t=j/21
                return round(n*t*t*(3-2*t))
            for key,n in targets:
                for _ in range(count(n,i+1)-count(n,i)):p.keyboard.press(key)
        if i==26:
            aiming=probe()
            assert 3<=aiming['kai']<=9 and aiming['charge']>=99.5,aiming
            s.note('離れ',**aiming)
            p.keyboard.up('Space')
    s.collect(27,p.clock.fast_forward,inputs)
    # The 120 Hz simulation supplies each 24 fps frame of the arrow flight.
    # The approach, release and inspection are all at the usual pace.
    s.note('矢の飛翔を120fps相当で撮影')
    for _ in range(104):
        tick=p.evaluate('__arrowReplayTick()')
        s.frame()
        if tick['state']=='aftermath':break
    assert tick['state']=='aftermath',tick
    s.note('飛翔の追走終了')
    s.collect(15,p.clock.fast_forward)
    result=probe()
    assert result['hit'] and not result['fault'],result
    s.note('的中',**result)


def wheel(stage,gate):
    # Derive the actual lesson steering. The page receives pointer motion,
    # never actor coordinates or a stored course result.
    program="""
import {career,port} from './port.js';
import {lesson} from './recording.js';
import {drive,input} from './physics.js';
import {coach} from './coach.js';
const spec=port(career,+process.argv[1]),s=lesson(spec,+process.argv[2]);
const start=s.controls.length,turns=[],t=s.driftTicks;
for(let i=1;i<=107;i++){
  const end=start+Math.floor(Math.round(i*1000/24)*30/1000);
  const c=coach(s);
  turns.push(-input(c));
  while(s.controls.length<end&&!s.done)drive(s,c);
}
console.log(JSON.stringify({turns,drift:s.driftTicks-t,course:spec.name,penalty:s.penalty}));
"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',program,str(stage),str(gate)],
        cwd=Path(__file__).parents[1]/'gymkhana'))


def port(s):
    stage,gate=23,1
    drive=wheel(stage,gate)
    assert not drive['penalty'] and drive['drift']>100
    p=s.setup(800,492,clock=True,seed=4423)
    s.goto()
    advance=p.clock.fast_forward
    def press(selector):
        node=p.locator(selector)
        ready(p,node)
        node.click(force=True)
    press('#portSchool')
    press('.port-tabs button:nth-child(4)')
    press('#portCourse'+str(stage))
    p.locator('.dossier select').evaluate('(n,v)=>{n.value=v;n.dispatchEvent(new Event("change"))}',str(gate))
    press('#portDrive')
    p.locator('#telemetry:not([hidden])').wait_for(state='attached')
    advance(42)
    assert p.evaluate("!!document.querySelector('#stage canvas:not([hidden])').getContext('webgl2')")
    advance(1540)
    area(s,'#stage')
    s.hide('#quay')
    x,y,w,h=s.clip
    mid=(x+w//2,y+h//2)
    p.mouse.move(*mid)
    p.mouse.down()
    s.note('白灯台　教習所',stage=stage,gate=gate,course=drive['course'])
    samples=[]
    def steer(i):
        p.mouse.move(mid[0]+round(132*drive['turns'][i]/31),mid[1])
        if i%4==0:
            samples.append(p.text_content('#drifting'))
    s.collect(107,advance,steer)
    p.mouse.up()
    assert any('DRIFT' in value for value in samples),samples
    s.note('ドリフトで門を抜ける',slip=samples,velocity=p.text_content('#velocity'),
        penalty=p.text_content('#extra'),status=p.text_content('#turnName'))


def clip(s):
    return {'kyudo':archery,'gymkhana':port}[s.name](s)
