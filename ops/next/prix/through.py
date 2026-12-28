"""Run the original gameplay checks on the compiled modules exactly as
shipped, in a new temporary directory with no live services or sessions."""
import os,subprocess,sys,tempfile
from pathlib import Path
from measure import data,root

output=Path(sys.argv[2]).resolve()
output.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(prefix='gp-compiled-') as tmp:
    _,entries=data(Path(sys.argv[1]),os.environ['NEXT_PRIX_SOURCE'])
    scratch=Path(tmp)
    for path,(blob,mime) in entries.items():
        assert path.startswith('/dev/platform/')
        file=(scratch/path.removeprefix('/dev/platform/')).resolve()
        assert file.is_relative_to(scratch) and not file.exists() and file.suffix!='.py'
        file.parent.mkdir(parents=True,exist_ok=True)
        file.write_bytes(blob)
    src=root/'grand-prix/test-course.py'
    test=scratch/'grand-prix/test-course.py'
    test.write_bytes(src.read_bytes())
    assert (test.parent/'prix.mjs').is_file()
    subprocess.run([sys.executable,'-B','-u',str(test),'--images',str(output)],cwd=scratch,check=True)
