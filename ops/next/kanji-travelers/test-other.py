"""Exercise the actual candidate on Firefox or WebKitGTK with no external requests."""
import json
import sys
from pathlib import Path

from lab_browser import check
from portal_fixture import portal, mount


def exercise(t, root):
    t.size(1024, 768)
    t.visit(root+'/test-login')
    t.visit(root+mount+'?test=1')
    t.wait('!!window.kt', 35)
    t.snap('menu')

    def step(ms,phase):
        t.js("""(()=>{
          window.done=false;
          kt.step("""+str(ms)+""").then(()=>window.done=true);
          return true
        })()""")
        t.wait('window.done',60)
        assert t.js("kt.state().phase")==phase,(phase,t.js("kt.state()"))

    def frame(key):
        t.js("""(()=>{
          window.ready=false;
          let n=3;
          const paint=()=>{
            kt.step(0).then(()=>{
              const gl=document.querySelector('#stage>canvas').getContext('webgl2');
              gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
              if(--n>0)return requestAnimationFrame(paint);
              window.ready=true;
            })
          };
          requestAnimationFrame(paint);
          return true
        })()""")
        t.wait('window.ready',60)
        t.snap(key)

    t.click('#to-gallery')
    t.wait('!!document.querySelector(".turntable canvas")',60)
    t.click('[data-rotate="front"]')
    t.click('.model-items button:nth-child(2)')
    t.snap('model')
    t.click('#atlas-back')
    t.click('#to-study')
    t.wait('!!document.querySelector(".word-form input")')
    t.js("""(()=>{
      const input=document.querySelector('.word-form input');
      input.value='ｻｸﾗ 春';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      return true
    })()""")
    t.click('.word-row summary')
    assert t.js("document.querySelectorAll('.word-row').length")==1
    t.snap('search')
    t.click('[data-id="kt-桜"]>button')
    t.wait("kt.state().phase==='intro'",90)
    step(2400,'play')
    assert t.js("kt.state().left")==16000
    step(2700,'play')
    frame('lesson')
    t.click('#pause')
    t.click('#study-help button:nth-child(3)')
    step(18000,'pause')
    t.snap('clue')
    t.click('#resume')
    assert t.js("kt.state().left")==13300
    t.js("""(()=>{
      for(const kana of 'さくら'){
        const b=[...document.querySelectorAll('#keys button')].find(el=>el.textContent===kana);
        b.click();
      }
      return true
    })()""")
    assert t.js("kt.state().input")=='さくら'
    t.click('#go')
    step(499,'play')
    step(1,'win')
    step(1500,'result')
    t.snap('result')
    t.click('#result .back')
    t.size(390,844)
    t.click('#to-daily')
    t.wait('!!document.querySelector("#launch-route")')
    t.snap('daily')
    t.click('#launch-route')
    t.wait("kt.state().phase==='travel'",90)
    step(1650,'intro')
    step(2400,'play')
    step(1200,'play')
    assert t.js('kt.state().mission')=='route'
    frame('route')
    assert not t.js("Object.keys(localStorage).some(k=>k.startsWith('kt.'))")
    print('PASS menu / display model / kana / pause / lesson / result / first crossing')


source, bundle, out, kind = sys.argv[1:5]
with portal(source,bundle,csp=True) as (root,hits,broken), check(kind,out) as t:
    exercise(t,root)
    assert not broken,broken
