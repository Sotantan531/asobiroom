"""Use the unchanged playing sequence from GP8. Only the route mock and assertions differ."""
import json, os, subprocess, sys, tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'prix'))
from measure import data,root

artifact=Path(sys.argv[1])
output=Path(sys.argv[2]).resolve()
output.mkdir(parents=True,exist_ok=True)
candidate=json.loads((artifact/'candidate.json').read_text())
_,entries=data(artifact,os.environ['NEXT_PRIX_SOURCE'])
with tempfile.TemporaryDirectory(prefix='lounge-prix-') as copy:
    scratch=Path(copy)
    for path,(blob,mime) in entries.items():
        assert path.startswith('/dev/platform/')
        dest=(scratch/path.removeprefix('/dev/platform/')).resolve()
        assert dest.is_relative_to(scratch) and not dest.exists() and dest.suffix!='.py'
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(blob)
    for key in ['listen.js','dev-player.js']:
        (scratch/key).write_text(candidate['next/awards/'+key])
    test=(root/'grand-prix/test-course.py').read_text()
    def add(where,lines):
        global test
        assert test.count(where)==1
        test=test.replace(where,where+'\n'+lines)
    add('    u=route.request.url',"""    if u=='http://localhost/dev/refresh/next/awards/listen.js':
        return route.fulfill(path=ROOT/'listen.js')
    if u==BASE+'features/dev-player.js':
        return route.fulfill(path=ROOT/'dev-player.js')""")
    add("        assert len(awards)==1","""        page.wait_for_function("window.asobiPlayer?.get()?.starts===1")
        def marks():
            return page.evaluate('''()=>{const p=asobiPlayer.get();return [p.xp,p.starts,p.clears,
              p.journey.best['grand-prix.diversity'],p.journey.best['grand-prix.team']]}''')
        assert marks()==[35,1,1,3,1],marks()""")
    add("        assert page.evaluate('window.gpAwards')==awards","""        page.wait_for_function("window.asobiPlayer?.get()?.starts===1")
        assert marks()==[35,1,1,3,1],marks()
        print('PASS real GP -> profile, 3 sports and reload without double credit',flush=True)""")
    source=scratch/'grand-prix'/'test-profile.py'
    source.write_text(test)
    subprocess.run([sys.executable,'-B','-u',str(source),'--images',str(output)],cwd=scratch,check=True)
