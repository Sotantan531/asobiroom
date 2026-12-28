"""Exercise the archived compatibility tests against the actual DEV URLs.
Adapt origin, relocated vendor and screenshot folder without editing the tests.
"""
import sys
import importlib.util
from pathlib import Path
from playwright.sync_api import sync_playwright
from portal_fixture import portal,launch,page


class NamedShots:
    def __init__(self,p,out):
        self._page=p
        self.out=out
        self.context=self

    def new_cdp_session(self,p):
        assert p is self
        return self._page.context.new_cdp_session(self._page)

    def __getattr__(self,n):
        return getattr(self._page,n)

    def screenshot(self,*,path,**options):
        return self._page.screenshot(path=self.out/Path(path).name,**options)


class ExistingPage:
    def __init__(self,p):
        self._page=p

    def new_page(self,**options):
        if 'viewport' in options:
            self._page.set_viewport_size(options['viewport'])
        return self._page


def script(root,name,url):
    source=Path(root)/'ops'/('test-travelers'+name+'.py')
    spec=importlib.util.spec_from_file_location('travelers_legacy',source)
    suite=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(suite)
    suite.ORIGIN=url+'/dev/'
    return suite


def run(root,bundle,out,steps):
    out=Path(out)
    out.mkdir(parents=True,exist_ok=True)
    with portal(root,bundle) as (url,_,broken),sync_playwright() as pw:
        browser=launch(pw)
        try:
            if not steps or 'courses' in steps:
                suite=script(root,'',url)
                with page(browser,url,ready=False) as (p,errors):
                    try: suite.exercise(NamedShots(p,out))
                    except Exception:
                        p.screenshot(path=out/'course-failure.png')
                        print(errors,flush=True)
                        raise
                print('PASS archived browser suite',flush=True)
            if not steps or 'glyphs' in steps:
                suite=script(root,'-glyphs',url)
                assert suite.PREPARE.count('../billiards/vendor/')==1
                suite.PREPARE=suite.PREPARE.replace('../billiards/vendor/','./vendor/')
                suite.Path=lambda value:out/Path(value).name
                with page(browser,url,ready=False) as (p,_):
                    suite.run(ExistingPage(p))
                print('PASS archived glyph comparison',flush=True)
            assert not broken,broken
        finally:browser.close()


if __name__=='__main__':
    run(*sys.argv[1:4],sys.argv[4:])
