"""Offline real-clock UI regression for the authenticated Sector 01–03 previews.

python3 -B ops/next/sector-common/test-series.py SERIES.json FIXTURES SHOTS [01 02 03]
SERIES contains sector-NN/ files. FIXTURES is a private directory with the
deployed shared and feature maps and the two Three.js r181 modules.
"""
from base64 import b64decode
from gzip import decompress
import json
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright, expect

from offline import ORIGIN, context, launch

series, fixture, shots = map(Path, sys.argv[1:4])
chapters = sys.argv[4:] or ['01', '02', '03']
shots.mkdir(exist_ok=True, parents=True)
measurements = {}
files = json.loads(series.read_text())
for path in ['common12.json', 'common-extra.json']:
    files.update(json.loads((fixture / path).read_text()))
for file in ['three.module.min.js', 'three.core.min.js']:
    files['billiards/vendor/' + file] = (fixture / file).read_text()
extras = json.loads((fixture / 'feat12.json').read_text())
assets = {k.lstrip('/'): (mime, decompress(b64decode(v))) for k, (mime, v) in extras.items()}
base = Path(__file__).resolve().parents[1]
for folder in ('core', 'sector-common', 'sector-01', 'sector-02', 'sector-03'):
    for p in (base / folder).rglob('*'):
        if p.suffix in {'.js', '.css'}:
            files.setdefault('next/' + p.relative_to(base).as_posix(), p.read_text())

# Small landscape devices may scroll the menu or a dialog vertically. Check
# horizontal clipping and collisions in the content itself independently.
measure = """sel=>{
  const root=document.querySelector(sel);
  const bad=[], elements=[...root.querySelectorAll('button, a, h1, h2, input, select')]
    .filter(e=>e.getClientRects().length);
  const name=e=>e.id||e.name||e.innerText.trim().slice(0,18);
  const r=root.getBoundingClientRect();
  if(r.left<-.5||r.right>innerWidth+.5||root.scrollWidth>root.clientWidth+3)
    bad.push([sel,'width',root.clientWidth,root.scrollWidth]);
  for(const [i,e] of elements.entries()){
    const a=e.getBoundingClientRect();
    if(a.left<-.5||a.right>innerWidth+.5||e.scrollWidth>e.clientWidth+3)
      bad.push([name(e),'clipped',a.toJSON()]);
    for(const b of elements.slice(i+1)){
      const q=b.getBoundingClientRect();
      if(Math.min(a.right,q.right)>Math.max(a.left,q.left)+2 &&
         Math.min(a.bottom,q.bottom)>Math.max(a.top,q.top)+2)
        bad.push([name(e),name(b),'overlap']);
    }
  }
  if(sel==='#menu .hero'){
    const start=document.querySelector('#start').getBoundingClientRect();
    if(start.y<0||start.bottom>innerHeight+.5)bad.push(['start off screen',start.toJSON()]);
    if(Math.abs(start.width-r.width)>2)bad.push(['start width',start.width,r.width]);
    for(const svg of root.querySelectorAll('button svg,a svg')){
      const icon=svg.getBoundingClientRect();
      if(icon.width>40||icon.height>40)bad.push(['oversize icon',name(svg.parentElement)]);
    }
    const menu=document.querySelector('#menu');
    if(menu.scrollHeight>menu.clientHeight+2&&!['auto','scroll'].includes(getComputedStyle(menu).overflowY))
      bad.push(['unreachable controls',menu.scrollHeight,menu.clientHeight]);
  }
  const metrics={};
  for(const selector of ['h1','h2','#start','#guide','#settings','[aria-pressed="true"]','.primary','#back']){
    const el=root.querySelector(selector);
    if(!el?.getClientRects().length)continue;
    const {x,y,width,height}=el.getBoundingClientRect(),css=getComputedStyle(el);
    metrics[selector]={
      rect:[x,y,width,height].map(Math.round),
      font:css.fontSize,weight:css.fontWeight
    };
  }
  return [bad,metrics];
}"""


def exercise(browser, chapter, phone):
    width, height = (390, 844) if phone else (1366, 768)
    ctx, page, errors = context(browser, files, assets, width, height, phone)
    expect.set_options(timeout=45000)
    root = '/dev/' if chapter == '03' else '/dev/refresh/'
    guide = {'01': '#panel', '02': '#manual', '03': '#guideDialog'}[chapter]
    archive = {'01': '#sector-archive', '02': '#duty-archive', '03': '#read-case'}[chapter]
    episode = {'01': '#to-plant', '02': '#duty-select', '03': 'a[href="broadcast.html"]'}[chapter]
    panel = '#panel' if chapter == '01' else '#terminal'
    level = 'data-level' if chapter == '03' else 'data-difficulty'
    click = page.tap if phone else page.click

    def capture(name, selector=None):
        key = f"{chapter}-{page.viewport_size['width']}-{name}"
        page.screenshot(path=shots / (key + '.png'))
        if selector:
            issues, measurements[key] = page.evaluate(measure, selector)
            if issues:
                errors.append((key, issues))

    try:
        page.goto(ORIGIN + root + 'sector-' + chapter + '/')
        expect(page.locator('#start')).to_be_enabled(timeout=45000)
        expect(page.locator('#menu .hero h1')).to_contain_text(chapter)
        expect(page.locator('#menu .hero [' + level + ']')).to_have_count(3)
        for selector in ('#start', '#guide', '#settings', episode, archive):
            expect(page.locator('#menu .hero ' + selector)).to_be_visible()
            expect(page.locator('#menu .hero ' + selector)).to_be_enabled()
        expect(page.locator('asobi-controls [data-panel=home]')).to_be_visible()
        capture('menu', '#menu .hero')
        if phone:
            for w, h in [(320, 568), (568, 320), (844, 390)]:
                page.set_viewport_size({'width': w, 'height': h})
                capture('menu', '#menu .hero')
            page.set_viewport_size({'width': width, 'height': height})
        for choice in ('hard', 'easy'):
            selection = '[' + level + '=' + choice + ']'
            click(selection)
            expect(page.locator(selection)).to_have_attribute('aria-pressed', 'true')
            expect(page.locator('[' + level + '][aria-pressed=true]')).to_have_count(1)
        click(archive)
        expect(page.locator('aside[data-sector-research] dialog')).to_be_visible()
        click('aside[data-sector-research] .top button')
        click('#guide')
        expect(page.locator(guide)).to_be_visible()
        expect(page.locator(guide + ' h2')).to_have_text('操作ガイド')
        capture('guide', guide)
        click(guide + ' .primary')
        expect(page.locator(guide)).to_be_hidden()
        click('#settings')
        expect(page.locator('#options')).to_be_visible()
        expect(page.locator('#options h2')).to_have_text('探索設定')
        capture('settings', '#options')
        sensitivity = page.locator('#options [name=sensitivity]')
        old = sensitivity.input_value()
        sensitivity.press('ArrowRight')
        assert sensitivity.input_value() != old
        click('#options .primary')
        expect(page.locator('#options')).to_be_hidden()
        click('#start')
        expect(page.locator('#hud')).to_be_visible()
        expect(page.locator('#menu')).to_be_hidden()
        assert page.locator('#menu').evaluate('menu=>menu.hidden')
        capture('play')
        assert not page.locator(panel).is_visible(), page.locator(panel + ' h2').inner_text()
        if phone:
            click('asobi-controls [data-panel=pause]')
            assert page.evaluate('AsobiRoom.clock.paused')
            click('asobi-controls [data-action=close]')
            page.wait_for_function('!AsobiRoom.clock.paused')
        page.keyboard.press('Escape')
        expect(page.locator(panel)).to_be_visible()
        expect(page.locator(panel + ' h2')).to_have_text('一時停止')
        capture('pause', panel)
        click('#back')
        expect(page.locator('#menu')).to_be_visible()
        expect(page.locator('#start')).to_be_enabled()
        assert not errors, errors
        print('PASS', chapter, width, 'titles, levels, guide, settings, start, pause, home', flush=True)
    finally:
        if errors:
            print(chapter, width, errors, flush=True)
        ctx.close()


with sync_playwright() as pw:
    browser = launch(pw)
    failures = []
    try:
        for chapter in chapters:
            for touch in (False, True):
                try:
                    exercise(browser, chapter, touch)
                except Exception as error:
                    failures.append((chapter, touch, str(error)))
                    print('FAIL', chapter, touch, error, flush=True)
    finally:
        browser.close()
        (shots / 'layout.json').write_text(json.dumps(measurements, indent=2))
    assert not failures, failures
    for width in [1366, 390, 320, 568, 844]:
        first = measurements[f'{chapters[0]}-{width}-menu']
        for chapter in chapters[1:]:
            actual = measurements[f'{chapter}-{width}-menu']
            assert actual == first, ('menu geometry', width, chapters[0], chapter, first, actual)
