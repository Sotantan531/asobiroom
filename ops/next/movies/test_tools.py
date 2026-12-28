"""Offline checks for clip timing, range responses, paths and source identity."""
from unittest import TestCase,main
from types import SimpleNamespace
from pathlib import Path
from tempfile import TemporaryDirectory

from assembly import changes,secondary
from encode import progressive
from offline import ROOT,digest
from proof import layout
from studio import FPS,external,result_id,save,step_ms
from loopback import media_range
from take import COVERS,GAMES,GROUPS


class Tools(TestCase):
    def test_mp4_index(self):
        first=b'\0\0\0\x08ftyp'
        index=b'\0\0\0\x08moov'
        body=b'\0\0\0\x0cmdatmoov'
        self.assertTrue(progressive(first+index+body))
        for broken in [first+body+index,first+body,first+index+index+body,
                       first+index+body[:-1],index+body,b'',b'\0\0\0\0ftyp']:
            self.assertFalse(progressive(broken))

    def test_timing(self):
        self.assertEqual(FPS,24)
        for step in range(6*FPS):
            self.assertIn(step_ms(step),(41,42))
            self.assertEqual(sum(step_ms(i) for i in range(step,step+FPS)),1000)

    def test_media(self):
        movie=b'abcdefghijk'
        code,headers,body=media_range(movie,None)
        self.assertEqual((code,headers['Accept-Ranges'],body),(200,'bytes',movie))
        for range_value,expected,want in [
            ('0-1','0-1',b'ab'),('10-','10-10',b'k'),('2-7','2-7',b'cdefgh'),
            ('9-500','9-10',b'jk'),('-4','7-10',b'hijk'),('-15','0-10',movie)
        ]:
            code,headers,body=media_range(movie,'bytes='+range_value)
            self.assertEqual((code,headers['Content-Range'],body),(206,'bytes '+expected+'/11',want))
        for range_value in ['x=0-1','bytes=1-0','bytes=0-1,2-3','bytes=','bytes=11-','bytes=-0',
                            'bytes=-','bytes=-1-','bytes=999999999999999999999-']:
            code,headers,body=media_range(movie,range_value)
            self.assertEqual((code,headers['Content-Range'],body),(416,'bytes */11',b''))

    def test_paths(self):
        for candidate in ('A','0','../entry','/abc','123','',r'..\x','foo%2f','a'*57,'a b'):
            with self.assertRaises(ValueError):result_id(candidate)
        for folder in (ROOT,ROOT/'a',ROOT/'x/../b'):
            with self.assertRaises(ValueError):external(folder)
        self.assertEqual(external(ROOT.parent),ROOT.parent)

    def test_unique(self):
        self.assertEqual(len(GAMES),sum(map(len,GROUPS.values())))
        self.assertEqual(len(GAMES),48)
        self.assertEqual(COVERS-set(GAMES),set())
        for game in GAMES:self.assertEqual(result_id(game),game)
        layout()

    def test_candidate(self):
        # A scene played with clock probes must compare against its input data.
        old,probe,capture=[digest(v) for v in (b'old',b'probe',b'capture')]
        requests={'/run.js':capture}
        hooks=[['run.js',old,probe],['run.js',probe,capture]]
        row={'requests':requests,'localHooks':hooks}
        original=SimpleNamespace(get=lambda path:(b'old','text/javascript'))
        updated=SimpleNamespace(get=lambda path:(b'changed','text/javascript'))
        missing=SimpleNamespace(get=lambda path:{}[path])
        self.assertEqual(changes(row,original),[])
        self.assertEqual(changes(row,updated),['/run.js'])
        self.assertEqual(changes(row,missing),['/run.js'])

    def test_secondary_receipts(self):
        with TemporaryDirectory() as root:
            folder=Path(root)/'checks'/'firefox'
            save(folder/'codecs.json',dict(webm='probably',mp4=''))
            expected=dict(vp9=digest('unit-test'),duration=4,cut=[0,102,7,576])
            fields=dict(url='/test.webm',sha256=expected['vp9'],looped=True,released=True,muted=True,
                        viewport=[390,844,390],rendered=[390,219],decoded=15,
                        done=True,samples=85,duration=4,end=3.94,dimensions=[576,324],traffic=[206])
            path=folder/'test-webm.json'
            save(path,fields)
            inspect=lambda:secondary(Path(root),'test',expected,'firefox')
            receipt=inspect()
            self.assertEqual(receipt['h264'],'UNSUPPORTED')
            self.assertEqual(receipt['vp9']['samples'],85)
            for updated in (dict(samples=2),dict(decoded=1),dict(sha256='stale'),dict(looped=False),dict(error='decode'),
                            dict(rendered=[390,123]),dict(viewport=[390,844,620]),dict(rendered=[640,360]),
                            dict(muted=False),dict(released=False),dict(end=.2),dict(traffic=[404])):
                save(path,{**fields,**updated})
                with self.assertRaises(AssertionError):inspect()


if __name__=='__main__':main()
