"""Loopback media checks in secondary browser engines.

Uses an isolated video page, not the gallery. Confirm which decoders are
actually present on this OS. An empty canPlayType is never reported as PASS.
"""
import argparse
import json
import sys
from offline import NEXT, bundle_file, digest
from loopback import fixture
from studio import external, result_id, save
from take import GAMES

sys.path.insert(0,str(NEXT))
from lab_browser import check

PAGE=b"""<!doctype html><html lang="ja"><meta charset="utf-8"><title>DEV</title>
<style>html,body{margin:0;background:#172432}video{display:block;margin:auto;width:min(100%,640px);height:auto;aspect-ratio:16/9}</style>
<video id="film" preload="none" loop muted playsinline></video>
<script>
const film=document.querySelector('#film');
window.codecs=Object.fromEntries([['webm','video/webm; codecs="vp9"'],['mp4','video/mp4; codecs="avc1.64001f"']]
  .map(([name,type])=>[name,film.canPlayType(type)]));
window.screenOne=async url=>{
  const record=window.out={url,samples:0,end:0};
  try{
    let prev=-1;
    // WebKitGTK can report zero totalVideoFrames even after the playhead
    // advances. Check the actual muted video pixels, too.
    const pixels=document.createElement('canvas');
    pixels.width=96;pixels.height=54;
    const ctx=pixels.getContext('2d',{willReadFrequently:true});
    let next=.07;
    const frames=new Set();
    film.onerror=()=>record.error=film.error?.message||String(film.error?.code||'decode');
    const frame=()=>{
      if(record.error||window.out!==record)return;
      const t=film.currentTime;
      if(t+.15<prev){record.looped=true;return}
      if(t>prev)record.samples++;
      if(t>=next&&film.readyState>=HTMLMediaElement.HAVE_CURRENT_DATA){
        ctx.drawImage(film,0,0,pixels.width,pixels.height);
        const data=ctx.getImageData(0,0,pixels.width,pixels.height).data;
        let sum=0;
        for(const value of data)sum=(Math.imul(sum,31)+value)|0;
        frames.add(sum);
        next=t+.19;
      }
      prev=t;
      record.end=Math.max(record.end,t);
      requestAnimationFrame(frame);
    };
    film.muted=true;film.src=url;await film.play();
    requestAnimationFrame(frame);
    const watchdog=performance.now()+12500;
    while(!record.looped&&!record.error&&performance.now()<watchdog)
      await new Promise(resolve=>setTimeout(resolve,40));
    film.pause();
    record.dimensions=[film.videoWidth,film.videoHeight];
    record.decoded=frames.size;
    record.muted=film.muted;
    record.duration=film.duration;
    record.dropped=film.getVideoPlaybackQuality?.().droppedVideoFrames;
    record.total=film.getVideoPlaybackQuality?.().totalVideoFrames;
    record.viewport=[innerWidth,innerHeight,document.documentElement.scrollWidth];
    record.rendered=[film.clientWidth,film.clientHeight];
    film.removeAttribute('src');film.load();
    await new Promise(resolve=>setTimeout(resolve,120));
    record.released=film.paused&&film.readyState===0&&!film.hasAttribute('src');
    record.done=true;
  }catch(e){record.error=e.message}
};
</script></html>"""


def verify(root,kind,games):
    games=games or sorted(GAMES)
    assert len(set(games))==len(games) and all(name in GAMES for name in games)
    media={'/screen.html':(PAGE,'text/html; charset=UTF-8')}
    codecs={'webm':('clips','clip-'),'mp4':('mp4','avc-')}
    shots={}
    for ext,(folder,prefix) in codecs.items():
        for name in games:
            info=bundle_file(root/'checks'/(prefix+name+'.json'))
            key='/'+name+'.'+ext
            data=(root/folder/(name+'.'+ext)).read_bytes()
            assert digest(data)==info['sha256']
            shots[key]=info
            media[key]=(data,'video/'+ext)
    destination=root/'checks'/kind
    destination.mkdir(exist_ok=True)
    with fixture(media) as (url,visits),check(kind,destination) as tab:
        tab.size(390,844)
        tab.visit(url+'/screen.html')
        assert [path for path,status in visits]==['/screen.html']
        support=tab.js('window.codecs')
        print(kind,support,flush=True)
        save(destination/'codecs.json',support)
        assert any(support.values()),kind
        for name in games:
            for ext in codecs:
                if not support[ext]:
                    print('UNSUPPORTED',kind,ext,flush=True)
                    continue
                key='/'+name+'.'+ext
                info=shots[key]
                assert key not in {path for path,_ in visits}
                tab.js('(window.screenOne('+json.dumps(key)+'),true)')
                tab.wait('window.out.done||window.out.error')
                row=tab.js('window.out')
                row['traffic']=[code for path,code in visits if path==key]
                save(destination/(name+'-'+ext+'.json'),dict(row,sha256=info['sha256']))
                assert not row.get('error') and row.get('done'),row
                assert row['dimensions']==[info['width'],info['height']],row
                assert row['decoded']>=4,row
                assert row['looped'] and row['samples']>=20 and row['released'] and row['muted'],row
                assert abs(row['duration']-info['seconds'])<.08 and row['end']>row['duration']-.39,row
                assert row['traffic'] and all(code in (200,206) for code in row['traffic'])
                w,h,extent=row['viewport']
                rw,rh=row['rendered']
                assert extent<=w and 0<rw<=w and 0<rh<=h and abs(rw*9/16-rh)<=1,row
                print('PASS',kind,key,row['samples'],row['decoded'],row.get('dropped'),flush=True)
        assert all(code in (200,206) and path in media for path,code in visits),visits
        save(destination/'ranges.json',visits)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=external)
    parser.add_argument('engine',choices=['webkit','firefox'])
    parser.add_argument('games',nargs='*',type=result_id)
    args=parser.parse_args()
    verify(args.root,args.engine,args.games)
