"""Local browser proof for silent preview assets, independent from the homepage."""
import argparse
import os
from loopback import media_range
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

from encode import inspect, probe
from offline import ORIGIN, bundle_file, digest
from studio import external, result_id, save


review="""async filename=>{
  const media=document.querySelector('video');
  media.src='/'+filename;
  const problem=new Promise((_,reject)=>{
    media.onerror=()=>reject(new Error(media.error?.message??'decode failure'));
    setTimeout(()=>reject(new Error('Playback timeout')),15000)
  });
  const test=(async()=>{
    const meta=()=>new Promise(resolve=>media.addEventListener('loadedmetadata',resolve,{once:true}));
    const loaded=meta();
    let prev=-1,samples=0,loops=0,finalFrame=0,handle;
    const sample=(_,frame)=>{
      samples++;
      if(frame.mediaTime<prev)loops++;
      prev=frame.mediaTime;
      finalFrame=Math.max(finalFrame,frame.mediaTime);
      handle=media.requestVideoFrameCallback(sample);
    };
    media.muted=true;
    handle=media.requestVideoFrameCallback(sample);
    await media.play();
    await loaded;
    while(!loops)await new Promise(resolve=>setTimeout(resolve,20));
    media.pause();
    media.cancelVideoFrameCallback(handle);
    const quality=media.getVideoPlaybackQuality();
    const value={
      duration:media.duration,width:media.videoWidth,height:media.videoHeight,
      end:finalFrame,samples,loops,muted:media.muted,dropped:quality.droppedVideoFrames,
      total:quality.totalVideoFrames,audioBytes:media.webkitAudioDecodedByteCount
    };
    const empty=new Promise(resolve=>media.addEventListener('emptied',resolve,{once:true}));
    media.removeAttribute('src');
    media.load();
    await empty;
    // A pending resource selection task can outlive the first frame after
    // 'emptied'. Check the terminal HTMLMediaElement state itself.
    const releaseStart=performance.now();
    do{
      await new Promise(resolve=>setTimeout(resolve,20));
      value.released=!media.hasAttribute('src')&&media.readyState===media.HAVE_NOTHING&&
        media.networkState===media.NETWORK_EMPTY&&media.paused;
    }while(!value.released&&performance.now()-releaseStart<1200);
    value.releaseMs=Math.round(performance.now()-releaseStart);
    value.finalState=[media.paused,media.hasAttribute('src'),media.readyState,media.networkState];
    return value;
  })()
  return Promise.race([test,problem])
}"""


def files(root,ids,avc=False):
    suffix='.mp4' if avc else '.webm'
    folder=root/('mp4' if avc else 'clips')
    clips=sorted(p.stem for p in folder.glob('*'+suffix))
    covers=sorted(p.stem for p in (root/'covers').glob('*.webp'))
    pages=bundle_file(bundle_file(root/'sources.json')['receipt'])['pages']
    if ids:
        assert all(name in pages for name in ids)
    else:
        assert sorted(pages)==clips,sorted(set(pages)^set(clips))
        assert covers==['grand-prix','kanji-travelers','sector-03','treasure-rail']
    items={}
    for name in covers:
        if ids and name not in ids:continue
        info=probe(root/'covers'/(name+'.webp'))
        assert info['codec_name']=='webp' and info['width']>=720 and info['width']*9==info['height']*16
        assert info['sha256']==bundle_file(root/'checks'/('cover-'+name+'.json'))['sha256']
    for name in ids or clips:
        info=inspect(folder/(name+suffix),codec='h264' if avc else 'vp9')
        prefix='avc-' if avc else 'clip-'
        stored=bundle_file(root/'checks'/(prefix+name+'.json'))
        if avc:
            assert digest((root/'clips'/(name+'.webm')).read_bytes())==stored['vp9']
        assert all(stored[k]==v for k,v in info.items())
        items[name]=stored
    assert len({v['sha256'] for v in items.values()})==len(items)
    return items


def verify(root,ids,avc=False):
    items=files(root,ids,avc)
    suffix='.mp4' if avc else '.webm'
    folder=root/('mp4' if avc else 'clips')
    mime='video/mp4' if avc else 'video/webm'
    codec='avc1.64001f' if avc else 'vp9'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=[
            '--disable-background-networking','--mute-audio','--disable-dev-shm-usage'])
        context=browser.new_context(service_workers='block')
        errors=[]
        traffic={game:[] for game in items}
        def serve(route):
            req=route.request
            path=urlsplit(req.url).path
            if req.method!='GET' or not req.url.startswith(ORIGIN+'/'):
                errors.append('external')
                return route.abort()
            if path=='/':
                html='<!doctype html><html lang="ja"><meta charset="utf-8"><title>試写</title>'+\
                    '<video playsinline muted preload="none" loop></video></html>'
                return route.fulfill(body=html,content_type='text/html')
            if path=='/favicon.ico':return route.fulfill(status=204)
            if not path.endswith(suffix) or path[1:-len(suffix)] not in items:
                errors.append(path)
                return route.abort()
            body=(folder/path[1:]).read_bytes()
            status,headers,content=media_range(body,req.headers.get('range'))
            traffic[path[1:-len(suffix)]].append(dict(status=status,size=len(content),
                range=headers.get('Content-Range')))
            return route.fulfill(status=status,body=content,content_type=mime,headers=headers)
        context.route('**/*',serve)
        context.route_web_socket('**/*',lambda ws:ws.close())
        p=context.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        try:
            p.goto(ORIGIN+'/')
            assert not any(traffic.values())
            assert p.evaluate("type=>document.querySelector('video').canPlayType(type)!==''",
                              f'{mime}; codecs="{codec}"')
            for name,info in items.items():
                assert not traffic[name]
                row=p.evaluate(review,name+suffix)
                assert row['muted'] and row['released'] and not row.get('audioBytes'),row
                assert row['width']==info['width'] and row['height']==info['height']
                assert abs(row['duration']-info['seconds'])<.005,row
                assert row['end']>row['duration']-.32 and row['loops']>0 and row['samples']>=25,row
                assert not errors,errors
                assert traffic[name] and all(entry['status'] in (200,206) for entry in traffic[name])
                row.update(game=name,chromium=browser.version,sha256=info['sha256'],traffic=traffic[name])
                print('PASS',name,row['samples'],row['dropped'],flush=True)
                prefix='browser-avc-' if avc else 'browser-'
                save(root/'checks'/(prefix+name+'.json'),row)
        finally:
            context.close()
            browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('root',type=external)
    parser.add_argument('games',nargs='*',type=result_id)
    parser.add_argument('--avc',action='store_true')
    args=parser.parse_args()
    verify(args.root,args.games,args.avc)
