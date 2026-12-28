"""Read-only, local DEV resources for silent captures. No real worker, credentials,
preview login or HTTP listener. Only bytes from the specified snapshot or local
game checkouts can be returned to the browser. Production URLs never resolve.
"""
from base64 import b64decode
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from urllib.parse import unquote, urlsplit
import gzip
import json
import mimetypes
import subprocess

ROOT = Path(__file__).resolve().parents[3]
NEXT = ROOT/'ops/next'
ORIGIN = 'http://127.0.0.1:5743'
REFRESH = '/dev/refresh/'
FEATURES = '/dev/platform/features/'
BINARY = {'.mp3','.webp','.woff','.woff2','.glb','.jpg','.png','.ico','.webm','.jpeg','.ogg'}
FALLBACK = BINARY | {'.svg'}


def digest(raw):
    return sha256(raw if isinstance(raw,bytes) else raw.encode()).hexdigest()


def bundle_file(path):
    data=Path(path).read_text(encoding='utf8')
    return json.loads(data)


def embedded(path,delimiter):
    source=Path(path).read_text(encoding='utf8')
    return json.JSONDecoder().raw_decode(source.split(delimiter,1)[1])[0]


def mime(key):
    suffix=Path(key).suffix
    if suffix in {'.js','.mjs'}:
        return 'text/javascript; charset=utf-8'
    result=mimetypes.guess_type(key)[0] or 'application/octet-stream'
    if result.startswith('text/'):
        result+='; charset=utf-8'
    return result


def worker_entry(entry):
    media,s=entry
    body=b64decode(s)
    if body[:2]==b'\x1f\x8b':
        body=gzip.decompress(body)
    return body,media


def safe_asset(root,filename):
    p=(root/filename).resolve()
    if p.is_relative_to(root.resolve()) and p.is_file() and p.suffix in FALLBACK:
        return p.read_bytes(),mime(filename)
    raise LookupError(filename)


def read_blob(value,key):
    if isinstance(value,dict) and value.get('type')=='Buffer':
        value=bytes(value['data'])
    elif Path(key).suffix in BINARY:
        value=b64decode(value)
    assert isinstance(value,(str,bytes)), key
    return value,mime(key)


@lru_cache(maxsize=1)
def data(path):
    return bundle_file(path)


class Source:
    """Use a local candidate and the exact companion files called by this game."""
    def __init__(self, manifest, name):
        self.manifest=manifest
        self.name=name
        self.static={}
        self.requested={}
        self.blocked=[]
        self.errors=[]
        self.changes=[]
        self.files=dict(data(manifest['candidate']))
        self.features=embedded(manifest['features'],'const assets=')
        route=bundle_file(manifest['receipt'])['pages'][name]
        if name=='sector-11':
            # This title is always recorded in its own isolated browser context.
            route='/sector-11/'
            chapter=bundle_file(manifest['sector11'])
            html=json.JSONDecoder().raw_decode(chapter['document'].removeprefix('export default '))[0]
            payload=json.JSONDecoder().raw_decode(chapter['assets'].split('const data=',1)[1])[0]
            for path,(media,sha,base64) in payload.items():
                assert path.startswith('/next/')
                body,kind=worker_entry((media,base64))
                assert sha==digest(body),path
                self.static['/sector-11'+path]=(body,kind)
            self.files['sector-11/index.html']=html
            assert 'window.fixture=probe' not in html and 'window.benchXI=' not in html
        elif name=='sector-03':
            prefix='sector-03/'
            for key,value in bundle_file(manifest['sector03']).items():
                self.files[prefix+key]=value
            self.static[route+'covers/play.webp']=(Path(manifest['sector03Cover']).read_bytes(),'image/webp')
            self.files[prefix+'icon-192.png']=(ROOT/'icon-192.png').read_bytes()
        elif name=='grand-prix':
            self.prix=embedded(manifest['preview'],'const files=')
            # The eight-event build overlays the old five-event platform.
            # Its assets preserve their relative paths, including /thumbs/.
            overlay=manifest.get('prix')
            if overlay:
                patch=self.files if overlay==manifest['candidate'] else bundle_file(overlay)
                for key,value in patch.items():
                    if not key.startswith('next/grand-prix/'):continue
                    actual='/dev/platform'+key.removeprefix('next/grand-prix')
                    self.static[actual]=read_blob(value,key)
                assert route+'index.html' in self.static
                assert 'stadium.css' in self.static[route+'index.html'][0]
        elif name=='kanji-travelers':
            base=bundle_file(manifest['kanjiPatch'])
            self.files.update({k:v for k,v in base.items() if k.startswith(name+'/')})
            replacements={k[5:]:v for k,v in self.files.items() if k.startswith('next/'+name+'/')}
            assert replacements and name+'/index.html' in replacements
            self.files.update(replacements)
            root=Path(manifest['kanji'])
            self.mount_assets(root/name,route)
            self.vendor(root/'kanji-travelers-common',route)
        elif name=='treasure-rail':
            root=Path(manifest['rail'])
            text=json.loads(subprocess.check_output(['node',str(NEXT/name/'asset-test.mjs'),str(root),'base']))
            self.files.update(text)
            patch=bundle_file(manifest['railPatch'])
            replacements={k[5:]:v for k,v in patch.items() if k.startswith('next/'+name+'/')}
            assert replacements and name+'/index.html' in replacements
            self.files.update(replacements)
            self.files[name+'/asobi-runtime.js']=(root/'asobi-runtime.js').read_text()
            self.mount_assets(root/name,route)
            self.vendor(root,route)
        elif name=='life-jackpot':
            art=Path(manifest['coast']).resolve()
            images=[f for f in art.glob('*.webp') if f.is_file() and not f.is_symlink()]
            assert len(images)==13
            for f in images:
                key=route+'forty/art/'+f.name
                self.static[key]=safe_asset(art,f.name)
        elif name=='asobi-island':
            dist=Path(manifest['island']).resolve()
            for file in dist.rglob('*'):
                if file.is_file() and not file.is_symlink() and file.resolve().is_relative_to(dist):
                    self.static[route+file.relative_to(dist).as_posix()]=(file.read_bytes(),mime(file.name))
            # The deployed text overlay can contain newer Vite hashes than
            # the baseline dist. Serve its HTML, JS and CSS at their real URLs.
            prefix='next/asobi-island/'
            for key,value in self.files.items():
                if key.startswith(prefix):
                    assert key.endswith(('.html','.js','.css'))
                    self.static[route+key[len(prefix):]]=read_blob(value,key)
            assert route+'index.html' in self.static
        elif name=='kyudo':
            # This independent title is served at root and passes two responses
            # through the DEV gateway. Resolve the exact same local overlays.
            site=Path(manifest['kyudo']).resolve()
            script="""
import {readFileSync as read} from 'node:fs';
import {kyudoOverlay,kyudoEvent} from './ops/dev-integrate.mjs';
import {seasonOverlay} from './ops/next/kyudo/apply.mjs';
const game=Object.fromEntries(['kyudo.html','kyudo-range/game.js'].map(key=>{
  const path='/'+key;
  return [key,seasonOverlay(path,kyudoOverlay(path,read(process.argv[1]+path,'utf8'),kyudoEvent))];
}));
console.log(JSON.stringify(game));
"""
            patched=json.loads(subprocess.check_output(
                ['node','--input-type=module','-e',script,str(site)],cwd=ROOT))
            assert 'seasonOpen' in patched['kyudo.html']
            for f in (site/'kyudo-range').rglob('*'):
                if f.is_file() and not f.is_symlink() and f.resolve().is_relative_to(site):
                    key=f.relative_to(site).as_posix()
                    if key not in patched:self.static['/'+key]=(f.read_bytes(),mime(key))
            self.files.update(patched)
            route='/kyudo.html'
        elif 'labs/'+name+'/index.html' in self.files and not route.startswith(REFRESH):
            route=REFRESH+'labs/'+name+'/'
        assert route.startswith(('/dev/','/sector-11/')) or route=='/kyudo.html',route
        self.route=route

    def mount_assets(self,root,route):
        for file in root.rglob('*'):
            if file.is_file() and file.suffix in FALLBACK | {'.json','.txt'}:
                if not file.resolve().is_relative_to(root.resolve()):
                    raise ValueError(file)
                key=route+file.relative_to(root).as_posix()
                self.static[key]=(file.read_bytes(),mime(file.name))

    def vendor(self,root,route):
        for f in (root/'billiards/vendor').glob('three.*.min.js'):
            self.static[route+'vendor/'+f.name]=(f.read_bytes(),mime(f.name))

    def patch(self,key,anchor,replacement):
        """In-memory hooks for the rehearsal clock and local input drivers."""
        old=self.files[key]
        if not anchor or old.count(anchor)!=1:
            raise AssertionError((key,anchor[:80]))
        new=old.replace(anchor,replacement,1)
        self.changes.append((key,digest(old),digest(new)))
        self.files[key]=new

    def get(self,path):
        assert path.startswith('/') and '..' not in path.split('/') and '\x00' not in path
        if path=='/favicon.ico':
            return b'', 'image/x-icon'
        if path.endswith('/'):
            path+='index.html'
        if path in self.static:
            return self.static[path]
        if path.startswith(FEATURES):
            return worker_entry(self.features['/'+path[len(FEATURES):]])
        if self.name=='grand-prix' and path.startswith('/dev/platform/'):
            return worker_entry(self.prix[path.removeprefix('/dev/platform')])
        if path.startswith(REFRESH):
            key=path[len(REFRESH):]
        elif path.startswith(('/dev/sector-03/','/dev/treasure-rail/','/dev/kanji-travelers/')):
            key=path[len('/dev/'):]
        elif path.startswith('/sector-11/'):
            key=path[1:]
        elif self.name=='kyudo' and path in ('/kyudo.html','/kyudo-range/game.js'):
            key=path[1:]
        else:
            raise LookupError(path)
        if key in self.files:
            if isinstance(self.files[key],bytes):
                return self.files[key],mime(key)
            return read_blob(self.files[key],key)
        return safe_asset(ROOT,key)

    def route_request(self,route):
        req=route.request
        parts=urlsplit(req.url)
        path=unquote(parts.path)
        if req.method!='GET' or not req.url.startswith(ORIGIN+'/'):
            self.blocked.append((req.method,parts.hostname,path))
            return route.abort()
        try:
            body,media=self.get(path)
        except (AssertionError,LookupError,ValueError) as exc:
            print('Missing',path,str(exc)[:130],flush=True)
            self.errors.append(('missing',path))
            return route.abort()
        self.requested[path]=digest(body)
        return route.fulfill(body=body,content_type=media,headers={
            'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow',
            'X-Content-Type-Options':'nosniff'})

    def connect(self,context):
        context.route('**/*',self.route_request)
        def stop(socket):
            self.blocked.append(('WS',urlsplit(socket.url).hostname,urlsplit(socket.url).path))
            socket.close()
        context.route_web_socket('**/*',stop)
        page=context.new_page()
        page.set_default_timeout(90000)
        def on_error(exc):
            print('Client error',str(exc.stack)[:410],flush=True)
            self.errors.append(str(exc)[:220])
        page.on('pageerror',on_error)
        page.on('console',lambda e:self.errors.append(e.text[:220]) if e.type=='error' else None)
        return page
