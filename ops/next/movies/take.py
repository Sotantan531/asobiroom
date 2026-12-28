"""Shoot fresh takes, one browser and one game at a time.

Each output is isolated in its own new folder. A failed game does not prevent
the others from being recorded, but the whole command still exits nonzero.
No deployment, cloud resources, production traffic, or gallery updates.
"""
import argparse
from pathlib import Path
import subprocess
import sys
from offline import bundle_file
from studio import external, result_id

HERE=Path(__file__).resolve().parent
GROUPS={
    'kanji':('kanji-travelers',),
    'rail':('treasure-rail',),
    'department':('sector-03',),
    'prix':('grand-prix',),
    'strategy':('shogi','reversi','crystal-pop'),
    'holiday':('gunman','new-year-jump','otoshidama-gacha'),
    'school':('zero-dive','five-bomber','choice-ten','dobon-quiz'),
    'driving':('kyudo','gymkhana'),
    'arcades':('trick-shot','life-jackpot','baseball-jackpot','dungeon-jackpot'),
    'island':('asobi-island',),
    'nights':('sector-01','sector-02','sector-04','sector-11'),
    'reel':('bowling','darts','billiards','hanger-toss','homerun-impact'),
    'machines':('gravity-crash','steel-ball','croon','sky-stack'),
    'medal':('medal-pusher',),
    'boards':('connect-four','gomoku','chess','go','backgammon','balance-tower',
        'diamond-game','checkers','labyrinth-duel','cube-four','marble-push',
        'gravity-balance','kingdom-wars'),
}
GAMES={game:driver for driver,group in GROUPS.items() for game in group}
COVERS={'kanji-travelers','treasure-rail','sector-03','grand-prix'}


def record(root,games,job,suffix):
    if not games or len(set(games))!=len(games):
        raise ValueError('Select each requested game once')
    source=bundle_file(root/'sources.json')
    pages=bundle_file(source['receipt'])['pages']
    group='raw' if job=='clip' else 'stills'
    for game in games:
        assert game in pages and game in GAMES,game
        if job=='cover':assert game in COVERS
        label=result_id(game+'-'+suffix)
        assert not (root/group/label).exists(),label
        assert not (root/'logs'/(label+'.log')).exists(),label
    (root/'logs').mkdir(parents=True,exist_ok=True)
    incomplete=[]
    for game in games:
        label=result_id(game+'-'+suffix)
        print('START',label,flush=True)
        path=root/'logs'/(label+'.log')
        with path.open('x',encoding='utf8') as log:
            command=[sys.executable,'-Bu',str(HERE/'studio.py'),str(root),job,GAMES[game],game,'--label',label]
            code=subprocess.run(command,stdout=log,stderr=subprocess.STDOUT).returncode
        rec=root/group/label/'scene.json'
        ok=code==0 and rec.is_file() and bundle_file(rec)['success']
        if not ok:
            incomplete.append(label)
            print('FAILED',label,flush=True)
            print('\n'.join(path.read_text(encoding='utf8')[-720:].splitlines()[-8:]),flush=True)
            continue
        data=bundle_file(rec)
        print('PASS',label,len(data['frames']),'frames',data['sec'],'s',flush=True)
        subprocess.run([sys.executable,'-B',str(HERE/'encode.py'),str(root),
            'sheet',group,label,'--width','224'],check=True)
    if incomplete:
        raise SystemExit('Review failed takes: '+', '.join(incomplete))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=external)
    parser.add_argument('job',choices=['cover','clip'])
    parser.add_argument('suffix',type=result_id)
    parser.add_argument('games',nargs='+',choices=sorted(GAMES))
    args=parser.parse_args()
    record(args.root,args.games,args.job,args.suffix)
