"""Build a binding-only Worker. Never publish private footage to Git or Pages."""
from pathlib import Path
from hashlib import sha256
from base64 import b64encode
import gzip,json,re,subprocess,sys
revision,directory,target=sys.argv[1:]
assert re.fullmatch('[a-f0-9]{40}',revision)
assert not Path(directory).resolve().is_relative_to(Path.cwd())
assert not Path(target).resolve().is_relative_to(Path.cwd())
clips={}
for path in sorted(Path(directory).glob('*.webm')):
    if path.name.startswith('.'):continue
    assert re.fullmatch('[a-z0-9-]+',path.stem)
    meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_format','-show_streams',str(path)]))
    video,=meta['streams']
    assert video['codec_name']=='vp9' and video['codec_type']=='video' and 3<=float(meta['format']['duration'])<=6
    subprocess.run(['ffmpeg','-threads','1','-v','error','-xerror','-i',str(path),'-f','null','-'],check=True)
    clips['/'+path.name]=b64encode(path.read_bytes()).decode()
    print(path.stem,video['width'],video['height'],meta['format']['duration'],path.stat().st_size)
assert clips
code='const revision='+json.dumps(revision)+';\nconst clips='+json.dumps(clips,separators=(',',':'))+''';
export default {
  fetch(req){
    const {origin,pathname}=new URL(req.url);
    if(origin!=='https://clips.invalid'||!['HEAD','GET'].includes(req.method)||!Object.hasOwn(clips,pathname))
      return new Response(null,{status:404});
    const headers={'Content-Type':'video/webm','X-Preview-Build':revision,
      'Cache-Control':'private, max-age=1800','X-Robots-Tag':'noindex, nofollow, noarchive',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
    if(req.method==='HEAD')return new Response(null,{headers});
    const src=atob(clips[pathname]),bytes=new Uint8Array(src.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=src.charCodeAt(i);
    return new Response(bytes,{headers});
  }
};
'''
size=len(gzip.compress(code.encode()))
assert size<3*1024*1024
Path(target).write_text(code)
print(len(clips),size,sha256(code.encode()).hexdigest())
