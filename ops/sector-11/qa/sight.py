"""Compare GPU geometry with and without room/occlusion culling."""
import argparse
import base64
import json
import math
from pathlib import Path
from local import HERE, website, chrome, new_page


def instrument(text):
    needle = 'return {resize,render,dispose,geometry,renderer,camera,event:events.event,restore};'
    assert text.count(needle) == 1
    return text.replace(needle, """
      const prepare=(s,eye)=>{
        updateHunters(s);
        updateDoors(s,{});
        updateSites(s);
        updateMachines(s,s.tick/60,{});
      };
      return {geometry,qa:{yard,scene,visible,renderer,camera,prepare}};
    """)


def main(args):
    tape = json.loads(args.tape.read_text())
    args.out.mkdir(parents=True, exist_ok=True)
    with website({'engine/stage.js':instrument, 'game.js':HERE/'sight.js'}) as url, chrome() as browser:
        page, errors = new_page(browser, args.width, round(args.width/tape['aspect']), show=True)
        page.goto(url+('?phone=1' if args.handheld else ''))
        page.wait_for_function('window.ready')
        page.evaluate('tape=>start(tape)', tape)
        stats = []
        def capture(tick, off=0, point=None, name=''):
            sample = page.evaluate('a=>probe(...a)', [off, point])
            sample['tick'] = tick
            stats.append(sample)
            if sample['changed'] > args.threshold:
                path = args.out / ((name or str(tick)) + '-%d.png' % round(math.degrees(off)))
                path.write_bytes(base64.b64decode(page.evaluate('save()').split(',')[1]))
                print('MISMATCH', str(path), sample, flush=True)
            if len(stats) % 20 == 0:
                print(len(stats), tick, sample['room'], sample['culled'], '/', sample['full'], flush=True)
        if args.points:
            for name,spec in json.loads(args.points.read_text()).items():
                if isinstance(spec, str):
                    spec=json.loads(spec.split('|',1)[1])
                capture(0,0,spec,name)
        if args.step:
            total = len(tape['frames'])
            for tick in [*range(0, total, args.step), total]:
                page.evaluate('t=>advance(t)', tick)
                for j in range(args.turns):
                    capture(tick, j*math.tau/args.turns)
            assert page.evaluate('window.state.outcome') == tape['outcome']
        assert not errors, errors
        page.close()
    report = dict(
        width=args.width, samples=len(stats), rooms=sorted(set(s['room'] for s in stats)),
        over=sum(s['changed']>args.threshold for s in stats),
        maxChanged=max(s['changed'] for s in stats), maxMissing=max(s['missing'] for s in stats),
        averageTriangles={k:sum(s[k][0] for s in stats)//len(stats) for k in ('culled','full')},
        averageCalls={k:sum(s[k][1] for s in stats)//len(stats) for k in ('culled','full')},
    )
    print(report,flush=True)
    (args.out/'analysis.json').write_text(json.dumps(dict(report=report,frames=stats),indent=2))
    assert not report['over'], report


if __name__ == '__main__':
    a=argparse.ArgumentParser()
    a.add_argument('tape',type=Path)
    a.add_argument('out',type=Path)
    a.add_argument('--width',type=int,default=320)
    a.add_argument('--step',type=int,default=180)
    a.add_argument('--turns',type=int,default=1)
    a.add_argument('--points',type=Path)
    a.add_argument('--threshold',type=int,default=1)
    a.add_argument('--handheld',action='store_true')
    main(a.parse_args())
