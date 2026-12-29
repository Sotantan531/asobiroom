"""Measure simulated gaze against an independent WebGL pixel mask."""
import argparse
import json
from pathlib import Path
from local import HERE, website, chrome, new_page
from sight import instrument


def main(args):
    args.out.mkdir(parents=True, exist_ok=True)
    cases = []
    if args.replay:
        # A change in available floor space can displace every sample
        # drawn from nav.points, even with the same PRNG seed. Feed the
        # original eyes, poses and mechanisms back into both systems.
        if args.replay.suffix == '.jsonl':
            with args.replay.open() as infile:
                cases = [json.loads(line) for line in infile if line.strip()]
        else:
            cases = json.loads(args.replay.read_text())
    with website({'engine/stage.js': instrument, 'game.js': HERE/'retina.js'}) as url, chrome() as browser:
        page, errors = new_page(browser, args.width, args.height, show=True)
        page.goto(url+('?phone=1' if args.handheld else ''))
        page.wait_for_function('window.ready')
        count = page.evaluate('data=>reset(data)', [args.seed, args.focus, args.balcony])
        print('reachable cells', count, flush=True)
        assert count > 50000
        stats, failures = [], []
        def accumulate(rows):
            for row in rows:
                stats.append(row)
                if row['pixels'] and not row['frozen']:
                    failures.append(row)
                    print('MISS', row['j'], row['pixels'], row['eye']['room'], row['h']['room'],
                          row['blockers'][0]['block'], flush=True)
            with (args.out/'records.jsonl').open('a') as f:
                f.writelines(json.dumps(row, separators=(',', ':'))+'\n' for row in rows)
            if failures:
                (args.out/'missed.json').write_text(json.dumps(failures, indent=2))
            if len(stats) % 100 < len(rows):
                print(len(stats), 'samples', len(failures), 'misses', flush=True)

        (args.out/'records.jsonl').write_text('')
        controls = []
        if args.landing:
            # The full sculpture sits on a continuous upper floor. Rotate
            # the camera without translating the eye. No sightline opens.
            for sample in json.loads((HERE/'landing.json').read_text()):
                for level in range(4):
                    for delta in (0, -.004, .004, -.019, .019):
                        eye = dict(sample['eye'], yaw=sample['eye']['yaw']+delta)
                        row = dict(sample, eye=eye, level=level)
                        result = page.evaluate('a=>replay(a)', row)
                        controls.append({**row, **result})
            (args.out/'controls.json').write_text(json.dumps(controls, ensure_ascii=False))
            assert all(not v['pixels'] and not v['frozen'] for v in controls), 'landing floor leak'
            print('opaque landing', len(controls), 'views', flush=True)
        for start in range(0, len(cases), 10):
            chunk = cases[start:start+10]
            results = page.evaluate('rows=>rows.map(item=>replay(item))', chunk)
            assert len(results) == len(chunk)
            accumulate([{**row, **result} for row, result in zip(chunk, results)])
        for start in range(0, args.trials, 10):
            accumulate(page.evaluate('a=>batch(...a)', [start, min(10, args.trials-start)]))
        assert not errors, errors
        page.close()
    witnesses = [r for r in stats if r['pixels']]
    report = dict(seed=args.seed, focused=args.focus, balcony=args.balcony, size=[args.width, args.height],
                  samples=len(stats), replay=len(cases), hiddenControls=len(controls),
                  rooms=sorted(set(r['eye']['room'] for r in stats)),
                  frozen=sum(r['frozen'] for r in stats),
                  frozenWithoutPixels=sum(r['frozen'] and not r['pixels'] for r in stats),
                  witnesses=len(witnesses),
                  small=sum(r['pixels'] <= 12 for r in witnesses),
                  acrossFloors=sum(abs(r['eye']['y']-1.62-r['h']['y']) > 2.5 for r in witnesses),
                  meanTriangles=sum(r['triangles'] for r in stats)//len(stats), missed=len(failures))
    (args.out/'report.json').write_text(json.dumps(report, indent=2))
    print(report, flush=True)
    if args.trials >= 1000:
        assert len(witnesses)>50, 'Missing visible control sample'
    if args.balcony and args.trials>=100:
        for top in (True, False):
            assert sum((v['eye']['y']>6)==top for v in witnesses) >= 8, report
    assert not failures, report


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('out', type=Path)
    parser.add_argument('--width', type=int, default=640)
    parser.add_argument('--height', type=int, default=360)
    parser.add_argument('--seed', type=int, default=0x5EC7011)
    parser.add_argument('--trials', type=int, default=1000)
    parser.add_argument('--replay', type=Path)
    parser.add_argument('--focus', action='store_true')
    parser.add_argument('--balcony', action='store_true')
    parser.add_argument('--landing', action='store_true')
    parser.add_argument('--handheld',action='store_true')
    main(parser.parse_args())
