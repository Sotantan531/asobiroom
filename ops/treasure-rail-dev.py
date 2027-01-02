"""Pack a single isolated module for the authenticated DEV portal. Writes to stdout."""
from pathlib import Path
from base64 import b64encode
import gzip,hashlib,json,sys,re
from mimetypes import guess_type
root=Path(__file__).resolve().parents[1]
base=root/'treasure-rail'
if not re.fullmatch('[0-9a-f]{40}',sys.argv[1]):raise ValueError('expected 40-character build id')
assets={}
# Only the authenticated preview can opt in to a supplied private take.
# Its MP3s live outside git. The regular build always uses the original score.
overrides={}
if len(sys.argv)>2:
    if len(sys.argv)!=4 or sys.argv[2]!='--preview-audio':
        raise ValueError('expected --preview-audio PRIVATE_DIRECTORY')
    source=Path(sys.argv[3]).resolve()
    if source.is_relative_to(root):
        raise ValueError('keep the private take outside the repository')
    overrides['score.js']=root/'ops/rail-preview/score.js'
    for name,checksum in json.loads((root/'ops/rail-preview/assets.json').read_text()).items():
        file=source/name
        if hashlib.sha256(file.read_bytes()).hexdigest()!=checksum:
            raise ValueError('wrong preview edit: '+name)
        overrides[name]=file
def add(name,p):
    p=overrides.get(name,p)
    data=p.read_bytes()
    if p.suffix=='.html':
        data=data.replace(b'../asobi-runtime.js',b'./asobi-runtime.js')
        data=data.replace(b'</head>',b'<script data-game="treasure-rail" src="/dev/refresh/next/core/start.js"></script></head>')
    if p.suffix=='.js':
        data=data.replace(b'../billiards/vendor/',b'./vendor/')
    if p.suffix in ('.js','.mjs','.css','.html','.json','.txt','.glb','.svg'):
        data=gzip.compress(data,compresslevel=9,mtime=0)
        compressed=True
    else:compressed=False
    mime=guess_type(str(p))[0] or 'application/octet-stream'
    assets['/'+name]=[mime,compressed,b64encode(data).decode()]
# Keep the old UI sprites and brass sting archived outside the shared Worker.
unused={'landscape.svg','portrait.svg','ui/chain.webp','ui/sling.webp','ui/timer.webp','ui/correct.webp','win.mp3'}
# Archive art stays in the repository. SVG references include the extension,
# while WebP references use the photo key or one key per choice.
# Parse the data, not substrings of the source: keys like "tea" and "ant"
# also appear inside unrelated filenames, English comments and question IDs.
catalog=json.loads((base/'questions.mjs').read_text(encoding='utf8').split('export const questions = ',1)[1])
catalog+=json.loads((base/'triples.mjs').read_text(encoding='utf8').split('export const triples = ',1)[1])
answer_keys={key for row in catalog for key in row[3].split('/') if key}
for file in sorted(base.rglob('*')):
    if file.relative_to(base).as_posix() in unused:continue
    if file.parent==base/'answers':
        key=file.stem if file.suffix=='.webp' else file.name
        if key not in answer_keys:continue
    if file.is_file() and file.suffix in ('.js','.mjs','.html','.css','.json','.glb','.mp3','.webp','.svg','.txt'):
        add(file.relative_to(base).as_posix(),file)
add('asobi-runtime.js',root/'asobi-runtime.js')
for file in sorted((root/'billiards/vendor').glob('three.*.min.js')):
    add('vendor/'+file.name,file)
print('const build='+json.dumps(sys.argv[1])+';')
print('const files='+json.dumps(assets,separators=(',',':'))+';')
print("""
export default {
  async fetch(req) {
    const url=new URL(req.url);
    const item=files[url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname];
    if(url.hostname!=='rail-assets.invalid'||!item||!['HEAD','GET'].includes(req.method))
      return new Response(null,{status:404});
    const [mime,zipped,data]=item;
    const headers={'Content-Type':mime+(mime.startsWith('text/')?'; charset=utf-8':''),
      'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow',
      'X-Preview-Build':build,'X-Content-Type-Options':'nosniff'};
    if(req.method==='HEAD')return new Response(null,{headers});
    const raw=atob(data),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    const body=zipped?new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')):bytes;
    return new Response(body,{headers});
  }
};
""")
