"""Cross-check the two encodes, their browser receipts and original frames.

No external requests and no deployment. Outputs go to the capture folder
only. --current also reports if any browser response differs from today's
local candidate, allowing a reviewer to isolate outdated clips.
"""
import argparse
from collections import defaultdict
from encode import probe, scene, source
from offline import Source, bundle_file, digest
from studio import external, result_id, save, FPS
from take import GAMES, COVERS


def changes(take,loaded):
    # Capture-only hooks are recorded as input and output digests. Walk each
    # chain backwards so that we compare to the uninstrumented game bytes.
    changed=[]
    for path,expected in take['requests'].items():
        for _,before,after in reversed(take['localHooks']):
            if expected==after:expected=before
        try:
            if digest(loaded.get(path)[0])==expected:continue
        except LookupError:pass
        changed.append(path)
    return changed


def approved(folder,game,movie,encoding):
    prefix='avc-' if encoding=='h264' else ''
    track=bundle_file(folder/((prefix or 'clip-')+game+'.json'))
    result=bundle_file(folder/('browser-'+prefix+game+'.json'))
    info=probe(movie)
    assert all(track[k]==v for k,v in info.items()),movie
    assert track['sha256']==result['sha256']
    assert track['game']==game==result['game']
    assert track['codec_name']==encoding and track['avg_frame_rate']==str(FPS)+'/1'
    assert track['width']*9==track['height']*16 and track['width']>=480
    assert track['bytes']<=320000 and 3<=track['seconds']<=6
    assert track['activity']>.04 and track['minStd']>2
    assert track['frames']==track['last']+1-track['first']-track['blend']
    assert result['released'] and result['muted'] and not result.get('audioBytes')
    assert result['loops']>0 and result['samples']>=25
    assert result['width']==track['width'] and result['height']==track['height']
    assert abs(result['duration']-track['seconds'])<.005 and result['end']>track['seconds']-.33
    assert result['traffic'] and all(t['status'] in (200,206) and t['size']>0 for t in result['traffic'])
    return track,result


def verify(root,game,current=None):
    folder=root/'checks'
    master,a=approved(folder,game,root/'clips'/(game+'.webm'),'vp9')
    avc,b=approved(folder,game,root/'mp4'/(game+'.mp4'),'h264')
    assert avc['vp9']==master['sha256']
    assert all(master[k]==avc[k] for k in ('first','last','blend','frames','source','width','height'))
    assert master.get('crop')==avc.get('crop')
    raw=root/'raw'/result_id(master['source'])
    take=scene(raw,'clip')
    assert take['game']==game and not take['blocked']
    records=take['frames'][master['first']:master['last']+1]
    assert len(records)==master['frames']+master['blend']
    for row in records:source(raw,row)
    assert len(set(row['sha256'] for row in records))>=18
    row={
        'driver':GAMES[game],
        'source':take['label'],
        'frames':len(take['frames']),
        'cut':[master[k] for k in ('first','last','blend','width','crf')]+[avc['targetKB']],
        'crop':master.get('crop'),
        'vp9':master['sha256'],'h264':avc['sha256'],
        'bytes':[master['bytes'],avc['bytes']],
        'changes':changes(take,current) if current else None,
        'dropped':[a['dropped'],b['dropped']],
        'longestQuiet':[master['quiet'],avc['quiet']],
        'motion':[{key:v[key] for key in ('join','activity','peak')} for v in (master,avc)],
        'psnrY':[master['psnrY'],avc['psnrY']],
        'duration':round(master['frames']/FPS,3),
    }
    if game in COVERS:
        still=bundle_file(folder/('cover-'+game+'.json'))
        origin=root/'stills'/result_id(still['source'])
        rec=scene(origin,'cover')
        assert rec['game']==game and not rec['blocked']
        assert still['origin']==rec['frames'][still['origin']['id']]
        source(origin,still['origin'])
        img=probe(root/'covers'/(game+'.webp'))
        assert all(still[k]==v for k,v in img.items())
        assert img['codec_name']=='webp' and img['width']>=720 and img['width']*9==img['height']*16
        assert img['bytes']<360000
        row['cover']=[still['source'],still['origin']['id'],img['width'],still['quality'],img['sha256']]
        row['coverChanges']=changes(rec,current) if current else None
    return row


def secondary(root,game,row,kind):
    """Only count a local secondary-browser test for these exact bytes."""
    folder=root/'checks'/kind
    support=bundle_file(folder/'codecs.json')
    assert set(support)=={'mp4','webm'} and any(support.values()),support
    assert all(entry in ('','maybe','probably') for entry in support.values())
    summary={}
    for ext,codec in [('webm','vp9'),('mp4','h264')]:
        if not support[ext]:
            summary[codec]='UNSUPPORTED'
            continue
        evidence=bundle_file(folder/(game+'-'+ext+'.json'))
        assert evidence['sha256']==row[codec]
        assert evidence['url']=='/'+game+'.'+ext and not evidence.get('error')
        assert evidence['looped'] and evidence['released'] and evidence['muted'] and evidence['done']
        assert evidence['samples']>=20 and abs(evidence['duration']-row['duration'])<.08
        assert evidence['decoded']>=4
        assert evidence['end']>evidence['duration']-.39
        width=row['cut'][3]
        assert evidence['dimensions']==[width,width*9//16]
        assert evidence['traffic'] and set(evidence['traffic'])<={200,206}
        w,h,extent=evidence['viewport']
        rw,rh=evidence['rendered']
        assert extent<=w and 0<rw<=w and 0<rh<=h and abs(rw*9/16-rh)<=1
        summary[codec]={key:evidence.get(key) for key in ('viewport','rendered','samples','decoded','total','dropped')}
    return summary


def audit(root,ids,current,other=False):
    assert len(set(ids))==len(ids)
    source=bundle_file(root/'sources.json')
    pages=bundle_file(source['receipt'])['pages']
    if not ids:
        assert set(pages)==set(GAMES)
        for sub,suffix,expected in [('covers','.webp',COVERS),('clips','.webm',pages),('mp4','.mp4',pages)]:
            names={p.stem for p in (root/sub).glob('*'+suffix)}
            assert names==set(expected),names^set(expected)
    rows={}
    updates=defaultdict(list)
    for game in ids or sorted(pages):
        assert game in pages and game in GAMES
        loaded=Source(source,game) if current else None
        row=verify(root,game,loaded)
        if other:
            for kind in ('firefox','webkit'):
                row[kind]=secondary(root,game,row,kind)
        rows[game]=row
        print(game,row['duration'],*row['bytes'],'dropped',*row['dropped'],flush=True)
        for group in ('changes','coverChanges'):
            for filename in row.get(group) or []:updates[filename].append(game)
    for name,titles in updates.items():print('Recheck',name,','.join(sorted(set(titles))))
    print('Local clips',len(rows),'VP9 / AVC bytes',*(sum(r['bytes'][i] for r in rows.values()) for i in [0,1]))
    if not ids:save(root/'checks'/'assembly.json',rows)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=external)
    parser.add_argument('games',nargs='*',type=result_id)
    parser.add_argument('--current',action='store_true')
    parser.add_argument('--other',action='store_true')
    args=parser.parse_args()
    audit(args.root,args.games,args.current,args.other)
