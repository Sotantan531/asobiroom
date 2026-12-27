from harness import *
prefix='base-' if base else 'revised-'
with browser(gl='cpu' not in sys.argv) as b:
    with tab(b,sizes[1],motion=False) as p:
        print('support',p.evaluate("""()=>{
          const c=document.createElement('canvas')
          const gl=c.getContext('webgl2',{failIfMajorPerformanceCaveat:true,antialias:true})
          if(!gl)return 'no fast context';
          const aa=gl.getContextAttributes().antialias;gl.getExtension('WEBGL_lose_context')?.loseContext();return 'accelerated '+aa;
        }"""),flush=True)
        for w,h in [sizes[1],sizes[0],sizes[2],sizes[3]]:
            p.set_viewport_size({'width':w,'height':h})
            p.wait_for_timeout(180)
            state=step(p,700,'home')
            print(w,'home',state,flush=True)
            snap(p,prefix+'home-'+str(w))
        p.set_viewport_size({'width':390,'height':844})
        p.wait_for_timeout(200)
        click(p,'#start')
        step(p,1800,'ask')
        step(p,3210,'ask')
        snap(p,prefix+'ask-390')
        print('PASS menu, scene, first question',flush=True)
