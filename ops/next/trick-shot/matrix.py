"""Layout and input smoke checks at all required portrait/landscape sizes."""
from browser import *
def overlaps(p,selector):
    bad=p.evaluate("""s=>{
      const children=Array.from(document.querySelectorAll(s)).filter(x=>x.clientWidth&&x.clientHeight).map(x=>({id:x.id||x.className,box:x.getBoundingClientRect()}));
      const overlap=[];
      for(let i=0;i<children.length;i++){
        const {id,box:b}=children[i];
        if(b.x<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5)overlap.push([id,'outside']);
        for(let j=0;j<i;j++){
          const q=children[j].box;
          if(Math.min(q.bottom,b.bottom)-Math.max(q.top,b.top)>1&&Math.min(q.right,b.right)-Math.max(q.left,b.left)>1)
            overlap.push([id,children[j].id]);
        }
      }
      return overlap;
    }""",selector)
    assert not bad,bad
def run(p,size):
    stage(p)
    width,height=size[:2];prefix='matrix-'+str(width)+'-'+str(height)
    traces(p)
    click(p,'tsDoor');stage(p,'tsDesk')
    fit(p);preview(p,prefix+'-menu')
    click(p,'tsPick');fit(p);click(p,'tsGate0');fit(p)
    click(p,'tsNext');stage(p,'play')
    tune(p,73,23.4)
    fit(p);preview(p,prefix+'-dials')
    overlaps(p,'#tsShot, #tsPause, .foot button, #finePanel, #hint, .power')
    cast(p);fit(p)
    click(p,'tsFilm');stage(p,'tsLens')
    fit(p);preview(p,prefix+'-film')
    overlaps(p,'#tsFrameHead,#tsDeck,#tsSpot')
    click(p,'tsSave')
    click(p,'tsExit');fit(p)
    click(p,'tsBack');click(p,'tsVault');fit(p)
    click(p,'tsView0');stage(p,'tsLens')
    click(p,'tsDrill');stage(p,'play')
    overlaps(p,'.stats .timebox, .attemptbox, #tsPause, .foot button, #finePanel, #hint, .power')
    click(p,'tsPause');click(p,'quit');stage(p)
    print('PASS',prefix,flush=True)
if __name__=='__main__':
    with suite.browser(gl=False) as b:
        for size in SIZES:
            if len(sys.argv)>4 and str(size[0]) not in sys.argv[4:]:continue
            with suite.tab(b,path,size) as p:run(p,size)
