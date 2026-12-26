"""Compile the illustrated, offline minigame guide from game sources.
python tools/guide.py test-results/ASOBI-ISLAND-70.html [--check]
This output is a companion document. It is never bundled into the game.
"""
import argparse
import base64
import json
import os
import subprocess
from pathlib import Path
from html import escape

parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
out = args.output.resolve()
out.parent.mkdir(parents=True, exist_ok=True)
subprocess.run(["node","--import","tsx","tools/catalog.ts",str(out.with_suffix(".games.json"))],check=True)
games = json.loads(out.with_suffix(".games.json").read_text())
assert len(games) == 70
themes = list(dict.fromkeys(t for g in games for t in g["related"]))
assert len(themes) == 20

def data(path):
    mime = "font/woff2" if path.endswith(".woff2") else "image/webp"
    return f'data:{mime};base64,' + base64.b64encode(Path("public",path).read_bytes()).decode("ascii")

def card(g):
    g = {k:escape(v) if isinstance(v,str) else v for k,v in g.items()}
    n = g['id']
    keys = int(bool(g['primary'])) + int(bool(g['secondary']))
    codes = ' '.join(str(themes.index(key)) for key in g["related"])
    labels = ''.join(f'<button type="button" data-theme="{themes.index(key)}">{escape(key)}で見比べる</button>' for key in g['related'])
    return f"""<figure data-id="{n}" data-area="{g['area']}" data-new="{int(g['fresh'])}" data-keys="{keys}" data-codes="{codes}">
    <details><summary><img alt="" src="{data(f'captures/{n}.webp')}" width="640" height="360">
      <strong><em>{g['number']}</em>{g['title']}</strong>
      <small>{g['areaName']}<span>{g['category']}</span></small></summary>
      <article><h3>{g['aim']}</h3>
        <p class="keys">{g['controls']}</p>
        <p>{g['tip']}</p>
        <h4>勝負どころ</h4><p>{g['decision']}</p>
        <h4>逆転のコツ</h4><p>{g['comeback']}</p>
        <p class="again">{g['again']}</p>
        <footer>{labels}</footer>
      </article>
    </details></figure>"""

template=Path('tools/guide.html').read_text()
doc=(template.replace('@@FONT@@',data('fonts/island.woff2'))
     .replace('@@FACES@@',''.join(f'<img alt="" src="{data(f"art/portraits/{n}.webp")}">' for n in range(4)))
     .replace('@@THEMES@@',''.join(f'<option value="{i}">{escape(name)}</option>' for i,name in enumerate(themes)))
     .replace('@@GAMES@@',''.join(card(g) for g in games))
     .replace('</body>', '<script type="text/plain" id="font-license">'+Path("public/fonts/m-plus-rounded-1c.txt").read_text()+'</script>\n</body>'))
assert '@@' not in doc and 'font-license' in doc
out.write_text(doc)
print("guide",out.stat().st_size,"bytes",flush=True)
if not args.check:
    raise SystemExit

from playwright.sync_api import sync_playwright
shots=out.parent/'screenshots'
shots.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--disable-gpu'])
    p=b.new_page(viewport={'width':1440,'height':855})
    errors=[]
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.set_content(doc,timeout=90000)
    p.evaluate("()=>document.fonts.ready")
    assert p.evaluate("Array.from(document.images).every(i=>i.complete && i.naturalWidth===(i.closest('figure')?640:448))")
    p.screenshot(path=shots/'guide.jpg',quality=94)
    p.get_by_role('button',name='新着35').click()
    assert p.locator('figure:visible').count()==35
    p.fill('input','パックバトル')
    assert p.locator('figure:visible').count()==1
    p.locator('figure:visible summary').click()
    p.locator('details[open] footer button').first.click()
    assert p.locator('figure:visible').count()==3
    assert p.locator('figure:visible details[open]').count()==3
    p.screenshot(path=shots/'compare.jpg',quality=94)
    for i in range(len(themes)):
        p.select_option('#theme',value=str(i))
        assert p.locator('figure:visible details[open]').count()==sum(themes[i] in g['related'] for g in games)
    p.locator('#reset').click()
    assert p.locator('figure:visible').count()==70
    for n in range(3):
        p.select_option('#keys',value=str(n))
        assert p.locator('figure:visible').count()==sum(bool(g['primary'])+bool(g['secondary'])==n for g in games)
    p.locator('#reset').click()
    p.fill('input','７０')
    assert p.locator('figure:visible').count()==1
    p.locator('figure:visible summary').click()
    p.set_viewport_size({'width':390,'height':844})
    p.screenshot(path=shots/'guide-phone.jpg',quality=94,full_page=True)
    p.locator('#reset').click()
    for w in [320,375,768,844,1180,1440]:
        p.set_viewport_size({'width':w,'height':812})
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),w
    p.set_viewport_size({'width':1550,'height':560})
    p.evaluate("document.body.className='proof';document.querySelectorAll('details').forEach(d=>d.open=false)")
    for n,ids in [('01',range(1,21)), ('21', range(21,41)), ('41',range(41,61)), ('61',range(61,71))]:
        p.evaluate("""ids=>{document.querySelector('header b').textContent=ids[0]+'  –  '+ids.at(-1);
            document.querySelectorAll("figure").forEach(f=>f.hidden=!ids.includes(Number(f.dataset.id)));
            window.scrollTo(0,0);}""",list(ids))
        p.screenshot(path=shots/('gallery-'+n+'.jpg'),quality=93,full_page=True)
    assert not errors,errors
    print('All images, searches, 20 comparisons, controls and mobile layouts passed.')
    b.close()
