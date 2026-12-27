"""Offline test of the portal's QA script. Optional --grid reads only the catalog markup."""
import argparse
import csv
import io
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
LATEST, OLD = 'a'*40, 'b'*40
SAMPLE = dict(date='2026/12/26 12:00:00', size='390×844', load=250, kib=51, errors=0, avg='59.7', low='49.9')
NOTE = '=SUM(1,2)\n"風の調整" テスト'
META = {
    'bowling': dict(revision=LATEST, bytes=123456, updated='2026-12-27', changes=['ピンを更新', '画面の回転']),
    'kyudo': dict(revision=LATEST, bytes=0, changes='風向き'),
    'grand-prix': dict(revision=LATEST, bytes='', changes=''),
}
PATHS = dict(bowling='/bowling/', kyudo='/kyudo.html', darts='/darts/')


def html(grid):
    if grid:
        # Never execute network or handler scripts from the source document.
        fixture = grid.read_text().split('<script>')[0]
        assert '<script' not in fixture and fixture.count('data-id=') == 47
    else:
        # Self-contained layout fixture for CI. The DEV catalog isn't public.
        fixture = '<section id="builds"><style>.game-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr))}</style>'
        sections = [
            ('fix', '修正中', ['bowling', 'kyudo', 'homerun-impact']),
            ('dev', '開発中', ['grand-prix', 'gymkhana']+['d'+str(i) for i in range(27)]),
            ('live', '公開済み', ['darts']+['g'+str(i) for i in range(14)]),
        ]
        for group,label,ids in sections:
            fixture += f'<h3 data-group="{group}">{label} <small>{len(ids)}作品</small></h3><div class="game-grid">'
            for slug in ids:
                title = {'bowling':'ポケット・ボウリング','kyudo':'弓道'}.get(slug,slug)
                path = '/dev/'+slug+'/' if slug!='gymkhana' else 'https://external.invalid/'
                fixture += f'<a class="tile" data-id="{slug}" href="{path}"><span><b>{title}</b><small>スポーツ</small></span></a>'
            fixture += '</div>'
    source = (HERE/'platform-qa.js').read_text()
    for key,value in [('/* catalog */ {}', PATHS),('/* dev builds */ {}',META)]:
        assert source.count(key) == 1
        source = source.replace(key,json.dumps(value,ensure_ascii=False).replace('<','\\u003c'))
    source = source.replace('PLATFORM_REVISION','c'*40)
    return ('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<style>body{font:14px system-ui}.tile{display:block}small{display:block}</style>'+fixture+
            '<script>('+source+')();</script></section></html>')


def check(browser, width, height, document, screenshot, measure):
    page = browser.new_page(viewport=dict(width=width,height=height),service_workers='block',has_touch=width<700,
                            locale='ja-JP')
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(7000)
    def local(r):
        u = urlsplit(r.request.url)
        if u.hostname == 'localhost' and u.path == '/dev/':
            return r.fulfill(content_type='text/html', body=document)
        if measure and u.hostname == 'localhost' and u.path.startswith('/dev/'):
            return r.fulfill(content_type='text/html',body='<title>QA loopback test</title>')
        errors.append('Unexpected request '+u.path)
        return r.abort()
    page.context.route('**/*',local)
    page.add_init_script("""if(location.pathname==='/dev/'&&!sessionStorage.seed) {
      const rows=new DOMParser().parseFromString("""+json.dumps(document.split('<script>')[0])+""",'text/html');
      const original=[...rows.querySelectorAll('a[data-id]')].map(a=>[a.dataset.id,a.getAttribute('href')]);
      for (const [id] of original){
        const saved={opaque:'keep-'+id};
        if (id==='bowling') Object.assign(saved,"""+json.dumps({'PC':'PASS','スマホ縦':'FAIL','タッチ':'対象外','version':OLD,'note':NOTE,'sample':SAMPLE})+""");
        if (id==='kyudo') Object.assign(saved,{"PC":"PASS","version":"aaaaaaaaaa"});
        if (id==='darts') saved.PC='PASS';
        localStorage.setItem('asobiroom.qa.v1.'+id,id==='gymkhana'?'{bad':JSON.stringify(saved));
      }
      sessionStorage.seed=JSON.stringify(localStorage);
      sessionStorage.original=JSON.stringify(original);
    }""")
    page.goto('http://localhost/dev/')
    assert not errors, errors
    assert page.evaluate("""JSON.stringify([...document.querySelectorAll('.qa a[data-id]')].map(a=>[a.dataset.id,a.getAttribute('href')]))===sessionStorage.original""")
    expect(page.locator('.qa')).to_have_count(47)
    counts=page.locator('.qa-counts')
    for key in ['47 / 47作品','799項目','未検証 794','FAIL 1','対象外 1','PASS 3','旧版 3','版未確認 1']:
        expect(counts).to_contain_text(key)
    search=page.locator('input[type=search]')
    def filter_by(label,value):
        page.get_by_label(label,exact=True).select_option(value)
    def reset():
        page.get_by_text('条件を解除',exact=True).click()
    def game(slug):
        return page.locator(f'.qa:has(a[data-id="{slug}"])')
    def download(name):
        with page.expect_download() as handle:
            page.get_by_text(name,exact=True).click()
        raw = handle.value.path().read_bytes()
        assert raw.startswith(b'\xef\xbb\xbf')
        return list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
    def state(slug):
        return page.evaluate('id=>JSON.parse(localStorage.getItem("asobiroom.qa.v1."+id))',slug)

    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    search.fill('ぼうりんぐ 風の調整')
    expect(page.locator('.qa:visible')).to_have_count(1)
    search.fill('ピンを更新')
    expect(page.locator('.qa:visible')).to_have_count(1)
    search.fill('PC FAIL')
    expect(counts).to_contain_text('0 / 47作品')
    search.fill('スマホ縦 FAIL')
    expect(counts).to_contain_text('1 / 47作品 · 1項目')
    reset()
    filter_by('すべての開発状態','開発中')
    expect(page.locator('.qa:visible')).to_have_count(29)
    reset()
    filter_by('すべての判定','対象外')
    expect(counts).to_contain_text('1 / 47作品 · 1項目')
    reset()
    filter_by('すべての確認項目','PC')
    filter_by('すべての判定','FAIL')
    expect(counts).to_contain_text('0 / 47作品')
    expect(page.get_by_text('表示中をCSV出力')).to_be_disabled()
    filter_by('すべての判定','PASS')
    filter_by('すべての検証版','最新')
    expect(page.locator('.qa:visible a[data-id]')).to_have_attribute('data-id','kyudo')
    reset()
    filter_by('すべての判定','FAIL')
    selected=download('表示中をCSV出力')
    assert len(selected)==1 and selected[0]['作品ID']=='bowling'
    assert selected[0]['QAメモ']=="'"+NOTE
    assert selected[0]['スマホ縦 版照合']=='旧版' and selected[0]['PC 検証版']==OLD
    assert selected[0]['専用容量（共有資産を除く・bytes）']=='123456'
    assert selected[0]['平均fps']==SAMPLE['avg'] and selected[0]['エラー数']=='0'
    all_rows=download('全件をCSV出力')
    assert len(all_rows)==47
    by_id={r['作品ID']:r for r in all_rows}
    assert by_id['darts']['最新DEV版']==''
    assert by_id['gymkhana']['端末保存']=='利用不可'
    assert by_id['kyudo']['専用容量（共有資産を除く・bytes）']=='0'
    assert page.evaluate('JSON.stringify(localStorage)===sessionStorage.seed')
    reset()
    search.fill('bowling')
    tile=game('bowling')
    tile.locator('summary').click()
    expect(tile.locator('select')).to_have_count(17)
    expect(tile.locator('textarea')).to_have_value(NOTE)
    expect(tile.get_by_text('コミット ↗')).to_have_attribute('href','https://github.com/Sotantan531/asobiroom/commit/'+LATEST)
    assert page.evaluate('JSON.stringify(localStorage)===sessionStorage.seed')
    tile.get_by_text('最新の版を記入',exact=True).click()
    assert state('bowling')['qaHistory']['PC']['version']==OLD
    expect(counts).to_contain_text('旧版 3')
    tile.get_by_role('button',name='PCを再確認済み').click()
    expect(counts).to_contain_text('旧版 2')
    tile.locator('select').nth(1).select_option('PASS')
    tile.locator('textarea').fill('レイアウト修正、検証中')
    tile.locator('summary').focus()
    stored=state('bowling')
    assert stored['PC']=='PASS' and stored['スマホ縦']=='PASS'
    assert stored['qaHistory']['PC']['version']==LATEST
    assert stored['qaHistory']['タッチ']['version']==OLD
    assert stored['sample']==SAMPLE and stored['opaque']=='keep-bowling'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if screenshot:
        page.screenshot(path=screenshot/f'qa-{width}.png')
    if measure:
        with page.context.expect_page() as popup:tile.get_by_text('別タブで15秒計測').click()
        tab=popup.value
        tab.bring_to_front()
        page.wait_for_function("JSON.parse(localStorage.getItem('asobiroom.qa.v1.bowling')).sample.revision",timeout=35000)
        assert state('bowling')['sample']['revision']==LATEST
        assert state('bowling')['スマホ縦']=='PASS'
        tab.close()
    page.reload()
    search.fill('レイアウト修正')
    expect(page.locator('.qa:visible')).to_have_count(1)
    expect(game('bowling').locator('summary')).to_contain_text('旧版 1')
    reset()
    game('gymkhana').locator('summary').click()
    expect(game('gymkhana').locator('textarea')).to_be_disabled()
    assert page.evaluate('''Object.entries(JSON.parse(sessionStorage.seed)).every(([k,v])=>k.endsWith('.bowling')||localStorage.getItem(k)===v)''')
    stale=game('kyudo')
    stale.locator('summary').click()
    expect(stale.locator('textarea')).to_be_enabled()
    page.evaluate("""localStorage.setItem('asobiroom.qa.v1.kyudo',JSON.stringify({note:'別タブ記入'}))""")
    stale.locator('select').first.select_option('FAIL')
    assert state('kyudo')=={'note':'別タブ記入'}
    expect(stale.locator('textarea')).to_be_disabled()
    assert not errors,errors
    page.close()
    print('PASS 47 QA',width,height,'popup',measure)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--grid',type=Path)
    parser.add_argument('--screens',type=Path)
    parser.add_argument('--measure',action='store_true')
    opts=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'))
        for w,h in [(320,568),(390,844),(1440,900)]:
            check(browser,w,h,html(opts.grid),opts.screens,opts.measure and w==1440)
        browser.close()
