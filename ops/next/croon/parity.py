"""Compare 1,728 calls per engine, including the exact final tick for scoring."""
from pathlib import Path
import json
import subprocess
import sys

def parity(js,wait):
    formula,expected=json.loads(subprocess.check_output([
        'node',str(Path(__file__).with_name('lookup.mjs')),sys.argv[1],'parity'
    ]))
    assert len(expected)==1728
    js("""(()=>{
      import('/dev/refresh/next/croon/mechanics.js').then(({solve})=>{
        window.testShotResult=JSON.stringify((%s)(solve));
      });
      return true;
    })()"""%formula)
    wait("typeof window.testShotResult==='string'",48)
    result=json.loads(js('window.testShotResult'))
    assert len(result)==len(expected)
    differences=[(i,a,b) for i,(a,b) in enumerate(zip(result,expected)) if a!=b]
    assert not differences,(len(differences),differences[:3])
    print('parity',len(expected),'tick, pocket, contacts, hint')
