"""Export actual local play. PNG dimensions, QR destination, video and privacy."""
from flow import *
import subprocess

def media(p,prefix):
    p.add_init_script("""localStorage.setItem("asobiroom-player-v1", JSON.stringify({name:"試走班"}))""")
    visit(p)
    desk(p);click(p,'#skyDaily')
    for i in range(5):
        depart(p,i%2)
        answer(p,elapsed=1400,keyboard=True)
        arrive(p,True,i)
    page(p,'result');earned(p,1)
    journal=get(p,key)
    click(p,'#skyWatch');scene(p,'film')
    for i in range(4):
        if i:click(p,'#skyAngle')
        capture(p,prefix+'final'+str(i))
    click(p,'#skyAngle')
    p.select_option('#skyScene','2')
    p.select_option('#skyMarks',label='決定')
    for i in range(4):
        if i:click(p,'#skyAngle')
        capture(p,prefix+'camera'+str(i))
    click(p,'#skyAngle')
    click(p,'#skyPhoto')
    expect(p.locator('#skyBooth')).to_be_visible()
    expect(p.locator('#skyPrintName')).not_to_be_checked()
    link=p.locator('#skyBooth input[readonly]').input_value()
    assert link.startswith(origin+path+'#line=') and len(link)<134
    assert '試走班' not in link
    expect(p.locator('#skyDownload')).to_be_visible()
    raw=p.locator('#skyPrint').evaluate('e=>e.toDataURL().length')
    click(p,'#skyPrintName');expect(p.locator('#skyDownload')).to_be_visible()
    assert p.locator('#skyPrint').evaluate('e=>e.toDataURL().length')!=raw
    click(p,'#skyPrintName')
    assert p.locator('#skyPrint').evaluate('e=>e.toDataURL().length')==raw
    paths=[]
    for i,shape in enumerate([(1080,1080),(1080,1920),(1200,630)]):
        click(p,'#skyAspect'+str(i))
        expect(p.locator('#skyDownload')).to_be_visible()
        assert p.locator('#skyPrint').evaluate('e=>[e.width,e.height]')==list(shape)
        capture(p,prefix+'booth'+str(i))
        with p.expect_download() as dl:
            click(p,'#skyDownload')
        dest=out/(prefix+str(i)+'.png')
        dl.value.save_as(dest)
        assert dest.stat().st_size>40000
        paths.append(dest)
    click(p,'#skyLink')
    p.wait_for_function('document.body.innerText.includes("コピーしました")||!document.querySelector("#skyBooth input[readonly]").hidden')
    click(p,'#skyDone')
    expect(p.locator('#skyBooth')).to_have_count(0)
    print('PASS real frames, nickname disabled, 3 PNG exports, copy action')
    if 'video' in sys.argv:
        start=p.input_value('#skyCursor')
        click(p,'#skyVideo')
        modal=p.locator('[data-next-modal]')
        expect(modal.locator('video')).to_be_visible(timeout=45000)
        snap(p,prefix+'video')
        with p.expect_download() as dl:
            modal.get_by_text('動画を保存',exact=True).click()
        dest=out/(prefix+Path(dl.value.suggested_filename).suffix.lstrip('.')+'-journey'+Path(dl.value.suggested_filename).suffix)
        dl.value.save_as(dest)
        assert dest.stat().st_size>8000
        modal.locator('button.close').click()
        assert p.input_value('#skyCursor')==start
        print('PASS video export and seek restore',dest)
    assert get(p,key)==journal and json.loads(get(p,diary))['n']==1
    click(p,'#skyReturn');page(p,'result');click(p,'#skyStationHome');click(p,'#skyBack')
    p.goto(link.replace('/#','/?test=1#'))
    scene(p,'home');desk(p)
    click(p,'#skyAccept');page(p,'branch')
    assert p.locator('#skyRoute0').count()==1 and not p.locator('#skyRoute1').count()
    print('PASS compact invitation',link)
    return link,paths

def check_files(link,paths):
    from PIL import Image, ImageStat
    import zxingcpp
    for dest,dims in zip(paths,[(1080,1080),(1080,1920),(1200,630)]):
        with Image.open(dest) as image:
            assert image.size==dims
            qr=zxingcpp.read_barcode(image)
            assert qr and qr.text==link
            assert max(ImageStat.Stat(image).stddev)>20
            print('PASS decoded',dest.name,dims)

if __name__=='__main__':
    gl='gl' in sys.argv
    size=sizes[0] if 'pc' in sys.argv else sizes[1]
    prefix='share-'+str(size[0])+('-gl-' if gl else '-ink-')
    with browser(gl) as b,tab(b,size,go=False,motion=True) as p:
        link,paths=media(p,prefix)
    check_files(link,paths)
