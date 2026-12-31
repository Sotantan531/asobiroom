"""Pack a single isolated module for the authenticated DEV portal. Writes to stdout."""
from pathlib import Path
from base64 import b64encode
import gzip,json,sys,re
from mimetypes import guess_type
root=Path(__file__).resolve().parents[1]
base=root/'treasure-rail'
if not re.fullmatch('[0-9a-f]{40}',sys.argv[1]):raise ValueError('expected 40-character build id')
assets={}
def add(name,p):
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
# Skip the old chain and timer sprites. The current UI uses links.webp and
# count.svg. Do not spend the shared Worker's script budget on retired assets.
unused={'landscape.svg','portrait.svg','ui/chain.webp','ui/sling.webp','ui/timer.webp'}
# Archive art stays in the repository. SVG references include the extension,
# while WebP references use the photo key (or a slash-separated pair).
# Parse the data, not substrings of the source: keys like "tea" and "ant"
# also appear inside unrelated filenames, English comments and question IDs.
catalog=json.loads((base/'questions.mjs').read_text(encoding='utf8').split('export const questions = ',1)[1])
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
