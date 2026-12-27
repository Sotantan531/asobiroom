from harness import *
def matrix():
    with suite.browser(gl=False) as b:
        with suite.tab(b,path,SIZES[1]) as p:
            bad=[]
            def sizes(label):
                for w,h in SIZES:
                    p.set_viewport_size({'width':w,'height':h});frame(p)
                    try:
                        no_overflow(p)
                        if label not in ['title','resume']:
                            assert p.evaluate("""()=>{
                              const view=document.getElementById('spireModel').getBoundingClientRect();
                              const side=document.getElementById('spireScroll').getBoundingClientRect();
                              const foot=document.getElementById('spireFoot').getBoundingClientRect();
                              return view.width>=210 && view.height>130 && side.width>=248 &&
                                  side.height>122 && foot.bottom<=innerHeight+1;
                            }""")
                            if label=='gates':
                                overlap=p.evaluate("""()=>{
                                  const tag=document.querySelector('#spireGateLabels b').getBoundingClientRect();
                                  const hp=document.querySelector('#spireHUD .spCard').getBoundingClientRect();
                                  return tag.left<hp.right && tag.top<hp.bottom;
                                }""")
                                assert not overlap,'gate label intersects HP'
                    except Exception as ex:
                        bad.append((label,(w,h),str(ex)[:144]))
                        print('ISSUE',bad[-1],flush=True)
                    if w in (320,568,768):snapshot(p,out/('matrix-'+str(w)+'-'+label+'.png'))
                p.set_viewport_size({'width':390,'height':844});frame(p);print('reflow',label,flush=True)
            p.wait_for_timeout(560)
            expect(p.locator('#spire')).to_be_visible();sizes('title')
            p.tap('#start');p.tap('#options button:first-child')
            before=get(p,career);p.reload();expect(p.locator('#resume')).to_be_visible()
            p.wait_for_timeout(560);sizes('resume')
            p.tap('#spire');check(p,'welcome')
            expect(p.locator('#spireCanvas')).to_have_attribute('data-engine','canvas')
            sizes('intro')
            p.tap('#spireStart');p.tap('#spireJob2');sizes('order')
            p.tap('#spireJob0');p.fill('#spireSeed','1');p.tap('#spireEnter');sizes('gates')
            p.tap('#spireMap');sizes('map')
            p.tap('#spireBack');p.tap('#spirePick0');sizes('ready')
            p.tap('#spireSpin');sizes('supply')
            p.tap('#spireBag');sizes('bag')
            p.tap('#spireApplyKit');p.tap('#spireProceed');sizes('clash')
            assert get(p,career)==before
            assert not bad,bad
            print('PASS 15 sizes x 10 screens / touch / legacy save / Canvas2D',flush=True)
if __name__=='__main__':matrix()
