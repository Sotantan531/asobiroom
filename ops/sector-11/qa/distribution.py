"""Replay the asset requests that use the preview service binding.

This test refuses a non-loopback host. Use a release folder built by
dev/prepare.mjs and a private.mjs fixture. No portal or browser keys.
"""
import argparse
import gzip
import hashlib
import json
import ssl
from http.client import HTTPSConnection
from pathlib import Path


def test(directory,port):
    meta=json.loads((directory/'receipt.json').read_text())
    url='/dev/sector-11/'
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.check_hostname=False
    context.verify_mode=ssl.CERT_NONE
    assert 1024 < port < 65536
    hashes={s.split()[1]:s.split()[0] for s in
            (Path(__file__).resolve().parents[1]/'art'/'packed.sha256').read_text().splitlines()}
    for name in ['cloister.glb','furnishings.glb','carvings0.glb','carvings1.glb']:
        phone=Path(__file__).resolve().parents[3]/'sector-11'/'art'/'handheld'/name
        hashes[phone.name]=hashlib.sha256(phone.read_bytes()).hexdigest()
    requests=0
    def request(path, status=200, method='GET', encoding='identity', secure=True, extra=None):
        nonlocal requests
        conn=HTTPSConnection('127.0.0.1',port,context=context,timeout=60)
        headers={'Accept-Encoding':encoding}
        if secure:
            headers['Cookie']='only-local=test'
        headers.update(extra or {})
        try:
            conn.request(method,url+path,headers=headers)
            response=conn.getresponse()
            h=response.headers
            data=response.read()
            assert response.status==status,(path,response.status,status)
            if secure:
                assert 'noindex' in h.get('X-Robots-Tag','')
                assert h.get('X-Content-Type-Options')=='nosniff'
                assert "script-src 'self'" in h.get('Content-Security-Policy','')
                assert 'private' in h.get('Cache-Control','') or 'no-store' in h.get('Cache-Control','')
            if status==200 and method=='GET' and path!='dev-progress.js':
                assert h['X-Preview-Build']==meta['build']
            if method=='HEAD' or status==304:
                assert not data
            requests+=1
            return h,data
        finally:
            conn.close()

    assets=packed=total=0
    for key,entry in meta['files'].items():
        file=key[1:]
        local=(directory/'public'/file).read_bytes()
        assert hashlib.sha256(local).hexdigest()==entry['digest']
        if file=='index.html':
            file=''
        is_glb=file.endswith('.glb.gz')
        if is_glb:
            file=file[:-3]
        h,body=request(file)
        kind='model/gltf-binary' if is_glb else entry['type'].split(';')[0]
        assert h.get_content_type()==kind,(file,kind,h.get_content_type())
        if is_glb:
            assert hashlib.sha256(body).hexdigest()==hashes[file.split('/')[-1]]
            assert body==gzip.decompress(local)
            h2,body2=request(file,encoding='gzip')
            assert body2==local and h2.get('Content-Encoding')=='gzip'
            assert 'accept-encoding' in h2.get('Vary','').lower()
            assert 'accept-encoding' in h.get('Vary','').lower()
            assert h['ETag']==h2['ETag'] and h['ETag'].startswith('W/')
            if not packed:
                h3,b=request(file,encoding='gzip;q=0, identity')
                assert b==body and h3['Content-Encoding'] is None
                h3,b=request(file,encoding='br, gzip;q=0.8')
                assert b==body2 and h3['Content-Encoding']=='gzip'
                h3,b=request(file,304,encoding='gzip',extra={'If-None-Match':h2['ETag']})
                assert 'accept-encoding' in h3.get('Vary','').lower()
            packed+=1
        else:
            assert body==local,(file,len(body),len(local))
        if file:
            assert 'Set-Cookie' not in h
            if h.get('etag'):
                request(file,304,extra={'If-None-Match':h['etag']})
        else:
            cookie=h['Set-Cookie']
            assert all(text in cookie for text in ('Path='+url,'HttpOnly','Secure','SameSite=Strict'))
        assets+=1
        total+=len(local)
    assert assets==len(meta['files']) and packed==21
    assert total==meta['stat']['bytes']
    print('PASS full release, uncompressed and gzip',dict(files=assets,models=packed,bytes=total),flush=True)
    request('dev-progress.js')
    for path in ('','game.js','art/choir.glb','covers/clip.webm','dev-progress.js','api/rank?level=normal'):
        request(path,401,secure=False)
    for path in ('','game.js','art/choir.glb','interface/liturgy.woff2'):
        request(path,method='HEAD')
    for path in ('missing.mjs','art/choir.glb.gz','art/absent.glb','worker.mjs','receipt.json','campaign.js','ops/sector-11/dev/score.mjs'):
        request(path,404)
    request('api/run',405)
    request('api/hide',405)
    request('api/run',403,method='POST')
    request('game.js',405,method='POST')
    h,chunk=request('covers/clip.webm',206,extra={'Range':'bytes=4-67'})
    assert h['Content-Range'].startswith('bytes 4-67/')
    clip=(directory/'public/covers/clip.webm').read_bytes()
    assert chunk==clip[4:68] and h['Accept-Ranges']=='bytes'
    validator=h['ETag']
    for inst,part in [('0-1',clip[:2]),('-32',clip[-32:]),
                      (str(len(clip)-201)+'-',clip[-201:]),
                      (str(len(clip)-3)+'-'+str(len(clip)+1),clip[-3:])]:
        h,chunk=request('covers/clip.webm',206,extra={'Range':'bytes='+inst})
        assert chunk==part
    h,b=request('covers/clip.webm',extra={'Range':'bytes=3-4','If-Range':'"replaced"'})
    assert b==clip
    h,b=request('covers/clip.webm',206,extra={'Range':'bytes=3-4','If-Range':validator})
    assert b==clip[3:5]
    h,b=request('covers/clip.webm',416,extra={'Range':'bytes='+str(len(clip))+'-'})
    assert not b and h['Content-Range']=='bytes */'+str(len(clip))
    print('PASS session guard, headers, method, non-public sources, conditional and partial reads',
          dict(requests=requests,revision=meta['revision']))


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('directory',type=Path)
    cli.add_argument('--port',type=int,default=8794)
    args=cli.parse_args()
    test(args.directory,args.port)
