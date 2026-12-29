"""Measure the current game map and publish verified, offline SVG/PNG/HTML."""
from pathlib import Path
from xml.etree import ElementTree as ET
from base64 import b64encode
import argparse
import csv
import html
import json
import os
import re
import shutil
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).parent.resolve()
GAME = ROOT.parents[2] / 'sector-11'
DEFAULT = ROOT.parents[3] / 'sector-11-review' / 'maps'
SVG = '{http://www.w3.org/2000/svg}'
MEMORY = 'http://127.0.0.1:41239/'
LICENSE = (GAME / 'interface/OFL.txt').read_text().replace('Sector11 Mincho', 'Sector11 Atlas', 1)
assert 'SIL OPEN FONT LICENSE Version 1.1' in LICENSE


def lettering(pages, viewer):
    texts = [viewer]
    for p in pages:
        doc = ET.fromstring(p['svg'])
        for tag in ['text', 'title', 'desc']:
            texts.extend(t.text or '' for t in doc.iter(SVG + tag))
    characters = ''.join(sorted(set(''.join(texts))))
    proc = subprocess.run([os.getenv('FONT_PYTHON', '/usr/bin/python3'), ROOT / 'subset.py'],
                          input=characters.encode(), stdout=subprocess.PIPE, check=True)
    return b64encode(proc.stdout).decode('ascii')


def save_drawings(pages, viewer, survey, dest):
    face = lettering(pages, viewer)
    tabs, templates = [], []
    for i, page in enumerate(pages):
        name, file, drawing = page['name'], page['file'], page['svg']
        standalone = drawing.replace('@@FONT@@', face)
        standalone = standalone.replace('</svg>', f'<metadata>{html.escape(LICENSE)}</metadata></svg>')
        doc = ET.fromstring(standalone)
        page['width'], page['height'] = int(doc.get('width')), int(doc.get('height'))
        (dest / f'{file}.svg').write_text(standalone)
        inline = re.sub(r'@font-face\{[^}]+\}', '', drawing)
        level = f' data-level="{page["level"]}"' if 'level' in page else ''
        tabs.append(f'<button type="button" data-index="{i}">{name}</button>')
        templates.append(f'<template data-file="{file}"{level}>{inline}</template>')
    values = {'NAV': ''.join(tabs), 'PAGES': '\n'.join(templates), 'LICENSE': html.escape(LICENSE),
              'ROOMS': json.dumps(survey['rooms'], ensure_ascii=False).replace('<', '\\u003c'),
              'FONT': face, 'X': str(survey['floorPlan']['origin'][0]),
              'Z': str(survey['floorPlan']['origin'][1]), 'UNIT': str(survey['floorPlan']['pixelsPerMetre'])}
    for key, value in values.items():
        viewer = viewer.replace(f'@@{key}@@', value)
    assert not re.search('@@[A-Z]+@@', viewer)
    (dest / 'index.html').write_text(viewer)
    (dest / 'OFL.txt').write_text(LICENSE)


def tables(survey, dest):
    rooms = {r['id']: r['code'] + ' ' + r['name'] for r in survey['rooms']}
    (dest / 'survey.json').write_text(json.dumps(survey, ensure_ascii=False, separators=(',', ':')) + '\n')
    with (dest / 'coordinates.csv').open('w', encoding='utf-8-sig', newline='') as output:
        out = csv.writer(output)
        out.writerow(['ID', '階', '室', '地点', '組', 'X (m)', 'Y (m)', 'Z (m)',
                      '操作位置の例 X (m)', '足元 Y (m)', '操作位置の例 Z (m)'])
        for q in survey['sites'] + survey['starts']:
            deck = {-1: 'B1', 0: '1F', 1: '2F'}[q['level']]
            approach = q.get('approach', {})
            xyz = [round(approach[axis], 4) if axis in approach else '' for axis in 'xyz']
            out.writerow([q['id'], deck, rooms.get(q.get('room'), ''), q['name'], q.get('group'),
                          q['x'], q['y'], q['z'], *xyz])


def test_viewer(page, pages):
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto(MEMORY + 'index.html')
    page.evaluate('document.fonts.ready')
    assert page.locator('aside button').count() == 30
    page.locator('#groundIndex button').nth(11).click()
    if not page.locator('main [data-room="library"].marked').is_visible():
        errors.append('Index link to library')
    # Intercept only the in-memory Blob to test both export states. A
    # navigation or disk download is unnecessary for the local file.
    export = """async()=>{
        const make=URL.createObjectURL, click=HTMLAnchorElement.prototype.click;
        let output;
        URL.createObjectURL=blob=>{output=blob;return make(blob)};
        HTMLAnchorElement.prototype.click=()=>{};
        try{ document.querySelector('#download').click() }
        finally{ URL.createObjectURL=make;HTMLAnchorElement.prototype.click=click }
        const bytes=await output.text();
        const xml=new DOMParser().parseFromString(bytes,'image/svg+xml');
        return {points:xml.querySelectorAll('[data-point]').length,
                valid:!xml.querySelector('parsererror')&&bytes.includes('data:font/woff2;base64,')
                  &&bytes.includes('SIL OPEN FONT LICENSE')};
    }"""
    plain = page.evaluate(export)
    page.locator('#sites').click()
    page.locator('#hunters').click()
    rich = page.evaluate(export)
    if not plain['valid'] or not rich['valid'] or plain['points'] != 1 or rich['points'] <= plain['points']:
        errors.append('Map layer export')
    page.locator('#sites').click()
    page.locator('#hunters').click()
    for w, h in [(1366, 768), (844, 390), (390, 844)]:
        page.set_viewport_size({'width': w, 'height': h})
        for i, plate in enumerate(pages):
            page.locator('nav button').nth(i).click()
            dom = page.evaluate("""() => {
              const svg=document.querySelector('main svg'),r=svg.getBoundingClientRect();
              const frame=document.getElementById('viewport').getBoundingClientRect();
              return {title:svg.getAttribute('aria-label'),inside:r.x>=frame.x-1&&r.y>=frame.y-1&&
                r.bottom<=frame.bottom+1&&r.right<=frame.right+1,
                noOverflow:document.body.scrollWidth<=innerWidth+1&&document.body.scrollHeight<=innerHeight+1};
            }""")
            if not dom['inside'] or not dom['noOverflow']:
                errors.append(f"Viewer layout {w}×{h} {plate['name']} {dom}")
        page.locator('nav button').nth(1).click()
        for key, target in [('sites', '.sites'), ('hunters', '.hunters'), ('routes', '.routes')]:
            item = page.locator('#' + key)
            group = page.locator('main ' + target).first
            old = group.is_visible()
            item.click()
            if old == group.is_visible():
                errors.append('Layer failed ' + key)
            item.click()
        page.locator('#wide').click()
        page.locator('[data-zoom="1"]').click()
        if not page.locator('main').evaluate('e=>e.scrollWidth>e.clientWidth'):
            errors.append(f'Zoom failed {w}×{h}')
        page.locator('#fit').click()
        page.keyboard.press('ArrowRight')
        if page.locator('nav [aria-pressed="true"]').inner_text() != '2F':
            errors.append('Page key')
    return errors


def render(survey, pages, dest):
    inspect = (ROOT / 'inspect.js').read_text()
    errors = []
    with sync_playwright() as p:
        chromium = os.getenv('CHROMIUM', shutil.which('chromium'))
        browser = p.chromium.launch(executable_path=chromium, args=[
            '--disable-webgl', '--disable-gpu', '--font-render-hinting=none',
            '--disable-background-networking',
        ])
        page = browser.new_page(device_scale_factor=1)
        # Fulfil the exact bytes in memory. Do not open a listening port,
        # connect to a server or depend on browser file URL permissions.
        local = {MEMORY + f'{p["file"]}.svg': dest / f'{p["file"]}.svg' for p in pages}
        local[MEMORY + 'index.html'] = dest / 'index.html'
        def load(route):
            target = local.get(route.request.url)
            if target:
                mime = 'image/svg+xml' if target.suffix == '.svg' else 'text/html'
                route.fulfill(body=target.read_bytes(), content_type=mime + '; charset=utf-8')
            elif route.request.url == MEMORY + 'favicon.ico':
                route.fulfill(status=204)
            else:
                route.abort()
        page.route(re.compile('^https?://'), load)
        counts = []
        for plate in pages:
            page.set_viewport_size({k: plate[k] for k in ['width', 'height']})
            file = plate['file']
            page.goto(MEMORY + f'{file}.svg')
            page.evaluate('document.fonts.ready')
            audit = page.evaluate(inspect, {'level': plate.get('level'), 'name': plate['name'], 'survey': survey})
            counts.append(audit['text'])
            for issue in audit['error']:
                errors.append(file + ': ' + issue)
                print(file, issue, flush=True)
            page.screenshot(path=dest / f'{file}.png')
            print(f'{file}   {plate["width"]} × {plate["height"]}   {audit["text"]} text elements', flush=True)
        errors.extend(test_viewer(page, pages))
        version = browser.version
        browser.close()
    if errors:
        raise RuntimeError('\n'.join(errors[:50]))
    report = {'revision': survey['revision'], 'chromium': version, 'textElements': counts,
              'rooms': len(survey['rooms']), 'slabs': len(survey['slabs']), 'sites': len(survey['sites']),
              'doors': len(survey['doors']), 'gates': len(survey['gates']), 'stairs': len(survey['stairs']),
              'edges': len(survey['connections']), 'reach': [len(s['rooms']) for s in survey['stages']],
              'routesMetres': [p['metres'] for p in survey['routes']],
              'viewerViewports': ['1366×768', '844×390', '390×844']}
    print(json.dumps(report, ensure_ascii=False))
    (dest / 'checks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=DEFAULT)
    dest = parser.parse_args().out.resolve()
    if GAME in dest.parents or dest == GAME:
        raise ValueError('Review material must stay outside the game')
    data = json.loads(subprocess.check_output(['node', ROOT / 'build.mjs'], cwd=ROOT))
    pages, survey = data['pages'], data['survey']
    dest.mkdir(parents=True, exist_ok=True)
    save_drawings(pages, (ROOT / 'atlas.html').read_text(), survey, dest)
    tables(survey, dest)
    render(survey, pages, dest)


if __name__ == '__main__':
    main()
