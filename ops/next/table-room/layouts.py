"""Run as browser.py with four paths. No external or local service required."""
from pathlib import Path
import os
import sys

BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'table-core'))
sys.path.insert(0,str(BASE/'table-labs'))
from isolated import Suite,expect,snapshot
from browser import SIZES,layout,frame
IDS=['reversi','shogi','chess','go','gomoku','connect-four','cube-four','backgammon',
    'checkers','kingdom-wars','labyrinth-duel','marble-push','gravity-balance','diamond-game','balance-tower']

def capture(p,title,label,size,out):
    w,h=size
    if (w in (320,568) or os.getenv('SHOTS')) and title in ('go','shogi','reversi','backgammon','balance-tower','gravity-balance'):
        snapshot(p,Path(out)/title/(str(w)+'-'+label+'.png'))
    issues=p.evaluate("""() => {
      const controls=[...document.querySelectorAll('#clubRoom,#clubLinks button,#start,#mode label,#settings button,#menu button')];
      const modal=document.querySelector('[data-next-modal]')?.shadowRoot.querySelector('dialog[open]');
      const hidden=[];
      if(modal)controls.push(modal,...modal.querySelectorAll('button,summary,select,strong'));
      for(const b of controls){
        const r=b.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        const checkY=!modal||b===modal;
        if(r.x<-.7||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+2||
            (checkY&&(r.bottom>innerHeight+1||r.y<-1))){
          hidden.push([b.id||b.className||b.localName,r.x,r.y,r.width,r.height,b.scrollWidth,b.clientWidth]);
        }
      }
      if(document.documentElement.scrollWidth>innerWidth+1)hidden.push('horizontal overflow');
      return hidden;
    }""")
    assert not issues,(label,issues)

def check(suite,browser,slug,out):
    path=slug if slug in ('reversi','shogi') else 'labs/'+slug
    failures=[]
    with suite.tab(browser,path,SIZES[0]) as p:
        expect(p.locator('#start')).to_be_enabled()
        if slug in ('reversi','shogi'):p.click('label:has([name=mode][value=online])')
        else:expect(p.locator('#clubRoom')).to_be_enabled()
        for label in ('title','create','join'):
            if label=='create':
                p.click('#start' if slug in ('reversi','shogi') else '#clubRoom')
                p.click('#tableCreate')
                expect(p.locator('#tableConnect')).to_be_visible()
            elif label=='join':
                p.click('dialog.table-room .close')
                p.click('#tableJoin')
                expect(p.locator('#tableCode')).to_be_visible()
            for size in SIZES:
                p.set_viewport_size({'width':size[0],'height':size[1]})
                frame(p)
                try:capture(p,slug,label,size,out)
                except Exception as e:
                    print('FAIL',slug,size,label,str(e)[:310],flush=True)
                    failures.append((slug,size,label))
        calls=[]
        def offline(r):
            calls.append(r.request.method)
            return r.abort()
        p.context.route('**/dev/platform/table/ticket',offline)
        p.fill('#tableCode','654321')
        p.click('#tableConnect')
        expect(p.locator('dialog.table-room .log')).to_contain_text('接続できません')
        expect(p.locator('#tableConnect')).to_be_enabled()
        assert calls==['POST']
        p.click('dialog.table-room .close')
        p.click('dialog.table-room .close')
        if slug in ('reversi','shogi'):p.click('label:has([name=mode][value=local])')
        p.click('#start')
        if slug in ('reversi','shogi'):expect(p.locator('#undo')).to_have_text('待った')
        else:expect(p.locator('#clubCoach')).to_have_text('棋譜')
    if not failures:print('PASS',slug,'15 sizes, manual connection failure, return to offline game',flush=True)
    return failures

if __name__=='__main__':
    fixture,features,source,dest=sys.argv[1:]
    suite=Suite(fixture,features,['reversi','shogi','table-labs','table-room'],source)
    failed=[]
    with suite.browser() as browser:
        for game in os.getenv('GAMES',','.join(IDS)).split(','):
            try:failed.extend(check(suite,browser,game,dest))
            except Exception as e:
                print('FAIL',game,str(e)[:450],flush=True)
                failed.append(game)
    assert not failed,failed
