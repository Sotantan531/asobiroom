"""Per-test, loopback-only media responses. Never open a path from the request."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import re
from threading import Thread


def media_range(data,part):
    headers={'Cache-Control':'private, no-store','Accept-Ranges':'bytes'}
    if part is None:return 200,headers,data
    length=len(data)
    match=re.fullmatch(r'bytes=(\d{0,12})-(\d{0,12})',part)
    if match and (match[1] or match[2]):
        start=int(match[1]) if match[1] else max(0,length-int(match[2]))
        end=min(length-1,int(match[2])) if match[1] and match[2] else length-1
        if 0<=start<=end<length:
            headers['Content-Range']=f'bytes {start}-{end}/{length}'
            return 206,headers,data[start:end+1]
    headers['Content-Range']=f'bytes */{length}'
    return 416,headers,b''


@contextmanager
def fixture(media):
    visits=[]
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass

        def dispatch(self,get):
            if self.headers.get('Host')!=authority:
                return self.send_error(400)
            if self.path=='/favicon.ico':
                self.send_response(204)
                return self.end_headers()
            if self.path not in media:
                visits.append((self.path,404))
                return self.send_error(404)
            data,mime=media[self.path]
            code,headers,body=media_range(data,self.headers.get('Range') if get else None)
            visits.append((self.path,code))
            self.send_response(code)
            self.send_header('Content-Length',str(len(body)))
            self.send_header('Content-Type',mime)
            self.send_header('Content-Security-Policy',
                "default-src 'self' 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'")
            for key,value in headers.items():self.send_header(key,value)
            self.end_headers()
            if get:
                try:self.wfile.write(body)
                except (BrokenPipeError,ConnectionResetError):pass

        def do_GET(self):self.dispatch(True)
        def do_HEAD(self):self.dispatch(False)

    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as http:
        authority='127.0.0.1:'+str(http.server_port)
        thread=Thread(target=http.serve_forever,daemon=True)
        thread.start()
        try:yield 'http://'+authority,visits
        finally:
            http.shutdown()
            thread.join()
