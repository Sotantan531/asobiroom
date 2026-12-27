"""Offline WebKitGTK / Firefox casebook, code portability and chamber checks.

Set PYTHONPATH=ops/next and NEXT_VENDOR to authorized local assets.
python3 -B ops/next/sector-common/test-other.py SOURCE.json FEATURES.mjs SHOTS XI.html III.json III.webp webkit
"""
from pathlib import Path
import json,mimetypes,runpy,sys
from lab_browser import check,fixture
from offline import bundle,ROOT

zero=runpy.run_path(str(Path(__file__).with_name('test-zero.py')))
chapter=runpy.run_path(str(Path(__file__).resolve().parents[1]/'sector-11'/'test-browser.py'))
source,component,dest,xi,iii,art,driver=sys.argv[1:]
extra={}
def add(values,prefix,custom):
    for key,data in values.items():
        mime=mimetypes.guess_type(key)[0] or 'text/plain'
        if isinstance(data,str):data=data.encode()
        if isinstance(data,bytes):custom[prefix+key]=(data,mime)
for n in ('01','02','03','04'):
    files,_=bundle(source,component,'sector-'+n)
    add(files,'/dev/refresh/',extra)
    if n=='03':
        add({key:value for key,value in files.items() if key.startswith('sector-03/')},'/dev/',extra)
        add(json.loads(Path(iii).read_text()),'/dev/sector-03/',extra)
        add({'covers/play.webp':Path(art).read_bytes(),'icon-192.png':(ROOT/'icon-192.png').read_bytes()},'/dev/sector-03/',extra)
standalone={}
add(chapter['build'](xi),'/',standalone)
root="document.querySelector('aside[data-sector-research]')?.shadowRoot"
def find(sel):
    return root+'?.querySelector('+json.dumps(sel)+')'
def press(t,sel):
    node=find(sel)
    t.wait(node+'?.disabled===false')
    t.js('('+node+'.click(),true)')
def add_code(t,code):
    node=find('.passport input:not([readonly])')
    t.wait('!!'+node)
    t.js('(()=>{const e='+node+';e.value='+json.dumps(code)+';e.dispatchEvent(new Event("input"));return true})()')
    press(t,'.passport .portable:last-of-type button')
    t.wait('!!'+find('[data-waterclock]'))
def run(t,url,n):
    t.size(*( (390,844) if n in ['02','04','11'] else (1366,768)))
    t.visit(url+zero['path'][n])
    t.wait("!!document.querySelector("+json.dumps(zero['archive'][n])+")")
    t.wait("!!window.sector11Ready" if n=='11' else "document.querySelector('#start')?.disabled===false",35)
    t.snap('sector-'+n+'-title')
    t.click(zero['archive'][n])
    t.wait('!!'+find('dialog[open]'))
    if n in ['01','11']:add_code(t,zero['codes']['full'])
    press(t,'[data-waterclock]')
    finder=find('.finder')
    t.wait('!!'+finder+'?.dataset.chamberEngine')
    t.wait(finder+'?.querySelector("canvas")?.width>300')
    engine=t.js(finder+'.dataset.chamberEngine')
    assert engine in ['ink','three'],engine
    t.snap('sector-'+n+'-clock')
    status='JSON.parse(localStorage.getItem('+json.dumps(zero['key'])+'))'
    before=t.js(status)
    press(t,'[data-cue=next]')
    assert t.js(status+'.slot')==(before['slot']+1)%5
    press(t,'[data-cue=hint]')
    hint=t.js(find('.ticker')+'.textContent')
    assert 'あと最短' in hint
    press(t,'[data-cue='+('plus' if '＋１' in hint else 'minus')+']')
    assert t.js(status+'.turns')==before['turns']+1
    press(t,'[data-cue=undo]')
    assert t.js(status+'.water')==before['water']
    press(t,'[data-cue=help]')
    press(t,'.handbook button')
    press(t,'[data-cue=exit]')
    t.wait('!!'+find('[data-waterclock]'))
    print('PASS',n,'casebook, 5 marks,',engine,'rotate, hint, undo, handbook, return',flush=True)
with fixture(source,component,extra) as (url,requests),fixture(source,component,standalone) as (annex,isolated),check(driver,dest) as t:
    try:
        for n in zero['path']:run(t,annex if n=='11' else url,n)
    finally:
        missing=[path for path,ok in requests+isolated if not ok]
        print('local misses',missing[:12],flush=True)
    assert not missing
    assert all(path.startswith('/sector-11/') for path,ok in isolated)
    print('PASS all chapters and isolated 11')
