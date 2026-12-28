"""Encode and inspect existing local gameplay frames with FFmpeg.

The optional loop join uses the actual final frames as the outgoing scene and
the original opening frames as the incoming scene. It never invents motion.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from offline import digest, bundle_file
from studio import FPS, external, result_id, save


def ffmpeg(*args,stdout=False):
    cmd=['ffmpeg','-nostdin','-nostats','-v','error','-filter_complex_threads','1',
         '-filter_threads','1','-threads','2',*map(str,args)]
    result=subprocess.run(cmd,stdout=subprocess.PIPE if stdout else subprocess.DEVNULL,check=True)
    return result.stdout


def progressive(data):
    """Check the small MP4s we write. Don't mistake bytes inside mdat for moov."""
    boxes=[]
    offset=0
    while offset<len(data):
        if offset+8>len(data):return False
        length=int.from_bytes(data[offset:offset+4],'big')
        if not 8<=length<=len(data)-offset:return False
        boxes.append(data[offset+4:offset+8])
        offset+=length
    return (boxes[:1]==[b'ftyp'] and boxes.count(b'moov')==boxes.count(b'mdat')==1
            and boxes.index(b'moov')<boxes.index(b'mdat'))


def probe(path):
    raw=subprocess.check_output(['ffprobe','-v','error','-show_entries',
        'format=duration,size:stream=codec_type,codec_name,width,height,pix_fmt,avg_frame_rate,'
        'r_frame_rate,profile,level,codec_tag_string',
        '-of','json',str(path)])
    data=json.loads(raw)
    assert len(data['streams'])==1 and data['streams'][0]['codec_type']=='video'
    stream=data['streams'][0]
    profile,level,tag,rate=(stream.pop(field,None) for field in
                            ('profile','level','codec_tag_string','r_frame_rate'))
    contents=path.read_bytes()
    if stream['codec_name']=='h264':
        assert (profile,level,tag,rate)==('High',31,'avc1','24/1'),path
        assert progressive(contents),path
    if stream['codec_name']=='vp9':
        assert profile=='Profile 0' and rate=='24/1',path
    return dict(bytes=int(data['format']['size']),seconds=float(data['format'].get('duration',0)),
        sha256=digest(contents),**stream)


def scene(path,job):
    record=bundle_file(path/'scene.json')
    assert record['success'] and not record['errors'],record['errors']
    assert record['job']==job and record['label']==path.name
    return record


def source(path,row):
    image=path/('%04d.png'%row['id'])
    assert row['width']*9==row['height']*16,row
    assert digest(image.read_bytes())==row['sha256']
    return image


def sheet(root,label,job='raw',columns=3,w=320):
    label=result_id(label)
    raw=root/job/label
    output=root/'sheets'
    output.mkdir(exist_ok=True)
    if job in ['raw','stills']:
        count=len(list(raw.glob('[0-9][0-9][0-9][0-9].png')))
        read=['-framerate',FPS,'-i',raw/'%04d.png']
    elif job=='clips':
        movie=raw.with_suffix('.webm')
        count=round(probe(movie)['seconds']*FPS)
        read=['-i',movie]
    else:raise ValueError(job)
    assert count>0
    sample=np.round(np.linspace(0,count-1,min(12,count))).astype(int)
    choose='+'.join(f'eq(n\\,{n})' for n in sample)
    grid=f'{columns}x{math.ceil(len(sample)/columns)}'
    target=output/(label+'-'+job+'.png')
    ffmpeg(*read,'-vf',f'select={choose},scale={w}:-1:flags=lanczos,tile={grid}:padding=2:color=black',
        '-frames:v','1','-threads','1','-y',target)
    print(target,list(map(int,sample)),flush=True)


def cover(root,args):
    raw=root/'stills'/args.label
    rec=scene(raw,'cover')
    name=rec['game']
    row=rec['frames'][args.index]
    src=source(raw,row)
    target=root/'covers'/(name+'.webp')
    target.parent.mkdir(exist_ok=True)
    w,h=args.width,args.width*9//16
    assert 720<=w<=row['width'] and w%16==0 and 65<=args.quality<=100
    with tempfile.TemporaryDirectory(dir=root) as temp:
        image=Path(temp)/'cover.webp'
        ffmpeg('-i',src,'-vf',f'scale={w}:{h}:flags=lanczos,setsar=1,format=yuv420p','-frames:v','1',
            '-an','-map_metadata','-1','-c:v','libwebp','-quality',args.quality,'-compression_level',6,image)
        result=probe(image)
        assert result['codec_name']=='webp' and result['width']==w and result['height']==h
        assert result['bytes']<360_000
        image.replace(target)
    result.update(game=name,source=rec['label'],origin=row,quality=args.quality)
    save(root/'checks'/('cover-'+name+'.json'),result)
    print(name,result['bytes'],'bytes',w,h,flush=True)


def original(raw,frames,destination,w,join,crop=None):
    h=w*9//16
    n=len(frames)
    assert w%32==0 and 480<=w<=frames[0]['width']
    assert 0<=join<=min(n//5,12) and FPS*3<=n-join<=FPS*6
    sizes={(row['width'],row['height']) for row in frames}
    assert len(sizes)==1,sizes
    for row in frames:source(raw,row)
    area=''
    if crop:
        # One fixed 16:9 rectangle across the whole take, e.g. omit site toolbar.
        x,y,src=crop
        dst=src*9//16
        sw,sh=sizes.pop()
        assert src%16==0 and src>=w
        assert x>=0 and y>=0 and x+src<=sw and y+dst<=sh
        area=f'crop={src}:{dst}:{x}:{y},'
    resize=f'[0:v]trim=end_frame={n},{area}scale={w}:{h}:flags=lanczos,setsar=1,format=yuv444p'
    if join:
        graph=(resize+',split[one][two];'
            f'[one]trim=start_frame={join},setpts=PTS-STARTPTS,fps={FPS}[a];'
            f'[two]trim=end_frame={join},setpts=PTS-STARTPTS,fps={FPS}[b];'
            f'[a][b]xfade=transition=fade:duration={join/FPS:.8f}:offset={(n-2*join)/FPS:.8f},'
            'format=yuv420p[out]')
    else:graph=resize+',format=yuv420p[out]'
    ffmpeg('-framerate',FPS,'-start_number',frames[0]['id'],'-i',raw/'%04d.png',
        '-filter_complex',graph,'-map','[out]','-an','-frames:v',n-join,'-threads',1,
        '-f','rawvideo','-pix_fmt','yuv420p',destination)
    assert destination.stat().st_size==(n-join)*w*h*3//2,(n,join,destination.stat().st_size)
    return w,h,n-join


def compress(raw,target,w,h,crf):
    ffmpeg('-f','rawvideo','-framerate',FPS,'-pix_fmt','yuv420p','-video_size',f'{w}x{h}',
        '-i',raw,'-map_metadata','-1','-an','-sn','-dn','-c:v','libvpx-vp9','-deadline','good',
        '-cpu-used','3','-threads','2','-row-mt','1','-tile-columns','0','-lag-in-frames','20',
        '-auto-alt-ref','1','-g','72','-b:v','0','-crf',crf,'-pix_fmt','yuv420p',target)
    return target.stat().st_size


def inspect(path,reference=None,codec='vp9'):
    result=probe(path)
    w,h=result['width'],result['height']
    assert result['codec_name']==codec and result['avg_frame_rate']=='24/1'
    assert result['pix_fmt']=='yuv420p' and w*9==h*16 and w>=480
    assert 3<=result['seconds']<=6
    raw=ffmpeg('-i',path,'-f','rawvideo','-pix_fmt','yuv420p','-',stdout=True)
    def luma(data):
        return np.frombuffer(data,dtype=np.uint8).reshape(-1,w*h*3//2)[:,:w*h]
    lum=luma(raw)
    assert len(lum)==round(result['seconds']*FPS)
    motion=[]
    longest=still=0
    errors=[]
    ref=luma(reference.read_bytes()) if reference else None
    for i,row in enumerate(lum):
        change=np.abs(row.astype(np.int16)-lum[i-1])
        motion.append(float(change.mean()))
        if i!=0:
            active=(change>=10).sum()
            still=still+1 if active<max(24,w*h//10000) else 0
            longest=max(longest,still)
        if ref is not None:errors.append(np.square(row.astype(np.float32)-ref[i]).mean())
    result.update(frames=len(lum),activity=round(float(np.mean(motion[1:])),3),
        join=round(motion[0],3),peak=round(max(motion[1:]),3),quiet=longest,
        minStd=round(min(float(row.std()) for row in lum),2))
    if ref is not None:
        result['psnrY']=round(10*math.log10(255**2/max(float(np.mean(errors)),1e-6)),2)
    assert result['activity']>.04 and result['minStd']>2,result
    return result


def clip(root,args):
    raw=root/'raw'/args.label
    rec=scene(raw,'clip')
    name=rec['game']
    target=root/'clips'/(name+'.webm')
    target.parent.mkdir(exist_ok=True)
    source_frames=rec['frames'][args.start:args.stop]
    assert len({row['sha256'] for row in source_frames})>=18
    crf=args.crf
    assert 12<=crf<=55
    attempts=[]
    with tempfile.TemporaryDirectory(dir=root) as temp:
        folder=Path(temp)
        reference=folder/'reference.yuv'
        w,h,count=original(raw,source_frames,reference,args.width,args.join,args.crop)
        options={}
        for i in range(5 if args.adjust else 1):
            movie=folder/(str(crf)+'.webm')
            size=compress(reference,movie,w,h,crf)
            print(name,'VP9',w,crf,size,flush=True)
            options[crf]=(size,movie)
            attempts.append([crf,size])
            if 105_000<=size<=165_000:break
            delta=round(math.log2(size/143_000)*8)
            next_crf=min(52,max(17,crf+(delta or (1 if size>143_000 else -1))))
            if next_crf in options:break
            crf=next_crf
        crf=min(options,key=lambda q:abs(math.log(options[q][0]/143_000)))
        chosen=options[crf][1]
        result=inspect(chosen,reference)
        assert count==result['frames']
        chosen.replace(target)
    result.update(game=name,source=rec['label'],first=source_frames[0]['id'],last=source_frames[-1]['id'],
        crop=args.crop,blend=args.join,crf=crf,attempts=attempts)
    save(root/'checks'/('clip-'+name+'.json'),result)
    print(json.dumps(result,ensure_ascii=False),flush=True)
    sheet(root,name,'clips')


def avc(root,name,budget=None):
    """Optional iOS fallback. Rebuild from the PNGs, never from compressed VP9."""
    name=result_id(name)
    master=bundle_file(root/'checks'/('clip-'+name+'.json'))
    assert master['game']==name
    assert master['sha256']==digest((root/'clips'/(name+'.webm')).read_bytes())
    raw=root/'raw'/result_id(master['source'])
    take=scene(raw,'clip')
    assert take['game']==name
    frames=take['frames'][master['first']:master['last']+1]
    target=root/'mp4'/(name+'.mp4')
    target.parent.mkdir(exist_ok=True)
    # Optional decimal kB per clip. The default gives AVC extra room for
    # fast pans, moving foliage and particles without driving up every file.
    kb=budget or max(92,min(314,round(master['bytes']*1.25/1000)))
    if not 60<=kb<=640:raise ValueError('AVC budget must be 60 to 640 kB')
    with tempfile.TemporaryDirectory(dir=root) as temp:
        folder=Path(temp)
        reference=folder/'reference.yuv'
        output=folder/'movie.mp4'
        w,h,count=original(raw,frames,reference,master['width'],master['blend'],master.get('crop'))
        assert master['frames']==count
        kbps=round((kb-3)*8*FPS/count)
        opts=['-f','rawvideo','-framerate',FPS,'-pix_fmt','yuv420p','-video_size',f'{w}x{h}',
              '-i',reference,'-map_metadata','-1','-an','-sn','-dn','-c:v','libx264',
              '-threads','2','-pix_fmt','yuv420p','-profile:v','high','-level:v','3.1',
              '-preset','slow','-g',72,'-b:v',str(kbps)+'k','-passlogfile',folder/'stats']
        ffmpeg(*opts,'-pass','1','-f','null','-')
        ffmpeg(*opts,'-pass','2','-movflags','+faststart',output)
        result=inspect(output,reference,codec='h264')
        assert count==result['frames']
        boxes=output.read_bytes()
        assert 0<boxes.index(b'moov')<boxes.index(b'mdat')
        output.replace(target)
    result.update({key:master[key] for key in ['game','source','first','last','blend']})
    result.update(vp9=master['sha256'],targetKB=kb,crop=master.get('crop'))
    save(root/'checks'/('avc-'+name+'.json'),result)
    print(name,'AVC',result['bytes'],'bytes',result['psnrY'],'dB',flush=True)


def cli():
    parser=argparse.ArgumentParser()
    parser.add_argument('root')
    cmd=parser.add_subparsers(dest='job',required=True)
    contact=cmd.add_parser('sheet')
    contact.add_argument('source',choices=['clips','raw','stills'])
    contact.add_argument('labels',nargs='+')
    contact.add_argument('--columns',type=int,default=3)
    contact.add_argument('--width',type=int,default=320)
    still=cmd.add_parser('cover')
    still.add_argument('label',type=result_id)
    still.add_argument('index',type=int)
    still.add_argument('--quality',type=int,default=87)
    still.add_argument('--width',type=int,default=944)
    movie=cmd.add_parser('clip')
    movie.add_argument('label',type=result_id)
    movie.add_argument('--width',type=int,default=640)
    movie.add_argument('--crf',type=int,default=29)
    movie.add_argument('--adjust',action='store_true')
    movie.add_argument('--join',type=int,default=7)
    movie.add_argument('--crop',type=int,nargs=3,metavar=('LEFT','TOP','WIDTH'))
    movie.add_argument('--start',type=int,default=0)
    movie.add_argument('--stop',type=int)
    second=cmd.add_parser('avc')
    second.add_argument('names',nargs='+',type=result_id)
    second.add_argument('--budget',type=int,help='MP4 target size per clip, decimal kB')
    args=parser.parse_args()
    root=external(args.root)
    if args.job=='sheet':
        for label in args.labels:sheet(root,label,args.source,args.columns,args.width)
    elif args.job=='cover':cover(root,args)
    elif args.job=='avc':
        for name in args.names:avc(root,name,args.budget)
    else:clip(root,args)


if __name__=='__main__':
    cli()
