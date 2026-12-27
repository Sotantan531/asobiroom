from browser import *
def run(p):
    stage(p);traces(p)
    click(p,'tsDoor');click(p,'tsPick');click(p,'tsGate0')
    launch(p);tune(p,0,134.4);cast(p)
    click(p,'tsFilm');stage(p,'tsLens')
    click(p,'tsImage')
    expect(p.locator('#tsDownload')).to_be_visible()
    fit(p);preview(p,'image-'+str(p.viewport_size['width']))
    slug=str(p.viewport_size['width'])
    for i,wh in enumerate([(1080,1080),(1080,1920),(1200,630)]):
        if i:click(p,'tsAspect'+str(i))
        expect(p.locator('#tsDownload')).to_be_visible()
        assert p.eval_on_selector('#tsPreview','c=>[c.width,c.height]')==list(wh)
        with p.expect_download() as job: click(p,'tsDownload')
        file=out/('photo-'+slug+'-'+str(i)+'.png')
        job.value.save_as(file);assert file.stat().st_size>5000
        print('PASS',file.name,file.stat().st_size,flush=True)
    click(p,'tsClose')
    if p.locator('#tsVideo').is_visible():
        click(p,'tsVideo')
        video=p.locator('video')
        expect(video).to_be_visible(timeout=32000)
        preview(p,'video-'+slug)
        with p.expect_download() as job:p.get_by_text('動画を保存',exact=True).click()
        outname='film-'+slug+Path(job.value.suggested_filename).suffix
        job.value.save_as(out/outname);assert (out/outname).stat().st_size>8000
        print('PASS',outname,(out/outname).stat().st_size,flush=True)
if __name__=='__main__':
    with suite.browser(gl='gl' in sys.argv) as b:
        for size in [SIZES[0],SIZES[1]]:
            if 'pc' in sys.argv and size[0]<900 or 'mobile' in sys.argv and size[0]>900:continue
            with suite.tab(b,path,size) as p:run(p)
