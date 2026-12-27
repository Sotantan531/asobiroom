"""Repeated entry, throw and exit. Chromium heap and DOM, no page recreation."""
from benchmark import sys,candidate,engine,GAME,client,wait,metrics

def main():
    with engine() as browser,client(browser,GAME,candidate(),(390,844),flat=True) as p:
        wait(p,'#smOpen:enabled')
        probe=p.context.new_cdp_session(p)
        probe.send('Performance.enable')
        for turn in range(1,65):
            p.evaluate("""async()=>{
                const id=k=>document.getElementById('sm'+k);
                const until=async k=>{
                  const end=performance.now()+12000;
                  while(!id(k)?.offsetWidth) {
                    if(performance.now()>end)throw Error('Waiting for '+k);
                    await new Promise(requestAnimationFrame);
                  }
                };
                id('Open').click();
                await until('Home');
                id('Plate0').click();
                id('Start').click();
                id('Run').click();
                await new Promise(ok=>setTimeout(ok,310));
                if(id('Act').offsetWidth)id('Act').click();
                await until('Result');
                if(id('Total').textContent!=='980点')throw Error('Score changed');
                id('Leave').click();id('Leave').click();
                await until('Open');
            }""")
            if turn in [1,4,8,16,24,32,40,48,56,64]:
                p.wait_for_timeout(130)
                probe.send('HeapProfiler.collectGarbage')
                print(turn,metrics(probe))
        assert p.evaluate("AsobiNext.book().n===64 && document.querySelectorAll('#smMill').length===1")

if __name__=='__main__':main()
