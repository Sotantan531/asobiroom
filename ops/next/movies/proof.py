"""Visual QA boards from real decoded frames. No captions or generated art."""
import argparse
import tempfile
from pathlib import Path
from encode import ffmpeg,probe
from offline import bundle_file,digest
from studio import external,save
from take import GAMES

# Zero-based frame numbers in the final WebM files. The index is separate so
# reviewers see exactly the game image, without titles covering small details.
PAGES={
    'sports':(
        ('kyudo',65),('darts',70),('bowling',42),('billiards',2),
        ('hanger-toss',57),('trick-shot',34),('homerun-impact',52),('gymkhana',46),
        ('gravity-crash',41),('sky-stack',67),('steel-ball',55),('croon',62)),
    'journeys':(
        ('asobi-island',58),('grand-prix',95),('treasure-rail',52),('kanji-travelers',19),
        ('gunman',62),('new-year-jump',39),('otoshidama-gacha',56),('sector-01',81),
        ('sector-02',53),('sector-03',64),('sector-04',71),('sector-11',61)),
    'challenges':(
        ('crystal-pop',59),('choice-ten',51),('dobon-quiz',69),('five-bomber',82),
        ('zero-dive',76),('life-jackpot',68),('dungeon-jackpot',65),('baseball-jackpot',28),
        ('medal-pusher',25),('balance-tower',64),('gravity-balance',62),('labyrinth-duel',65)),
    'table':(
        ('shogi',83),('go',64),('gomoku',84),('reversi',67),
        ('chess',98),('checkers',68),('diamond-game',72),('backgammon',63),
        ('cube-four',102),('connect-four',84),('marble-push',82),('kingdom-wars',82)),
}


def layout():
    flat=[name for page in PAGES.values() for name,index in page]
    assert len(flat)==len(set(flat)) and set(flat)==set(GAMES)
    assert all(len(section)==12 for section in PAGES.values())


def confirm(root,key):
    """A previous preview can look fine, yet belong to a superseded encode."""
    layout()
    meta=bundle_file(root/'checks'/('contact-'+key+'.json'))
    sheet=(root/'sheets'/('contact-'+key+'.png')).read_bytes()
    assert digest(sheet)==meta['sha256']
    assert sheet[:8]==b'\x89PNG\r\n\x1a\n'
    assert int.from_bytes(sheet[16:20],'big')==4*384+5*4
    assert int.from_bytes(sheet[20:24],'big')==3*216+4*4
    assert len(meta['images'])==len(PAGES[key])
    for (game,frame),row in zip(PAGES[key],meta['images']):
        assert (game,frame)==(row['game'],row['frame'])
        assert digest((root/'clips'/(game+'.webm')).read_bytes())==row['source']
    print(key,len(meta['images']),'frames match',flush=True)


def board(root,key):
    assert key in PAGES
    layout()
    record=[]
    destination=root/'sheets'
    destination.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=root) as temp:
        plain=Path(temp)/'decoded.rgb'
        with plain.open('wb') as f:
            for game,frame in PAGES[key]:
                movie=root/'clips'/(game+'.webm')
                info=probe(movie)
                clip=bundle_file(root/'checks'/('clip-'+game+'.json'))
                assert all(info[k]==clip[k] for k in info)
                assert 0<=frame<clip['frames']-clip['blend'],(game,frame)
                data=ffmpeg('-i',movie,'-vf',f'select=eq(n\\,{frame}),scale=384:216:flags=lanczos',
                    '-frames:v',1,'-threads','1','-pix_fmt','rgb24','-f','rawvideo','-',stdout=True)
                assert len(data)==384*216*3
                f.write(data)
                record.append(dict(game=game,frame=frame,source=info['sha256']))
        path=Path(temp)/(key+'.png')
        ffmpeg('-f','rawvideo','-pix_fmt','rgb24','-video_size','384x216','-i',plain,
            '-vf','tile=4x3:padding=4:margin=4:color=0x0c1a27','-frames:v','1','-threads','1',path)
        output=destination/('contact-'+key+'.png')
        path.replace(output)
    save(root/'checks'/('contact-'+key+'.json'),dict(images=record,sha256=digest(output.read_bytes())))
    print(output,output.stat().st_size,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=external)
    parser.add_argument('sections',nargs='*')
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    for key in args.sections or list(PAGES):
        assert key in PAGES
        if not args.check:board(args.root,key)
        confirm(args.root,key)
