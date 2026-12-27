"""Shared offline-only browser setup for the DEV jackpot games."""
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'ops/next/table-core'))
from isolated import Suite,expect,snapshot

SIZES=[(1366,768),(390,844),(320,568),(568,320),(1440,900),(1920,1080),
       (375,667),(393,852),(430,932),(667,375),(844,390),(852,393),
       (932,430),(768,1024),(1024,768)]
def fixture(source,features,slug,original=False):
    suite=Suite(source,features,[] if original else [slug])
    if slug=='life-jackpot':
        directory=Path(source).resolve().parent/'ops/dev-games/life-jackpot/forty/art'
        count=0
        for img in directory.glob('*.webp'):
            suite.files['labs/'+slug+'/forty/art/'+img.name]=img.read_bytes()
            count+=1
        assert count==13,'Use the authorized 13 original WebP assets'
    if not original:
        for name in ['start.js','sheet.js','sheet.css']:
            suite.files['next/core/'+name]=(ROOT/'ops/next/core'/name).read_text()
        key='labs/'+slug+'/index.html'
        assert suite.files[key].count('</head>')==1
        suite.files[key]=suite.files[key].replace('</head>','<script data-game="'+slug+'" src="/dev/refresh/next/core/start.js"></script></head>')
    return suite

def frame(p):
    p.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')

def no_overflow(p):
    issue=p.evaluate("""() => {
      if(document.documentElement.scrollWidth>innerWidth+1)return 'body overflow';
      const dlg=document.querySelector('dialog[open]');
      for(const ctrl of (dlg||document).querySelectorAll('button,input,select,h1,h2,[data-bound]')){
        const r=ctrl.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        const scroll=ctrl.closest('[data-scroll]');
        if(r.left<-.8||r.right>innerWidth+1||!scroll&&(r.top<-.8||r.bottom>innerHeight+1)||
          ctrl.tagName!=='SELECT'&&ctrl.tagName!=='INPUT'&&ctrl.scrollWidth>ctrl.clientWidth+3)
          return [ctrl.id,ctrl.className,ctrl.textContent.slice(0,44),r.x,r.y,r.width,r.height,ctrl.scrollWidth,ctrl.clientWidth];
      }
      return '';
    }""")
    assert not issue,issue

if __name__=='__main__':
    src,features,slug,out=sys.argv[1:]
    suite=fixture(src,features,slug,True)
    with suite.browser() as b:
        for size in SIZES[:4]:
            with suite.tab(b,'labs/'+slug,size) as p:
                p.wait_for_timeout(650)
                snapshot(p,Path(out)/('original-'+str(size[0])+'.png'))
                print('Ready',size,flush=True)
