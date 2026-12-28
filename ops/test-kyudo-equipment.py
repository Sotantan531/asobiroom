"""Check equipment persistence through real UI changes and page reloads.

Offline, no HTTP server. Use --preview /tmp/preview/site to inspect a built
dev bundle. With --gl, Chromium uses SwiftShader instead of MeshRaster.
"""
import argparse
import os
from pathlib import Path
import re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright


parser = argparse.ArgumentParser()
parser.add_argument('--gl', action='store_true')
parser.add_argument('--preview', type=Path)
args = parser.parse_args()
root = (args.preview or Path(__file__).resolve().parents[1]).resolve()
out = Path(os.environ.get('KYUDO_SHOTS', '/tmp/kyudo-equipment'))
out.mkdir(parents=True, exist_ok=True)
origin = 'https://local-equipment.invalid'
errors = []


def intercept(route):
    if not route.request.url.startswith(origin + '/'):
        return route.abort()
    file = (root / urlsplit(route.request.url).path.lstrip('/')).resolve()
    if not file.is_relative_to(root) or not file.is_file():
        return route.fulfill(status=404)
    if file.name == 'kyudo.html' and not args.preview:
        body = file.read_text().replace('data-game="kyudo"', 'data-game="kyudo" data-experimental')
        body = re.sub(r'<script\b[^>]*src="/asobi-(?:player|activity)\.js[^"]*"></script>', '', body)
        return route.fulfill(body=body, content_type='text/html; charset=utf-8')
    return route.fulfill(path=file)


def open_room():
    page.locator('#customOpen').click(timeout=60000)
    assert page.locator('#custom').is_visible()
    assert not page.locator('#motion-lab').count()


def values():
    keys = ['editLane', 'bowSize', 'bowString', 'bowMaterial', 'drawWeight', 'arrowMaterial', 'finish']
    return page.evaluate('keys=>keys.map(k=>document.getElementById(k).value)', keys)


def save_shot(name):
    page.wait_for_function('document.getElementById("world").width > 1')
    page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
    page.screenshot(path=out / (name + '.png'))


def check_bow_layout():
    # Ensure the close button only occupies header space and leave room for
    # the native drop-down arrow after the longest length and model names.
    issues = page.evaluate("""()=>{
      const drawer=document.querySelector('#custom');
      const title=drawer.querySelector('.drawer-head');
      const failures=[];
      const ctx=document.createElement('canvas').getContext('2d');
      for(const id of ['bowMaterial','drawWeight','bowString','bowSize']){
        const el=document.getElementById(id);
        el.scrollIntoView({block:'center'});
        const r=el.getBoundingClientRect(),head=title.getBoundingClientRect();
        const close=document.querySelector('#closeDrawer').getBoundingClientRect();
        if(close.bottom>head.bottom||r.top<head.bottom||r.bottom>drawer.getBoundingClientRect().bottom){
          failures.push(id+' overlaps the drawer header or edge');
        }
        const css=getComputedStyle(el);
        ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
        const available=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-20;
        for(const opt of el.options){
          if(ctx.measureText(opt.text).width>available) failures.push(id+' too narrow for '+opt.text);
        }
      }
      return failures;
    }""")
    assert not issues, issues


with sync_playwright() as p:
    flags = ['--disable-dev-shm-usage']
    flags += ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] if args.gl else ['--disable-webgl']
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'), args=flags)
    page = browser.new_page(viewport={'width': 1040, 'height': 765}, service_workers='block')
    page.route('**/*', intercept)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: print(m.text[:250]) if m.type == 'error' else None)
    # A previous installation without size and string data must still load.
    page.add_init_script("""if(!localStorage.getItem('asobiroom-kyudo-equipment-v1')){
      localStorage.setItem('asobiroom-kyudo-audio-v1','0');
      localStorage.setItem('asobiroom-kyudo-equipment-v1',JSON.stringify({
        lanes:3,weight:18,bow:'carbon',arrow:'dural',college:'G',quality:'low'
      }));
    }""")
    page.goto(origin + '/kyudo.html')
    open_room()
    assert values() == ['0', 'nami', 'kise', 'sojin', '18', 'dural', 'urushi'], values()
    base = page.locator('#speedStat').inner_text()
    page.locator('#bowSize').select_option('nobi')
    page.locator('#bowString').select_option('yuki')
    assert '雪輪' in page.locator('#stringNote').inner_text()
    assert page.locator('#speedStat').inner_text() == base
    check_bow_layout()
    save_shot('equipment-nobi-yuki')
    page.locator('#custom .fold summary').filter(has_text='手の内').click()
    page.locator('#arrowMaterial').select_option('carbon')
    assert page.locator('#speedStat').inner_text() != base
    page.locator('#finish').select_option('natural')
    page.locator('#drawWeight').select_option('16')
    page.locator('#bowMaterial').select_option('chikucho')
    first = ['0', 'nobi', 'yuki', 'chikucho', '16', 'carbon', 'natural']
    assert values() == first, values()
    page.locator('#editLane').select_option('1')
    page.locator('#bowString').select_option('kohaku')
    second = ['1', 'nami', 'kohaku', 'sojin', '18', 'carbon', 'natural']
    assert values() == second, values()
    assert '琥珀' in page.locator('#stringNote').inner_text()
    page.locator('#customClose').click()
    page.reload()
    open_room()
    assert values() == first, values()
    assert '雪輪' in page.locator('#stringNote').inner_text()
    save_shot('equipment-restored')
    page.locator('#editLane').select_option('1')
    assert values() == second, values()
    # A shooter can opt out of sharing shafts, vanes and thread with the team.
    page.locator('#custom .fold summary').filter(has_text='手の内').click()
    assert not page.locator('#ownArrows').is_checked()
    page.locator('#ownArrows').check()
    page.locator('#arrowMaterial').select_option('bamboo')
    page.locator('#featherChoices [data-value="blue"]').click()
    page.locator('#threadChoices [data-value="black"]').click()
    second[5] = 'bamboo'
    assert values() == second, values()
    save_shot('equipment-personal')
    # Reorder both shooters, then verify ownership across another reload.
    page.locator('#moveUp').click()
    assert values() == ['0', *second[1:]], values()
    page.locator('#closeDrawer').click()
    page.set_viewport_size({'width': 390, 'height': 810})
    page.reload()
    open_room()
    assert values() == ['0', *second[1:]], values()
    assert page.locator('#ownArrows').is_checked()
    for color, value in [('feather', 'blue'), ('thread', 'black')]:
        assert page.locator('#' + color + 'Choices [aria-pressed=true]').get_attribute('data-value') == value
    page.locator('#editLane').select_option('1')
    assert values() == ['1', *first[1:]], values()
    assert not page.locator('#ownArrows').is_checked()
    check_bow_layout()
    save_shot('equipment-phone')
    page.set_viewport_size({'width': 810, 'height': 390})
    check_bow_layout()
    save_shot('equipment-landscape')
    page.set_viewport_size({'width': 640, 'height': 320})
    check_bow_layout()
    save_shot('equipment-compact')
    page.locator('#closeDrawer').click()
    assert not errors, errors
    browser.close()
    print('弓具室・旧データ・弓の長さ・弦・矢・弓力・選手入替・再読み込み OK', out)
