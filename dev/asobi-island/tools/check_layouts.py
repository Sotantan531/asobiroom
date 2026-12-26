"""Fast layout regressions for every minigame. Run with local Vite on PORT.
Use actual copy, fonts and button styles, reserve the shared controls' height
and keep WebGL out of these measurements. Gameplay checks run separately.
"""
from playwright.sync_api import sync_playwright
import os

sizes = [(1066, 656), (1280, 720), (844, 390), (667, 375), (568, 320), (768, 668),
         (820, 872), (768, 1024), (390, 844), (320, 568), (540, 540), (462, 650)]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME","/usr/bin/chromium"))
    p = b.new_page()
    errors = []
    p.on("pageerror", lambda e:errors.append(str(e)))
    p.goto("http://127.0.0.1:"+os.getenv("PORT","5129")+"/tools/hud.html?fast")
    p.evaluate("""async()=>{
      const {brief}=await import('/src/ui/mini.ts');
      const {controls}=await import('/src/input.ts');
      const {podiumScreen,finalScreen}=await import('/src/ui/screens.ts');
      const {createMatch}=await import('/src/game/engine.ts');
      const {available,gameInfo}=await import('/src/mini/catalog.ts');
      await Promise.all(['screens','mini','events'].map(n=>import('/src/ui/'+n+'.css')));
      const u=document.querySelector('#ui');
      document.documentElement.dataset.asobiRoom='dev';
      const style=document.createElement('style');
      style.textContent='*,*:before,*:after{animation:none!important;transition:none!important}';
      document.head.append(style);
      u.textContent='表彰台　A　あいう';
      await document.fonts.ready;
      window.measureScreens=()=>{
        document.documentElement.style.setProperty('--asobi-bar',innerWidth<900?'48px':'56px');
        const groups={};
        const flag=(message,id)=>{(groups[message]??=[]).push(id)};
        const bounds=q=>u.querySelector(q).getBoundingClientRect();
        const overlap=(q,r)=>{
          const a=bounds(q),b=bounds(r);
          return a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
        };
        const limits=(id,sel,key)=>{
          const screen=u.getBoundingClientRect();
          for(const el of u.querySelectorAll(sel)){
            const r=el.getBoundingClientRect();
            if(r.width && (r.left<screen.left-1||r.right>screen.right+1||
                 r.top<screen.top-1||r.bottom>screen.bottom+1))flag(key+'-bounds',id);
            if(el.scrollWidth>el.clientWidth+2)flag(key+'-width',id);
          }
        };
        for(const id of available) {
          for(const n of [1,2,3,4]) {
            u.innerHTML=controls(gameInfo(id),[0,1,2,3].slice(0,n));
            limits(id,'.touchGroup,[data-hit]','controls-'+n);
            for(const pad of u.querySelectorAll('.touchGroup')){
              const bounds=pad.getBoundingClientRect();
              for(const el of pad.querySelectorAll('[data-hit]')){
                const r=el.getBoundingClientRect();
                if(r.left<bounds.left-1||r.right>bounds.right+1)flag('cross-pad-'+n,id);
                if(el.scrollHeight>el.clientHeight+2)flag('label-'+n,id);
                const word=el.querySelector('span');
                if(word && n>1){
                  const caption=word.getBoundingClientRect();
                  if(caption.left<r.left+1||caption.right>r.right-1)flag('text-width-'+n,id);
                  if(caption.height>parseFloat(getComputedStyle(word).lineHeight)*1.2)flag('broken-word-'+n,id);
                }
              }
            }
          }
          const s=createMatch({mode:'free',game:id,humans:4,level:1,heroes:[0,1,2,3]},1176);
          for (const n of [1,4]) {
            u.innerHTML=brief(s,[0,1,2,3].slice(0,n),false);
            if(overlap('.rulesCard','.playNow'))flag('keys-'+n,id);
            if(overlap('.rulesCard','.bandeau'))flag('heading-'+n,id);
            limits(id,'.rulesCard,.playNow .cap,.miniKeys,.keyboardTips,.keyboardTips>div','brief-'+n);
          }
          s.winner=1;
          u.innerHTML=finalScreen(s,false,true);
          limits(id,'.statsBook,.playNext,.endNav .cap','end');
          if(overlap('.statsBook','.winnerName'))flag('winner',id);
          if(overlap('.statsBook','.bandeau'))flag('end-header',id);
          for (const mode of ['free','adventure','ten']) {
            s.config.mode=mode;
            s.stage={type:'podium',scores:[24680,4321,1234,45],order:[0,1,2,3],gains:[6,4,3,2],newRecord:true,comeback:{from:4,start:600}};
            s.round=5;
            u.innerHTML=podiumScreen(s,false,true);
            if(overlap('.podiumData','.podiumNext'))flag('results-'+mode,id);
            if(overlap('.resultTip','.podiumButtons'))flag('tip-'+mode,id);
            limits(id,'.podiumEntry,.resultTip,.podiumButtons .cap','podium-'+mode);
          }
        }
        return Object.fromEntries(Object.entries(groups).map(([k,ids])=>[k,[ids.length,...ids.slice(0,6)]]));
      }
    }""")
    issues = {}
    for w,h in sizes:
        p.set_viewport_size(dict(width=w,height=h))
        stats=p.evaluate("measureScreens()")
        print(w,h,stats,flush=True)
        if stats:issues[(w,h)]=stats
    b.close()
    assert not errors,errors
    assert not issues,issues
